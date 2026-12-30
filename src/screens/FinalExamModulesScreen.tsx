import { LearnerModulePicker } from '../components/LearnerModulePicker';
import { useTranslation } from '../context/PreferencesContext';

export function FinalExamModulesScreen() {
  const { t } = useTranslation();

  return (
    <LearnerModulePicker
      headerTitle={t('modules.exam.headerTitle')}
      heading={t('modules.exam.heading')}
      subtitle={t('modules.exam.subtitle')}
      actionLabel={t('modules.exam.action')}
      getModulePath={(moduleId) => `/modules/${moduleId}/eindtoets`}
      testIdPrefix="exam-modules"
      actionTestIdPrefix="exam-module-button"
    />
  );
}
