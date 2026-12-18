import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { toPngMock, toBlobMock } = vi.hoisted(() => ({
  toPngMock: vi.fn(),
  toBlobMock: vi.fn(),
}));

vi.mock('html-to-image', () => ({
  toPng: toPngMock,
  toBlob: toBlobMock,
}));

import { GroupVibeCard } from '../src/components/GroupVibeCard';
import { HisabReceiptSurface } from '../src/components/HisabReceiptSurface';
import { KhataCard } from '../src/components/KhataCard';
import {
  canShareCardImageFiles,
  downloadCardElementAsPng,
  shareCardElementAsPng,
  shouldIncludeExportNode,
} from '../src/utils/exportCardImage';
import { computeKhataSplitLedger, SAMPLE_KHATA_EXTRACTION_RESULT } from '../src/utils/khataSplit';

describe('exportCardImage helpers', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('filters out data-no-export and no-print nodes while keeping card content', () => {
    const fakeExportBtn = {
      hasAttribute: (attr: string) => attr === 'data-no-export',
      classList: { contains: () => false },
    } as unknown as HTMLElement;
    const fakeNoPrint = {
      hasAttribute: () => false,
      classList: { contains: (cls: string) => cls === 'no-print' },
    } as unknown as HTMLElement;
    const fakeContent = {
      hasAttribute: () => false,
      classList: { contains: () => false },
    } as unknown as HTMLElement;

    expect(shouldIncludeExportNode(fakeExportBtn)).toBe(false);
    expect(shouldIncludeExportNode(fakeNoPrint)).toBe(false);
    expect(shouldIncludeExportNode(fakeContent)).toBe(true);
  });

  it('exports crisp 2x PNG via toPng with cacheBust and falls back to skipFonts on error', async () => {
    toPngMock
      .mockRejectedValueOnce(new Error('Cross-origin font stylesheet error'))
      .mockResolvedValueOnce('data:image/png;base64,AAAA');

    const anchorClick = vi.fn();
    const fakeAnchor = { href: '', download: '', style: {}, click: anchorClick };
    vi.stubGlobal('document', {
      createElement: () => fakeAnchor,
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
    });

    const fakeEl = {} as HTMLElement;
    const dataUrl = await downloadCardElementAsPng(fakeEl, 'chat2action-roast-card.png', {
      backgroundColor: '#FAF9F6',
      width: 420,
    });

    expect(dataUrl).toBe('data:image/png;base64,AAAA');
    expect(toPngMock).toHaveBeenCalledTimes(2);
    expect(toPngMock.mock.calls[0]?.[1]).toMatchObject({
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#FAF9F6',
      width: 420,
      filter: shouldIncludeExportNode,
    });
    expect(toPngMock.mock.calls[1]?.[1]).toMatchObject({
      skipFonts: true,
    });
    expect(fakeAnchor.download).toBe('chat2action-roast-card.png');
    expect(anchorClick).toHaveBeenCalledTimes(1);
  });

  it('shares PNG File via Web Share API when supported and checks navigator.canShare safely', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);
    vi.stubGlobal('navigator', {
      canShare: canShareMock,
      share: shareMock,
    });

    expect(canShareCardImageFiles()).toBe(true);

    const pngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    toBlobMock.mockResolvedValueOnce(pngBlob);

    const outcome = await shareCardElementAsPng(
      {} as HTMLElement,
      'chat2action-hisab-receipt.png',
      'Chat2Action Summary',
      { backgroundColor: '#FAF9F6', width: 380 },
    );

    expect(outcome).toBe('shared');
    expect(toBlobMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        pixelRatio: 2,
        cacheBust: true,
        width: 380,
        filter: shouldIncludeExportNode,
      }),
    );
    expect(shareMock).toHaveBeenCalledTimes(1);
    const arg = shareMock.mock.calls[0]?.[0] as { files: File[]; title: string };
    expect(arg.title).toBe('Chat2Action Summary');
    expect(arg.files[0]?.name).toBe('chat2action-hisab-receipt.png');
    expect(arg.files[0]?.type).toBe('image/png');
  });
});

