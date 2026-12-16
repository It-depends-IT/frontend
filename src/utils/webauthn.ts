export type WebAuthnCredentialCreationInput = {
  mediation?: CredentialMediationRequirement;
  publicKey: Record<string, unknown>;
};

export type WebAuthnCredentialAssertionInput = {
  mediation?: CredentialMediationRequirement;
  publicKey: Record<string, unknown>;
};

export class WebAuthnError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WebAuthnError';
  }
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials) &&
    typeof navigator.credentials.create === 'function' &&
    typeof navigator.credentials.get === 'function'
  );
}

export function base64UrlToBuffer(value: string): ArrayBuffer {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLength);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

type DescriptorJson = {
  id: string;
  type: PublicKeyCredentialType;
  transports?: AuthenticatorTransport[];
};

function decodeDescriptors(items: unknown): PublicKeyCredentialDescriptor[] | undefined {
  if (!Array.isArray(items)) {
    return undefined;
  }
  return items
    .filter((item): item is DescriptorJson => Boolean(item && typeof item === 'object' && 'id' in item))
    .map((item) => ({
      ...item,
      id: base64UrlToBuffer(item.id),
    }));
}

function toCreationOptions(rawPublicKey: Record<string, unknown>): PublicKeyCredentialCreationOptions {
  const parser = (
    window.PublicKeyCredential as unknown as {
      parseCreationOptionsFromJSON?: (json: Record<string, unknown>) => PublicKeyCredentialCreationOptions;
    }
  ).parseCreationOptionsFromJSON;

  if (typeof parser === 'function') {
    return parser(rawPublicKey);
  }

  const user = rawPublicKey.user as Record<string, unknown>;
  return {
    ...(rawPublicKey as unknown as PublicKeyCredentialCreationOptions),
    challenge: base64UrlToBuffer(String(rawPublicKey.challenge ?? '')),
    user: {
      ...(user as unknown as PublicKeyCredentialUserEntity),
      id: base64UrlToBuffer(String(user?.id ?? '')),
    },
    excludeCredentials: decodeDescriptors(rawPublicKey.excludeCredentials),
  };
}

function toRequestOptions(rawPublicKey: Record<string, unknown>): PublicKeyCredentialRequestOptions {
  const parser = (
    window.PublicKeyCredential as unknown as {
      parseRequestOptionsFromJSON?: (json: Record<string, unknown>) => PublicKeyCredentialRequestOptions;
    }
  ).parseRequestOptionsFromJSON;

  if (typeof parser === 'function') {
    return parser(rawPublicKey);
  }

  return {
    ...(rawPublicKey as unknown as PublicKeyCredentialRequestOptions),
    challenge: base64UrlToBuffer(String(rawPublicKey.challenge ?? '')),
    allowCredentials: decodeDescriptors(rawPublicKey.allowCredentials),
  };
}

function serializeCredential(credential: PublicKeyCredential): Record<string, unknown> {
  const withToJson = credential as PublicKeyCredential & { toJSON?: () => Record<string, unknown> };
  if (typeof withToJson.toJSON === 'function') {
    return withToJson.toJSON();
  }

  const response = credential.response;
  const serializedResponse: Record<string, unknown> = {
    clientDataJSON: bufferToBase64Url(response.clientDataJSON),
  };

  if ('attestationObject' in response) {
    const attestation = response as AuthenticatorAttestationResponse;
    serializedResponse.attestationObject = bufferToBase64Url(attestation.attestationObject);
    if (typeof attestation.getTransports === 'function') {
      serializedResponse.transports = attestation.getTransports();
    }
  } else if ('authenticatorData' in response) {
    const assertion = response as AuthenticatorAssertionResponse;
    serializedResponse.authenticatorData = bufferToBase64Url(assertion.authenticatorData);
    serializedResponse.signature = bufferToBase64Url(assertion.signature);
    if (assertion.userHandle) {
      serializedResponse.userHandle = bufferToBase64Url(assertion.userHandle);
    }
  }

  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
    response: serializedResponse,
    clientExtensionResults: credential.getClientExtensionResults(),
  };
}

export function mapWebAuthnError(error: unknown): string {
  if (error instanceof WebAuthnError) {
    return error.message;
  }

  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') {
      return 'Passkey-verificatie is geannuleerd of verlopen.';
    }
    if (error.name === 'InvalidStateError') {
      return 'Deze passkey is al geregistreerd op dit apparaat.';
    }
    if (error.name === 'SecurityError') {
      return 'Passkeys werken alleen via een beveiligde HTTPS-verbinding of localhost.';
    }
    if (error.name === 'NotSupportedError') {
      return 'Dit apparaat of deze browser ondersteunt geen passkeys.';
    }
  }

  return 'Passkey-verificatie is mislukt. Probeer het opnieuw.';
}

export async function createPasskeyCredential(
  input: WebAuthnCredentialCreationInput,
): Promise<Record<string, unknown>> {
  if (!isWebAuthnSupported()) {
    throw new WebAuthnError('Deze browser ondersteunt geen passkeys.');
  }

  try {
    const credential = await navigator.credentials.create({
      publicKey: toCreationOptions(input.publicKey),
    });

    if (!credential || credential.type !== 'public-key') {
      throw new WebAuthnError('Geen geldige passkey ontvangen van de browser.');
    }

    return serializeCredential(credential as PublicKeyCredential);
  } catch (error) {
    throw new WebAuthnError(mapWebAuthnError(error));
  }
}

export async function getPasskeyAssertion(
  input: WebAuthnCredentialAssertionInput,
): Promise<Record<string, unknown>> {
  if (!isWebAuthnSupported()) {
    throw new WebAuthnError('Deze browser ondersteunt geen passkeys.');
  }

  try {
    const credential = await navigator.credentials.get({
      mediation: input.mediation,
      publicKey: toRequestOptions(input.publicKey),
    });

    if (!credential || credential.type !== 'public-key') {
      throw new WebAuthnError('Geen geldige passkey-inlog ontvangen.');
    }

    return serializeCredential(credential as PublicKeyCredential);
  } catch (error) {
    throw new WebAuthnError(mapWebAuthnError(error));
  }
}
