import { ApiError, apiRequest } from './apiClient';

export type CmsAssetDto = {
  uuid: string;
  filename: string | null;
  mimetype: string | null;
  path: string | null;
};

export const ALLOWED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;

// Validate image file type and size client-side before uploading to /api/cms/assets (spec 23)
export function validateImageFile(file: Pick<File, 'type' | 'size'>): string | null {
  const normalizedType = file.type.trim().toLowerCase();
  const isAllowedType = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedType);
  if (!isAllowedType) {
    return 'Kies een PNG-, JPG- of WebP-afbeelding.';
  }

  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return 'De afbeelding mag maximaal 5 MB groot zijn.';
  }

  return null;
}

// Map asset upload failures into short, literal Dutch error messages (spec 23)
export function mapCmsAssetUploadError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) {
      return err.message;
    }
    if (err.status === 401) {
      return 'Je sessie is verlopen. Log opnieuw in.';
    }
    if (err.status === 403) {
      return 'Je hebt geen rechten om afbeeldingen te uploaden.';
    }
    if (err.status === 413) {
      return 'De afbeelding is te groot om te uploaden (maximaal 5 MB).';
    }
    return err.detail || err.message || 'De afbeelding kon niet worden geüpload.';
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  return 'De afbeelding kon niet worden geüpload. Probeer het opnieuw.';
}

// Validate and upload an image file as multipart/form-data to POST /api/cms/assets (spec 23)
export async function uploadCmsAsset(token: string, file: File): Promise<CmsAssetDto> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const formData = new FormData();
  formData.append('file', file);

  return apiRequest<CmsAssetDto>('/api/cms/assets', {
    method: 'POST',
    token,
    body: formData,
  });
}
