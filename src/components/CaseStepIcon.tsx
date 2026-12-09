import beslismomentIcon from '../assets/icons/beslismoment.svg';
import casusAfgerondIcon from '../assets/icons/casus-afgerond.svg';
import casusBeeindigdIcon from '../assets/icons/casus-beeindigd.svg';
import introductieIcon from '../assets/icons/introductie.svg';
import meerkeuzevraagIcon from '../assets/icons/meerkeuzevraag.svg';
import situatieIcon from '../assets/icons/situatie.svg';

export type CaseStepIconKind =
  | 'INTRO'
  | 'SITUATION'
  | 'QUESTION'
  | 'MULTIPLE_CHOICE'
  | 'DECISION'
  | 'FINISH'
  | 'RETRY';

type CaseStepIconProps = {
  kind: CaseStepIconKind;
  size?: 'sm' | 'md';
  inverted?: boolean;
};

const ICON_ASSET_MAP: Partial<Record<CaseStepIconKind, string>> = {
  INTRO: introductieIcon,
  SITUATION: situatieIcon,
  MULTIPLE_CHOICE: meerkeuzevraagIcon,
  DECISION: beslismomentIcon,
  FINISH: casusAfgerondIcon,
  RETRY: casusBeeindigdIcon,
};

// Render the matching Figma step icon (or '?' glyph for Vraag) with decorative aria-hidden styling (spec 21)
export function CaseStepIcon({ kind, size = 'md', inverted = false }: CaseStepIconProps) {
  const sizeClass = size === 'sm' ? 'cms-editor-step-icon--sm' : 'cms-editor-step-icon--md';
  const invertedClass = inverted ? 'cms-editor-step-icon--inverted' : '';

  if (kind === 'QUESTION') {
    return (
      <span
        className={`cms-editor-step-icon cms-editor-step-icon--question ${sizeClass} ${invertedClass}`.trim()}
        aria-hidden="true"
      >
        ?
      </span>
    );
  }

  const iconSrc = ICON_ASSET_MAP[kind];
  if (!iconSrc) {
    return null;
  }

  return (
    <span className={`cms-editor-step-icon ${sizeClass} ${invertedClass}`.trim()} aria-hidden="true">
      <img src={iconSrc} alt="" className="cms-editor-step-icon-img" />
    </span>
  );
}