describe('Editorial Roast Card & Thermal Hisab Receipt surfaces', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders editorial Group Gazette newspaper Roast Card with fixed 420px export surface, light paper palette, and data-no-export buttons', () => {
    const html = renderToStaticMarkup(
      <GroupVibeCard
        stats={{
          drama_score: 8.7,
          drama_verdict: 'Goa plan confirmed 6 times, still zero train tickets booked.',
          mvp_awards: [
            {
              title: 'Most Active Yapper',
              winner: 'Rohan',
              reason: 'Sent 42 voice notes arguing about North vs South Goa.',
            },
            {
              title: 'Plan Canceller Alert',
              winner: 'Kabir',
              reason: 'Already saying office call aa gaya for Friday night.',
            },
            {
              title: 'Silent Lurker',
              winner: 'Ananya',
              reason: 'Blue-ticked 120 messages and replied only with a thumbs-up.',
            },
          ],
        }}
      />,
    );

    expect(html).toContain('THE GROUP GAZETTE');
    expect(html).toContain('GROUP EDITION');
    expect(html).toContain('87');
    expect(html).toContain('/ 100');
    expect(html).toContain('MVP of the Week');
    expect(html).toContain('Rohan');
    expect(html).toContain('Most Likely to Cancel');
    expect(html).toContain('Kabir');
    expect(html).toContain('TOP UNHINGED QUOTE');
    expect(html).toContain('Goa plan confirmed 6 times, still zero train tickets booked.');
    expect(html).toContain('chat2action • generated locally from your group chat');
    expect(html).toContain('Download Roast Card (PNG)');
    expect(html).toContain('data-no-export="true"');
    expect(html).toContain('w-[420px]');
    expect(html).toContain('bg-[#FAF9F6]');
    expect(html).toContain('text-[#18181B]');
  });

  it('renders 380px dark-mode-safe thermal Hisab Receipt with monospace alignment, forest-green settlements, optional UPI, and barcode footer', () => {
    const store = new Map<string, string>([['chat2action_upi_id', 'rahul@okicici']]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });

    const khataHtml = renderToStaticMarkup(
      <KhataCard
        khata={SAMPLE_KHATA_EXTRACTION_RESULT.payments_and_khata}
        onToggleSettled={vi.fn()}
      />,
    );

    expect(khataHtml).toContain('Download Hisab Receipt (PNG)');
    expect(khataHtml).toContain('Preview Receipt');
    expect(khataHtml).toContain('data-testid="hisab-receipt-export-surface"');
    expect(khataHtml).toContain('w-[380px]');
    expect(khataHtml).toContain('HISAB RECEIPT');
    expect(khataHtml).toContain('GROUP EXPENSE SUMMARY');
    expect(khataHtml).toContain('font-mono');
    expect(khataHtml).toContain('tabular-nums');
    expect(khataHtml).toContain('bg-[#FFFEFA]');
    expect(khataHtml).toContain('text-[#15803D]');
    expect(khataHtml).toContain('UPI: rahul@okicici');
    expect(khataHtml).toContain('chat2action • zero login • hisab settled');

    // Verify isolated thermal receipt surface contains zero dark: class overrides
    const ledger = computeKhataSplitLedger(SAMPLE_KHATA_EXTRACTION_RESULT.payments_and_khata);
    const receiptOnlyHtml = renderToStaticMarkup(
      <HisabReceiptSurface ledger={ledger} upiId="rahul@okicici" fixedExportWidth />,
    );
    expect(receiptOnlyHtml).not.toContain('dark:');
    expect(receiptOnlyHtml).toContain('Innova Cab');
    expect(receiptOnlyHtml).toContain('₹3,000');
    expect(receiptOnlyHtml).toContain('Vikram → Rahul');
    expect(receiptOnlyHtml).toContain('₹1,450');
  });
});
