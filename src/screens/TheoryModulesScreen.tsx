import { LearnerModulePicker } from '../components/LearnerModulePicker';
import { useTranslation } from '../context/PreferencesContext';

export function TheoryModulesScreen() {
  const { t } = useTranslation();

  return (
    <LearnerModulePicker
      headerTitle={t('modules.theory.headerTitle')}
      heading={t('modules.theory.heading')}
      subtitle={t('modules.theory.subtitle')}
      actionLabel={t('modules.theory.action')}
      getModulePath={(moduleId) => `/modules/${moduleId}/theories`}
    />
  );
}
