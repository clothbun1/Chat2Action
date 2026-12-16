import type { CommandModeHint, InputMode } from '../types';

export type SeoRoutePath =
  | '/'
  | '/whatsapp-voice-note-to-text'
  | '/whatsapp-trip-planner'
  | '/whatsapp-khata-split'
  | '/whatsapp-chat-summarizer'
  | '/whatsapp-vyapar-order'
  | '/whatsapp-group-roast'
  | '/privacy'
  | '/terms';

export interface SeoRouteConfig {
  path: SeoRoutePath;
  title: string;
  description: string;
  h1Lead: string;
  h1Highlight: string;
  subtitle: string;
  mode: InputMode;
  contextHint: CommandModeHint;
  toastMessage: string;
}

export const SITE_CANONICAL_ORIGIN = 'https://chat2action.app';

export const GOA_MANALI_TRIP_SAMPLE_CHAT = `Kabir: Guys final kar lo yaar, Goa ya Manali? 18th Dec Friday night nikalna hai aur Monday morning wapas.
Rohan: Goa done hai bro! Vande Bharat ki 4 tickets main book kar raha hu aaj shaam 7 PM tak. Confirmed log apna Aadhaar bhej do.
Meera: Anjuna wala Airbnb ₹14,400 mein lock ho gaya hai 3 nights ka (₹3,600 per head). Maine ₹4,000 advance diya hai, baaki log GPay kar dena.
Siddharth: Main JBL speaker, powerbank aur travel medical kit pack kar raha hu. North Goa scooty rent aur cab kal subah confirm karta hu.
Ananya: Guys Sunday night return flight hai meri, airport drop cab 5:30 PM pe book kar lena please! Also should we rent 2 cars or scooties in Goa?`;

