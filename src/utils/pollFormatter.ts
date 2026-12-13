import type { UnresolvedDecision } from '../types';

/**
 * Replaces any stray Unicode replacement characters (\uFFFD) with a clean bullet
 * so broken glyphs never appear in UI previews, clipboard text, or WhatsApp shares.
 */
export function sanitizePollText(text: string): string {
  return String(text ?? '').replace(/\uFFFD/g, '•');
}

export function formatWhatsAppPollText(
  decision: UnresolvedDecision,
  pollNumber?: number,
): string {
  const question = sanitizePollText(
    decision.poll_question.trim() || decision.topic.trim(),
  );
  const options = decision.poll_options
    .map((opt) => sanitizePollText(opt.trim()).replace(/^(?:\d+[.)]\s*)/, ''))
    .filter(Boolean)
    .slice(0, 5);

  const header =
    typeof pollNumber === 'number'
      ? `📊 *POLL ${pollNumber}: ${question}*`
      : `📊 *POLL: ${question}*`;

  const optionLines = options.map((opt, idx) => `${idx + 1}. ${opt}`);

  return sanitizePollText(
    [
      header,
      ...optionLines,
      '_Reply with option number or react to lock it!_',
    ].join('\n'),
  );
}

export function formatAllWhatsAppPollsText(decisions: UnresolvedDecision[]): string {
  if (decisions.length === 0) return '';
  if (decisions.length === 1) {
    return formatWhatsAppPollText(decisions[0]);
  }

  const header = `📊 *Group Catch-Up Polls (${decisions.length} Open Decisions)*`;
  const blocks = decisions.map((decision, idx) =>
    formatWhatsAppPollText(decision, idx + 1),
  );

  return sanitizePollText([header, '', blocks.join('\n\n──────────\n\n')].join('\n'));
}

export function buildWhatsAppPollShareUrl(pollText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(sanitizePollText(pollText))}`;
}
