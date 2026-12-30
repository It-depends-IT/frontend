import QRCode from 'qrcode';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { FormField } from '../components/FormField';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import {
  AppLanguage,
  LOCALE_BY_LANGUAGE,
  translate,
  TranslationKey,
} from '../i18n/translations';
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

type ErrorState =
  | { kind: 'key'; key: TranslationKey }
  | { kind: 'error'; error: unknown }
  | null;

type PasskeyStatusState = {
  key: 'settings.passkeys.statusAdded' | 'settings.passkeys.statusDeleted';
  name: string;
} | null;

function formatDateTime(
  value: string | null | undefined,
  language: AppLanguage,
  fallback: string,
): string {
  if (!value) {
    return fallback;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(LOCALE_BY_LANGUAGE[language], {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function summarizeUserAgent(userAgent: string | null, language: AppLanguage): string {
  if (!userAgent || !userAgent.trim()) {
    return translate(language, 'settings.unknownDevice');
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

  return os ? translate(language, 'settings.browserOnOs', { browser, os }) : browser;
}

export function SettingsScreen() {
  const { user, refreshUser } = useAuth();
  const { language, t } = useTranslation();
  const userId = user?.uuid ?? null;
  const navigate = useNavigate();

  const canAccessCms = hasCmsAccess(user);
  const webAuthnAvailable = isWebAuthnSupported();

  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [loadErrorSource, setLoadErrorSource] = useState<unknown>(null);
  const [showHelpInfo, setShowHelpInfo] = useState(false);

  const [totpSetup, setTotpSetup] = useState<TotpSetupResponse | null>(null);
  const [totpQrDataUrl, setTotpQrDataUrl] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpDisableCode, setTotpDisableCode] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [totpErrorState, setTotpErrorState] = useState<ErrorState>(null);
  const [totpStatusKey, setTotpStatusKey] = useState<
    'settings.twoFactor.statusEnabled' | 'settings.twoFactor.statusDisabled' | null
  >(null);
  const [isTotpBusy, setIsTotpBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [showPasskeyForm, setShowPasskeyForm] = useState(false);
  const [passkeyName, setPasskeyName] = useState('');
  const [passkeyPassword, setPasskeyPassword] = useState('');
  const [passkeyTotpCode, setPasskeyTotpCode] = useState('');
  const [passkeyErrorState, setPasskeyErrorState] = useState<ErrorState>(null);
  const [passkeyStatusState, setPasskeyStatusState] = useState<PasskeyStatusState>(null);
  const [isPasskeyBusy, setIsPasskeyBusy] = useState(false);
  const [passkeyPendingDelete, setPasskeyPendingDelete] = useState<PasskeyItem | null>(null);
  const [deletingPasskeyId, setDeletingPasskeyId] = useState<string | null>(null);

  const [sessionErrorSource, setSessionErrorSource] = useState<unknown>(null);
  const [sessionRevoked, setSessionRevoked] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  const deleteModalRef = useRef<HTMLDivElement | null>(null);
  const turnstileRef = useRef<TurnstileHandle | null>(null);
  const loadRequestIdRef = useRef(0);
  const tRef = useRef(t);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const closeDeleteModal = useCallback(() => {
    if (!deletingPasskeyId) {
      setPasskeyPendingDelete(null);
    }
  }, [deletingPasskeyId]);
  useFocusTrap(deleteModalRef, passkeyPendingDelete !== null, closeDeleteModal);

  const resolveError = (state: ErrorState) => {
    if (!state) {
      return null;
    }
    return state.kind === 'key' ? t(state.key) : mapSecurityError(state.error, language);
  };

  const loadError = loadErrorSource !== null ? mapSecurityError(loadErrorSource, language) : null;
  const totpError = resolveError(totpErrorState);
  const totpStatus = totpStatusKey ? t(totpStatusKey) : null;
  const passkeyError = resolveError(passkeyErrorState);
  const passkeyStatus = passkeyStatusState
    ? t(passkeyStatusState.key, { name: passkeyStatusState.name })
    : null;
  const sessionError =
    sessionErrorSource !== null ? mapSecurityError(sessionErrorSource, language) : null;
  const sessionStatus = sessionRevoked ? t('settings.sessions.statusRevoked') : null;

  const requestTurnstileToken = useCallback(async () => {
    const handle = turnstileRef.current;
    if (!handle) {
      throw new TurnstileError(tRef.current('error.turnstileNotLoaded'));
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
    setLoadErrorSource(null);
    setPasskeyErrorState(null);
    setSessionErrorSource(null);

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
      setSessionErrorSource(sessionsResult.reason);
    }

    if (passkeysResult.status === 'fulfilled') {
      setPasskeys(passkeysResult.value);
    } else {
      setPasskeyErrorState({ kind: 'error', error: passkeysResult.reason });
    }

    if (sessionsResult.status === 'rejected' && passkeysResult.status === 'rejected') {
      setLoadErrorSource(sessionsResult.reason);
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
    setTotpErrorState(null);
    setTotpStatusKey(null);
    setCopiedSecret(false);
    setIsTotpBusy(true);
    try {
      const setup = await setupTwoFactor();
      setTotpSetup(setup);
      setTotpCode('');
    } catch (err) {
      setTotpErrorState({ kind: 'error', error: err });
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
      setTotpErrorState({ kind: 'key', key: 'settings.twoFactor.errorEnableCode' });
      return;
    }

    setTotpErrorState(null);
    setTotpStatusKey(null);
    setIsTotpBusy(true);
    try {
      await enableTwoFactor(cleaned);
      await refreshUser?.();
      setTotpSetup(null);
      setTotpQrDataUrl(null);
      setTotpCode('');
      setTotpStatusKey('settings.twoFactor.statusEnabled');
    } catch (err) {
      setTotpErrorState({ kind: 'error', error: err });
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
      setTotpErrorState({ kind: 'key', key: 'settings.twoFactor.errorDisableCode' });
      return;
    }

    setTotpErrorState(null);
    setTotpStatusKey(null);
    setIsTotpBusy(true);
    try {
      await disableTwoFactor(cleaned);
      await refreshUser?.();
      setTotpDisableCode('');
      setShowDisableForm(false);
      setShowPasskeyForm(false);
      setTotpStatusKey('settings.twoFactor.statusDisabled');
    } catch (err) {
      setTotpErrorState({ kind: 'error', error: err });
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
      setPasskeyErrorState({ kind: 'key', key: 'settings.passkeys.errorName' });
      return;
    }
    if (!passkeyPassword) {
      setPasskeyErrorState({ kind: 'key', key: 'settings.passkeys.errorPassword' });
      return;
    }
    if (!/^\d{6}$/.test(cleanedCode)) {
      setPasskeyErrorState({ kind: 'key', key: 'settings.passkeys.errorTotp' });
      return;
    }

    setPasskeyErrorState(null);
    setPasskeyStatusState(null);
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
      setPasskeyStatusState({ key: 'settings.passkeys.statusAdded', name: created.name });
    } catch (err) {
      setPasskeyErrorState({ kind: 'error', error: err });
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
    setPasskeyErrorState(null);
    setPasskeyStatusState(null);
    try {
      const deleteTurnstileToken = await requestTurnstileToken();
      await deletePasskey(target.uuid, deleteTurnstileToken);
      setPasskeys((prev) => prev.filter((item) => item.uuid !== target.uuid));
      setPasskeyPendingDelete(null);
      setPasskeyStatusState({ key: 'settings.passkeys.statusDeleted', name: target.name });
    } catch (err) {
      setPasskeyErrorState({ kind: 'error', error: err });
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
    setSessionErrorSource(null);
    setSessionRevoked(false);
    try {
      await revokeSession(session.uuid);
      setSessions((prev) => prev.filter((item) => item.uuid !== session.uuid));
      setSessionRevoked(true);
    } catch (err) {
      setSessionErrorSource(err);
    } finally {
      setRevokingSessionId(null);
    }
  }

  const backTarget = canAccessCms ? '/cms' : '/menu';
  const backLabel = canAccessCms ? t('settings.backToDashboard') : t('common.backToMenu');
  const fullName = user ? [user.name_first, user.name_last].filter(Boolean).join(' ') : '';
  const userLabel = user?.email ? (fullName ? `${fullName} (${user.email})` : user.email) : '';
  const totpEnabled = Boolean(user?.totp_enabled);
  const unknownDate = t('settings.unknownDate');
  const neverUsed = t('settings.neverUsed');

  return (
    <div className="overview-page">
      {canAccessCms ? (
        <AppHeader
          variant="cms"
          title={t('settings.title')}
          onLogoClick={() => navigate('/cms')}
          onModuleClick={() => navigate('/cms/modules')}
          onAccountsClick={() => navigate('/cms/users')}
          onSettingsClick={() => navigate('/instellingen')}
        />
      ) : (
        <AppHeader
          variant="nurse"
          title={t('settings.title')}
          onHelpClick={() => setShowHelpInfo(true)}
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
            {t('settings.title')}
          </h1>
          <p className="overview-subtitle">
            {userLabel
              ? t('settings.subtitleWithUser', { user: userLabel })
              : t('settings.subtitle')}
          </p>
        </div>

        {showHelpInfo ? (
          <div role="status" className="alert-info overview-alert">
            {t('help.comingSoon')}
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
              {t('common.retry')}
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
                {t('settings.twoFactor.heading')}
              </h2>
              <p className="settings-card-description">{t('settings.twoFactor.description')}</p>
            </div>
            <span
              data-testid="settings-2fa-badge"
              className={
                totpEnabled
                  ? 'settings-status-badge settings-status-badge--active'
                  : 'settings-status-badge'
              }
            >
              {totpEnabled ? t('settings.twoFactor.enabled') : t('settings.twoFactor.disabled')}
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
                        alt={t('settings.twoFactor.qrAlt')}
                        width={200}
                        height={200}
                        className="settings-qr-img"
                      />
                    </div>
                  ) : null}

                  <div className="settings-qr-details">
                    <p className="settings-step-text">{t('settings.twoFactor.step1')}</p>
                    <div className="settings-secret-row">
                      <code data-testid="totp-secret-value" className="settings-secret-code">
                        {totpSetup.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopySecret()}
                        className="case-secondary-button case-secondary-button--compact"
                      >
                        {copiedSecret ? t('common.copied') : t('common.copy')}
                      </button>
                    </div>
                    <p className="settings-step-text">{t('settings.twoFactor.step2')}</p>
                  </div>
                </div>

                <div className="settings-inline-field">
                  <FormField
                    testID="totp-enable-code-input"
                    label={t('settings.twoFactor.enableCodeLabel')}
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
                    {isTotpBusy
                      ? t('settings.twoFactor.enabling')
                      : t('settings.twoFactor.enableButton')}
                  </button>
                  <button
                    type="button"
                    disabled={isTotpBusy}
                    onClick={() => {
                      setTotpSetup(null);
                      setTotpQrDataUrl(null);
                      setTotpCode('');
                      setTotpErrorState(null);
                    }}
                    className="case-secondary-button"
                  >
                    {t('common.cancel')}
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
                  {isTotpBusy
                    ? t('settings.twoFactor.preparing')
                    : t('settings.twoFactor.setupButton')}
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
                  label={t('settings.twoFactor.disableCodeLabel')}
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
                  {isTotpBusy
                    ? t('settings.twoFactor.disabling')
                    : t('settings.twoFactor.disableButton')}
                </button>
                <button
                  type="button"
                  disabled={isTotpBusy}
                  onClick={() => {
                    setShowDisableForm(false);
                    setTotpDisableCode('');
                    setTotpErrorState(null);
                  }}
                  className="case-secondary-button"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          ) : (
            <div className="settings-form-stack">
              {passkeys.length > 0 ? (
                <p className="settings-muted-note">{t('settings.twoFactor.passkeysLockNote')}</p>
              ) : null}
              <div className="settings-button-row">
                <button
                  type="button"
                  data-testid="totp-open-disable-button"
                  disabled={passkeys.length > 0}
                  onClick={() => {
                    setTotpErrorState(null);
                    setTotpStatusKey(null);
                    setShowDisableForm(true);
                  }}
                  className="case-secondary-button"
                >
                  {t('settings.twoFactor.disableButton')}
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
                {t('settings.passkeys.heading')}
              </h2>
              <p className="settings-card-description">{t('settings.passkeys.description')}</p>
            </div>
            {totpEnabled && webAuthnAvailable && !showPasskeyForm ? (
              <button
                type="button"
                data-testid="passkey-open-form-button"
                onClick={() => {
                  setPasskeyErrorState(null);
                  setPasskeyStatusState(null);
                  setShowPasskeyForm(true);
                }}
                className="case-secondary-button case-secondary-button--compact"
              >
                {t('settings.passkeys.addButton')}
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
            <p className="settings-muted-note">{t('settings.passkeys.unsupported')}</p>
          ) : !totpEnabled ? (
            <p data-testid="passkey-requires-2fa-note" className="settings-muted-note">
              {t('settings.passkeys.requires2fa')}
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
                  label={t('settings.passkeys.nameLabel')}
                  placeholder={t('settings.passkeys.namePlaceholder')}
                  value={passkeyName}
                  onChangeText={setPasskeyName}
                />
                <FormField
                  testID="passkey-password-input"
                  label={t('settings.passkeys.passwordLabel')}
                  placeholder={t('auth.passwordPlaceholder')}
                  secureTextEntry
                  autoComplete="current-password"
                  value={passkeyPassword}
                  onChangeText={setPasskeyPassword}
                />
                <FormField
                  testID="passkey-totp-input"
                  label={t('settings.passkeys.totpLabel')}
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
                  {isPasskeyBusy
                    ? t('settings.passkeys.registering')
                    : t('settings.passkeys.registerButton')}
                </button>
                <button
                  type="button"
                  disabled={isPasskeyBusy}
                  onClick={() => {
                    setShowPasskeyForm(false);
                    setPasskeyName('');
                    setPasskeyPassword('');
                    setPasskeyTotpCode('');
                    setPasskeyErrorState(null);
                  }}
                  className="case-secondary-button"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          ) : null}

          {isLoadingData ? (
            <div className="settings-loading-row" role="status">
              <div className="spinner" />
              <span>{t('settings.passkeys.loading')}</span>
            </div>
          ) : passkeys.length === 0 ? (
            <p data-testid="passkeys-empty-state" className="settings-muted-note">
              {t('settings.passkeys.empty')}
            </p>
          ) : (
            <ul data-testid="passkeys-list" className="settings-item-list">
              {passkeys.map((item) => (
                <li key={item.uuid} className="settings-item-row">
                  <div className="settings-item-info">
                    <span className="settings-item-title">{item.name}</span>
                    <span className="settings-item-meta">
                      {t('settings.passkeys.meta', {
                        created: formatDateTime(item.created_at, language, unknownDate),
                        lastUsed: formatDateTime(item.last_used, language, neverUsed),
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid={`delete-passkey-${item.uuid}`}
                    disabled={deletingPasskeyId === item.uuid}
                    onClick={() => setPasskeyPendingDelete(item)}
                    className="case-secondary-button case-secondary-button--compact"
                  >
                    {t('common.delete')}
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
                {t('settings.sessions.heading')}
              </h2>
              <p className="settings-card-description">{t('settings.sessions.description')}</p>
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
              <span>{t('settings.sessions.loading')}</span>
            </div>
          ) : sessions.length === 0 ? (
            <p className="settings-muted-note">{t('settings.sessions.empty')}</p>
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
                        {summarizeUserAgent(session.user_agent, language)}
                      </span>
                      {session.current ? (
                        <span className="settings-status-badge settings-status-badge--active">
                          {t('settings.sessions.currentBadge')}
                        </span>
                      ) : null}
                      <span className="settings-method-pill">
                        {session.login_method === 'PASSKEY'
                          ? t('settings.sessions.methodPasskey')
                          : t('settings.sessions.methodPassword')}
                      </span>
                    </div>
                    <span className="settings-item-meta">
                      {t('settings.sessions.meta', {
                        created: formatDateTime(session.created_at, language, unknownDate),
                        expires: formatDateTime(session.expires_at, language, unknownDate),
                      })}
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
                      {revokingSessionId === session.uuid
                        ? t('settings.sessions.revoking')
                        : t('settings.sessions.revokeButton')}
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
              {t('settings.passkeys.deleteModalTitle')}
            </h2>
            <p className="modal-helper">
              {t('settings.passkeys.deleteModalBody', { name: passkeyPendingDelete.name })}
            </p>
            <div className="case-modal-actions">
              <button
                type="button"
                data-testid="cancel-delete-passkey-button"
                disabled={Boolean(deletingPasskeyId)}
                onClick={closeDeleteModal}
                className="case-secondary-button"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                data-testid="confirm-delete-passkey-button"
                disabled={Boolean(deletingPasskeyId)}
                onClick={() => void handleConfirmDeletePasskey()}
                className="case-primary-button"
              >
                {deletingPasskeyId ? t('common.deleting') : t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
