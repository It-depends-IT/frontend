import { ReactNode } from 'react';

import {
  CmsCompanyBrandingDto,
  CmsCourseReminderSettingDto,
} from '../services/cmsCompaniesService';
import { formatReminderSendHour, isSafeImageUrl } from '../utils/cmsCompanies';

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

type SettingsCardProps = {
  title: string;
  cardTestId: string;
  loadingLabel: string;
  errorTestId: string;
  retryTestId: string;
  emptyMessage: string;
  isLoading: boolean;
  error: string | null;
  hasData: boolean;
  onRetry: () => void;
  children: ReactNode;
};

// Shared read-only card wrapper handling loading, error retry, and empty state consistently
function SettingsCard({
  title,
  cardTestId,
  loadingLabel,
  errorTestId,
  retryTestId,
  emptyMessage,
  isLoading,
  error,
  hasData,
  onRetry,
  children,
}: SettingsCardProps) {
  return (
    <article className="cms-settings-card" data-testid={cardTestId}>
      <h2 className="cms-entity-card-title">{title}</h2>

      {isLoading ? (
        <div className="cms-section-loading" role="status">
          <div className="spinner" />
          <span>{loadingLabel}</span>
        </div>
      ) : error ? (
        <div className="modules-error" role="alert" data-testid={errorTestId}>
          <p>{error}</p>
          <button
            type="button"
            data-testid={retryTestId}
            className="modules-action-button modules-action-button--primary"
            onClick={onRetry}
          >
            Opnieuw proberen
          </button>
        </div>
      ) : !hasData ? (
        <p className="cms-entity-card-meta-muted">{emptyMessage}</p>
      ) : (
        children
      )}
    </article>
  );
}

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
  const rawLogoUrl = branding?.logo_asset?.url?.trim() ?? '';
  const safeLogoUrl = isSafeImageUrl(rawLogoUrl) ? rawLogoUrl : '';

  return (
    <div className="cms-branding-grid">
      {canReadBranding ? (
        <SettingsCard
          title="Huisstijl"
          cardTestId="company-branding-card"
          loadingLabel="Huisstijl laden"
          errorTestId="company-branding-error"
          retryTestId="company-branding-retry-button"
          emptyMessage="Er is nog geen eigen huisstijl ingesteld voor deze organisatie."
          isLoading={brandingLoading}
          error={brandingError}
          hasData={Boolean(branding)}
          onRetry={onRetryBranding}
        >
          {branding ? (
            <dl className="cms-settings-dl">
              <div className="cms-settings-row">
                <dt>Logo</dt>
                <dd>
                  {safeLogoUrl ? (
                    <span className="cms-branding-logo-frame">
                      <img
                        src={safeLogoUrl}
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
          ) : null}
        </SettingsCard>
      ) : null}

      {canReadReminders ? (
        <SettingsCard
          title="Herinneringen"
          cardTestId="company-reminders-card"
          loadingLabel="Herinneringen laden"
          errorTestId="company-reminders-error"
          retryTestId="company-reminders-retry-button"
          emptyMessage="Er zijn nog geen herinneringsinstellingen ingesteld voor deze organisatie."
          isLoading={remindersLoading}
          error={remindersError}
          hasData={Boolean(reminderSetting)}
          onRetry={onRetryReminders}
        >
          {reminderSetting ? (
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
          ) : null}
        </SettingsCard>
      ) : null}
    </div>
  );
}
