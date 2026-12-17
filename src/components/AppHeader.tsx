import { useState } from 'react';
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
