import { describe, expect, it } from 'vitest';
import {
  extractSafeChatTextFromZip,
  MAX_TEXT_FILE_BYTES,
  MAX_ZIP_ENTRIES,
  MAX_ZIP_EXTRACTED_TEXT_BYTES,
  MAX_ZIP_FILE_BYTES,
  tailCapRawChatText,
  validateTextFileSize,
  validateZipFileSize,
} from '../src/utils/fileGuards';

describe('fileGuards', () => {
  it('enforces empty and oversize checks for text and zip files', () => {
    expect(validateTextFileSize({ size: 0 }).ok).toBe(false);
    expect(validateTextFileSize({ size: MAX_TEXT_FILE_BYTES + 1 }).ok).toBe(false);
    expect(validateTextFileSize({ size: 2048 }).ok).toBe(true);

    expect(validateZipFileSize({ size: 0 }).ok).toBe(false);
    expect(validateZipFileSize({ size: MAX_ZIP_FILE_BYTES + 1 }).ok).toBe(false);
    expect(validateZipFileSize({ size: 4096 }).ok).toBe(true);
  });

  it('rejects ZIP archives with excessive entries or uncompressed ZIP-bomb size', async () => {
    const dummyFile = new File(['abc'], 'chat.zip', { type: 'application/zip' });

    const manyFiles: Record<string, { name: string; dir: boolean; async: () => Promise<string> }> = {};
    for (let i = 0; i <= MAX_ZIP_ENTRIES; i++) {
      manyFiles[`file-${i}.txt`] = {
        name: `file-${i}.txt`,
        dir: false,
        async: async () => 'hi',
      };
    }

    const tooManyRes = await extractSafeChatTextFromZip(dummyFile, async () => ({
      files: manyFiles,
    }));
    expect(tooManyRes.ok).toBe(false);
    expect(tooManyRes.error).toContain('too many files');

    const bombRes = await extractSafeChatTextFromZip(dummyFile, async () => ({
      files: {
        '_chat.txt': {
          name: '_chat.txt',
          dir: false,
          _data: { uncompressedSize: MAX_ZIP_EXTRACTED_TEXT_BYTES + 10 },
          async: async () => 'boom',
        },
      },
    }));
    expect(bombRes.ok).toBe(false);
    expect(bombRes.error).toContain('10 MB safety limit');
  });

  it('extracts valid _chat.txt safely and tail-caps huge transcripts on newline boundaries', async () => {
    const dummyFile = new File(['abc'], 'chat.zip', { type: 'application/zip' });
    const okRes = await extractSafeChatTextFromZip(dummyFile, async () => ({
      files: {
        '__MACOSX/._chat.txt': {
          name: '__MACOSX/._chat.txt',
          dir: false,
          async: async () => 'ignored',
        },
        '_chat.txt': {
          name: '_chat.txt',
          dir: false,
          async: async () => '12/12/26, 10:00 AM - Rahul: Kal milte hain',
        },
      },
    }));
    expect(okRes.ok).toBe(true);
    expect(okRes.extractedFileName).toBe('_chat.txt');

    const longText = `${'old line\n'.repeat(200)}latest line 1\nlatest line 2`;
    const capped = tailCapRawChatText(longText, 40);
    expect(capped.wasTailCapped).toBe(true);
    expect(capped.text).toContain('latest line 2');
  });
});
