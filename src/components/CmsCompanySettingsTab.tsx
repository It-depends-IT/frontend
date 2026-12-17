import {
  CmsCompanyBrandingDto,
  CmsCourseReminderSettingDto,
} from '../services/cmsCompaniesService';
import { formatReminderSendHour } from '../utils/cmsCompanies';

type CmsCompanySettingsTabProps = {
  companyName: string;
  canReadBranding: boolean;
  branding: CmsCompanyBrandingDto | null;
  brandingLoading: boolean;
  brandingError: string | null;
  onRetryBranding: () => void;
  canReadReminders: boolean;
  reminderSetting: CmsCourseReminderSettingDto | null;
  remindersLoading: boolean;
  remindersError: string | null;
  onRetryReminders: () => void;
};

// Company View Huisstijl & herinneringen tab rendering up to two independent read-only cards (spec 27)
export function CmsCompanySettingsTab({
  companyName,
  canReadBranding,
  branding,
  brandingLoading,
  brandingError,
  onRetryBranding,
  canReadReminders,
  reminderSetting,
  remindersLoading,
  remindersError,
  onRetryReminders,
}: CmsCompanySettingsTabProps) {
  const logoUrl = branding?.logo_asset?.url?.trim() ?? '';

  return (
    <div className="cms-branding-grid">
      {canReadBranding ? (
        <article className="cms-settings-card" data-testid="company-branding-card">
          <h2 className="cms-entity-card-title">Huisstijl</h2>

          {brandingLoading ? (
            <div className="cms-section-loading" role="status">
              <div className="spinner" />
              <span>Huisstijl laden</span>
            </div>
          ) : brandingError ? (
            <div className="modules-error" role="alert" data-testid="company-branding-error">
              <p>{brandingError}</p>
              <button
                type="button"
                data-testid="company-branding-retry-button"
                className="modules-action-button modules-action-button--primary"
                onClick={onRetryBranding}
              >
                Opnieuw proberen
              </button>
            </div>
          ) : !branding ? (
            <p className="cms-entity-card-meta-muted">
              Er is nog geen eigen huisstijl ingesteld voor deze organisatie.
            </p>
          ) : (
            <dl className="cms-settings-dl">
              <div className="cms-settings-row">
                <dt>Logo</dt>
                <dd>
                  {logoUrl ? (
                    <span className="cms-branding-logo-frame">
                      <img
                        src={logoUrl}
                        alt={`Logo van ${companyName}`}
                        className="cms-branding-logo-img"
                      />
                    </span>
                  ) : branding.logo_asset_uuid ? (
                    'Logo gekoppeld'
                  ) : (
                    'Geen logo ingesteld'
                  )}
                </dd>
              </div>
              <div className="cms-settings-row">
                <dt>Primaire kleur</dt>
                <dd className="cms-branding-swatch-value">
                  <span
                    className="cms-branding-swatch"
                    style={{ backgroundColor: branding.primary_color }}
                    aria-hidden="true"
                  />
                  <code>{branding.primary_color}</code>
                </dd>
              </div>
              <div className="cms-settings-row">
                <dt>Secundaire kleur</dt>
                <dd className="cms-branding-swatch-value">
                  <span
                    className="cms-branding-swatch"
                    style={{ backgroundColor: branding.secondary_color }}
                    aria-hidden="true"
                  />
                  <code>{branding.secondary_color}</code>
                </dd>
              </div>
            </dl>
          )}
        </article>
      ) : null}

      {canReadReminders ? (
        <article className="cms-settings-card" data-testid="company-reminders-card">
          <h2 className="cms-entity-card-title">Herinneringen</h2>

          {remindersLoading ? (
            <div className="cms-section-loading" role="status">
              <div className="spinner" />
              <span>Herinneringen laden</span>
            </div>
          ) : remindersError ? (
            <div className="modules-error" role="alert" data-testid="company-reminders-error">
              <p>{remindersError}</p>
              <button
                type="button"
                data-testid="company-reminders-retry-button"
                className="modules-action-button modules-action-button--primary"
                onClick={onRetryReminders}
              >
                Opnieuw proberen
              </button>
            </div>
          ) : !reminderSetting ? (
            <p className="cms-entity-card-meta-muted">
              Er zijn nog geen herinneringsinstellingen ingesteld voor deze organisatie.
            </p>
          ) : (
            <dl className="cms-settings-dl">
              <div className="cms-settings-row">
                <dt>Status</dt>
                <dd>
                  <span
                    className={
                      reminderSetting.enabled
                        ? 'cms-account-status cms-account-status--active'
                        : 'cms-entity-card-meta-muted'
                    }
                  >
                    {reminderSetting.enabled ? 'Ingeschakeld' : 'Uitgeschakeld'}
                  </span>
                </dd>
              </div>
              <div className="cms-settings-row">
                <dt>Verzendtijd</dt>
                <dd>{formatReminderSendHour(reminderSetting.send_hour)}</dd>
              </div>
              <div className="cms-settings-row">
                <dt>Na inactiviteit</dt>
                <dd>{`${reminderSetting.inactivity_days} dagen`}</dd>
              </div>
              <div className="cms-settings-row">
                <dt>Herhalen elke</dt>
                <dd>{`${reminderSetting.interval_days} dagen`}</dd>
              </div>
              <div className="cms-settings-row">
                <dt>Maximaal aantal herinneringen</dt>
                <dd>{reminderSetting.max_reminders}</dd>
              </div>
            </dl>
          )}
        </article>
      ) : null}
    </div>
  );
}
