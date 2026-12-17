import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import umcgLogo from '../assets/images/umcg-logo.png';
import { useAuth } from '../context/AuthContext';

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

// Discriminated union ensures nurse-only and CMS-only props cannot be mixed (spec 13)
export type AppHeaderProps = NurseAppHeaderProps | CmsAppHeaderProps;

type CmsNavProps = {
  activeSection?: CmsHeaderSection;
  onModuleClick?: () => void;
  onAccountsClick?: () => void;
  onCompaniesClick?: () => void;
  companiesLabel?: string;
};

// Render CMS center navigation buttons in fixed order: Modules, Accounts, and optional Organisaties (spec 13, 26)
function CmsCenterNav({
  activeSection,
  onModuleClick,
  onAccountsClick,
  onCompaniesClick,
  companiesLabel = 'Organisaties',
}: CmsNavProps) {
  const isModuleActive = activeSection === 'module';
  const isAccountsActive = activeSection === 'accounts';
  const isCompaniesActive = activeSection === 'companies';

  return (
    <nav className="app-header-center" aria-label="CMS navigatie">
      <button
        type="button"
        data-testid="cms-module-button"
        aria-current={isModuleActive ? 'page' : undefined}
        onClick={onModuleClick}
        className={
          isModuleActive ? 'app-header-nav-button app-header-nav-button--active' : 'app-header-nav-button'
        }
      >
        Modules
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
        Accounts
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

// Shared header for logged-in nurse and CMS screens, controlled explicitly by the variant prop
export function AppHeader(props: AppHeaderProps) {
  const { signOut } = useAuth();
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
  const actionsNavLabel = isCms ? 'Gebruikersacties' : 'Hoofdnavigatie';
  const logoutLabel = isSigningOut ? 'Uitloggen...' : 'Uitloggen';

  // Run custom logo handler when given; otherwise default nurse brand clicks to /menu (spec 13)
  function handleBrandClick() {
    if (props.onLogoClick) {
      props.onLogoClick();
      return;
    }

    if (props.variant === 'nurse') {
      navigate('/menu');
    }
  }

  // Sign out immediately without a confirmation popup and lock the button while pending (spec 13)
  async function handleLogout() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    try {
      await signOut();
    } catch {
      // AuthContext handles session cleanup; avoid an unhandled promise rejection if signOut throws
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className={headerClassName}>
      <button
        type="button"
        data-testid="header-brand-button"
        aria-label={`${props.title}, Kraamafdeling Oefenen`}
        onClick={handleBrandClick}
        className="app-header-brand"
      >
        <span className="umcg-logo-frame">
          <img src={umcgLogo} alt="UMCG" className="umcg-logo-img" />
        </span>
        <span className="app-header-brand-names">
          <span className="app-header-title">{props.title}</span>
          <span className="app-header-subtitle">Kraamafdeling Oefenen</span>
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
            Help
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
            Instellingen
          </button>

          {isSettingsOpen ? (
            <div
              data-testid="settings-dropdown"
              role="menu"
              aria-label="Instellingen"
              className="settings-dropdown"
            >
              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">Lettermodus</p>
                <div className="settings-dropdown-option settings-dropdown-option--selected">
                  <span>Standaard</span>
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
                </div>
                <div className="settings-dropdown-option">
                  <span>Extra goed leesbaar</span>
                </div>
              </div>

              <div className="settings-dropdown-divider" role="separator" />

              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">Kleurmodus</p>
                <div className="settings-dropdown-mode-row">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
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
                  <span className="settings-dropdown-switch" aria-hidden="true">
                    <span className="settings-dropdown-switch-knob" />
                  </span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                  <span className="settings-dropdown-mode-label">Lichte modus</span>
                </div>
              </div>

              <div className="settings-dropdown-divider" role="separator" />

              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">Taal</p>
                <div className="settings-dropdown-option settings-dropdown-option--selected">
                  <span>Nederlands</span>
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
                </div>
                <div className="settings-dropdown-option">
                  <span>English</span>
                </div>
              </div>

              <div className="settings-dropdown-divider" role="separator" />

              <div className="settings-dropdown-section">
                <p className="settings-dropdown-label">Account</p>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="settings-security-option"
                  onClick={handleOpenAccountSecurity}
                  className="settings-dropdown-item"
                >
                  <span className="settings-dropdown-item-title">Account &amp; beveiliging</span>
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
