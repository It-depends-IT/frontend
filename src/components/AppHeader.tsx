import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import umcgLogo from '../assets/images/umcg-logo.png';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { AppLanguage, TranslationKey } from '../i18n/translations';
import { ColorMode, LetterMode } from '../utils/preferencesStorage';

const LETTER_MODE_OPTIONS: Array<{
  mode: LetterMode;
  labelKey: TranslationKey;
  testId: string;
}> = [
  { mode: 'standard', labelKey: 'header.letterModeStandard', testId: 'settings-letter-standard' },
  { mode: 'readable', labelKey: 'header.letterModeReadable', testId: 'settings-letter-readable' },
];

const COLOR_MODE_OPTIONS: Array<{
  mode: ColorMode;
  labelKey: TranslationKey;
  testId: string;
}> = [
  { mode: 'light', labelKey: 'header.colorModeLight', testId: 'settings-color-light' },
  { mode: 'dark', labelKey: 'header.colorModeDark', testId: 'settings-color-dark' },
  {
    mode: 'high-contrast',
    labelKey: 'header.colorModeHighContrast',
    testId: 'settings-color-high-contrast',
  },
];

const LANGUAGE_OPTIONS: Array<{
  language: AppLanguage;
  labelKey: TranslationKey;
  testId: string;
}> = [
  { language: 'nl', labelKey: 'header.languageDutch', testId: 'settings-language-nl' },
  { language: 'en', labelKey: 'header.languageEnglish', testId: 'settings-language-en' },
];

function CheckIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="settings-dropdown-check"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ColorModeIcon({ mode }: { mode: ColorMode }) {
  if (mode === 'light') {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="settings-dropdown-option-icon"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    );
  }

  if (mode === 'dark') {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="settings-dropdown-option-icon"
        aria-hidden="true"
      >
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    );
  }

  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="settings-dropdown-option-icon"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export type CmsHeaderSection = 'module' | 'accounts' | 'companies';

type BaseAppHeaderProps = {
  title: string;
  onLogoClick?: () => void;
  onSettingsClick?: () => void;
};

type NurseAppHeaderProps = BaseAppHeaderProps & {
  variant: 'nurse';
  onHelpClick?: () => void;
};

type CmsAppHeaderProps = BaseAppHeaderProps & {
  variant: 'cms';
  activeSection?: CmsHeaderSection;
  onModuleClick?: () => void;
  onAccountsClick?: () => void;
  onCompaniesClick?: () => void;
  companiesLabel?: string;
};

export type AppHeaderProps = NurseAppHeaderProps | CmsAppHeaderProps;

type CmsNavProps = {
  activeSection?: CmsHeaderSection;
  onModuleClick?: () => void;
  onAccountsClick?: () => void;
  onCompaniesClick?: () => void;
  companiesLabel?: string;
};

function CmsCenterNav({
  activeSection,
  onModuleClick,
  onAccountsClick,
  onCompaniesClick,
  companiesLabel = 'Organisaties',
}: CmsNavProps) {
  const { t } = usePreferences();
  const isModuleActive = activeSection === 'module';
  const isAccountsActive = activeSection === 'accounts';
  const isCompaniesActive = activeSection === 'companies';

  return (
    <nav className="app-header-center" aria-label={t('header.cmsNavLabel')}>
      <button
        type="button"
        data-testid="cms-module-button"
        aria-current={isModuleActive ? 'page' : undefined}
        onClick={onModuleClick}
        className={
          isModuleActive ? 'app-header-nav-button app-header-nav-button--active' : 'app-header-nav-button'
        }
      >
        {t('header.cmsModules')}
      </button>
      <button
        type="button"
        data-testid="cms-accounts-button"
        aria-current={isAccountsActive ? 'page' : undefined}
        onClick={onAccountsClick}
        className={
          isAccountsActive ? 'app-header-nav-button app-header-nav-button--active' : 'app-header-nav-button'
        }
      >
        {t('header.cmsAccounts')}
      </button>
      {onCompaniesClick ? (
        <button
          type="button"
          data-testid="cms-companies-button"
          aria-current={isCompaniesActive ? 'page' : undefined}
          onClick={onCompaniesClick}
          className={
            isCompaniesActive
              ? 'app-header-nav-button app-header-nav-button--active'
              : 'app-header-nav-button'
          }
        >
          {companiesLabel}
        </button>
      ) : null}
    </nav>
  );
}

