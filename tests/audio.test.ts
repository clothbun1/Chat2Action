import { describe, expect, it } from 'vitest';
import {
  FILE_INPUT_ACCEPT,
  MAX_AUDIO_SIZE_BYTES,
  normalizeAudioMimeType,
  prepareAudioUpload,
  validateAudioFile,
} from '../src/utils/audio';

describe('WhatsApp voice note (.opus / .ogg / .m4a) upload validation & normalization', () => {
  it('exposes .opus, .ogg, and .m4a in FILE_INPUT_ACCEPT', () => {
    expect(FILE_INPUT_ACCEPT).toContain('audio/*');
    expect(FILE_INPUT_ACCEPT).toContain('.opus');
    expect(FILE_INPUT_ACCEPT).toContain('.ogg');
    expect(FILE_INPUT_ACCEPT).toContain('.m4a');
  });

  it('accepts and normalizes .opus, .ogg, and .m4a voice notes cleanly across Android & iOS MIME quirks', async () => {
    const cases = [
      {
        name: 'PTT-20261218-WA0001.opus',
        type: 'audio/opus',
        expectedMime: 'audio/ogg',
        expectedBadge: 'OPUS · Voice',
      },
      {
        name: 'PTT-20261218-WA0002.opus',
        type: '',
        expectedMime: 'audio/ogg',
        expectedBadge: 'OPUS · Voice',
      },
      {
        name: 'PTT-20261218-WA0003.opus',
        type: 'application/octet-stream',
        expectedMime: 'audio/ogg',
        expectedBadge: 'OPUS · Voice',
      },
      {
        name: 'voice_note.ogg',
        type: 'application/ogg',
        expectedMime: 'audio/ogg',
        expectedBadge: 'OGG · Audio',
      },
      {
        name: 'iOS_Voice_Memo.m4a',
        type: 'audio/x-m4a',
        expectedMime: 'audio/mp4',
        expectedBadge: 'M4A · Mobile Audio',
      },
      {
        name: 'WhatsApp_Audio.m4a',
        type: 'audio/mp4',
        expectedMime: 'audio/mp4',
        expectedBadge: 'M4A · Mobile Audio',
      },
      {
        name: 'no_extension_shared_opus',
        type: 'audio/opus; codecs=opus',
        expectedMime: 'audio/ogg',
        expectedBadge: 'OGG',
      },
    ];

    for (const tc of cases) {
      const file = new File([new Uint8Array([1, 2, 3, 4])], tc.name, { type: tc.type });
      expect(validateAudioFile(file)).toBeNull();
      expect(normalizeAudioMimeType(file)).toBe(tc.expectedMime);

      const prepared = await prepareAudioUpload(file);
      expect(prepared.error).toBeUndefined();
      expect(prepared.audio).toMatchObject({
        name: tc.name,
        mimeType: tc.expectedMime,
        formatLabel: tc.expectedBadge,
        size: 4,
      });
    }
  });

  it('rejects empty (0-byte), oversize (>15 MB), and unsupported audio files cleanly', async () => {
    const emptyOpus = new File([], 'empty.opus', { type: 'audio/opus' });
    expect(validateAudioFile(emptyOpus)).toContain('empty (0 bytes)');

    const oversizedM4a = new File(['x'], 'long_meeting.m4a', { type: 'audio/x-m4a' });
    Object.defineProperty(oversizedM4a, 'size', { value: MAX_AUDIO_SIZE_BYTES + 1024 });
    expect(validateAudioFile(oversizedM4a)).toContain('Maximum allowed size is 15 MB');

    const badFile = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    const badRes = await prepareAudioUpload(badFile);
    expect(badRes.error).toContain('Unsupported file type');
    expect(badRes.tone).toBe('error');
  });
});
