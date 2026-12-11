import type { UnresolvedDecision } from '../types';

const NUMBER_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'] as const;

export function formatWhatsAppPollText(
  decision: UnresolvedDecision,
  pollNumber?: number,
): string {
  const question = decision.poll_question.trim() || decision.topic.trim();
  const options = decision.poll_options
    .map((opt) => opt.trim())
    .filter(Boolean)
    .slice(0, 5);

  const header =
    typeof pollNumber === 'number'
      ? `📊 *POLL ${pollNumber}: ${question}*`
      : `📊 *POLL: ${question}*`;

  const optionLines = options.map((opt, idx) => {
    const badge = NUMBER_EMOJIS[idx] ?? `${idx + 1}.`;
    return `${badge} ${opt}`;
  });

  return [
    header,
    '',
    ...optionLines,
    '',
    '_Reply with option number or react to lock it!_',
  ].join('\n');
}

export function formatAllWhatsAppPollsText(decisions: UnresolvedDecision[]): string {
  if (decisions.length === 0) return '';
  if (decisions.length === 1) {
    return formatWhatsAppPollText(decisions[0]);
  }

  const header = `🗳️ *Group Catch-Up Polls (${decisions.length} Open Decisions)*`;
  const blocks = decisions.map((decision, idx) =>
    formatWhatsAppPollText(decision, idx + 1),
  );

  return [header, '', blocks.join('\n\n──────────\n\n')].join('\n');
}

export function buildWhatsAppPollShareUrl(pollText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(pollText)}`;
}
