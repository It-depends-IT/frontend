import { useState } from 'react';

import babyIllustration from '../assets/images/baby-illustration.png';
import motherIllustration from '../assets/images/mother-illustration.png';
import umcgLogo from '../assets/images/umcg-logo.png';
import { useAuth } from '../context/AuthContext';

type Props = {
  email: string;
  displayName?: string;
};

export function HomeScreen({ email, displayName }: Props) {
  const { signOut } = useAuth();
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const greetingName = displayName && displayName.trim() !== '' ? displayName.trim() : email;

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="menu-page">
      <header className="menu-header">
        <div className="menu-brand-group">
          <div className="umcg-logo-frame">
            <img src={umcgLogo} alt="UMCG" className="umcg-logo-img" />
          </div>
          <div className="menu-brand-names">
            <p className="menu-brand-title">Kraamafdeling Oefenen</p>
            <p className="menu-brand-subtitle">Menu</p>
          </div>
        </div>

        <nav className="menu-header-actions" aria-label="Hoofdnavigatie">
          <button
            type="button"
            data-testid="help-button"
            onClick={() => setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.')}
            className="menu-header-link"
          >
            Help
          </button>
          <button
            type="button"
            data-testid="settings-button"
            onClick={() => setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.')}
            className="menu-header-link"
          >
            Instellingen
          </button>
          <button
            type="button"
            data-testid="logout-button"
            disabled={isSigningOut}
            onClick={() => void handleLogout()}
            className="menu-header-link"
          >
            {isSigningOut ? 'Uitloggen...' : 'Uitloggen'}
          </button>
        </nav>
      </header>

      <main className="menu-main">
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
