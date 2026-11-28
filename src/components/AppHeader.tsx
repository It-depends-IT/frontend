import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import umcgLogo from '../assets/images/umcg-logo.png';
import { useAuth } from '../context/AuthContext';

export type CmsHeaderSection = 'module' | 'accounts';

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
};

// Discriminated union ensures nurse-only and CMS-only props cannot be mixed (spec 13)
export type AppHeaderProps = NurseAppHeaderProps | CmsAppHeaderProps;

// Shared header for logged-in nurse and CMS screens, controlled explicitly by the variant prop
export function AppHeader(props: AppHeaderProps) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isCms = props.variant === 'cms';
  const headerClassName = isCms ? 'app-header app-header--cms' : 'app-header';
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
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  // Build CMS center navigation classes and active flags when in the CMS variant
  const isModuleActive = props.variant === 'cms' && props.activeSection === 'module';
  const isAccountsActive = props.variant === 'cms' && props.activeSection === 'accounts';
  const moduleButtonClassName = isModuleActive
    ? 'app-header-nav-button app-header-nav-button--active'
    : 'app-header-nav-button';
  const accountsButtonClassName = isAccountsActive
    ? 'app-header-nav-button app-header-nav-button--active'
    : 'app-header-nav-button';

  return (
    <header className={headerClassName}>
      <button
        type="button"
        data-testid="header-brand-button"
        onClick={handleBrandClick}
        className="app-header-brand"
      >
        <div className="umcg-logo-frame">
          <img src={umcgLogo} alt="UMCG" className="umcg-logo-img" />
        </div>
        <div className="app-header-brand-names">
          <span className="app-header-title">{props.title}</span>
          <span className="app-header-subtitle">Kraamafdeling Oefenen</span>
        </div>
      </button>

      {props.variant === 'cms' ? (
        <nav className="app-header-center" aria-label="CMS navigatie">
          <button
            type="button"
            data-testid="cms-module-button"
            aria-current={isModuleActive ? 'page' : undefined}
            onClick={props.onModuleClick}
            className={moduleButtonClassName}
          >
            Module
          </button>
          <button
            type="button"
            data-testid="cms-accounts-button"
            aria-current={isAccountsActive ? 'page' : undefined}
            onClick={props.onAccountsClick}
            className={accountsButtonClassName}
          >
            Accounts
          </button>
        </nav>
      ) : null}

      <nav className="app-header-actions" aria-label="Hoofdnavigatie">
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
        <button
          type="button"
          data-testid="settings-button"
          onClick={props.onSettingsClick}
          className="app-header-link"
        >
          Instellingen
        </button>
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
