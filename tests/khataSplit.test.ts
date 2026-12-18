import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildKhataWhatsAppGroupSummary,
  buildUpiIntentUri,
  calculateKhataBalances,
  collectVerifiedUpiIdsFromText,
  computeKhataSplitLedger,
  isValidUpiHandle,
} from '../src/utils/khataSplit';
import { shareUpiQrToWhatsApp } from '../src/utils/qrShare';

describe('khataSplit', () => {
  it('distributes odd paise cleanly without drift in equal splits', () => {
    const ledger = computeKhataSplitLedger({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['Rahul', 'Amit', 'Sneha'],
      expenses: [
        {
          id: 'exp-1',
          description: 'Cab',
          paid_by: 'Rahul',
          amount: 100,
          split_type: 'equal',
          included_participants: ['Rahul', 'Amit', 'Sneha'],
          excluded_reason: null,
          custom_shares: null,
        },
      ],
      transactions: [],
      upi_contacts: [],
    });

    expect(ledger.totalGroupSpendInr).toBe(100);
    const totalFairShare = ledger.personSummaries.reduce(
      (sum, p) => sum + Math.round(p.totalFairShareInr * 100),
      0,
    );
    expect(totalFairShare).toBe(10000);
    const totalNet = ledger.personSummaries.reduce(
      (sum, p) => sum + Math.round(p.netBalanceInr * 100),
      0,
    );
    expect(totalNet).toBe(0);
    expect(ledger.settlements.length).toBe(2);
  });

  it('handles exclusions and simplifies transfers greedily', () => {
    const ledger = computeKhataSplitLedger({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['Rahul', 'Amit', 'Sneha', 'Vikram'],
      expenses: [
        {
          id: 'e1',
          description: 'Innova Cab',
          paid_by: 'Rahul',
          amount: 3000,
          split_type: 'equal',
          included_participants: ['Rahul', 'Amit', 'Sneha', 'Vikram'],
          excluded_reason: null,
          custom_shares: null,
        },
        {
          id: 'e2',
          description: 'Drinks',
          paid_by: 'Sneha',
          amount: 1800,
          split_type: 'equal',
          included_participants: ['Rahul', 'Sneha', 'Vikram'],
          excluded_reason: 'Non-drinker',
          custom_shares: null,
        },
        {
          id: 'e3',
          description: 'Veg Snacks',
          paid_by: 'Amit',
          amount: 800,
          split_type: 'equal',
          included_participants: ['Rahul', 'Amit', 'Sneha', 'Vikram'],
          excluded_reason: null,
          custom_shares: null,
        },
      ],
      transactions: [],
      upi_contacts: [{ name: 'Rahul', upi_id: 'rahul@okicici', phone: null }],
      verified_upi_ids: ['rahul@okicici'],
    });

    expect(ledger.totalGroupSpendInr).toBe(5600);
    const amit = ledger.personSummaries.find((p) => p.name === 'Amit');
    expect(amit?.totalFairShareInr).toBe(950);
    expect(amit?.netBalanceInr).toBe(-150);

    const rahulSettlement = ledger.settlements.find((s) => s.payee === 'Rahul');
    expect(rahulSettlement?.upi_id).toBe('rahul@okicici');
    expect(rahulSettlement?.upi_verified_in_source).toBe(true);
  });

  it('supports custom_amounts, percentages, and shares splits and flags mismatches', () => {
    const customLedger = computeKhataSplitLedger({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['A', 'B'],
      expenses: [
        {
          id: 'c1',
          description: 'Dinner',
          paid_by: 'A',
          amount: 500,
          split_type: 'custom_amounts',
          included_participants: ['A', 'B'],
          excluded_reason: null,
          custom_shares: { A: 200, B: 250 },
        },
      ],
      transactions: [],
      upi_contacts: [],
    });
    expect(customLedger.hasCustomSumMismatch).toBe(true);
    expect(customLedger.expenseBreakdowns[0]?.remainingToAssignInr).toBe(50);

    const pctLedger = computeKhataSplitLedger({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['A', 'B'],
      expenses: [
        {
          id: 'p1',
          description: 'Stay',
          paid_by: 'A',
          amount: 1000,
          split_type: 'percentages',
          included_participants: ['A', 'B'],
          excluded_reason: null,
          custom_shares: { A: 40, B: 60 },
        },
      ],
      transactions: [],
      upi_contacts: [],
    });
    expect(pctLedger.hasCustomSumMismatch).toBe(false);
    expect(pctLedger.settlements[0]?.amount).toBe(600);

    const sharesLedger = computeKhataSplitLedger({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['A', 'B'],
      expenses: [
        {
          id: 's1',
          description: 'Pizza',
          paid_by: 'A',
          amount: 900,
          split_type: 'shares',
          included_participants: ['A', 'B'],
          excluded_reason: null,
          custom_shares: { A: 1, B: 2 },
        },
      ],
      transactions: [],
      upi_contacts: [],
    });
    expect(sharesLedger.settlements[0]?.amount).toBe(600);
  });

  it('flags unverified UPI handles not found in verified_upi_ids', () => {
    const ledger = computeKhataSplitLedger({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['Vikram', 'Rahul'],
      expenses: [],
      transactions: [
        {
          id: 'tx1',
          payer: 'Vikram',
          payee: 'Rahul',
          amount: 500,
          type: 'split',
          upi_id: 'fake@okaxis',
          note: 'Cab',
          settled: false,
        },
      ],
      upi_contacts: [],
      verified_upi_ids: ['rahul@okicici'],
    });

    expect(ledger.settlements[0]?.upi_verified_in_source).toBe(false);
    expect(collectVerifiedUpiIdsFromText('Send to rahul@okicici or meera@ybl')).toEqual([
      'rahul@okicici',
      'meera@ybl',
    ]);
  });

  it('validates and builds safe UPI intent URIs for general and settlement QRs', () => {
    expect(isValidUpiHandle('rahul@okicici')).toBe(true);
    expect(isValidUpiHandle('test.user-1@ybl')).toBe(true);
    expect(isValidUpiHandle('bad handle')).toBe(false);
    expect(isValidUpiHandle('no-at-sign')).toBe(false);

    const generalUri = buildUpiIntentUri({
      upiId: 'test@okicici',
    });
    expect(generalUri).toBe('upi://pay?pa=test@okicici&pn=Chat2Action%20Split&cu=INR');

    const settlementUri = buildUpiIntentUri({
      upiId: 'rahul@okicici',
      receiverName: 'Rahul',
      amount: 1200,
    });
    expect(settlementUri).toBe(
      'upi://pay?pa=rahul@okicici&pn=Rahul&am=1200.00&cu=INR&tn=Group%20Khata%20Settlement',
    );

    const uri = buildUpiIntentUri({
      upiId: 'rahul@okicici',
      receiverName: 'Rahul Sharma',
      amount: 1450.5,
      note: 'Goa Cab Split',
    });
    expect(uri).toBe('upi://pay?pa=rahul@okicici&pn=Rahul%20Sharma&am=1450.50&cu=INR&tn=Goa%20Cab%20Split');
    expect(() =>
      buildUpiIntentUri({ upiId: 'invalid', receiverName: 'Test', amount: 100 }),
    ).toThrow('Invalid UPI handle');
  });

  it('builds a clean WhatsApp Hisab summary with optional personal UPI ID', () => {
    const ledger = computeKhataSplitLedger({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['Amit', 'Rahul', 'Sneha'],
      expenses: [
        {
          id: 'e1',
          description: 'Stay',
          paid_by: 'Rahul',
          amount: 3000,
          split_type: 'equal',
          included_participants: ['Amit', 'Rahul', 'Sneha'],
          excluded_reason: null,
          custom_shares: null,
        },
      ],
      transactions: [],
      upi_contacts: [],
    });

    const summaryWithUpi = buildKhataWhatsAppGroupSummary(ledger, {}, 'rahul@okicici');
    expect(summaryWithUpi).toContain('💸 *Trip / Group Hisab*');
    expect(summaryWithUpi).toContain('Total: ₹3,000 (3 people)');
    expect(summaryWithUpi).toContain('• Amit → Rahul: ₹1,000');
    expect(summaryWithUpi).toContain('• Sneha → Rahul: ₹1,000');
    expect(summaryWithUpi).toContain('📲 Pay via UPI: rahul@okicici');

    const summaryNoUpi = buildKhataWhatsAppGroupSummary(ledger);
    expect(summaryNoUpi).not.toContain('📲 Pay via UPI:');
  });

  it('computes deterministic balances via calculateKhataBalances for complex schema items (title, paidBy, splitBetween, excluded, shares)', () => {
    const ledger = calculateKhataBalances([
      {
        id: 'goa-cab',
        title: 'North Goa Cab',
        amount: 2400,
        paidBy: 'Rohan',
        splitBetween: ['Rohan', 'Ananya', 'Kabir'],
        splitType: 'shares',
        customShares: { Rohan: 1, Ananya: 1, Kabir: 2 }, // Kabir counts as 2x couple share
        paid_by: 'Rohan',
        description: 'North Goa Cab',
        split_type: 'shares',
        included_participants: ['Rohan', 'Ananya', 'Kabir'],
      },
      {
        id: 'thalassa-dinner',
        title: 'Dinner at Thalassa',
        amount: 1600,
        paidBy: 'Kabir',
        splitBetween: ['Rohan', 'Ananya', 'Kabir'],
        excluded: ['Ananya'],
        reason: 'veg / skipped dinner',
        splitType: 'equal',
        paid_by: 'Kabir',
        description: 'Dinner at Thalassa',
        split_type: 'equal',
        included_participants: ['Rohan', 'Ananya', 'Kabir'],
      },
    ]);

    expect(ledger.totalGroupSpendInr).toBe(4000);
    const totalNet = ledger.personSummaries.reduce((acc, p) => acc + p.netBalance, 0);
    expect(Math.round(totalNet * 100)).toBe(0);

    const rohan = ledger.personSummaries.find((p) => p.name === 'Rohan');
    const ananya = ledger.personSummaries.find((p) => p.name === 'Ananya');
    const kabir = ledger.personSummaries.find((p) => p.name === 'Kabir');

    // Cab shares (2400 / 4 = 600 per weight): Rohan 600, Ananya 600, Kabir 1200
    // Dinner shares (1600 / 2, Ananya excluded): Rohan 800, Kabir 800
    expect(rohan?.totalPaid).toBe(2400);
    expect(rohan?.totalShare).toBe(1400);
    expect(rohan?.netBalance).toBe(1000);

    expect(ananya?.totalPaid).toBe(0);
    expect(ananya?.totalShare).toBe(600);
    expect(ananya?.netBalance).toBe(-600);
    expect(ananya?.excludedFrom[0]?.title).toBe('Dinner at Thalassa');
    expect(ananya?.excludedFrom[0]?.reason).toBe('veg / skipped dinner');

    expect(kabir?.totalPaid).toBe(1600);
    expect(kabir?.totalShare).toBe(2000);
    expect(kabir?.netBalance).toBe(-400);

    expect(ledger.settlements.length).toBe(2);
    expect(ledger.naiveTransferCount).toBeGreaterThanOrEqual(ledger.settlements.length);
  });

  it('handles upfront deposits, partial refunds, and direct peer-to-peer settlements with zero rounding drift', () => {
    const depositRefundLedger = calculateKhataBalances([
      {
        id: 'dep-villa',
        type: 'deposit',
        title: 'Goa Villa Advance',
        description: 'Goa Villa Advance',
        amount: 5000,
        paidBy: 'Rohan',
        paid_by: 'Rohan',
        splitBetween: ['Rohan', 'Ananya', 'Kabir'],
        included_participants: ['Rohan', 'Ananya', 'Kabir'],
        split_type: 'equal',
      },
      {
        id: 'ref-villa',
        type: 'refund',
        linkedTo: 'Goa Villa Advance',
        title: 'Villa Partial Refund',
        description: 'Villa Partial Refund',
        amount: 2000,
        paidBy: 'Rohan',
        paid_by: 'Rohan',
        splitBetween: ['Rohan', 'Ananya', 'Kabir'],
        included_participants: ['Rohan', 'Ananya', 'Kabir'],
        split_type: 'equal',
      },
    ]);

    expect(depositRefundLedger.totalGroupSpendInr).toBe(3000);
    const totalNet1 = depositRefundLedger.personSummaries.reduce((acc, p) => acc + p.netBalance, 0);
    expect(Math.round(totalNet1 * 100)).toBe(0);

    const rohan = depositRefundLedger.personSummaries.find((p) => p.name === 'Rohan');
    const ananya = depositRefundLedger.personSummaries.find((p) => p.name === 'Ananya');
    const kabir = depositRefundLedger.personSummaries.find((p) => p.name === 'Kabir');

    expect(rohan?.grossPaidInr).toBe(5000);
    expect(rohan?.hasDepositPaid).toBe(true);
    expect(rohan?.refundedInr).toBe(2000);
    expect(rohan?.totalPaid).toBe(3000);
    expect(rohan?.totalShare).toBe(1000);
    expect(rohan?.netBalance).toBe(2000);

    expect(ananya?.totalShare).toBe(1000);
    expect(ananya?.netBalance).toBe(-1000);
    expect(kabir?.totalShare).toBe(1000);
    expect(kabir?.netBalance).toBe(-1000);

    expect(depositRefundLedger.settlements).toHaveLength(2);

    // Now test direct peer-to-peer settlement ("Sent you ₹1,000 on GPay")
    const withDirectPayLedger = calculateKhataBalances([
      {
        id: 'dep-villa',
        type: 'deposit',
        title: 'Goa Villa Advance',
        description: 'Goa Villa Advance',
        amount: 5000,
        paidBy: 'Rohan',
        paid_by: 'Rohan',
        splitBetween: ['Rohan', 'Ananya', 'Kabir'],
        included_participants: ['Rohan', 'Ananya', 'Kabir'],
        split_type: 'equal',
      },
      {
        id: 'ref-villa',
        type: 'refund',
        linkedTo: 'Goa Villa Advance',
        title: 'Villa Partial Refund',
        description: 'Villa Partial Refund',
        amount: 2000,
        paidBy: 'Rohan',
        paid_by: 'Rohan',
        splitBetween: ['Rohan', 'Ananya', 'Kabir'],
        included_participants: ['Rohan', 'Ananya', 'Kabir'],
        split_type: 'equal',
      },
      {
        id: 'set-ananya',
        type: 'settlement',
        title: 'Sent you on GPay',
        description: 'Sent you on GPay',
        amount: 1000,
        paidBy: 'Ananya',
        paid_by: 'Ananya',
        splitBetween: ['Rohan'],
        included_participants: ['Rohan'],
        split_type: 'equal',
      },
    ]);

    // Total group spend and individual shares stay untouched by direct settlement
    expect(withDirectPayLedger.totalGroupSpendInr).toBe(3000);
    const totalNet2 = withDirectPayLedger.personSummaries.reduce((acc, p) => acc + p.netBalance, 0);
    expect(Math.round(totalNet2 * 100)).toBe(0);

    const rohanAfter = withDirectPayLedger.personSummaries.find((p) => p.name === 'Rohan');
    const ananyaAfter = withDirectPayLedger.personSummaries.find((p) => p.name === 'Ananya');
    const kabirAfter = withDirectPayLedger.personSummaries.find((p) => p.name === 'Kabir');

    expect(rohanAfter?.directReceivedInr).toBe(1000);
    expect(rohanAfter?.netBalance).toBe(1000);
    expect(ananyaAfter?.directSentInr).toBe(1000);
    expect(ananyaAfter?.totalShare).toBe(1000);
    expect(ananyaAfter?.netBalance).toBe(0);
    expect(kabirAfter?.netBalance).toBe(-1000);
    expect(withDirectPayLedger.settlements).toHaveLength(1);
    expect(withDirectPayLedger.settlements[0]).toMatchObject({
      payer: 'Kabir',
      payee: 'Rohan',
      amount: 1000,
    });
  });

  it('matches the Udaipur Hinglish stress-test math key (deposit, refund, exclusions, unequal shares, direct GPay transfer)', () => {
    const ledger = calculateKhataBalances({
      has_payment_info: true,
      settlement_summary: '',
      participants_all: ['Rohan', 'Amit', 'Sneha', 'Priya'],
      expenses: [
        {
          id: 'udaipur-villa-advance',
          type: 'deposit',
          title: 'Airbnb Villa Advance',
          description: 'Airbnb Villa Advance',
          amount: 12000,
          paidBy: 'Rohan',
          paid_by: 'Rohan',
          splitBetween: ['Rohan', 'Amit', 'Sneha', 'Priya'],
          included_participants: ['Rohan', 'Amit', 'Sneha', 'Priya'],
          split_type: 'equal',
        },
        {
          id: 'udaipur-flight-cab',
          type: 'expense',
          title: 'Flight Cab',
          description: 'Flight Cab',
          amount: 2000,
          paidBy: 'Amit',
          paid_by: 'Amit',
          splitBetween: ['Amit', 'Priya'],
          included_participants: ['Amit', 'Priya'],
          excluded: ['Rohan', 'Sneha'],
          split_type: 'equal',
        },
        {
          id: 'udaipur-ambrai-dinner',
          type: 'expense',
          title: 'Dinner at Ambrai',
          description: 'Dinner at Ambrai',
          amount: 3600,
          paidBy: 'Sneha',
          paid_by: 'Sneha',
          splitBetween: ['Rohan', 'Amit', 'Sneha'],
          included_participants: ['Rohan', 'Amit', 'Sneha'],
          excluded: ['Priya'],
          reason: "didn't have alcohol/dinner",
          split_type: 'equal',
        },
        {
          id: 'udaipur-gpay-transfer',
          type: 'settlement',
          linkedTo: 'Airbnb Villa Advance',
          title: 'GPay Villa Advance Transfer',
          description: 'GPay Villa Advance Transfer',
          amount: 1500,
          paidBy: 'Priya',
          paid_by: 'Priya',
          // Stress-test case where AI lists both sender and receiver in splitBetween
          splitBetween: ['Priya', 'Rohan'],
          included_participants: ['Priya', 'Rohan'],
          split_type: 'equal',
        },
        {
          id: 'udaipur-deposit-refund',
          type: 'refund',
          linkedTo: 'Airbnb Villa Advance',
          title: 'Security Deposit Refund',
          description: 'Security Deposit Refund',
          amount: 2000,
          paidBy: 'Rohan',
          paid_by: 'Rohan',
          splitBetween: ['Rohan', 'Amit', 'Sneha', 'Priya'],
          included_participants: ['Rohan', 'Amit', 'Sneha', 'Priya'],
          split_type: 'equal',
        },
        {
          id: 'udaipur-petrol',
          type: 'expense',
          title: 'Petrol',
          description: 'Petrol',
          amount: 2400,
          paidBy: 'Amit',
          paid_by: 'Amit',
          splitBetween: ['Rohan', 'Amit', 'Sneha'],
          included_participants: ['Rohan', 'Amit', 'Sneha'],
          excluded: ['Priya'],
          reason: 'came by train',
          splitType: 'exact',
          split_type: 'custom_amounts',
          customShares: { Rohan: 1200, Amit: 600, Sneha: 600 },
          custom_shares: { Rohan: 1200, Amit: 600, Sneha: 600 },
        },
      ],
      transactions: [],
      upi_contacts: [],
    });

    // Net group spend: 12000 - 2000 + 2000 + 3600 + 2400 = ₹18,000
    expect(ledger.totalGroupSpendInr).toBe(18000);
    expect(ledger.hasCustomSumMismatch).toBe(false);

    // Zero-sum check across all 4 people
    const totalNetPaise = ledger.personSummaries.reduce(
      (sum, p) => sum + Math.round(p.netBalance * 100),
      0,
    );
    expect(totalNetPaise).toBe(0);

    const byName = Object.fromEntries(ledger.personSummaries.map((p) => [p.name, p]));

    expect(byName.Rohan).toMatchObject({
      grossPaidInr: 12000,
      refundedInr: 2000,
      directReceivedInr: 1500,
      totalPaid: 8500,
      totalShare: 4900,
      netBalance: 3600,
    });
    expect(byName.Amit).toMatchObject({
      totalPaid: 4400,
      totalShare: 5300,
      netBalance: -900,
    });
    expect(byName.Sneha).toMatchObject({
      totalPaid: 3600,
      totalShare: 4300,
      netBalance: -700,
    });
    expect(byName.Priya).toMatchObject({
      grossPaidInr: 0,
      directSentInr: 1500,
      totalPaid: 1500,
      totalShare: 3500,
      netBalance: -2000,
    });

    // Settlement entry must preserve Rohan as the direct receiver (not Priya)
    const directPayItem = ledger.expenseBreakdowns.find((b) => b.item.type === 'settlement')?.item;
    expect(directPayItem?.included_participants).toEqual(['Rohan']);

    // Expected minimum UPI settlements (3 exact transfers)
    expect(ledger.settlements).toHaveLength(3);
    expect(
      ledger.settlements.map((s) => ({ payer: s.payer, payee: s.payee, amount: s.amount })),
    ).toEqual([
      { payer: 'Priya', payee: 'Rohan', amount: 2000 },
      { payer: 'Amit', payee: 'Rohan', amount: 900 },
      { payer: 'Sneha', payee: 'Rohan', amount: 700 },
    ]);
  });
});

