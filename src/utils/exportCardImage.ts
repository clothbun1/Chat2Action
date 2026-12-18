import { toBlob, toPng } from 'html-to-image';

export function shouldIncludeExportNode(domNode: HTMLElement): boolean {
  if (!domNode || typeof domNode !== 'object') return true;
  if (typeof HTMLElement !== 'undefined' && !(domNode instanceof HTMLElement)) {
    return true;
  }
  if (typeof domNode.hasAttribute === 'function' && domNode.hasAttribute('data-no-export')) {
    return false;
  }
  if (domNode.classList && typeof domNode.classList.contains === 'function' && domNode.classList.contains('no-print')) {
    return false;
  }
  return true;
}

export function canShareCardImageFiles(): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.canShare !== 'function' ||
    typeof navigator.share !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }

  try {
    const probeFile = new File(['probe'], 'chat2action-preview.png', { type: 'image/png' });
    return navigator.canShare({ files: [probeFile] });
  } catch {
    return false;
  }
}

export function triggerPngDataUrlDownload(dataUrl: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function triggerPngBlobDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ExportCardOptions {
  backgroundColor?: string;
  width?: number;
}

export async function renderCardElementToPngDataUrl(
  element: HTMLElement,
  options: ExportCardOptions = {},
): Promise<string> {
  const baseOptions = {
    pixelRatio: 2,
    cacheBust: true,
    filter: shouldIncludeExportNode,
    ...(options.backgroundColor ? { backgroundColor: options.backgroundColor } : {}),
    ...(typeof options.width === 'number' ? { width: options.width } : {}),
  };

  try {
    return await toPng(element, baseOptions);
  } catch {
    return await toPng(element, { ...baseOptions, skipFonts: true });
  }
}

export async function renderCardElementToPngBlob(
  element: HTMLElement,
  options: ExportCardOptions = {},
): Promise<Blob> {
  const baseOptions = {
    pixelRatio: 2,
    cacheBust: true,
    filter: shouldIncludeExportNode,
    ...(options.backgroundColor ? { backgroundColor: options.backgroundColor } : {}),
    ...(typeof options.width === 'number' ? { width: options.width } : {}),
  };

  let blob: Blob | null = null;
  try {
    blob = await toBlob(element, baseOptions);
  } catch {
    blob = await toBlob(element, { ...baseOptions, skipFonts: true });
  }

  if (!blob) {
    throw new Error('Failed to generate PNG image blob.');
  }
  return blob;
}

export async function downloadCardElementAsPng(
  element: HTMLElement,
  filename: string,
  options: ExportCardOptions = {},
): Promise<string> {
  const dataUrl = await renderCardElementToPngDataUrl(element, options);
  triggerPngDataUrlDownload(dataUrl, filename);
  return dataUrl;
}

export async function shareCardElementAsPng(
  element: HTMLElement,
  filename: string,
  title = 'Chat2Action Summary',
  options: ExportCardOptions = {},
): Promise<'shared' | 'aborted' | 'fallback_downloaded'> {
  const blob = await renderCardElementToPngBlob(element, options);
  const file = new File([blob], filename, { type: 'image/png' });

  let canShareFile = false;
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function'
  ) {
    try {
      canShareFile = navigator.canShare({ files: [file] });
    } catch {
      canShareFile = false;
    }
  }

  if (canShareFile) {
    try {
      await navigator.share({
        files: [file],
        title,
      });
      return 'shared';
    } catch (err) {
      const isAbort =
        (err instanceof Error && err.name === 'AbortError') ||
        (typeof err === 'object' &&
          err !== null &&
          'name' in err &&
          (err as { name: unknown }).name === 'AbortError');
      if (isAbort) {
        return 'aborted';
      }
    }
  }

  triggerPngBlobDownload(blob, filename);
  return 'fallback_downloaded';
}
