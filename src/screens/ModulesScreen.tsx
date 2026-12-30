import { LearnerModulePicker } from '../components/LearnerModulePicker';
import { useTranslation } from '../context/PreferencesContext';

export function ModulesScreen() {
  const { t } = useTranslation();

  return (
    <LearnerModulePicker
      headerTitle={t('modules.cases.headerTitle')}
      heading={t('modules.cases.heading')}
      subtitle={t('modules.cases.subtitle')}
      actionLabel={t('modules.cases.action')}
      getModulePath={(moduleId) => `/modules/${moduleId}`}
      testIdPrefix="modules"
      actionTestIdPrefix="module-button"
    />
  );
}
