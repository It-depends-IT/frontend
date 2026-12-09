import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppHeader, CmsHeaderSection } from '../components/AppHeader';
import { AuthUser } from '../services/authService';

type Props = {
  user: AuthUser;
  displayName?: string;
  section?: CmsHeaderSection;
};

function getRoleLabel(user: AuthUser): string {
  if (user.general_admin) {
    return 'Algemeen beheerder';
  }
  if (user.company_admin) {
    return 'Organisatiebeheerder';
  }
  return 'CMS-beheerder';
}

export function CmsScreen({ user, displayName, section }: Props) {
  const navigate = useNavigate();
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const greetingName = displayName && displayName.trim() !== '' ? displayName.trim() : user.email;
  const pageTitle = section === 'module' ? 'Module' : section === 'accounts' ? 'Accounts' : 'CMS';

  function handleSettingsClick() {
    setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.');
  }

  return (
    <div className="cms-page">
      <AppHeader
        variant="cms"
        title={pageTitle}
        activeSection={section}
        onLogoClick={() => navigate('/cms')}
        onModuleClick={() => navigate('/cms/modules')}
        onAccountsClick={() => navigate('/cms/users')}
        onSettingsClick={handleSettingsClick}
      />

      <main id="main-content" tabIndex={-1} className="cms-main">
        <div className="cms-heading">
          <span data-testid="cms-role-badge" className="cms-role-badge">
            {getRoleLabel(user)}
          </span>
          <h1 data-testid="cms-heading" className="cms-title">
            {section === 'module'
              ? 'Modulebeheer'
              : section === 'accounts'
                ? 'Accounts en voortgang'
                : `Welkom ${greetingName}!`}
          </h1>
          <p className="cms-subtitle">
            {section === 'module'
              ? 'Hier worden binnenkort de modules, casussen, theorie en eindtoetsen beheerd.'
              : section === 'accounts'
                ? 'Hier worden binnenkort de accounts, rollen en voortgang van verpleegkundigen beheerd.'
                : 'Je bent ingelogd in de CMS-beheeromgeving.'}
          </p>
        </div>

        {infoMessage ? (
          <div data-testid="cms-info" role="status" className="alert-info cms-alert">
            {infoMessage}
          </div>
        ) : null}

        <section data-testid="cms-placeholder-card" className="cms-card">
          <h2 className="cms-card-heading">CMS-omgeving gekoppeld</h2>
          <p className="cms-body-text">
            Toegang op basis van je beheerdersrol is actief. De volledige CMS-schermen voor het
            dashboard, modulebeheer en accounts worden hier aangesloten zodra ze klaar zijn.
          </p>

          <div className="cms-actions">
            <button
              type="button"
              data-testid="cms-open-modules-button"
              onClick={() => navigate('/cms/modules')}
              className="cms-secondary-button"
            >
              Naar Module
            </button>
            <button
              type="button"
              data-testid="cms-open-accounts-button"
              onClick={() => navigate('/cms/users')}
              className="cms-secondary-button"
            >
              Naar Accounts
            </button>
            <button
              type="button"
              data-testid="cms-preview-nurse-button"
              onClick={() => navigate('/menu')}
              className="cms-primary-button"
            >
              Oefenomgeving bekijken
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
