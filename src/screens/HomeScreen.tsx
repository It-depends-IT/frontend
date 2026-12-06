import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import babyIllustration from '../assets/images/baby-illustration.png';
import motherIllustration from '../assets/images/mother-illustration.png';
import { AppHeader } from '../components/AppHeader';

type Props = {
  email: string;
  displayName?: string;
  canAccessCms?: boolean;
};

export function HomeScreen({ email, displayName, canAccessCms = false }: Props) {
  const navigate = useNavigate();
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const greetingName = displayName && displayName.trim() !== '' ? displayName.trim() : email;

  // Show placeholder notice until the Help screen is built in a later sprint
  function handleHelpClick() {
    setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.');
  }

  // Show placeholder notice until the Reading Settings screen is built in a later sprint
  function handleSettingsClick() {
    setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.');
  }

  return (
    <div className="menu-page">
      <AppHeader
        variant="nurse"
        title="Menu"
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main className="menu-main">
        {canAccessCms ? (
          <button
            type="button"
            data-testid="back-to-cms-button"
            onClick={() => navigate('/cms')}
            className="menu-back-button"
          >
            ← Terug naar CMS
          </button>
        ) : null}

        <h1 data-testid="welcome-text" className="menu-greeting">
          Welkom terug {greetingName}!
        </h1>

        {infoMessage ? (
          <div data-testid="menu-info" role="status" className="alert-info">
            {infoMessage}
          </div>
        ) : null}

        <div className="menu-card">
          <button
            type="button"
            data-testid="menu-cases-button"
            onClick={() => setInfoMessage('Oefenen met een casus wordt in een volgende sprint toegevoegd.')}
            className="menu-option menu-option--primary"
          >
            Oefenen met een casus
          </button>

          <button
            type="button"
            data-testid="menu-theory-button"
            onClick={() => setInfoMessage('Theorie bekijken wordt in een volgende sprint toegevoegd.')}
            className="menu-option menu-option--secondary"
          >
            Theorie bekijken
          </button>

          <button
            type="button"
            data-testid="menu-exam-button"
            onClick={() => setInfoMessage('Eindtoets wordt in een volgende sprint toegevoegd.')}
            className="menu-option menu-option--secondary"
          >
            Eindtoets
          </button>
        </div>

        <div className="menu-illustrations" aria-hidden="true">
          <img src={motherIllustration} alt="" className="menu-mother-img" />
          <img src={babyIllustration} alt="" className="menu-baby-img" />
        </div>
      </main>
    </div>
  );
}