export const SEO_ROUTES: Record<SeoRoutePath, SeoRouteConfig> = {
  '/': {
    path: '/',
    title: 'Chat2Action — Convert WhatsApp Voice Notes & Chats into Tasks, Splits & Replies',
    description:
      'Free, zero-login tool to turn messy WhatsApp chats, voice notes (.opus, .m4a), exported chats (.txt, .zip), and screenshots into clear tasks, ₹ splits, and ready replies.',
    h1Lead: 'Turn messy WhatsApp chats & voice notes into ',
    h1Highlight: 'clear actions.',
    subtitle:
      'Dumped into a 400-message Goa trip group or received a 3-minute voice note while driving? Paste it here. Get the actual tasks, ₹ splits, and a ready reply in 5 seconds.',
    mode: 'text',
    contextHint: 'auto',
    toastMessage: 'Workspace ready — paste any WhatsApp chat or drop a voice note.',
  },
  '/whatsapp-voice-note-to-text': {
    path: '/whatsapp-voice-note-to-text',
    title: 'Convert WhatsApp Voice Notes (.opus & .m4a) to Text & Tasks',
    description:
      'Convert Android .opus/.ogg and iPhone .m4a WhatsApp voice notes into Hinglish, Hindi, or English transcripts, tasks, dates, and replies online with zero login.',
    h1Lead: 'Convert WhatsApp Voice Notes (.opus & .m4a) ',
    h1Highlight: 'to Text & Tasks',
    subtitle:
      'Upload Android .opus/.ogg or iPhone .m4a voice notes in Hinglish, Hindi, or regional languages to get clean transcripts, owners, and replies.',
    mode: 'audio',
    contextHint: 'auto',
    toastMessage: 'Voice Note Converter ready — drop or upload a .opus, .m4a, or .mp3 file.',
  },
  '/whatsapp-trip-planner': {
    path: '/whatsapp-trip-planner',
    title: 'WhatsApp Group Trip Planner & Itinerary Extractor',
    description:
      'Turn chaotic 500-message WhatsApp friend group trip chats into confirmed dates, Goa/Manali booking owners, group polls, and packing checklists in seconds.',
    h1Lead: 'WhatsApp Group Trip Planner & ',
    h1Highlight: 'Itinerary Extractor',
    subtitle:
      'Turn chaotic Goa, Manali, or Kasol group chats into confirmed travel dates, booking owners, group polls, and packing checklists.',
    mode: 'text',
    contextHint: 'trip',
    toastMessage: 'Trip Group mode active — paste your travel chat or load the Goa/Manali trip sample!',
  },
  '/whatsapp-khata-split': {
    path: '/whatsapp-khata-split',
    title: 'WhatsApp Khata & Expense Split Calculator (INR ₹)',
    description:
      'Track who paid whom in WhatsApp group chats, calculate unequal INR (₹) splits with item exclusions, and settle balances cleanly via 1-tap UPI links and QR codes.',
    h1Lead: 'WhatsApp Khata & Expense Split Calculator ',
    h1Highlight: '(INR ₹)',
    subtitle:
      'Track who paid whom, handle unequal shares or item exclusions, calculate INR (₹) splits, and settle balances cleanly via UPI.',
    mode: 'text',
    contextHint: 'khata',
    toastMessage: 'Khata & Splits mode active — paste trip bills or edit the live ₹ split sample!',
  },
  '/whatsapp-chat-summarizer': {
    path: '/whatsapp-chat-summarizer',
    title: 'Summarize Exported WhatsApp Group Chats (.txt & .zip) — Chat2Action',
    description:
      'Paste messy chats or drop exported WhatsApp .txt and .zip archives to summarize 500+ messages, slice by date, and extract tasks, polls, and replies.',
    h1Lead: 'Summarize Exported WhatsApp Group Chats ',
    h1Highlight: '(.txt & .zip)',
    subtitle:
      'Drop an exported WhatsApp group history or paste chaotic forwards—filter by recent days and extract owners, dates, and ready-to-send replies.',
    mode: 'text',
    contextHint: 'auto',
    toastMessage: 'Group Chat Summarizer ready — paste text or upload a .txt / .zip export.',
  },
  '/whatsapp-vyapar-order': {
    path: '/whatsapp-vyapar-order',
    title: 'WhatsApp Order & Dukan Vyapar Parser for Small Businesses — Chat2Action',
    description:
      'Parse Indian Dukan and Vyapar customer WhatsApp orders and kacha bill photos into clean item lists, quantities, INR totals, advance paid, and vendor replies.',
    h1Lead: 'WhatsApp Order & Dukan Vyapar Parser ',
    h1Highlight: 'for Small Businesses',
    subtitle:
      'Extract customer item quantities, rupee rates, delivery deadlines, advance paid, and pending balances from Hinglish messages or bill photos.',
    mode: 'text',
    contextHint: 'dukan',
    toastMessage: 'Vyapar / Order mode active — paste a customer order or attach a kacha bill.',
  },
  '/whatsapp-group-roast': {
    path: '/whatsapp-group-roast',
    title: 'WhatsApp Group Roast & Drama Meter Generator — Chat2Action',
    description:
      'Turn chaotic Friends Gossip WhatsApp chats into a hilarious Hinglish Drama Meter verdict, Most Active Yapper / Plan Canceller / Lurker MVP awards, and shareable Story Card.',
    h1Lead: 'WhatsApp Group Roast & ',
    h1Highlight: 'Drama Meter Generator',
    subtitle:
      'Paste your Friends Gossip chat to get a 1-to-10 Drama Score, witty Hinglish roast verdict, group MVP awards, and a shareable WhatsApp Story Card.',
    mode: 'text',
    contextHint: 'gossip',
    toastMessage: 'Friends Gossip mode active — paste a group chat to get Group Vibe & MVP Stats!',
  },
  '/privacy': {
    path: '/privacy',
    title: 'Privacy Policy — Chat2Action',
    description:
      'Learn how Chat2Action processes WhatsApp chats, voice notes, and screenshots ephemerally without server storage, accounts, or ad trackers.',
    h1Lead: 'Turn messy WhatsApp chats & voice notes into ',
    h1Highlight: 'clear actions.',
    subtitle:
      'Dumped into a 400-message Goa trip group or received a 3-minute voice note while driving? Paste it here. Get the actual tasks, ₹ splits, and a ready reply in 5 seconds.',
    mode: 'text',
    contextHint: 'auto',
    toastMessage: 'Privacy Policy open.',
  },
  '/terms': {
    path: '/terms',
    title: 'Terms of Service — Chat2Action',
    description:
      'Terms of service for Chat2Action, including acceptable use and verifying extracted INR splits and UPI payment handles before paying.',
    h1Lead: 'Turn messy WhatsApp chats & voice notes into ',
    h1Highlight: 'clear actions.',
    subtitle:
      'Dumped into a 400-message Goa trip group or received a 3-minute voice note while driving? Paste it here. Get the actual tasks, ₹ splits, and a ready reply in 5 seconds.',
    mode: 'text',
    contextHint: 'auto',
    toastMessage: 'Terms of Service open.',
  },
};

