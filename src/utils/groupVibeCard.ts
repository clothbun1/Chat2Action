import type { GroupVibeStats } from '../types';
import { buildAttributedShareUrl } from './attribution';

export function getShareOriginUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://chat2action.app';
}

export function getDisplayBrandHost(): string {
  if (typeof window !== 'undefined' && window.location?.host) {
    return window.location.host;
  }
  return 'chat2action.app';
}

export function formatGroupVibeWhatsAppText(
  stats: GroupVibeStats,
  shareUrl = getShareOriginUrl(),
): string {
  const attributedUrl = shareUrl.includes('utm_source=')
    ? shareUrl
    : buildAttributedShareUrl('roast_card', shareUrl);
  const score = Math.max(1, Math.min(10, Math.round(stats.drama_score || 5)));
  const lines: string[] = [
    `*🔥 Group Drama Meter: ${score}/10*`,
    `_"${stats.drama_verdict}"_`,
    '',
    '🏆 *Group MVP Awards:*',
  ];

  for (const award of stats.mvp_awards.slice(0, 3)) {
    lines.push(`• *${award.title}:* *${award.winner}* — ${award.reason}`);
  }

  lines.push('');
  lines.push(`Roast your own group chat 👉 ${attributedUrl}`);
  return lines.join('\n');
}

export function buildGroupVibeWhatsAppShareUrl(
  stats: GroupVibeStats,
  shareUrl = getShareOriginUrl(),
): string {
  const text = formatGroupVibeWhatsAppText(stats, shareUrl);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Append remaining words and truncate cleanly if needed
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1).trimEnd();
        }
        lines.push(rest === trimmed ? trimmed : `${trimmed}...`);
        return lines;
      }
    }
  }

  lines.push(current);
  return lines.slice(0, maxLines);
}

export async function exportGroupVibeCardPng(
  stats: GroupVibeStats,
  brandHost = getDisplayBrandHost(),
): Promise<void> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas rendering context.');
  }

  // Background gradient (dark slate with warm rose & emerald glow)
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#090D16');
  bgGrad.addColorStop(0.55, '#111827');
  bgGrad.addColorStop(1, '#181020');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Warm rose/amber glow top-right
  const roseGlow = ctx.createRadialGradient(900, 180, 20, 900, 180, 480);
  roseGlow.addColorStop(0, 'rgba(244, 63, 94, 0.28)');
  roseGlow.addColorStop(0.5, 'rgba(245, 158, 11, 0.12)');
  roseGlow.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = roseGlow;
  ctx.fillRect(0, 0, width, height);

  // WhatsApp emerald glow bottom-left
  const emeraldGlow = ctx.createRadialGradient(180, 1150, 20, 180, 1150, 480);
  emeraldGlow.addColorStop(0, 'rgba(37, 211, 102, 0.22)');
  emeraldGlow.addColorStop(1, 'rgba(37, 211, 102, 0)');
  ctx.fillStyle = emeraldGlow;
  ctx.fillRect(0, 0, width, height);

  // Outer story card frame
  const cardX = 56;
  const cardY = 56;
  const cardW = width - 112;
  const cardH = height - 112;

  const borderGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  borderGrad.addColorStop(0, 'rgba(244, 63, 94, 0.85)');
  borderGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.75)');
  borderGrad.addColorStop(1, 'rgba(37, 211, 102, 0.85)');

  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = borderGrad;
  ctx.stroke();

  // Header
  ctx.fillStyle = '#FB7185';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('FRIENDS GOSSIP RECAP', cardX + 52, cardY + 78);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 48px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Group Vibe & MVP Stats', cardX + 52, cardY + 136);

  // Drama Meter Box
  const score = Math.max(1, Math.min(10, Math.round(stats.drama_score || 5)));
  const dramaBoxX = cardX + 48;
  const dramaBoxY = cardY + 176;
  const dramaBoxW = cardW - 96;
  const dramaBoxH = 264;

  drawRoundedRectPath(ctx, dramaBoxX, dramaBoxY, dramaBoxW, dramaBoxH, 24);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.stroke();

  ctx.fillStyle = '#FCD34D';
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`🔥 Drama Level: ${score}/10`, dramaBoxX + 36, dramaBoxY + 62);

  // 10-segment Drama Gauge
  const segCount = 10;
  const segGap = 12;
  const meterW = dramaBoxW - 72;
  const segW = (meterW - segGap * (segCount - 1)) / segCount;
  const meterY = dramaBoxY + 88;
  const meterH = 22;

  for (let i = 0; i < segCount; i++) {
    const sx = dramaBoxX + 36 + i * (segW + segGap);
    drawRoundedRectPath(ctx, sx, meterY, segW, meterH, 8);
    if (i < score) {
      if (i < 4) ctx.fillStyle = '#25D366';
      else if (i < 7) ctx.fillStyle = '#F59E0B';
      else ctx.fillStyle = '#F43F5E';
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    }
    ctx.fill();
  }

  // Drama verdict quote
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  const verdictLines = wrapTextLines(ctx, `"${stats.drama_verdict}"`, dramaBoxW - 72, 3);
  verdictLines.forEach((line, idx) => {
    ctx.fillText(line, dramaBoxX + 36, dramaBoxY + 162 + idx * 38);
  });

  // Awards Section
  const awardsStartY = dramaBoxY + dramaBoxH + 40;
  const awardBoxH = 196;
  const awardGap = 24;
  const awards = stats.mvp_awards.slice(0, 3);

  awards.forEach((award, idx) => {
    const ay = awardsStartY + idx * (awardBoxH + awardGap);
    drawRoundedRectPath(ctx, dramaBoxX, ay, dramaBoxW, awardBoxH, 22);
    ctx.fillStyle = 'rgba(17, 24, 39, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle =
      idx === 0
        ? 'rgba(37, 211, 102, 0.4)'
        : idx === 1
          ? 'rgba(244, 63, 94, 0.4)'
          : 'rgba(245, 158, 11, 0.4)';
    ctx.stroke();

    ctx.fillStyle = idx === 0 ? '#34D399' : idx === 1 ? '#FB7185' : '#FBBF24';
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(award.title, dramaBoxX + 32, ay + 48);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(award.winner, dramaBoxX + 32, ay + 92);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 23px "Plus Jakarta Sans", system-ui, sans-serif';
    const reasonLines = wrapTextLines(ctx, award.reason, dramaBoxW - 64, 2);
    reasonLines.forEach((rLine, rIdx) => {
      ctx.fillText(rLine, dramaBoxX + 32, ay + 134 + rIdx * 32);
    });
  });

  // Viral Watermark Footer
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`Analyzed by Chat2Action • ${brandHost}`, cardX + 52, cardY + cardH - 44);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((resultBlob) => {
      if (resultBlob) resolve(resultBlob);
      else reject(new Error('Failed to generate PNG image blob.'));
    }, 'image/png');
  });

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat2action-group-roast-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
