import { ChangeEvent, useId, useRef, useState } from 'react';

import {
  CmsAssetDto,
  mapCmsAssetUploadError,
  uploadCmsAsset,
  validateImageFile,
} from '../services/cmsAssetService';

type StepImageUploadFieldProps = {
  token: string;
  label: string;
  imageUuid: string | null;
  imageUrl: string | null;
  imageFilename: string | null;
  altText: string;
  readOnly?: boolean;
  testId?: string;
  onUploaded: (asset: CmsAssetDto) => void;
  onRemove: () => void;
};

// Reusable image preview + upload/replace/remove field wired to POST /api/cms/assets (spec 23)
export function StepImageUploadField({
  token,
  label,
  imageUuid,
  imageUrl,
  imageFilename,
  altText,
  readOnly = false,
  testId,
  onUploaded,
  onRemove,
}: StepImageUploadFieldProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Validate client-side and upload the selected image file without disturbing other form fields
  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again triggers onChange cleanly
    event.target.value = '';
    if (!file || readOnly || isUploading) {
      return;
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    try {
      const asset = await uploadCmsAsset(token, file);
      onUploaded(asset);
    } catch (err) {
      setUploadError(mapCmsAssetUploadError(err));
    } finally {
      setIsUploading(false);
    }
  }

  const hasImage = Boolean(imageUuid || imageUrl);

  return (
    <div className="cms-step-upload-box" data-testid={testId}>
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={readOnly || isUploading}
        aria-label={label}
        data-testid={testId ? `${testId}-input` : undefined}
        style={{ display: 'none' }}
        onChange={(event) => void handleFileChange(event)}
      />

      {hasImage && imageUrl ? (
        <img
          src={imageUrl}
          alt={altText || label}
          className="cms-step-upload-preview"
          data-testid={testId ? `${testId}-preview` : undefined}
        />
      ) : hasImage ? (
        <div className="cms-step-upload-empty">
          <span>Afbeelding gekoppeld{imageFilename ? `: ${imageFilename}` : ''}</span>
        </div>
      ) : (
        <div className="cms-step-upload-empty">
          <span>Geen afbeelding gekozen (PNG, JPG of WebP, max. 5 MB)</span>
        </div>
      )}

      {imageFilename ? <span className="cms-step-upload-filename">{imageFilename}</span> : null}

      {!readOnly ? (
        <div className="cms-step-upload-actions">
          <button
            type="button"
            disabled={isUploading}
            data-testid={testId ? `${testId}-upload-button` : undefined}
            className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading
              ? 'Uploaden...'
              : hasImage
                ? 'Afbeelding wijzigen'
                : 'Afbeelding uploaden'}
          </button>

          {hasImage ? (
            <button
              type="button"
              disabled={isUploading}
              data-testid={testId ? `${testId}-remove-button` : undefined}
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
              onClick={() => {
                setUploadError(null);
                onRemove();
              }}
            >
              Afbeelding verwijderen
            </button>
          ) : null}
        </div>
      ) : null}

      {isUploading ? (
        <div role="status" className="cms-step-hint">
          Afbeelding uploaden...
        </div>
      ) : null}

      {uploadError ? (
        <div
          role="alert"
          data-testid={testId ? `${testId}-error` : undefined}
          className="alert-error"
        >
          {uploadError}
        </div>
      ) : null}
    </div>
  );
}