describe('shareUpiQrToWhatsApp', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses navigator.share with PNG File when navigator.canShare supports files', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);
    vi.stubGlobal('navigator', {
      canShare: canShareMock,
      share: shareMock,
    });

    const pngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const downloadFallback = vi.fn();
    const copyCaption = vi.fn().mockResolvedValue(true);

    const outcome = await shareUpiQrToWhatsApp({
      pngBlob,
      captionText: 'Scan to pay ₹1,200 via UPI (rahul@okicici)',
      onDownloadFallback: downloadFallback,
      onCopyCaption: copyCaption,
    });

    expect(outcome).toBe('shared');
    expect(canShareMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledTimes(1);
    const shareArg = shareMock.mock.calls[0]?.[0] as { files: File[]; title: string; text: string };
    expect(shareArg.files).toHaveLength(1);
    expect(shareArg.files[0]?.name).toBe('upi-khata-qr.png');
    expect(shareArg.files[0]?.type).toBe('image/png');
    expect(shareArg.title).toBe('UPI Khata Settlement');
    expect(shareArg.text).toBe('Scan to pay ₹1,200 via UPI (rahul@okicici)');
    expect(downloadFallback).not.toHaveBeenCalled();
    expect(copyCaption).not.toHaveBeenCalled();
  });

  it('catches AbortError silently when the user dismisses the share sheet', async () => {
    const abortErr = new Error('Share canceled');
    abortErr.name = 'AbortError';
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(true),
      share: vi.fn().mockRejectedValue(abortErr),
    });

    const pngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const downloadFallback = vi.fn();
    const copyCaption = vi.fn().mockResolvedValue(true);

    const outcome = await shareUpiQrToWhatsApp({
      pngBlob,
      captionText: 'Scan to pay ₹1,200 via UPI (rahul@okicici)',
      onDownloadFallback: downloadFallback,
      onCopyCaption: copyCaption,
    });

    expect(outcome).toBe('aborted');
    expect(downloadFallback).not.toHaveBeenCalled();
    expect(copyCaption).not.toHaveBeenCalled();
  });

  it('falls back to downloading PNG and copying caption on desktop when canShare is unsupported', async () => {
    vi.stubGlobal('navigator', {});

    const pngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const downloadFallback = vi.fn();
    const copyCaption = vi.fn().mockResolvedValue(true);

    const outcome = await shareUpiQrToWhatsApp({
      pngBlob,
      captionText: 'Scan to pay ₹1,200 via UPI (rahul@okicici)',
      onDownloadFallback: downloadFallback,
      onCopyCaption: copyCaption,
    });

    expect(outcome).toBe('fallback_saved');
    expect(downloadFallback).toHaveBeenCalledWith(pngBlob, 'upi-khata-qr.png');
    expect(copyCaption).toHaveBeenCalledWith('Scan to pay ₹1,200 via UPI (rahul@okicici)');
  });

  it('falls back cleanly when navigator.canShare throws inside a restrictive mobile WebView', async () => {
    vi.stubGlobal('navigator', {
      canShare: vi.fn(() => {
        throw new TypeError('File sharing unsupported in WebView');
      }),
      share: vi.fn(),
    });

    const pngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const downloadFallback = vi.fn();
    const copyCaption = vi.fn().mockResolvedValue(true);

    const outcome = await shareUpiQrToWhatsApp({
      pngBlob,
      captionText: 'Scan to pay ₹1,200 via UPI (rahul@okicici)',
      onDownloadFallback: downloadFallback,
      onCopyCaption: copyCaption,
    });

    expect(outcome).toBe('fallback_saved');
    expect(downloadFallback).toHaveBeenCalledWith(pngBlob, 'upi-khata-qr.png');
    expect(copyCaption).toHaveBeenCalledWith('Scan to pay ₹1,200 via UPI (rahul@okicici)');
  });
});
