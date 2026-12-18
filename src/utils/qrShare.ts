import { copyToClipboard } from './exportTools';

export function triggerPngBlobDownload(blob: Blob, filename = 'upi-khata-qr.png'): void {
  if (typeof document === 'undefined') return;
  const downloadHref = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadHref;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(downloadHref), 1000);
}

export async function renderQrSvgToPngBlob(params: {
  containerEl: HTMLDivElement | null;
  upiId: string;
  headline?: string;
}): Promise<Blob | null> {
  if (typeof document === 'undefined' || !params.containerEl) return null;
  const svgEl = params.containerEl.querySelector('svg');
  if (!svgEl) return null;

  const serializer = new XMLSerializer();
  let svgString = serializer.serializeToString(svgEl);
  if (!svgString.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svgString = svgString.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to load QR SVG for PNG conversion'));
      image.src = svgUrl;
    });

    const quietPadding = 32; // >= 20px crisp white quiet-zone padding
    const qrSize = 420;
    const width = qrSize + quietPadding * 2;
    const captionHeight = params.headline ? 148 : 112;
    const height = quietPadding + qrSize + captionHeight;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, quietPadding, quietPadding, qrSize, qrSize);

    ctx.textAlign = 'center';
    let nextTextY = quietPadding + qrSize + 36;

    if (params.headline) {
      ctx.fillStyle = '#15803D';
      ctx.font = 'bold 26px ui-sans-serif, system-ui, -apple-system, sans-serif';
      ctx.fillText(params.headline, width / 2, nextTextY);
      nextTextY += 34;
    }

    ctx.fillStyle = '#18181B';
    ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(params.upiId, width / 2, nextTextY);
    nextTextY += 30;

    ctx.fillStyle = '#57534E';
    ctx.font = '500 17px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.fillText('Scan with GPay • PhonePe • Paytm', width / 2, nextTextY);

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function shareUpiQrToWhatsApp(params: {
  pngBlob: Blob;
  captionText: string;
  fileName?: string;
  title?: string;
  onDownloadFallback?: (blob: Blob, fileName: string) => void;
  onCopyCaption?: (text: string) => Promise<boolean>;
}): Promise<'shared' | 'aborted' | 'fallback_saved'> {
  const fileName = params.fileName || 'upi-khata-qr.png';
  const title = params.title || 'UPI Khata Settlement';
  const qrFile = new File([params.pngBlob], fileName, { type: 'image/png' });

  let canShareFiles = false;
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function'
  ) {
    try {
      canShareFiles = navigator.canShare({ files: [qrFile] });
    } catch {
      canShareFiles = false;
    }
  }

  if (canShareFiles) {
    try {
      await navigator.share({
        files: [qrFile],
        title,
        text: params.captionText,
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
      // Fall through to desktop/browser fallback if share failed unexpectedly
    }
  }

  const downloadFn = params.onDownloadFallback ?? triggerPngBlobDownload;
  const copyFn = params.onCopyCaption ?? copyToClipboard;
  downloadFn(params.pngBlob, fileName);
  await copyFn(params.captionText);
  return 'fallback_saved';
}
