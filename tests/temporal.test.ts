import { describe, expect, it } from 'vitest';
import {
  compareIndianDates,
  mergeDatesAndMilestones,
  parseIndianDateString,
} from '../src/utils/temporal';

describe('temporal Indian DD/MM/YYYY parser', () => {
  it('parses DD/MM/YYYY strictly without US MM/DD confusion', () => {
    const parsed = parseIndianDateString('09/12/2026, 06:30 PM');
    expect(parsed).not.toBeNull();
    expect(parsed?.isoString).toBe('2026-12-09T18:30:00');
    expect(parsed?.hasTime).toBe(true);
  });

  it('rejects impossible calendar dates like 31/02/2026', () => {
    expect(parseIndianDateString('31/02/2026')).toBeNull();
    expect(parseIndianDateString('Not specified')).toBeNull();
  });

  it('sorts earlier Indian dates before later dates and unspecified last', () => {
    const items = ['Not specified', '15/01/2027', '09/12/2026, 09:00 AM', '09/12/2026, 06:00 PM'];
    const sorted = [...items].sort(compareIndianDates);
    expect(sorted).toEqual([
      '09/12/2026, 09:00 AM',
      '09/12/2026, 06:00 PM',
      '15/01/2027',
      'Not specified',
    ]);
  });

  it('merges and deduplicates overlapping key dates and corporate milestones', () => {
    const merged = mergeDatesAndMilestones(
      [
        {
          event: 'Client Demo',
          deadline_raw: 'kal subah 10:30 AM',
          deadline_standardized: '18/12/2026, 10:30 AM',
          deadline_relative_label: 'Tomorrow 10:30 AM',
        },
      ],
      [
        { title: 'Client demo (pre-poned)', when: '18/12/2026, 10:30 AM' },
        { title: 'Checkout Fix EOD', when: '17/12/2026, 07:00 PM' },
      ],
    );

    expect(merged).toHaveLength(2);
    expect(merged[0].event).toBe('Checkout Fix EOD');
    expect(merged[1].event).toBe('Client Demo');
  });
});

