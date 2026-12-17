import QRCode from 'qrcode';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { FormField } from '../components/FormField';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useAuth } from '../context/AuthContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import {
  AuthSession,
  PasskeyItem,
  TotpSetupResponse,
  beginPasskeyRegistration,
  deletePasskey,
  disableTwoFactor,
  enableTwoFactor,
  finishPasskeyRegistration,
  listPasskeys,
  listSessions,
  mapSecurityError,
  revokeSession,
  setupTwoFactor,
} from '../services/accountSecurityService';
import { hasCmsAccess } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import { createPasskeyCredential, isWebAuthnSupported } from '../utils/webauthn';

function formatDateTime(value: string | null | undefined, fallback = 'Onbekend'): string {
  if (!value) {
    return fallback;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function summarizeUserAgent(userAgent: string | null): string {
  if (!userAgent || !userAgent.trim()) {
    return 'Onbekend apparaat';
  }

  let browser = 'Browser';
  if (/Edg\//i.test(userAgent)) {
    browser = 'Microsoft Edge';
  } else if (/Chrome\//i.test(userAgent) && !/Edg\//i.test(userAgent)) {
    browser = 'Google Chrome';
  } else if (/Firefox\//i.test(userAgent)) {
    browser = 'Mozilla Firefox';
  } else if (/Safari\//i.test(userAgent) && !/Chrome\//i.test(userAgent)) {
    browser = 'Safari';
  }

  let os = '';
  if (/Windows/i.test(userAgent)) {
    os = 'Windows';
  } else if (/Mac OS X|Macintosh/i.test(userAgent)) {
    os = 'macOS';
  } else if (/iPhone|iPad/i.test(userAgent)) {
    os = 'iOS';
  } else if (/Android/i.test(userAgent)) {
    os = 'Android';
  } else if (/Linux/i.test(userAgent)) {
    os = 'Linux';
  }

  return os ? `${browser} op ${os}` : browser;
}

export function SettingsScreen() {
  const { user, refreshUser } = useAuth();
  const userId = user?.uuid ?? null;
  const navigate = useNavigate();

  const canAccessCms = hasCmsAccess(user);
  const webAuthnAvailable = isWebAuthnSupported();

  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [totpSetup, setTotpSetup] = useState<TotpSetupResponse | null>(null);
  const [totpQrDataUrl, setTotpQrDataUrl] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpDisableCode, setTotpDisableCode] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [totpError, setTotpError] = useState<string | null>(null);
  const [totpStatus, setTotpStatus] = useState<string | null>(null);
  const [isTotpBusy, setIsTotpBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [showPasskeyForm, setShowPasskeyForm] = useState(false);
  const [passkeyName, setPasskeyName] = useState('');
  const [passkeyPassword, setPasskeyPassword] = useState('');
  const [passkeyTotpCode, setPasskeyTotpCode] = useState('');
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const [passkeyStatus, setPasskeyStatus] = useState<string | null>(null);
  const [isPasskeyBusy, setIsPasskeyBusy] = useState(false);
  const [passkeyPendingDelete, setPasskeyPendingDelete] = useState<PasskeyItem | null>(null);
  const [deletingPasskeyId, setDeletingPasskeyId] = useState<string | null>(null);

  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<string | null>(null);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  const deleteModalRef = useRef<HTMLDivElement | null>(null);
  const turnstileRef = useRef<TurnstileHandle | null>(null);
  const loadRequestIdRef = useRef(0);
  const closeDeleteModal = useCallback(() => {
    if (!deletingPasskeyId) {
      setPasskeyPendingDelete(null);
    }
  }, [deletingPasskeyId]);
  useFocusTrap(deleteModalRef, passkeyPendingDelete !== null, closeDeleteModal);

  const requestTurnstileToken = useCallback(async () => {
    const handle = turnstileRef.current;
    if (!handle) {
      throw new TurnstileError('De beveiligingscontrole is nog niet geladen. Probeer het opnieuw.');
    }
    return handle.requestToken();
  }, []);

  const loadSecurityData = useCallback(async () => {
    const requestId = loadRequestIdRef.current + 1;
    loadRequestIdRef.current = requestId;

    if (!userId) {
      setIsLoadingData(false);
      return;
    }

    setIsLoadingData(true);
    setLoadError(null);
    setPasskeyError(null);
    setSessionError(null);

    const [sessionsResult, passkeysResult] = await Promise.allSettled([
      listSessions(),
      requestTurnstileToken().then((token) => listPasskeys(token)),
    ]);

    if (loadRequestIdRef.current !== requestId) {
      return;
    }

    if (sessionsResult.status === 'fulfilled') {
      setSessions(sessionsResult.value);
    } else {
      setSessionError(mapSecurityError(sessionsResult.reason));
    }

    if (passkeysResult.status === 'fulfilled') {
      setPasskeys(passkeysResult.value);
    } else {
      setPasskeyError(mapSecurityError(passkeysResult.reason));
    }

    if (sessionsResult.status === 'rejected' && passkeysResult.status === 'rejected') {
      setLoadError(mapSecurityError(sessionsResult.reason));
    }

    setIsLoadingData(false);
  }, [userId, requestTurnstileToken]);

  useEffect(() => {
    void loadSecurityData();
    return () => {
      loadRequestIdRef.current += 1;
    };
  }, [loadSecurityData]);

  useEffect(() => {
    let cancelled = false;

    async function renderQr() {
      if (!totpSetup?.url) {
        setTotpQrDataUrl(null);
        return;
      }
      try {
        const dataUrl = await QRCode.toDataURL(totpSetup.url, {
          width: 200,
          margin: 2,
          color: {
            dark: '#2b2118',
            light: '#ffffff',
          },
        });
        if (!cancelled) {
          setTotpQrDataUrl(dataUrl);
        }
      } catch {
        if (!cancelled) {
          setTotpQrDataUrl(null);
        }
      }
    }

    void renderQr();
    return () => {
      cancelled = true;
    };
  }, [totpSetup]);

  async function handleStartTotpSetup() {
    if (!userId || isTotpBusy) {
      return;
    }
    setTotpError(null);
    setTotpStatus(null);
    setCopiedSecret(false);
    setIsTotpBusy(true);
    try {
      const setup = await setupTwoFactor();
      setTotpSetup(setup);
      setTotpCode('');
    } catch (err) {
      setTotpError(mapSecurityError(err));
    } finally {
      setIsTotpBusy(false);
    }
  }

  async function handleEnableTotp(event: FormEvent) {
    event.preventDefault();
    if (!userId || isTotpBusy) {
      return;
    }

    const cleaned = totpCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setTotpError('Vul een geldige 6-cijferige code uit je authenticator-app in.');
      return;
    }

    setTotpError(null);
    setTotpStatus(null);
    setIsTotpBusy(true);
    try {
      await enableTwoFactor(cleaned);
      await refreshUser?.();
      setTotpSetup(null);
      setTotpQrDataUrl(null);
      setTotpCode('');
      setTotpStatus('Tweefactorauthenticatie (2FA) is ingeschakeld.');
    } catch (err) {
      setTotpError(mapSecurityError(err));
    } finally {
      setIsTotpBusy(false);
    }
  }

  async function handleDisableTotp(event: FormEvent) {
    event.preventDefault();
    if (!userId || isTotpBusy) {
      return;
    }

    const cleaned = totpDisableCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setTotpError('Vul de huidige 6-cijferige code uit je authenticator-app in.');
      return;
    }

    setTotpError(null);
    setTotpStatus(null);
    setIsTotpBusy(true);
    try {
      await disableTwoFactor(cleaned);
      await refreshUser?.();
      setTotpDisableCode('');
      setShowDisableForm(false);
      setShowPasskeyForm(false);
      setTotpStatus('Tweefactorauthenticatie (2FA) is uitgeschakeld.');
    } catch (err) {
      setTotpError(mapSecurityError(err));
    } finally {
      setIsTotpBusy(false);
    }
  }

  async function handleCopySecret() {
    if (!totpSetup?.secret || !navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(totpSetup.secret);
      setCopiedSecret(true);
    } catch {
      setCopiedSecret(false);
    }
  }

  async function handleRegisterPasskey(event: FormEvent) {
    event.preventDefault();
    if (!userId || isPasskeyBusy) {
      return;
    }

    const trimmedName = passkeyName.trim();
    const cleanedCode = passkeyTotpCode.trim();

    if (!trimmedName) {
      setPasskeyError('Geef je passkey een herkenbare naam, bijvoorbeeld "Werklaptop".');
      return;
    }
    if (!passkeyPassword) {
      setPasskeyError('Vul je huidige wachtwoord in om een passkey te registreren.');
      return;
    }
    if (!/^\d{6}$/.test(cleanedCode)) {
      setPasskeyError('Vul de huidige 6-cijferige 2FA-code uit je authenticator-app in.');
      return;
    }

    setPasskeyError(null);
    setPasskeyStatus(null);
    setIsPasskeyBusy(true);
    try {
      const beginTurnstileToken = await requestTurnstileToken();
      const begin = await beginPasskeyRegistration(passkeyPassword, cleanedCode, beginTurnstileToken);
      const credential = await createPasskeyCredential(begin.options);
      const finishTurnstileToken = await requestTurnstileToken();
      const created = await finishPasskeyRegistration(
        begin.challenge_token,
        trimmedName,
        credential,
        finishTurnstileToken,
      );
      setPasskeys((prev) => [created, ...prev]);
      setPasskeyName('');
      setPasskeyPassword('');
      setPasskeyTotpCode('');
      setShowPasskeyForm(false);
      setPasskeyStatus(`Passkey "${created.name}" is toegevoegd.`);
    } catch (err) {
      setPasskeyError(mapSecurityError(err));
    } finally {
      setIsPasskeyBusy(false);
    }
  }

  async function handleConfirmDeletePasskey() {
    if (!userId || !passkeyPendingDelete || deletingPasskeyId) {
      return;
    }

    const target = passkeyPendingDelete;
    setDeletingPasskeyId(target.uuid);
    setPasskeyError(null);
    setPasskeyStatus(null);
    try {
      const deleteTurnstileToken = await requestTurnstileToken();
      await deletePasskey(target.uuid, deleteTurnstileToken);
      setPasskeys((prev) => prev.filter((item) => item.uuid !== target.uuid));
      setPasskeyPendingDelete(null);
      setPasskeyStatus(`Passkey "${target.name}" is verwijderd.`);
    } catch (err) {
      setPasskeyError(mapSecurityError(err));
      setPasskeyPendingDelete(null);
    } finally {
      setDeletingPasskeyId(null);
    }
  }

  async function handleRevokeSession(session: AuthSession) {
    if (!userId || session.current || revokingSessionId) {
      return;
    }

    setRevokingSessionId(session.uuid);
    setSessionError(null);
    setSessionStatus(null);
    try {
      await revokeSession(session.uuid);
      setSessions((prev) => prev.filter((item) => item.uuid !== session.uuid));
      setSessionStatus('De sessie is direct uitgelogd.');
    } catch (err) {
      setSessionError(mapSecurityError(err));
    } finally {
      setRevokingSessionId(null);
    }
  }

  const backTarget = canAccessCms ? '/cms' : '/menu';
  const backLabel = canAccessCms ? '← Terug naar dashboard' : '← Terug naar menu';
  const fullName = user ? [user.name_first, user.name_last].filter(Boolean).join(' ') : '';
  const totpEnabled = Boolean(user?.totp_enabled);

  return (
    <div className="overview-page">
      {canAccessCms ? (
        <AppHeader
          variant="cms"
          title="Account & beveiliging"
          onLogoClick={() => navigate('/cms')}
          onModuleClick={() => navigate('/cms/modules')}
          onAccountsClick={() => navigate('/cms/users')}
          onSettingsClick={() => navigate('/instellingen')}
        />
      ) : (
        <AppHeader
          variant="nurse"
          title="Account & beveiliging"
          onHelpClick={() => setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.')}
          onSettingsClick={() => navigate('/instellingen')}
        />
      )}

      <main id="main-content" tabIndex={-1} className="settings-main">
        <div className="overview-top">
          <button
            type="button"
            data-testid="settings-back-button"
            onClick={() => navigate(backTarget)}
            className="menu-back-button"
          >
            {backLabel}
          </button>

          <h1 data-testid="settings-heading" className="overview-title">
            Account &amp; beveiliging
          </h1>
          <p className="overview-subtitle">
            Beheer tweefactorauthenticatie, passkeys en actieve sessies
            {user?.email ? ` voor ${fullName ? `${fullName} (${user.email})` : user.email}` : ''}.
          </p>
        </div>

        {infoMessage ? (
          <div role="status" className="alert-info overview-alert">
            {infoMessage}
          </div>
        ) : null}

        <TurnstileField ref={turnstileRef} />

        {loadError ? (
          <div data-testid="settings-load-error" role="alert" className="alert-error overview-alert">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void loadSecurityData()}
              className="case-secondary-button case-secondary-button--compact"
            >
              Opnieuw proberen
            </button>
          </div>
        ) : null}

        <section
          aria-labelledby="settings-2fa-heading"
          data-testid="settings-2fa-section"
          className="case-surface-card settings-card"
        >
          <div className="settings-card-header">
            <div>
              <h2 id="settings-2fa-heading" className="case-card-heading">
                Tweefactorauthenticatie (2FA)
              </h2>
              <p className="settings-card-description">
                Voeg een extra beveiligingslaag toe met een authenticator-app (zoals Microsoft of
                Google Authenticator).
              </p>
            </div>
            <span
              data-testid="settings-2fa-badge"
              className={
                totpEnabled
                  ? 'settings-status-badge settings-status-badge--active'
                  : 'settings-status-badge'
              }
            >
              {totpEnabled ? 'Ingeschakeld' : 'Uitgeschakeld'}
            </span>
          </div>

          {totpStatus ? (
            <div data-testid="settings-2fa-status" role="status" className="alert-info">
              {totpStatus}
            </div>
          ) : null}

          {totpError ? (
            <div data-testid="settings-2fa-error" role="alert" className="alert-error">
              {totpError}
            </div>
          ) : null}

          {!totpEnabled ? (
            totpSetup ? (
              <form
                data-testid="totp-enable-form"
                onSubmit={(event) => void handleEnableTotp(event)}
                className="settings-form-stack"
                noValidate
              >
                <div className="settings-qr-layout">
                  {totpQrDataUrl ? (
                    <div className="settings-qr-box">
                      <img
                        src={totpQrDataUrl}
                        alt="QR-code voor je authenticator-app"
                        width={200}
                        height={200}
                        className="settings-qr-img"
                      />
                    </div>
                  ) : null}

                  <div className="settings-qr-details">
                    <p className="settings-step-text">
                      1. Scan de QR-code met je authenticator-app of voer de geheime sleutel
                      handmatig in:
                    </p>
                    <div className="settings-secret-row">
                      <code data-testid="totp-secret-value" className="settings-secret-code">
                        {totpSetup.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopySecret()}
                        className="case-secondary-button case-secondary-button--compact"
                      >
                        {copiedSecret ? 'Gekopieerd' : 'Kopieer'}
                      </button>
                    </div>
                    <p className="settings-step-text">
                      2. Vul daarna de 6-cijferige code uit je app in om 2FA te bevestigen.
                    </p>
                  </div>
                </div>

                <div className="settings-inline-field">
                  <FormField
                    testID="totp-enable-code-input"
                    label="Verificatiecode (6 cijfers)"
                    placeholder="123456"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={totpCode}
                    onChangeText={setTotpCode}
                  />
                </div>

                <div className="settings-button-row">
                  <button
                    type="submit"
                    data-testid="totp-confirm-enable-button"
                    disabled={isTotpBusy}
                    className="case-primary-button"
                  >
                    {isTotpBusy ? 'Activeren…' : '2FA activeren'}
                  </button>
                  <button
                    type="button"
                    disabled={isTotpBusy}
                    onClick={() => {
                      setTotpSetup(null);
                      setTotpQrDataUrl(null);
                      setTotpCode('');
                      setTotpError(null);
                    }}
                    className="case-secondary-button"
                  >
                    Annuleren
                  </button>
                </div>
              </form>
            ) : (
              <div className="settings-button-row">
                <button
                  type="button"
                  data-testid="totp-start-setup-button"
                  disabled={isTotpBusy}
                  onClick={() => void handleStartTotpSetup()}
                  className="case-primary-button"
                >
                  {isTotpBusy ? 'Voorbereiden…' : '2FA instellen'}
                </button>
              </div>
            )
          ) : showDisableForm ? (
            <form
              data-testid="totp-disable-form"
              onSubmit={(event) => void handleDisableTotp(event)}
              className="settings-form-stack"
              noValidate
            >
              <div className="settings-inline-field">
                <FormField
                  testID="totp-disable-code-input"
                  label="Huidige 2FA-code (6 cijfers)"
                  placeholder="123456"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={totpDisableCode}
                  onChangeText={setTotpDisableCode}
                />
              </div>

              <div className="settings-button-row">
                <button
                  type="submit"
                  data-testid="totp-confirm-disable-button"
                  disabled={isTotpBusy}
                  className="case-primary-button"
                >
                  {isTotpBusy ? 'Uitschakelen…' : '2FA uitschakelen'}
                </button>
                <button
                  type="button"
                  disabled={isTotpBusy}
                  onClick={() => {
                    setShowDisableForm(false);
                    setTotpDisableCode('');
                    setTotpError(null);
                  }}
                  className="case-secondary-button"
                >
                  Annuleren
                </button>
              </div>
            </form>
          ) : (
            <div className="settings-form-stack">
              {passkeys.length > 0 ? (
                <p className="settings-muted-note">
                  Zolang er passkeys aan je account gekoppeld zijn, blijft 2FA ingeschakeld.
                  Verwijder eerst al je passkeys als je 2FA wilt uitschakelen.
                </p>
              ) : null}
              <div className="settings-button-row">
                <button
                  type="button"
                  data-testid="totp-open-disable-button"
                  disabled={passkeys.length > 0}
                  onClick={() => {
                    setTotpError(null);
                    setTotpStatus(null);
                    setShowDisableForm(true);
                  }}
                  className="case-secondary-button"
                >
                  2FA uitschakelen
                </button>
              </div>
            </div>
          )}
        </section>

        <section
          aria-labelledby="settings-passkeys-heading"
          data-testid="settings-passkeys-section"
          className="case-surface-card settings-card"
        >
          <div className="settings-card-header">
            <div>
              <h2 id="settings-passkeys-heading" className="case-card-heading">
                Passkeys
              </h2>
              <p className="settings-card-description">
                Log veilig en zonder wachtwoord in met Windows Hello, Touch ID, Face ID of een
                beveiligingssleutel.
              </p>
            </div>
            {totpEnabled && webAuthnAvailable && !showPasskeyForm ? (
              <button
                type="button"
                data-testid="passkey-open-form-button"
                onClick={() => {
                  setPasskeyError(null);
                  setPasskeyStatus(null);
                  setShowPasskeyForm(true);
                }}
                className="case-secondary-button case-secondary-button--compact"
              >
                Passkey toevoegen
              </button>
            ) : null}
          </div>

          {passkeyStatus ? (
            <div data-testid="settings-passkey-status" role="status" className="alert-info">
              {passkeyStatus}
            </div>
          ) : null}

          {passkeyError ? (
            <div data-testid="settings-passkey-error" role="alert" className="alert-error">
              {passkeyError}
            </div>
          ) : null}

          {!webAuthnAvailable ? (
            <p className="settings-muted-note">
              Deze browser ondersteunt geen passkeys (WebAuthn).
            </p>
          ) : !totpEnabled ? (
            <p data-testid="passkey-requires-2fa-note" className="settings-muted-note">
              Schakel eerst tweefactorauthenticatie (2FA) hierboven in om een passkey te kunnen
              toevoegen.
            </p>
          ) : showPasskeyForm ? (
            <form
              data-testid="passkey-register-form"
              onSubmit={(event) => void handleRegisterPasskey(event)}
              className="settings-form-stack"
              noValidate
            >
              <div className="settings-form-grid">
                <FormField
                  testID="passkey-name-input"
                  label="Naam van passkey"
                  placeholder="Bijv. Werklaptop of iPhone"
                  value={passkeyName}
                  onChangeText={setPasskeyName}
                />
                <FormField
                  testID="passkey-password-input"
                  label="Huidig wachtwoord"
                  placeholder="Voer je wachtwoord in"
                  secureTextEntry
                  autoComplete="current-password"
                  value={passkeyPassword}
                  onChangeText={setPasskeyPassword}
                />
                <FormField
                  testID="passkey-totp-input"
                  label="Huidige 2FA-code (6 cijfers)"
                  placeholder="123456"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={passkeyTotpCode}
                  onChangeText={setPasskeyTotpCode}
                />
              </div>

              <div className="settings-button-row">
                <button
                  type="submit"
                  data-testid="passkey-register-submit-button"
                  disabled={isPasskeyBusy}
                  className="case-primary-button"
                >
                  {isPasskeyBusy ? 'Registreren…' : 'Passkey registreren'}
                </button>
                <button
                  type="button"
                  disabled={isPasskeyBusy}
                  onClick={() => {
                    setShowPasskeyForm(false);
                    setPasskeyName('');
                    setPasskeyPassword('');
                    setPasskeyTotpCode('');
                    setPasskeyError(null);
                  }}
                  className="case-secondary-button"
                >
                  Annuleren
                </button>
              </div>
            </form>
          ) : null}

          {isLoadingData ? (
            <div className="settings-loading-row" role="status">
              <div className="spinner" />
              <span>Passkeys laden…</span>
            </div>
          ) : passkeys.length === 0 ? (
            <p data-testid="passkeys-empty-state" className="settings-muted-note">
              Je hebt nog geen passkeys geregistreerd.
            </p>
          ) : (
            <ul data-testid="passkeys-list" className="settings-item-list">
              {passkeys.map((item) => (
                <li key={item.uuid} className="settings-item-row">
                  <div className="settings-item-info">
                    <span className="settings-item-title">{item.name}</span>
                    <span className="settings-item-meta">
                      Toegevoegd op {formatDateTime(item.created_at)} · Laatst gebruikt:{' '}
                      {formatDateTime(item.last_used, 'Nog niet gebruikt')}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid={`delete-passkey-${item.uuid}`}
                    disabled={deletingPasskeyId === item.uuid}
                    onClick={() => setPasskeyPendingDelete(item)}
                    className="case-secondary-button case-secondary-button--compact"
                  >
                    Verwijderen
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="settings-sessions-heading"
          data-testid="settings-sessions-section"
          className="case-surface-card settings-card"
        >
          <div className="settings-card-header">
            <div>
              <h2 id="settings-sessions-heading" className="case-card-heading">
                Actieve sessies
              </h2>
              <p className="settings-card-description">
                Bekijk op welke apparaten je bent ingelogd en log vergeten sessies op gedeelde
                werkplekken direct uit.
              </p>
            </div>
          </div>

          {sessionStatus ? (
            <div data-testid="settings-session-status" role="status" className="alert-info">
              {sessionStatus}
            </div>
          ) : null}

          {sessionError ? (
            <div data-testid="settings-session-error" role="alert" className="alert-error">
              {sessionError}
            </div>
          ) : null}

          {isLoadingData ? (
            <div className="settings-loading-row" role="status">
              <div className="spinner" />
              <span>Sessies laden…</span>
            </div>
          ) : sessions.length === 0 ? (
            <p className="settings-muted-note">Geen actieve sessies gevonden.</p>
          ) : (
            <ul data-testid="sessions-list" className="settings-item-list">
              {sessions.map((session) => (
                <li
                  key={session.uuid}
                  data-testid={`session-item-${session.uuid}`}
                  className="settings-item-row"
                >
                  <div className="settings-item-info">
                    <div className="settings-item-title-row">
                      <span className="settings-item-title">
                        {summarizeUserAgent(session.user_agent)}
                      </span>
                      {session.current ? (
                        <span className="settings-status-badge settings-status-badge--active">
                          Huidige sessie
                        </span>
                      ) : null}
                      <span className="settings-method-pill">
                        {session.login_method === 'PASSKEY' ? 'Passkey' : 'Wachtwoord'}
                      </span>
                    </div>
                    <span className="settings-item-meta">
                      Ingelogd: {formatDateTime(session.created_at)} · Geldig tot:{' '}
                      {formatDateTime(session.expires_at)}
                    </span>
                  </div>

                  {!session.current ? (
                    <button
                      type="button"
                      data-testid={`revoke-session-${session.uuid}`}
                      disabled={revokingSessionId === session.uuid}
                      onClick={() => void handleRevokeSession(session)}
                      className="case-secondary-button case-secondary-button--compact"
                    >
                      {revokingSessionId === session.uuid ? 'Uitloggen…' : 'Uitloggen'}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {passkeyPendingDelete ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-passkey-modal-title"
          data-testid="delete-passkey-modal"
          onClick={closeDeleteModal}
        >
          <div
            ref={deleteModalRef}
            tabIndex={-1}
            className="modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-passkey-modal-title" className="modal-title">
              Passkey verwijderen?
            </h2>
            <p className="modal-helper">
              Weet je zeker dat je de passkey &ldquo;{passkeyPendingDelete.name}&rdquo; wilt
              verwijderen? Je kunt er daarna niet meer mee inloggen.
            </p>
            <div className="case-modal-actions">
              <button
                type="button"
                data-testid="cancel-delete-passkey-button"
                disabled={Boolean(deletingPasskeyId)}
                onClick={closeDeleteModal}
                className="case-secondary-button"
              >
                Annuleren
              </button>
              <button
                type="button"
                data-testid="confirm-delete-passkey-button"
                disabled={Boolean(deletingPasskeyId)}
                onClick={() => void handleConfirmDeletePasskey()}
                className="case-primary-button"
              >
                {deletingPasskeyId ? 'Verwijderen…' : 'Verwijderen'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
