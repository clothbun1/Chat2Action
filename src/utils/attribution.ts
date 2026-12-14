export const ATTRIBUTION_SESSION_STORAGE_KEY = 'chat2action_attribution';

export interface UtmAttribution {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  captured_at: string;
}

export type ShareAttributionMedium = 'summary_footer' | 'roast_card';

export function captureInitialUtmAttribution(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source')?.trim() || null;
    const utmMedium = params.get('utm_medium')?.trim() || null;
    const utmCampaign = params.get('utm_campaign')?.trim() || null;

    if (!utmSource && !utmMedium && !utmCampaign) {
      return null;
    }

    const payload: UtmAttribution = {
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      captured_at: new Date().toISOString(),
    };

    window.sessionStorage.setItem(
      ATTRIBUTION_SESSION_STORAGE_KEY,
      JSON.stringify(payload),
    );
    return payload;
  } catch {
    return null;
  }
}

export function readCapturedUtmAttribution(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UtmAttribution;
  } catch {
    return null;
  }
}

export function buildAttributedShareUrl(
  medium: ShareAttributionMedium,
  baseOrigin?: string,
): string {
  const origin =
    (baseOrigin && baseOrigin.trim()) ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://chat2action.app');

  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams({
    utm_source: 'whatsapp_share',
    utm_medium: medium,
  });

  return `${cleanOrigin}/?${params.toString()}`;
}