export function AppHeader(props: AppHeaderProps) {
  const { signOut } = useAuth();
  const { letterMode, setLetterMode, colorMode, setColorMode, language, setLanguage, t } =
    usePreferences();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const settingsWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isSettingsOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        settingsWrapRef.current &&
        event.target instanceof Node &&
        !settingsWrapRef.current.contains(event.target)
      ) {
        setIsSettingsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsSettingsOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSettingsOpen]);

  function handleOpenAccountSecurity() {
    setIsSettingsOpen(false);
    if (props.onSettingsClick) {
      props.onSettingsClick();
      return;
    }
    navigate('/instellingen');
  }

  const isCms = props.variant === 'cms';
  const headerClassName = isCms ? 'app-header app-header--cms' : 'app-header';
  const actionsNavLabel = isCms ? t('header.userActionsNavLabel') : t('header.mainNavLabel');
  const logoutLabel = isSigningOut ? t('header.loggingOut') : t('header.logout');
  const subtitle = t('brand.subtitle');

  function handleBrandClick() {
    if (props.onLogoClick) {
      props.onLogoClick();
      return;
    }

    if (props.variant === 'nurse') {
      navigate('/menu');
    }
  }

  async function handleLogout() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    try {
      await signOut();
    } catch {
      setIsSigningOut(false);
      return;
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className={headerClassName}>
      <button
        type="button"
        data-testid="header-brand-button"
        aria-label={t('header.brandAriaLabel', { title: props.title, subtitle })}
        onClick={handleBrandClick}
        className="app-header-brand"
      >
        <span className="umcg-logo-frame">
          <img src={umcgLogo} alt="UMCG" className="umcg-logo-img" />
        </span>
        <span className="app-header-brand-names">
          <span className="app-header-title">{props.title}</span>
          <span className="app-header-subtitle">{subtitle}</span>
        </span>
      </button>

      {props.variant === 'cms' ? (
        <CmsCenterNav
          activeSection={props.activeSection}
          onModuleClick={props.onModuleClick}
          onAccountsClick={props.onAccountsClick}
          onCompaniesClick={props.onCompaniesClick}
          companiesLabel={props.companiesLabel}
        />
      ) : null}

      <nav className="app-header-actions" aria-label={actionsNavLabel}>
        {props.variant === 'nurse' ? (
          <button
            type="button"
            data-testid="help-button"
            onClick={props.onHelpClick}
            className="app-header-link"
          >
            {t('header.help')}
          </button>
        ) : null}
        <div ref={settingsWrapRef} className="app-header-settings-wrap">
          <button
            type="button"
            data-testid="settings-button"
            aria-haspopup="menu"
            aria-expanded={isSettingsOpen}
            onClick={() => setIsSettingsOpen((prev) => !prev)}
            className="app-header-link"
          >
            {t('header.settings')}
          </button>

          {isSettingsOpen ? (
            <div
              data-testid="settings-dropdown"
              role="menu"
              aria-label={t('header.settings')}
              className="settings-dropdown"
            >
              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">{t('header.letterMode')}</p>
                {LETTER_MODE_OPTIONS.map((option) => {
                  const isSelected = letterMode === option.mode;
                  return (
                    <button
                      key={option.mode}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      data-testid={option.testId}
                      onClick={() => setLetterMode(option.mode)}
                      className={
                        isSelected
                          ? 'settings-dropdown-option settings-dropdown-option--selected'
                          : 'settings-dropdown-option'
                      }
                    >
                      <span>{t(option.labelKey)}</span>
                      {isSelected ? <CheckIcon /> : null}
                    </button>
                  );
                })}
              </div>

              <div className="settings-dropdown-divider" role="separator" />

              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">{t('header.colorMode')}</p>
                {COLOR_MODE_OPTIONS.map((option) => {
                  const isSelected = colorMode === option.mode;
                  return (
                    <button
                      key={option.mode}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      data-testid={option.testId}
                      onClick={() => setColorMode(option.mode)}
                      className={
                        isSelected
                          ? 'settings-dropdown-option settings-dropdown-option--selected'
                          : 'settings-dropdown-option'
                      }
                    >
                      <span className="settings-dropdown-option-main">
                        <ColorModeIcon mode={option.mode} />
                        <span>{t(option.labelKey)}</span>
                      </span>
                      {isSelected ? <CheckIcon /> : null}
                    </button>
                  );
                })}
              </div>

              <div className="settings-dropdown-divider" role="separator" />

              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">{t('header.language')}</p>
                {LANGUAGE_OPTIONS.map((option) => {
                  const isSelected = language === option.language;
                  return (
                    <button
                      key={option.language}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      data-testid={option.testId}
                      onClick={() => setLanguage(option.language)}
                      className={
                        isSelected
                          ? 'settings-dropdown-option settings-dropdown-option--selected'
                          : 'settings-dropdown-option'
                      }
                    >
                      <span>{t(option.labelKey)}</span>
                      {isSelected ? <CheckIcon /> : null}
                    </button>
                  );
                })}
              </div>

              <div className="settings-dropdown-divider" role="separator" />

              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">{t('header.account')}</p>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="settings-security-option"
                  onClick={handleOpenAccountSecurity}
                  className="settings-dropdown-item"
                >
                  <span className="settings-dropdown-item-title">
                    {t('header.accountSecurity')}
                  </span>
                  <span className="settings-dropdown-chevron" aria-hidden="true">
                    ›
                  </span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          data-testid="logout-button"
          disabled={isSigningOut}
          onClick={() => void handleLogout()}
          className="app-header-link app-header-link--logout"
        >
          {logoutLabel}
        </button>
      </nav>
    </header>
  );
}
