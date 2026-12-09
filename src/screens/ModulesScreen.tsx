import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import babyIllustration from '../assets/images/baby-illustration.png';
import motherIllustration from '../assets/images/mother-illustration.png';
import { AppHeader } from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import { CourseModule, listModules, mapCoursesError } from '../services/coursesService';

type DraftModule = {
  id: string;
  title: string;
};

const TARGET_MODULE_COUNT = 8;

const DRAFT_MODULES: DraftModule[] = [
  { id: 'draft-module-3', title: 'Module 3' },
  { id: 'draft-module-4', title: 'Module 4' },
  { id: 'draft-module-5', title: 'Module 5' },
  { id: 'draft-module-6', title: 'Module 6' },
  { id: 'draft-module-7', title: 'Module 7' },
  { id: 'draft-module-8', title: 'Module 8' },
];

export function ModulesScreen() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const fetchModules = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await listModules(token);
      setModules(data);
    } catch (err) {
      setErrorMessage(mapCoursesError(err));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchModules();
  }, [fetchModules]);

  function handleHelpClick() {
    setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.');
  }

  function handleSettingsClick() {
    setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.');
  }

  const draftCount = Math.max(0, TARGET_MODULE_COUNT - modules.length);
  const visibleDrafts = DRAFT_MODULES.slice(0, draftCount);

  return (
    <div className="menu-page">
      <AppHeader
        variant="nurse"
        title="Modules"
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main id="main-content" tabIndex={-1} className="menu-main">
        <button
          type="button"
          data-testid="back-to-menu-button"
          onClick={() => navigate('/menu')}
          className="menu-back-button"
        >
          ← Terug naar menu
        </button>

        <h1 data-testid="modules-heading" className="menu-greeting">
          Kies een module
        </h1>

        {infoMessage ? (
          <div data-testid="modules-info" role="status" className="alert-info">
            {infoMessage}
          </div>
        ) : null}

        <div data-testid="modules-list" className="menu-card">
          {isLoading ? (
            <div data-testid="modules-loading" className="panel-loading" role="status" aria-label="Modules laden">
              <div className="spinner" />
              <span>Modules laden…</span>
            </div>
          ) : errorMessage ? (
            <div data-testid="modules-error" className="panel-state">
              <div role="alert" className="alert-error">
                {errorMessage}
              </div>
              <button
                type="button"
                data-testid="modules-retry-button"
                onClick={() => void fetchModules()}
                className="case-secondary-button"
              >
                Opnieuw proberen
              </button>
            </div>
          ) : modules.length === 0 && visibleDrafts.length === 0 ? (
            <p data-testid="modules-empty" className="panel-empty-text">
              Er zijn nog geen modules beschikbaar voor jouw afdeling.
            </p>
          ) : (
            <>
              {modules.map((moduleItem, index) => (
                <button
                  key={moduleItem.uuid}
                  type="button"
                  data-testid={`module-button-${moduleItem.uuid}`}
                  onClick={() => navigate(`/modules/${moduleItem.uuid}`)}
                  className="menu-option menu-option--secondary menu-option--module"
                >
                  {moduleItem.title?.trim() || `Module ${index + 1}`}
                </button>
              ))}
              {visibleDrafts.map((draft) => (
                <button
                  key={draft.id}
                  type="button"
                  data-testid={`module-button-${draft.id}`}
                  className="menu-option menu-option--secondary menu-option--module"
                >
                  {draft.title}
                </button>
              ))}
            </>
          )}
        </div>

        <div className="menu-illustrations" aria-hidden="true">
          <img src={motherIllustration} alt="" className="menu-mother-img" />
          <img src={babyIllustration} alt="" className="menu-baby-img" />
        </div>
      </main>
    </div>
  );
}
