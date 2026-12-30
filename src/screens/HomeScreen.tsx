import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import babyIllustration from '../assets/images/baby-illustration.png';
import motherIllustration from '../assets/images/mother-illustration.png';
import { AppHeader } from '../components/AppHeader';
import { useTranslation } from '../context/PreferencesContext';

type Props = {
  email: string;
  displayName?: string;
  canAccessCms?: boolean;
};

export function HomeScreen({ email, displayName, canAccessCms = false }: Props) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [showHelpInfo, setShowHelpInfo] = useState(false);

  const greetingName = displayName && displayName.trim() !== '' ? displayName.trim() : email;

  function handleHelpClick() {
    setShowHelpInfo(true);
  }

  function handleSettingsClick() {
    navigate('/instellingen');
  }

  return (
    <div className="menu-page">
      <AppHeader
        variant="nurse"
        title={t('menu.title')}
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main id="main-content" tabIndex={-1} className="menu-main">
        {canAccessCms ? (
          <button
            type="button"
            data-testid="back-to-cms-button"
            onClick={() => navigate('/cms')}
            className="menu-back-button"
          >
            {t('menu.backToCms')}
          </button>
        ) : null}

        <h1 data-testid="welcome-text" className="menu-greeting">
          {t('menu.greeting', { name: greetingName })}
        </h1>

        {showHelpInfo ? (
          <div data-testid="menu-info" role="status" className="alert-info">
            {t('help.comingSoon')}
          </div>
        ) : null}

        <div className="menu-card">
          <button
            type="button"
            data-testid="menu-cases-button"
            onClick={() => navigate('/modules')}
            className="menu-option menu-option--primary"
          >
            {t('menu.casesButton')}
          </button>

          <button
            type="button"
            data-testid="menu-theory-button"
            onClick={() => navigate('/theorie')}
            className="menu-option menu-option--secondary"
          >
            {t('menu.theoryButton')}
          </button>

          <button
            type="button"
            data-testid="menu-exam-button"
            onClick={() => navigate('/eindtoets')}
            className="menu-option menu-option--secondary"
          >
            {t('menu.examButton')}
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
