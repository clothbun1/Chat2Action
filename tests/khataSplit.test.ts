import { describe, expect, it } from 'vitest';
import {
  buildUpiIntentUri,
  collectVerifiedUpiIdsFromText,
  computeKhataSplitLedger,
  isValidUpiHandle,
} from '../src/utils/khataSplit';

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

  it('validates and builds safe UPI intent URIs', () => {
    expect(isValidUpiHandle('rahul@okicici')).toBe(true);
    expect(isValidUpiHandle('bad handle')).toBe(false);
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
});
