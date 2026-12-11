export const MAX_AUDIO_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export const DIRECT_GEMINI_AUDIO_EXTENSIONS = [
  '.mp3',
  '.aac',
  '.m4a',
  '.ogg',
  '.opus',
  '.flac',
  '.wav',
  '.aiff',
  '.aif',
  '.webm',
] as const;

export const LEGACY_CONVERTIBLE_AUDIO_EXTENSIONS = [
  '.wma',
  '.amr',
  '.gsm',
  '.ape',
  '.wv',
  '.dsf',
  '.dff',
] as const;

export const MIDI_AUDIO_EXTENSIONS = ['.mid', '.midi'] as const;

export const ALL_ACCEPTED_AUDIO_EXTENSIONS = [
  ...DIRECT_GEMINI_AUDIO_EXTENSIONS,
  ...LEGACY_CONVERTIBLE_AUDIO_EXTENSIONS,
  ...MIDI_AUDIO_EXTENSIONS,
] as const;

export const FILE_INPUT_ACCEPT =
  'audio/*,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp,.opus,.ogg,.m4a,.aac,.mp3,.wav,.wma,.flac,.ape,.wv,.aiff,.aif,.dsf,.dff,.mid,.midi,.amr,.gsm,.txt,.zip,text/plain,application/zip';

const EXTENSION_MIME_MAP: Record<string, string> = {
  '.mp3': 'audio/mp3',
  '.aac': 'audio/aac',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.aiff': 'audio/aiff',
  '.aif': 'audio/aiff',
  '.webm': 'audio/webm',
};

const MIME_NORMALIZATION_MAP: Record<string, string> = {
  'audio/mpeg': 'audio/mp3',
  'audio/mp3': 'audio/mp3',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/aac': 'audio/aac',
  'audio/x-aac': 'audio/aac',
  'audio/ogg': 'audio/ogg',
  'audio/opus': 'audio/ogg',
  'application/ogg': 'audio/ogg',
  'audio/flac': 'audio/flac',
  'audio/x-flac': 'audio/flac',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/aiff': 'audio/aiff',
  'audio/x-aiff': 'audio/aiff',
  'audio/webm': 'audio/webm',
};

export function getFileExtension(fileName: string): string {
  const clean = fileName.trim().toLowerCase();
  const dotIdx = clean.lastIndexOf('.');
  return dotIdx >= 0 ? clean.slice(dotIdx) : '';
}

export function normalizeAudioMimeType(file: File): string {
  const ext = getFileExtension(file.name);
  if (ext && EXTENSION_MIME_MAP[ext]) {
    return EXTENSION_MIME_MAP[ext];
  }

  const baseMime = (file.type || '').split(';')[0]?.trim().toLowerCase() || '';
  if (baseMime && baseMime !== 'application/octet-stream' && MIME_NORMALIZATION_MAP[baseMime]) {
    return MIME_NORMALIZATION_MAP[baseMime];
  }

  if (baseMime.startsWith('audio/')) {
    return baseMime;
  }

  return 'audio/ogg';
}

export function inferAudioMimeType(file: File): string {
  return normalizeAudioMimeType(file);
}

export function getAudioFormatBadge(
  fileName: string,
  mimeType: string,
  convertedFromExt?: string,
): string {
  const ext = getFileExtension(fileName);
  if (convertedFromExt) {
    return `WAV · 16kHz (from ${convertedFromExt.toUpperCase()})`;
  }

  switch (ext) {
    case '.opus':
      return 'OPUS · Voice';
    case '.m4a':
      return 'M4A · Mobile Audio';
    case '.wav':
      return 'WAV · Lossless';
    case '.flac':
      return 'FLAC · Lossless';
    case '.aiff':
    case '.aif':
      return 'AIFF · Lossless';
    case '.mp3':
      return 'MP3';
    case '.aac':
      return 'AAC';
    case '.ogg':
      return 'OGG · Audio';
    case '.webm':
      return 'WEBM · Audio';
    default: {
      const normalized = mimeType.split(';')[0]?.replace('audio/', '').toUpperCase();
      return normalized || 'AUDIO';
    }
  }
}

export function validateAudioFile(file: File): string | null {
  if (file.size === 0) {
    return 'This audio file appears to be empty (0 bytes). Please select a valid recording.';
  }
  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    return `Audio file is too large (${formatFileSize(file.size)}). Maximum allowed size is 15 MB.`;
  }

  const ext = getFileExtension(file.name);
  if (MIDI_AUDIO_EXTENSIONS.includes(ext as (typeof MIDI_AUDIO_EXTENSIONS)[number])) {
    return 'MIDI (.mid/.midi) files contain musical note instructions rather than spoken voice. Please upload a spoken voice recording.';
  }

  const hasValidExt = ALL_ACCEPTED_AUDIO_EXTENSIONS.includes(
    ext as (typeof ALL_ACCEPTED_AUDIO_EXTENSIONS)[number],
  );
  const baseMime = (file.type || '').split(';')[0]?.trim().toLowerCase() || '';
  const hasValidMime =
    baseMime.startsWith('audio/') || baseMime === 'application/ogg';

  if (!hasValidExt && !hasValidMime) {
    return 'Unsupported file type. Please upload an audio file (.opus, .m4a, .mp3, .wav, .flac, .aac, .ogg, .aiff), .txt chat, or .zip export.';
  }

  return null;
}

