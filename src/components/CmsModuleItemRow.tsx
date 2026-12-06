import { Link } from 'react-router-dom';

import { CmsItemStatus, CmsModuleItem } from '../services/cmsCasesService';

type CmsModuleItemRowProps = {
  item: CmsModuleItem;
  moduleId: string;
  canWrite: boolean;
  onEditContent: (item: CmsModuleItem) => void;
  onEditDetails: (item: CmsModuleItem) => void;
  onRequestArchive: (item: CmsModuleItem, triggerButton: HTMLButtonElement) => void;
};

const STATUS_LABELS: Record<CmsItemStatus, string> = {
  published: 'Gepubliceerd',
  draft: 'Concept',
  archived: 'Gearchiveerd',
};

// Render the small circular status badge matching the CMS design and dashboard icons (spec 20)
function ItemStatusIcon({ status }: { status: CmsItemStatus }) {
  if (status === 'published') {
    return (
      <span className="cms-cases-status-icon cms-cases-status-icon--published" aria-hidden="true">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
          <path
            d="M5 13l4 4L19 7"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  if (status === 'draft') {
    return (
      <span className="cms-cases-status-icon cms-cases-status-icon--draft" aria-hidden="true" />
    );
  }

  return (
    <span className="cms-cases-status-icon cms-cases-status-icon--archived" aria-hidden="true" />
  );
}

// Render one compact grouped-list row with stretched-link preview navigation and write-gated actions (spec 20)
export function CmsModuleItemRow({
  item,
  moduleId,
  canWrite,
  onEditContent,
  onEditDetails,
  onRequestArchive,
}: CmsModuleItemRowProps) {
  const resource = item.tab === 'theorie' ? 'theories' : 'cases';
  const viewPath = `/modules/${moduleId}/${resource}/${item.uuid}`;
  const isArchived = item.status === 'archived';

  return (
    <li className="modules-row cms-cases-row" data-testid={`cms-item-row-${item.uuid}`}>
      <div className="modules-row-main">
        <Link
          to={viewPath}
          data-testid={`cms-item-link-${item.uuid}`}
          className="modules-row-link"
        >
          {item.title}
        </Link>

        <div className="cms-cases-row-meta">
          {item.categoryLabel ? <span>{item.categoryLabel}</span> : null}
          {item.estimatedStudyTime !== null ? (
            <span>{`Geschatte tijd: ${item.estimatedStudyTime} min`}</span>
          ) : null}
          <span className="cms-cases-status-badge">
            <ItemStatusIcon status={item.status} />
            <span>{STATUS_LABELS[item.status]}</span>
          </span>
        </div>
      </div>

      <div className="modules-row-actions">
        {canWrite ? (
          <>
            <button
              type="button"
              data-testid={`cms-item-edit-content-${item.uuid}`}
              className="modules-action-button modules-action-button--primary"
              onClick={() => onEditContent(item)}
            >
              Bewerk Inhoud
            </button>
            <button
              type="button"
              data-testid={`cms-item-edit-details-${item.uuid}`}
              className="modules-action-button modules-action-button--primary"
              onClick={() => onEditDetails(item)}
            >
              Bewerk Gegevens
            </button>
            <button
              type="button"
              data-testid={`cms-item-archive-${item.uuid}`}
              disabled={isArchived}
              className="modules-action-button modules-action-button--outline"
              onClick={(event) => onRequestArchive(item, event.currentTarget)}
            >
              {isArchived ? 'Gearchiveerd' : 'Archiveren'}
            </button>
          </>
        ) : null}
        <span className="modules-row-chevron" aria-hidden="true">
          ›
        </span>
      </div>
    </li>
  );
}