const LEGACY_TOOL_PARAM_TO_PATH: Record<string, SeoRoutePath> = {
  'voice-note-to-text': '/whatsapp-voice-note-to-text',
  'trip-planner': '/whatsapp-trip-planner',
  'chat-summarizer': '/whatsapp-chat-summarizer',
  'khata-split': '/whatsapp-khata-split',
  'vyapar-order': '/whatsapp-vyapar-order',
  'group-roast': '/whatsapp-group-roast',
};

export function normalizePathname(rawPathname: string): string {
  const trimmed = (rawPathname || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const withoutTrailing = trimmed.replace(/\/+$/, '');
  return withoutTrailing || '/';
}

export function resolveSeoRouteFromLocation(
  pathname: string,
  search: string,
): { route: SeoRouteConfig; isUnknown: boolean; upgradedFromQuery: boolean } {
  const normalized = normalizePathname(pathname);

  if (normalized in SEO_ROUTES) {
    const matchedRoute = SEO_ROUTES[normalized as SeoRoutePath];
    if (normalized === '/' && search) {
      const params = new URLSearchParams(search);
      const legacyTool = params.get('tool')?.trim();
      if (legacyTool && legacyTool in LEGACY_TOOL_PARAM_TO_PATH) {
        return {
          route: SEO_ROUTES[LEGACY_TOOL_PARAM_TO_PATH[legacyTool]],
          isUnknown: false,
          upgradedFromQuery: true,
        };
      }
    }
    return { route: matchedRoute, isUnknown: false, upgradedFromQuery: false };
  }

  return {
    route: SEO_ROUTES['/'],
    isUnknown: true,
    upgradedFromQuery: false,
  };
}

export function routePathForContextAndMode(
  contextHint: CommandModeHint,
  mode: InputMode,
  currentRoutePath: SeoRoutePath,
): SeoRoutePath {
  if (mode === 'audio') {
    return '/whatsapp-voice-note-to-text';
  }
  if (contextHint === 'trip') return '/whatsapp-trip-planner';
  if (contextHint === 'khata') return '/whatsapp-khata-split';
  if (contextHint === 'dukan') return '/whatsapp-vyapar-order';
  if (contextHint === 'gossip') return '/whatsapp-group-roast';
  if (contextHint === 'auto') {
    return currentRoutePath === '/' ? '/' : '/whatsapp-chat-summarizer';
  }
  return '/';
}

export function syncDocumentHeadMetadata(route: SeoRouteConfig): void {
  if (typeof document === 'undefined') return;

  document.title = route.title;

  const canonicalUrl =
    route.path === '/' ? `${SITE_CANONICAL_ORIGIN}/` : `${SITE_CANONICAL_ORIGIN}${route.path}`;

  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) {
      el.setAttribute('content', content);
    }
  };

  setMeta('meta[name="description"]', route.description);
  setMeta('meta[property="og:title"]', route.title);
  setMeta('meta[property="og:description"]', route.description);
  setMeta('meta[property="og:url"]', canonicalUrl);
  setMeta('meta[name="twitter:title"]', route.title);
  setMeta('meta[name="twitter:description"]', route.description);

  const canonicalLink = document.querySelector('link[rel="canonical"]');
  if (canonicalLink) {
    canonicalLink.setAttribute('href', canonicalUrl);
  }
}