function encodeMono16BitWav(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Audio format = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function transcodeAudioTo16kMonoWav(file: File): Promise<Blob> {
  if (typeof window === 'undefined') {
    throw new Error('Browser audio decoding is unavailable.');
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    throw new Error('Web Audio API is unavailable in this browser.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new AudioCtx();

  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);

    // Downmix to mono cleanly if multi-channel before rendering
    const monoSourceBuffer = offlineCtx.createBuffer(
      1,
      decoded.length,
      decoded.sampleRate,
    );
    const monoData = monoSourceBuffer.getChannelData(0);
    const channelCount = decoded.numberOfChannels;

    for (let ch = 0; ch < channelCount; ch++) {
      const chData = decoded.getChannelData(ch);
      for (let i = 0; i < decoded.length; i++) {
        monoData[i] += chData[i] / channelCount;
      }
    }

    const source = offlineCtx.createBufferSource();
    source.buffer = monoSourceBuffer;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    const resampledChannel = rendered.getChannelData(0);
    return encodeMono16BitWav(resampledChannel, targetSampleRate);
  } finally {
    await audioCtx.close().catch(() => undefined);
  }
}

export interface PreparedAudioResult {
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  formatLabel: string;
  wasConvertedFrom?: string;
}

export async function prepareAudioUpload(
  file: File,
): Promise<{ audio?: PreparedAudioResult; error?: string; tone?: 'warning' | 'error' }> {
  const ext = getFileExtension(file.name);

  if (MIDI_AUDIO_EXTENSIONS.includes(ext as (typeof MIDI_AUDIO_EXTENSIONS)[number])) {
    return {
      error:
        'MIDI (.mid/.midi) files contain musical note instructions rather than spoken voice. Please upload a spoken voice recording.',
      tone: 'warning',
    };
  }

  const validationError = validateAudioFile(file);
  if (validationError) {
    return { error: validationError, tone: 'error' };
  }

  const isLegacyConvertible = LEGACY_CONVERTIBLE_AUDIO_EXTENSIONS.includes(
    ext as (typeof LEGACY_CONVERTIBLE_AUDIO_EXTENSIONS)[number],
  );
  const baseMime = (file.type || '').split(';')[0]?.trim().toLowerCase() || '';
  const isDirectExtension = DIRECT_GEMINI_AUDIO_EXTENSIONS.includes(
    ext as (typeof DIRECT_GEMINI_AUDIO_EXTENSIONS)[number],
  );

  // Use direct normalized MIME for Gemini-native formats
  if (isDirectExtension || (!isLegacyConvertible && baseMime && MIME_NORMALIZATION_MAP[baseMime])) {
    const normalizedMime = normalizeAudioMimeType(file);
    return {
      audio: {
        blob: file,
        name: file.name,
        mimeType: normalizedMime,
        size: file.size,
        formatLabel: getAudioFormatBadge(file.name, normalizedMime),
      },
    };
  }

  // Legacy / non-standard containers (.wma, .amr, .gsm, .ape, .wv, .dsf, .dff, or unknown audio/*):
  // Attempt browser-side decoding via Web Audio API into lightweight 16kHz mono WAV
  const extDisplay = (ext || '.AUDIO').toUpperCase();
  try {
    const wavBlob = await transcodeAudioTo16kMonoWav(file);
    if (wavBlob.size === 0 || wavBlob.size > MAX_AUDIO_SIZE_BYTES) {
      return {
        error:
          wavBlob.size > MAX_AUDIO_SIZE_BYTES
            ? `Converted WAV exceeds the 15 MB limit (${formatFileSize(wavBlob.size)}). Please upload a shorter clip or .mp3/.m4a file.`
            : `${extDisplay} call/archival format isn't supported directly by the AI engine yet. Please convert it to .mp3, .m4a, or .wav and upload again.`,
        tone: 'error',
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'converted_audio';
    const wavName = `${baseName}.wav`;
    return {
      audio: {
        blob: wavBlob,
        name: wavName,
        mimeType: 'audio/wav',
        size: wavBlob.size,
        formatLabel: getAudioFormatBadge(wavName, 'audio/wav', ext),
        wasConvertedFrom: ext || undefined,
      },
    };
  } catch {
    return {
      error: `${extDisplay} call/archival format isn't supported directly by the AI engine yet. Please convert it to .mp3, .m4a, or .wav and upload again.`,
      tone: 'error',
    };
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Failed to read audio data.'));
        return;
      }
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => {
      reject(new Error('Unable to read the selected audio file.'));
    };
    reader.readAsDataURL(blob);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
