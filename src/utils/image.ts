import { formatFileSize, getFileExtension } from './audio';

export const MAX_ATTACHED_IMAGES = 5;
export const MAX_IMAGE_INPUT_BYTES = 20 * 1024 * 1024; // 20 MB raw ceiling per raw file before client compression
export const MAX_COMBINED_IMAGES_BYTES = 18 * 1024 * 1024; // Combined cap safely under 20 MB inline limit
export const MAX_IMAGE_DIMENSION = 1400;
export const IMAGE_COMPRESSION_THRESHOLD_BYTES = 180 * 1024; // Compress anything above 180 KB or >1400px
export const IMAGE_JPEG_QUALITY = 0.82;

export const SUPPORTED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const;

export const SUPPORTED_IMAGE_MIME_MAP: Record<string, string> = {
  'image/png': 'image/png',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/webp': 'image/webp',
};

const IMAGE_EXTENSION_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export function normalizeImageMimeType(file: Pick<File, 'name' | 'type'>): string | null {
  const baseMime = (file.type || '').split(';')[0]?.trim().toLowerCase() || '';
  if (baseMime && SUPPORTED_IMAGE_MIME_MAP[baseMime]) {
    return SUPPORTED_IMAGE_MIME_MAP[baseMime];
  }
  const ext = getFileExtension(file.name || '');
  if (ext && IMAGE_EXTENSION_MIME_MAP[ext]) {
    return IMAGE_EXTENSION_MIME_MAP[ext];
  }
  return null;
}

export function isImageFile(file: Pick<File, 'name' | 'type'>): boolean {
  return normalizeImageMimeType(file) !== null;
}

export interface PreparedImageResult {
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  wasCompressed: boolean;
  formatLabel: string;
}

function loadImageDimensions(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file.'));
    img.src = url;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

export async function prepareImageUpload(
  file: File,
  options?: { isClipboard?: boolean },
): Promise<{ image?: PreparedImageResult; error?: string }> {
  if (file.size === 0) {
    return { error: 'This image file appears to be empty (0 bytes).' };
  }
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    return {
      error: `Image is too large (${formatFileSize(file.size)}). Please select an image under 20 MB.`,
    };
  }

  const normalizedMime = normalizeImageMimeType(file);
  if (!normalizedMime) {
    return {
      error: 'Unsupported image format. Please use PNG, JPG/JPEG, or WebP screenshots or photos.',
    };
  }

  const displayName = options?.isClipboard
    ? 'Pasted Screenshot.png'
    : file.name?.trim() || 'Screenshot.png';

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      image: {
        blob: file,
        name: displayName,
        mimeType: normalizedMime,
        size: file.size,
        width: 0,
        height: 0,
        wasCompressed: false,
        formatLabel: normalizedMime.replace('image/', '').toUpperCase(),
      },
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageDimensions(objectUrl);
    const origWidth = img.naturalWidth || img.width;
    const origHeight = img.naturalHeight || img.height;
    const maxDim = Math.max(origWidth, origHeight);

    const needsResize = maxDim > MAX_IMAGE_DIMENSION;
    const needsCompression = file.size > IMAGE_COMPRESSION_THRESHOLD_BYTES;

    if (!needsResize && !needsCompression) {
      return {
        image: {
          blob: file,
          name: displayName,
          mimeType: normalizedMime,
          size: file.size,
          width: origWidth,
          height: origHeight,
          wasCompressed: false,
          formatLabel: normalizedMime.replace('image/', '').toUpperCase(),
        },
      };
    }

    const scale = needsResize ? MAX_IMAGE_DIMENSION / maxDim : 1;
    const targetWidth = Math.max(1, Math.round(origWidth * scale));
    const targetHeight = Math.max(1, Math.round(origHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        image: {
          blob: file,
          name: displayName,
          mimeType: normalizedMime,
          size: file.size,
          width: origWidth,
          height: origHeight,
          wasCompressed: false,
          formatLabel: normalizedMime.replace('image/', '').toUpperCase(),
        },
      };
    }

    // Fill white background before JPEG encoding so transparent PNG screenshots never turn black
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressedBlob = await canvasToJpegBlob(canvas, IMAGE_JPEG_QUALITY);
    if (!compressedBlob || (!needsResize && compressedBlob.size >= file.size)) {
      return {
        image: {
          blob: file,
          name: displayName,
          mimeType: normalizedMime,
          size: file.size,
          width: origWidth,
          height: origHeight,
          wasCompressed: false,
          formatLabel: normalizedMime.replace('image/', '').toUpperCase(),
        },
      };
    }

    return {
      image: {
        blob: compressedBlob,
        name: displayName,
        mimeType: 'image/jpeg',
        size: compressedBlob.size,
        width: targetWidth,
        height: targetHeight,
        wasCompressed: true,
        formatLabel: `JPEG · ${targetWidth}×${targetHeight}`,
      },
    };
  } catch {
    return {
      error: 'Unable to read this image. Please try another PNG, JPG, or WebP screenshot.',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
