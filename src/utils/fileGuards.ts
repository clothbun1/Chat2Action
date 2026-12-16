export const MAX_TEXT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ZIP_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_ZIP_ENTRIES = 250;
export const MAX_ZIP_EXTRACTED_TEXT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PARSE_TEXT_CHARS = 1_500_000;

export interface FileSizeValidationResult {
  ok: boolean;
  error?: string;
}

export function validateTextFileSize(file: Pick<File, 'size'>): FileSizeValidationResult {
  if (file.size === 0) {
    return {
      ok: false,
      error:
        'This text file appears to be empty (0 bytes). Please select a valid WhatsApp chat export.',
    };
  }
  if (file.size > MAX_TEXT_FILE_BYTES) {
    return {
      ok: false,
      error: `Text export exceeds the 10 MB safety limit (${Math.round(file.size / (1024 * 1024))} MB). Please export "Without Media" or trim older messages first.`,
    };
  }
  return { ok: true };
}

export function validateZipFileSize(file: Pick<File, 'size'>): FileSizeValidationResult {
  if (file.size === 0) {
    return {
      ok: false,
      error:
        'This ZIP archive appears to be empty (0 bytes). Please select a valid WhatsApp export.',
    };
  }
  if (file.size > MAX_ZIP_FILE_BYTES) {
    return {
      ok: false,
      error: `ZIP archive exceeds the 15 MB safety limit (${Math.round(file.size / (1024 * 1024))} MB). Please choose "Without Media" when exporting from WhatsApp.`,
    };
  }
  return { ok: true };
}

export function tailCapRawChatText(
  rawText: string,
  maxChars: number = MAX_PARSE_TEXT_CHARS,
): { text: string; wasTailCapped: boolean } {
  if (rawText.length <= maxChars) {
    return { text: rawText, wasTailCapped: false };
  }
  const sliced = rawText.slice(-maxChars);
  const firstNewline = sliced.indexOf('\n');
  const aligned =
    firstNewline > 0 && firstNewline < 500 ? sliced.slice(firstNewline + 1) : sliced;
  return { text: aligned, wasTailCapped: true };
}

export interface SafeZipEntry {
  name: string;
  dir: boolean;
  _data?: {
    uncompressedSize?: number;
  };
  async(type: 'string'): Promise<string>;
}

export interface SafeZipArchive {
  files: Record<string, SafeZipEntry>;
}

export interface SafeZipExtractResult {
  ok: boolean;
  rawText?: string;
  extractedFileName?: string;
  hasVoiceMedia?: boolean;
  extractedBytes?: number;
  error?: string;
}

export async function extractSafeChatTextFromZip(
  file: File,
  loadZip: (input: File) => Promise<SafeZipArchive>,
): Promise<SafeZipExtractResult> {
  const sizeCheck = validateZipFileSize(file);
  if (!sizeCheck.ok) {
    return { ok: false, error: sizeCheck.error };
  }

  const zip = await loadZip(file);
  const allEntries = Object.values(zip.files);

  if (allEntries.length > MAX_ZIP_ENTRIES) {
    return {
      ok: false,
      error: `This ZIP archive contains too many files (${allEntries.length}). Please export WhatsApp chat "Without Media".`,
    };
  }

  const entries = allEntries.filter((entry) => {
    if (entry.dir) return false;
    const normalized = entry.name.replace(/\\/g, '/');
    return !normalized.startsWith('__MACOSX/') && !normalized.includes('/__MACOSX/');
  });

  const hasVoiceMedia = entries.some((entry) => {
    const base = entry.name.split('/').pop() || entry.name;
    return /\.(opus|m4a)$/i.test(base);
  });

  const txtEntries = entries.filter((entry) => {
    const base = entry.name.split('/').pop() || entry.name;
    return base.toLowerCase().endsWith('.txt');
  });

  const chatFileEntry =
    txtEntries.find((entry) => {
      const base = entry.name.split('/').pop() || entry.name;
      return base.toLowerCase() === '_chat.txt';
    }) ||
    txtEntries.find((entry) => {
      const base = entry.name.split('/').pop() || entry.name;
      return /^whatsapp chat.*\.txt$/i.test(base);
    }) ||
    txtEntries[0];

  if (!chatFileEntry) {
    return {
      ok: false,
      hasVoiceMedia,
      error: 'No chat .txt file found inside this zip archive.',
    };
  }

  const declaredUncompressed = chatFileEntry._data?.uncompressedSize;
  if (
    typeof declaredUncompressed === 'number' &&
    declaredUncompressed > MAX_ZIP_EXTRACTED_TEXT_BYTES
  ) {
    return {
      ok: false,
      hasVoiceMedia,
      error: 'Extracted chat .txt exceeds the 10 MB safety limit. Please trim or split the export.',
    };
  }

  const extractedFileName = chatFileEntry.name.split('/').pop() || chatFileEntry.name;
  const rawText = await chatFileEntry.async('string');
  const extractedBytes = new TextEncoder().encode(rawText).byteLength;

  if (extractedBytes > MAX_ZIP_EXTRACTED_TEXT_BYTES) {
    return {
      ok: false,
      hasVoiceMedia,
      error: 'Extracted chat .txt exceeds the 10 MB safety limit. Please trim or split the export.',
    };
  }

  return {
    ok: true,
    rawText,
    extractedFileName,
    hasVoiceMedia,
    extractedBytes,
  };
}
