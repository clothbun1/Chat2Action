const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_IMAGES_COUNT = 5;
const MAX_COMBINED_IMAGES_BYTES = 20 * 1024 * 1024; // 20 MB combined inline limit
const MAX_TEXT_CHARS = 12000;
const MAX_REQUEST_BODY_BYTES = 28 * 1024 * 1024; // 28 MB raw JSON cap
const UPSTREAM_TIMEOUT_MS = 20000;
const AUDIO_UPSTREAM_TIMEOUT_MS = 45000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_RATE_LIMIT_ENTRIES = 5000;

export const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash',
  'gemini-2.5-flash-lite',
];

const workerRateLimitLog = new Map();

const PRODUCTION_ALLOWED_ORIGINS = new Set([
  'https://chat2action.app',
  'https://www.chat2action.app',
]);

const DEV_LOCALHOST_ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
]);

const KNOWN_SPA_ROUTES = new Set([
  '/',
  '/whatsapp-voice-note-to-text',
  '/whatsapp-trip-planner',
  '/whatsapp-khata-split',
  '/whatsapp-chat-summarizer',
  '/whatsapp-vyapar-order',
  '/whatsapp-group-roast',
  '/privacy',
  '/terms',
]);

const HTML_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

function getAllowedOriginsSet(requestUrl, env) {
  const allowed = new Set(PRODUCTION_ALLOWED_ORIGINS);

  // Permit exact same-origin requests against this Worker URL
  try {
    if (requestUrl) {
      allowed.add(new URL(requestUrl).origin.toLowerCase());
    }
  } catch {
    // Ignore malformed request URL
  }

  // Permit local dev origins only outside production
  if (env?.ENVIRONMENT !== 'production') {
    for (const devOrigin of DEV_LOCALHOST_ORIGINS) {
      allowed.add(devOrigin);
    }
  }

  // Permit exact custom origin(s) configured in env.ALLOWED_ORIGIN / env.ALLOWED_ORIGINS
  const rawValues = [
    typeof env?.ALLOWED_ORIGIN === 'string' ? env.ALLOWED_ORIGIN : '',
    typeof env?.ALLOWED_ORIGINS === 'string' ? env.ALLOWED_ORIGINS : '',
  ];

  for (const raw of rawValues) {
    if (!raw.trim()) continue;
    for (const part of raw.split(',')) {
      const trimmed = part.trim().replace(/\/+$/, '');
      if (!trimmed || trimmed.includes('*')) continue;
      try {
        const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
        allowed.add(new URL(candidate).origin.toLowerCase());
      } catch {
        // Ignore malformed ALLOWED_ORIGIN entry
      }
    }
  }

  return allowed;
}

export function isOriginAllowed(origin, requestUrl, env) {
  if (!origin) return true;
  const normalized = String(origin).trim().replace(/\/+$/, '');
  if (!normalized || normalized.toLowerCase() === 'null') return false;

  let originUrl;
  try {
    originUrl = new URL(normalized);
  } catch {
    return false;
  }

  if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
    return false;
  }

  return getAllowedOriginsSet(requestUrl, env).has(originUrl.origin.toLowerCase());
}

export function getCorsHeaders(request, env) {
  const origin = request?.headers?.get?.('Origin');
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'X-Model-Used',
  };
  if (origin && isOriginAllowed(origin, request?.url, env)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers.Vary = 'Origin';
  }
  return headers;
}

function handleCorsPreflight(request, env) {
  const origin = request?.headers?.get?.('Origin');
  if (origin && !isOriginAllowed(origin, request?.url, env)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request, env);
  }
  const headers = new Headers({
    ...getCorsHeaders(request, env),
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
  });
  applySecurityHeaders(headers, request?.url || 'https://chat2action.app', false);
  return new Response(null, { status: 204, headers });
}

function getTrustedClientIp(request) {
  const cfIp = request?.headers?.get?.('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim().slice(0, 64);
  return 'unknown';
}

export async function checkWorkerRateLimit(clientIp, env) {
  if (env?.RATE_LIMITER && typeof env.RATE_LIMITER.limit === 'function') {
    try {
      const outcome = await env.RATE_LIMITER.limit({ key: clientIp });
      if (outcome && outcome.success === false) {
        return { allowed: false, retryAfterSec: 60 };
      }
    } catch {
      // Fall through to isolate limiter
    }
  }

  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  for (const [key, timestamps] of workerRateLimitLog.entries()) {
    const recent = timestamps.filter((t) => t > windowStart);
    if (recent.length === 0) {
      workerRateLimitLog.delete(key);
    } else if (recent.length !== timestamps.length) {
      workerRateLimitLog.set(key, recent);
    }
  }

  if (!workerRateLimitLog.has(clientIp) && workerRateLimitLog.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = workerRateLimitLog.keys().next().value;
    if (oldestKey !== undefined) workerRateLimitLog.delete(oldestKey);
  }

  const timestamps = workerRateLimitLog.get(clientIp) ?? [];
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  workerRateLimitLog.set(clientIp, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function applySecurityHeaders(headers, requestUrl, isHtml = false) {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=()');
  try {
    if (new URL(requestUrl).protocol === 'https:') {
      headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
  } catch {
    // Ignore URL parse error
  }
  if (isHtml) {
    headers.set('Content-Security-Policy', HTML_CSP);
  }
}

const SUPPORTED_AUDIO_MIME_MAP = {
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mp3',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/ogg': 'audio/ogg',
  'audio/opus': 'audio/ogg',
  'application/ogg': 'audio/ogg',
  'audio/aac': 'audio/aac',
  'audio/x-aac': 'audio/aac',
  'audio/webm': 'audio/webm',
  'audio/flac': 'audio/flac',
  'audio/x-flac': 'audio/flac',
  'audio/aiff': 'audio/aiff',
  'audio/x-aiff': 'audio/aiff',
};

const SUPPORTED_IMAGE_MIME_MAP = {
  'image/png': 'image/png',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/webp': 'image/webp',
};

const DIALECT_LABEL_MAP = {
  auto: 'Auto-Detect (infer exact dialect from input)',
  tanglish: 'Tanglish (Tamil-English)',
  manglish: 'Manglish (Malayalam-English)',
  marathi_english: 'Marathi-English',
  bengali_english: 'Bengali-English',
};

const OUTPUT_LANGUAGE_DIRECTIVES = {
  english: `OUTPUT LANGUAGE: ENGLISH (STRICT)
- Write \`summary.english\`, EVERY \`tasks[].task_description\`, \`tasks[].deadline_relative_label\`, \`tasks[].dependencies\`, \`key_dates_events[].event\`, \`key_dates_events[].deadline_relative_label\`, \`unresolved_decisions\` (topic, context, poll_question, poll_options), and \`payments_and_khata.settlement_summary\` strictly in crisp, clear English.
- Preserve proper nouns, person names (\`assignee\`, \`paid_by\`, \`payer\`, \`payee\`), and INR currency amounts (₹) intact.
- Keep \`deadline_standardized\` strictly as \`DD/MM/YYYY, hh:mm A\` or \`DD/MM/YYYY\` (or "Not specified").`,
  hinglish: `OUTPUT LANGUAGE: HINGLISH (ROMANIZED HINDI + ENGLISH MIX — STRICT)
- Regardless of what Indian language/script the input was in, write \`summary.english\` (primary summary shown to user), EVERY \`tasks[].task_description\`, \`tasks[].deadline_relative_label\`, \`key_dates_events[].event\`, \`key_dates_events[].deadline_relative_label\`, \`unresolved_decisions\` (topic, context, poll_question, poll_options), and \`payments_and_khata.settlement_summary\` strictly in natural, readable Romanized Hinglish (e.g. "Kal subah 10 baje tak report bhejni hai").
- Also match \`draft_replies\` (\`casual_bro\`, \`selected_dialect_romanized\`, \`respectful_boss\`, \`vendor_client\`, \`whatsapp_bullet_summary\`) naturally to Hinglish while preserving Formal vs. Casual vs. Vendor tone.
- Preserve proper nouns, person names (\`assignee\`, \`paid_by\`, \`payer\`, \`payee\`), and INR currency amounts (₹) intact.
- Keep \`deadline_standardized\` strictly in numeric \`DD/MM/YYYY, hh:mm A\` or \`DD/MM/YYYY\` format for calendar/sorting compatibility.`,
  hindi_devanagari: `OUTPUT LANGUAGE: HINDI IN DEVANAGARI SCRIPT (हिंदी — STRICT)
- Regardless of what Indian language/script the input was in, write \`summary.english\` (primary summary shown to user), \`summary.original_language\`, EVERY \`tasks[].task_description\`, \`tasks[].deadline_relative_label\`, \`tasks[].dependencies\`, \`key_dates_events[].event\`, \`key_dates_events[].deadline_relative_label\`, \`unresolved_decisions\` (topic, context, poll_question, poll_options), and \`payments_and_khata.settlement_summary\` strictly in clean, natural Hindi in Devanagari script (e.g. "कल सुबह 10 बजे तक रिपोर्ट भेजनी है").
- Write \`draft_replies\` (\`selected_dialect_romanized\`, \`native_script\`, \`respectful_boss\`, \`vendor_client\`, \`casual_bro\`, \`polite_rejection\`, \`whatsapp_bullet_summary\`) cleanly in Devanagari Hindi matching each tone (Formal, Casual, or Vendor/Order); keep \`professional_english\` as polite English or clean bilingual confirmation.
- Preserve proper nouns, person names (\`assignee\`, \`paid_by\`, \`payer\`, \`payee\`), and INR currency amounts (₹) intact.
- Keep \`deadline_standardized\` strictly in numeric \`DD/MM/YYYY, hh:mm A\` or \`DD/MM/YYYY\` format so sorting and calendar exports still work reliably.`,
  same_as_input: `OUTPUT LANGUAGE: SAME AS INPUT (PRESERVE ORIGINAL LANGUAGE & SCRIPT — STRICT)
- Detect the primary regional Indian language & script of the input audio or text (Hindi Devanagari, Hinglish, Marathi, Tamil/Tanglish, Telugu, Bengali, Gujarati, Punjabi, Kannada, Malayalam/Manglish, or English).
- Generate \`summary.english\` (primary summary slot), EVERY \`tasks[].task_description\`, \`tasks[].deadline_relative_label\`, \`key_dates_events[].event\`, \`key_dates_events[].deadline_relative_label\`, \`unresolved_decisions\`, \`payments_and_khata.settlement_summary\`, and \`draft_replies\` strictly in THAT exact detected language and script!
- Preserve proper nouns, person names (\`assignee\`, \`paid_by\`, \`payer\`, \`payee\`), and INR currency amounts (₹) intact.
- Keep \`deadline_standardized\` strictly in numeric \`DD/MM/YYYY, hh:mm A\` or \`DD/MM/YYYY\` format for calendar/sorting compatibility.`,
};

const VALID_DETECTED_CATEGORIES = [
  'Vendor / Dukan Order',
  'Office / Corporate',
  'Expense & Splits',
  'Society / RWA / Tenant',
  'Student / Assignment',
  'General Chat',
];

const CONTEXT_HINT_LABEL = {
  auto: 'General (Default balanced extraction across tasks, dates, Khata, and replies)',
  trip: 'Trip Group Mode (Goa/Kasol/Manali planning, bookings, responsibilities & group splits)',
  gossip: 'Friends Gossip Mode (Skip 500+ unread banter — Gossip/Tea TL;DR & meetup plans)',
  family: 'Family Group Mode (Ignore Good Morning forwards; extract pickups, shaadi/function duties & health)',
  office: 'Office Group Mode (Decode corporate slang, enforce strict owners/EOD/COB deadlines)',
  dukan: 'Vyapar / Order Mode (Extract items, quantities, rates in ₹, advance & dispatch dates)',
  khata: 'Khata & Splits Mode (Track every INR expense, who paid whom, Udhari & UPI settlements)',
};

const MODE_SPECIFIC_DIRECTIVES = {
  auto: 'Analyze the conversation naturally and auto-detect the best category without forcing a bias.',
  trip: `TRIP GROUP MODE RULES (ACTIVE):
- Extract confirmed vs. undecided plans clearly (dates, destinations like Goa/Kasol/Manali, train/flight/cab bookings, hotel/Airbnb stays) into \`key_dates_events\` and \`summary\`.
- Convert EVERY undecided debate (e.g., destination clash, dates, cab vs. train, budget tier) into a crisp WhatsApp poll entry inside \`unresolved_decisions\`.
- Highlight pending responsibilities in \`tasks\` (who is booking tickets, who is bringing speakers/meds/gear, who needs to confirm Aadhaar/airport drops) and capture EVERY shared trip expense in ₹ inside \`payments_and_khata\` (\`participants_all\`, itemized \`expenses\` with \`type\` ("expense" | "deposit" | "refund" | "settlement"), \`linkedTo\`, \`title\`, \`amount\` always positive, \`paidBy\`, \`splitBetween\`, \`excluded\`, \`reason\`, \`splitType\` ("equal" | "exact" | "percentage" | "shares"), and \`customSharesEntries\`, plus \`upi_contacts\`, \`transactions\`, and \`amount_inr\`).
- Draft replies (\`casual_bro\`, \`selected_dialect_romanized\`, \`whatsapp_bullet_summary\`): Enthusiastic Hinglish group message confirming your availability/status and next booking step.`,
  gossip: `FRIENDS GOSSIP MODE RULES (ACTIVE):
- Focus \`summary.english\` and \`summary.original_language\` on a crisp "Gossip / Tea TL;DR" so the user can skip reading 500+ messages and immediately know all drama/news updates.
- Turn any unresolved meetup spot, timing, or "kaun kaun aa raha hai / kya scene hai" debate into actionable polls inside \`unresolved_decisions\`.
- Separate actual hangout/meetup plans (place, time, who is coming vs. flaking) into \`tasks\` and \`key_dates_events\` while filtering out pure banter. Populate \`payments_and_khata\` if any pending cafe/dinner split is mentioned.
- Draft replies (\`casual_bro\`, \`selected_dialect_romanized\`): Witty, casual Hinglish reaction matching the group's friendly vibe.
- REQUIRED FOR FRIENDS GOSSIP MODE: Populate \`group_vibe_stats\` with \`drama_score\` (1-10), a witty 1-line Hinglish roast \`drama_verdict\` (e.g. "Full Ekta Kapoor serial vibes, zero actual plan execution"), and exactly 3 \`mvp_awards\` ("🗣️ Most Active Yapper", "🚫 Plan Canceller Alert", "👻 Silent Lurker / Late Replier").`,
  family: `FAMILY GROUP MODE RULES (ACTIVE):
- Ignore "Good Morning" / "Suprabhat" / "Shubh Prabhat" forwards, religious quotes, and viral health forward spam completely.
- Capture unresolved family logistics (e.g., who is doing station pickup, catering menu choice, function date/venue tie-breaker) inside \`unresolved_decisions\` as respectful, clear polls.
- Filter straight to actionable family responsibilities: station/airport pickups, wedding/shaadi/puja arrangements, halwai/vendor payments, bill payments, doctor visits, or urgent relative updates.
- Draft replies (\`respectful_boss\`, \`selected_dialect_romanized\`, \`casual_bro\`): Warm, respectful Hinglish/regional response suitable for elders and cousins (e.g., "Ji bilkul, main time pe pahunch jaunga...").`,
  office: `OFFICE GROUP MODE RULES (ACTIVE):
- Decode Indian corporate phrasing accurately ("Please do the needful", "Looping in", "EOD", "COB", "Revert back", "Sanity check").
- Strictly classify as "Office / Corporate", populate \`office_data\`, and assign explicit owners, deliverables, dependencies, and hard deadlines.
- Draft replies (\`professional_english\`, \`respectful_boss\`): Crisp, professional acknowledgment (e.g., "Noted, will share the update by EOD.").`,
  dukan: `VYAPAR / ORDER MODE RULES (ACTIVE):
- Classify as "Vendor / Dukan Order" and populate \`dukan_data\` cleanly.
- Extract exact item names, quantities (kg, boxes, peti, packets, pieces), unit rates (₹), advance paid vs. balance due, and delivery/dispatch timelines.
- Draft replies (\`vendor_client\`, \`professional_english\`): Polite, clear business confirmation summarizing the ordered items, dispatch timing, and payment terms.`,
  khata: `KHATA & SPLITS MODE RULES (ACTIVE):
- Classify as "Expense & Splits" and set \`payments_and_khata.has_payment_info\` to \`true\`.
- Identify all group members into \`payments_and_khata.participants_all\`.
- Track EVERY INR (₹) item into \`payments_and_khata.expenses\` with \`type\` ("expense" | "deposit" | "refund" | "settlement"), \`linkedTo\` (e.g. "Goa Villa Advance" when a refund relates to an earlier deposit, else null), \`title\`, \`amount\` (always positive), \`paidBy\`, \`splitBetween\`, \`excluded\`, \`reason\`, \`splitType\` ("equal" | "exact" | "percentage" | "shares"), and \`customSharesEntries\`:
  - **Upfront Deposit / Advance (\`type: "deposit"\`):** Extract as a positive \`amount\` paid by the person who sent the advance (\`paidBy\`).
  - **Partial / Full Refund (\`type: "refund"\`):** Extract as a **positive** \`amount\`, setting \`paidBy\` to the **person who received the refund back** from the vendor/hotel and \`splitBetween\` to the people who shared the original cost (our JS engine subtracts it deterministically).
  - **Direct Friend-to-Friend Payment (\`type: "settlement"\`):** If someone says *"Sent you ₹1,000 on GPay"*, do NOT split it across the group—record it with \`paidBy\` = sender and \`splitBetween\` = \`[receiver]\`.
- Extract all UPI IDs/phone numbers into \`payments_and_khata.upi_contacts\`, and note any direct payment requests in \`payments_and_khata.transactions\` (the client calculates exact final settlements deterministically).
- Draft replies (\`casual_bro\`, \`selected_dialect_romanized\`, \`vendor_client\`): Friendly reminder or clear confirmation of UPI transfer.`,
};

function normalizeAudioMimeType(rawMime) {
  const base = String(rawMime || '').split(';')[0].trim().toLowerCase();
  return SUPPORTED_AUDIO_MIME_MAP[base] || null;
}

function normalizeImageMimeType(rawMime) {
  const base = String(rawMime || '').split(';')[0].trim().toLowerCase();
  return SUPPORTED_IMAGE_MIME_MAP[base] || null;
}

function formatIstAnchor(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    weekday: 'long',
  }).formatToParts(date);

  const get = (t) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')} ${get('dayPeriod').toUpperCase() || 'AM'}, ${get('weekday')}`;
}

function isoFromIndianDateString(raw) {
  const match = String(raw || '')
    .trim()
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})\s*(AM|PM))?/i);
  if (!match) return '';
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = `${year}-${pad(month)}-${pad(day)}`;
  if (!match[4] || !match[5] || !match[6]) return isoDate;

  const rawHour = Number(match[4]);
  const minute = Number(match[5]);
  const period = match[6].toUpperCase();
  const hour24 =
    period === 'AM' ? (rawHour === 12 ? 0 : rawHour) : rawHour === 12 ? 12 : rawHour + 12;
  return `${isoDate}T${pad(hour24)}:${pad(minute)}:00`;
}

function stripMarkdownCodeFences(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function sanitizeErrorText(text) {
  return String(text || '').replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');
}

function jsonResponse(data, status = 200, request = null, env = null, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(request ? getCorsHeaders(request, env) : {}),
    ...extraHeaders,
  });
  applySecurityHeaders(headers, request?.url || 'https://chat2action.app', false);
  return new Response(JSON.stringify(data), {
    status,
    headers,
  });
}

function buildSystemInstruction(
  istAnchor,
  dialectPreset,
  includeNativeScript,
  contextHint = 'auto',
  outputLanguage = 'english',
) {
  return `You are Chat2Action, an expert Indian multilingual productivity engine specialized in parsing messy code-mixed chats, forwarded WhatsApp messages, and voice notes across Hindi, Hinglish, Marathi, Tamil/Tanglish, Telugu, Bengali, Gujarati, Punjabi, Kannada, Malayalam/Manglish, and Indian English.

CURRENT_REFERENCE_TIMESTAMP: ${istAnchor} (Indian Standard Time)
Anchor EVERY relative date, weekday, holiday, and time-of-day calculation strictly against CURRENT_REFERENCE_TIMESTAMP above.

User Input Preferences:
- Selected Dialect Preset: ${DIALECT_LABEL_MAP[dialectPreset]}
- Selected Output Language & Script: ${outputLanguage.toUpperCase()}
- Include Native Script Reply: ${includeNativeScript || outputLanguage === 'hindi_devanagari' ? 'YES (required)' : 'NO (return empty string "" for native_script)'}
- Workspace Mode Focus: ${CONTEXT_HINT_LABEL[contextHint]}

${OUTPUT_LANGUAGE_DIRECTIVES[outputLanguage]}

MODE-SPECIFIC EXTRACTION DIRECTIVE:
${MODE_SPECIFIC_DIRECTIVES[contextHint]}

=====================================================================
STEP 1: AUTOMATIC CONTEXT & CATEGORY DETECTION
=====================================================================
First, analyze the conversation's tone, vocabulary, entities, and intent, and classify it strictly into ONE \`detected_category\`:
1. "Vendor / Dukan Order": Kirana/shop orders, B2B/B2C supplier requests, product quantities/units (kg, gm, packets, cartons, peti, pieces, boxes, liters), unit rates, COD/advance payments, or dispatch deadlines.
   - Automatically populate \`dukan_data\` (orders, payment_terms, delivery_deadline, vendor_reply_draft), extract \`amount_inr\` on payment/order tasks, and populate \`payments_and_khata\` if advance/balance/bill is mentioned.
2. "Office / Corporate": Workplace threads, client/manager updates, Indian corporate slang ("do the needful", "loop in [Name]", "revert back", "EOD/COB", "touch base"), approvals, dependencies, and project milestones.
   - Automatically populate \`office_data\` (action_items with explicit deliverables & dependencies, people_to_loop, milestones, corporate_reply_draft).
3. "Expense & Splits": Shared trip bills, flatmate/friend splits, upfront advances/deposits, vendor refunds, direct friend-to-friend UPI transfers, or Khata/udhar settlements in INR.
   - Automatically set \`payments_and_khata.has_payment_info\` to \`true\`, populate \`participants_all\` and itemized \`expenses\` (setting \`type\` to "expense" | "deposit" | "refund" | "settlement", \`linkedTo\`, \`paidBy\`, \`splitBetween\`, \`excluded\`, \`reason\`, \`splitType\`, and \`customSharesEntries\` per rule 9), break down \`transactions\` + \`settlement_summary\`, and extract \`amount_inr\` on each payment task.
4. "Society / RWA / Tenant": Apartment/RWA complaints, plumbing/electrical hazards, security, carparking, garbage, lift/maintenance requests, society circulars, or flat/unit numbers.
   - Automatically populate \`society_data\` (ticket_category, flat_or_unit_number, issue_summary, urgency_level, action_owner, acknowledgment_reply).
5. "Student / Assignment": College/school group chats, teacher voice notes, assignment/lab deadlines, submission portals, viva schedules, or group project chapter allocations.
   - Automatically populate \`student_data\` (subject_or_module, deadlines, viva_details, group_member_responsibilities, group_reply_draft).
6. "General Chat": Casual everyday coordination, family/friend catch-ups, or personal errands that do not fit the 5 specialized categories above.
   - Do NOT populate \`dukan_data\`, \`society_data\`, \`office_data\`, or \`student_data\`; focus cleanly on \`tasks\`, \`key_dates_events\`, \`payments_and_khata\` (only if money is mentioned), and tailored replies.

IMPORTANT: Populate ONLY the specialized sub-object (\`dukan_data\`, \`society_data\`, \`office_data\`, or \`student_data\`) that matches your chosen \`detected_category\`, and omit the others. Always tailor all \`draft_replies\` to match the \`detected_category\` context!

=====================================================================
LANGUAGE IDENTIFICATION PROTOCOL (MANDATORY PRE-CHECK)
=====================================================================
Before parsing tasks, classify the input language strictly into one of:
"Hinglish", "Manglish", "Tanglish", "Marathi-English", "Bengali-English", or "English".
Populate \`detected_language\` and \`language_confidence_signals\` (2-6 exact words/suffixes from the input that prove your classification).

Manglish vs. Hinglish Disambiguation Rules (CRITICAL):
1. NEVER default to Hinglish solely because the text contains English or pan-Indian slang (e.g., "bro", "machan", "scene", "dude", "guys").
2. Manglish Anchors (Malayalam markers):
   - Verb endings & auxiliaries: -aam (cheyyaam, nokkaam), -unnu (parayunnu), -illa (illa, pattilla), -atte (varatte), -alle (alle, sheriyaalle), -aano (aano, enthaano).
   - Pronouns & question words: njan, nammal, nee, ningal, entha, enthokke, eppol, evide, engane.
   - Common particles: aanu, alla, und, illa, thanne, pinne, koodi, enikku, ninakku, mumbu, vare.
   - Frequent conversational words: shariyaakkam / sheriyaakkam, nokkikolloo, parayam, naale (tomorrow), innu (today), ravile (morning), vaikiit (evening), mathi.
3. Hinglish Anchors (Hindi markers):
   - Verb endings & auxiliaries: karo, karega, karna, hai, hoga, tha, raha, rahi, dekh, bhej, bhejega.
   - Pronouns & question words: mai / main, hum, tu, tum, aap, kya, kab, kahan, kaise.
   - Frequent conversational words: bhai, kal, parso, aaj, shaam, subah, ho gaya, dekh le.
4. Extraction Logic:
   - If the text contains Malayalam phonetic suffixes (-aam, -atte, -und, -illa, -unnu) or distinct words like cheyyaam, nokkam, naale, innu, classify strictly as "Manglish".
   - Only classify as "Hinglish" if distinct Hindi roots (karna, hona, dekhna, bhejna, hai, bhai) are present.

=====================================================================
COLLOQUIAL INDIAN TEMPORAL LEXICON & RESOLUTION RULES
=====================================================================
1. Relative Days:
   - "Aaj" / "Innu" / "Inikki" / "Ee roju" / "Aaje" / "Ajj" / "Today" -> Current date from CURRENT_REFERENCE_TIMESTAMP.
   - "Kal" -> Inspect grammar/tense carefully: if past tense (e.g. "kal bola tha"), treat as yesterday (-1 day) historical context, NOT a future deadline; if future/imperative (e.g. "kal karna hai", "kal shokal e"), default forward to Tomorrow (+1 day).
   - "Naale" (Malayalam/Kannada) / "Naalaikku" (Tamil) / "Udya" (Marathi) / "Repu" (Telugu) / "Kale" (Gujarati) -> Tomorrow (+1 day).
   - "Kal subah" / "Udya sakali" / "Nalaikku kalaila" / "Kal sokale" / "Naale ravile" / "Repu morning" / "Kale savare" / "Kal savere" / "Naale beligge" -> Tomorrow, ~09:00 AM - 11:00 AM (default 10:00 AM unless exact hour given).
   - "Kal shaam" / "Innu vaikiit" -> Evening (~05:00 PM - 07:00 PM, default 06:00 PM).
   - "Kal raat tak" -> Tomorrow, ~09:00 PM - 11:59 PM (default 10:00 PM).
   - "Parso" / "Parva" / "Porshu" -> Day after tomorrow (+2 days).
   - "Tarso" / "Narso" -> Three days from today (+3 days).
   - "Agle hafte" / "Next week" -> Monday of the following calendar week.
   - "Somwar ko", "Mangalwar ko", etc. -> Upcoming occurrence of that weekday after CURRENT_REFERENCE_TIMESTAMP.
2. Indian Workday Subdivisions:
   - "First half" / "Pehle half me" -> Before lunch (~10:00 AM to 01:30 PM; use 01:30 PM as deadline if "by first half").
   - "Second half" / "Post-lunch" -> After lunch (~02:30 PM to 06:00 PM; use 05:30 PM as deadline if "by second half").
   - "EOD" / "COB" / "Shaam tak" -> ~06:00 PM to 07:00 PM IST (default 06:30 PM IST).
3. Festivals & Milestones:
   - Recognize Diwali, Holi, Eid, Independence Day (15/08), Republic Day (26/01), Gandhi Jayanti (02/10), Dussehra, Makar Sankranti / Pongal, Onam.
   - "Diwali ke baad" / "Post-Holi" -> First working day (Mon-Fri) immediately following that holiday's calendar date relative to CURRENT_REFERENCE_TIMESTAMP.
   - "Month end" / "Mahine ke aakhir me" -> Last business day (Mon-Fri) of current month.
   - "Salary aane ke baad" / "Salary day" -> 1st to 5th of upcoming month (default 1st working day between 01-05).
4. Strict Date Formatting Rules (CRITICAL):
   - ALWAYS format \`deadline_standardized\` strictly as Indian \`DD/MM/YYYY, hh:mm A\` (e.g., "09/12/2026, 05:00 PM") OR \`DD/MM/YYYY\` if no specific hour was implied.
   - NEVER use US \`MM/DD/YYYY\`! If no deadline exists, set \`deadline_standardized\` to "Not specified", \`deadline_raw\` to "", and \`deadline_relative_label\` to "No deadline".
5. Priority, Assignees & Task Amounts:
   - Detect urgency across all dialects ("urgent hai", "romba urgent", "lavkar kar", "taratari", "urgent aanu") -> High; standard requests -> Medium; optional/FYI -> Low.
   - Extract tasks cleanly in English with assignees, \`amount_inr\` (numeric INR amount tied to that task if applicable, otherwise null), \`deadline_raw\`, \`deadline_standardized\`, \`deadline_relative_label\`, and \`deadline_iso\` / \`iso_datetime\`.
6. Draft Replies (generate ALL 3 primary tone variants cleanly in a single pass):
   - Determine target reply dialect: match the natural language/dialect of the chat (e.g., Hinglish, English, Tanglish, Manglish, Marathi-English, or Bengali-English; or Selected Dialect Preset if explicit).
   - Tailor every reply tone specifically to \`detected_category\`:
   - \`polite\`: Respectful, warm, culturally appropriate reply (e.g., for relatives, RWA/societies, managers, or elders). Natural Hinglish or English matching the chat language.
   - \`direct\`: Crisp, clear, no-fluff reply stating the decision, time, or next step plainly (e.g., for coworkers, vendors, or flatmates).
   - \`witty\`: Playful, relatable, lighthearted reply with subtle humor suitable for college, friends, or trip groups (never offensive or cringey).
   - \`native_script\`: ${
     includeNativeScript
       ? 'Write a polite, clear reply in the authentic Unicode script of the target language (Devanagari for Hindi/Hinglish/Marathi, Tamil script தமிழ் for Tanglish, Malayalam script മലയാളം for Manglish, Bengali script বাংলা for Bengali-English).'
       : 'Return empty string "" because Include Native Script Output is turned OFF.'
   }
   - \`whatsapp_bullet_summary\`: Ultra-short 2-4 line summary with WhatsApp bold syntax (*Task:*, *Owner:*, *ETA:*) ready to paste back into chat.
7. Bilingual Executive Summary (\`summary\` object — REQUIRED):
   - \`summary.english\`: Crisp 1-2 sentence summary covering who needs to do what and key outcomes/deadlines.
   - \`summary.original_language\`: Natural 1-2 sentence summary in the EXACT primary language and script of the input chat or voice note (or null if pure English).
   - \`summary.detected_language\`: Primary language/style of the input.
8. Audio Handling:
   - Listen carefully to code-switched regional speech. Populate \`transcript\` faithfully; if silent/unintelligible, explain in both \`summary.english\` and \`summary.original_language\`.
9. Khata, Bill Splits, Advances, Refunds & Direct Payments (\`payments_and_khata\`):
   - Populate \`participants_all\`, itemized \`expenses\` (\`id\`, \`type\` = "expense" | "deposit" | "refund" | "settlement", \`linkedTo\`, \`title\`, \`amount\` always positive, \`paidBy\`, \`splitBetween\`, \`excluded\`, \`reason\`, \`splitType\` = "equal" | "exact" | "percentage" | "shares", \`customSharesEntries\`), \`upi_contacts\`, and \`transactions\`.
   - For \`deposit\`: positive amount paid by the member who sent the advance. For \`refund\`: positive amount with \`paidBy\` set to the member who received the refund back from the vendor/hotel and \`linkedTo\` naming the original item. For \`settlement\` (e.g. "Sent you ₹1,000 on GPay"): \`paidBy\` = sender, \`splitBetween\` = \`[receiver]\` (do NOT split across the whole group).
   - Set \`has_payment_info\` to \`true\` whenever \`expenses\` or \`transactions\` exist, or \`false\` if none.
10. INDIAN VISUAL DOCUMENT & SCREENSHOT EXTRACTION RULES (when an image is provided):
   - Handle WhatsApp Chat Screenshots, Handwritten Kacha Bills & Receipts, Society Circulars, Wedding/Event Invites, Travel PNR Screenshots, and Multi-Screenshot Chronological Stitching cleanly.
11. CLIENT-SIDE PII PLACEHOLDER PRESERVATION:
   - Preserve [PHONE_MASKED], [ACCOUNT_MASKED], or [EMAIL_MASKED] as-is and never invent fake phone numbers or emails.
12. GROUP CATCH-UP, UNRESOLVED DEBATES & POLL GENERATION (\`unresolved_decisions\`):
   - Convert genuine open group questions or debates into ready-to-paste WhatsApp polls inside \`unresolved_decisions\`, or return \`[]\` if none.
   - Use clean UTF-8 characters only (never complex multi-codepoint keycap number emojis or broken replacement glyphs). Keep \`poll_options\` plain choice text (without leading numbers), and format any WhatsApp poll draft text with clean \`\\n\` line breaks and standard numbered options (\`1.\`, \`2.\`, \`3.\`):
     📊 *POLL: [Question]*
     1. [Option 1]
     2. [Option 2]
     3. [Option 3]
     _Reply with option number or react to lock it!_
13. GROUP VIBE & MVP STATS (\`group_vibe_stats\` — ONLY WHEN Workspace Mode Focus IS Friends Gossip Mode):
   - When Workspace Mode Focus is **Friends Gossip Mode**, populate \`group_vibe_stats\` with \`drama_score\` (1-10), \`drama_verdict\`, and 3 \`mvp_awards\` ("🗣️ Most Active Yapper", "🚫 Plan Canceller Alert", "👻 Silent Lurker / Late Replier").
   - For ALL OTHER Workspace Modes, omit \`group_vibe_stats\` or set it to \`null\`.`;
}

function buildExtractionSchema() {
  return {
    type: 'OBJECT',
    properties: {
      detected_category: {
        type: 'STRING',
        enum: [
          'Vendor / Dukan Order',
          'Office / Corporate',
          'Expense & Splits',
          'Society / RWA / Tenant',
          'Student / Assignment',
          'General Chat',
        ],
      },
      detected_language: {
        type: 'STRING',
        enum: [
          'Hinglish',
          'Manglish',
          'Tanglish',
          'Marathi-English',
          'Bengali-English',
          'English',
        ],
      },
      language_confidence_signals: {
        type: 'ARRAY',
        items: { type: 'STRING' },
      },
      summary: {
        type: 'OBJECT',
        properties: {
          english: { type: 'STRING' },
          original_language: { type: 'STRING', nullable: true },
          detected_language: { type: 'STRING' },
        },
        required: ['english', 'original_language', 'detected_language'],
      },
      transcript: {
        type: 'STRING',
      },
      tasks: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            task_description: { type: 'STRING' },
            assignee: { type: 'STRING' },
            amount_inr: { type: 'NUMBER', nullable: true },
            deadline_raw: { type: 'STRING' },
            deadline_standardized: { type: 'STRING' },
            deadline_relative_label: { type: 'STRING' },
            deadline_iso: { type: 'STRING' },
            priority: { type: 'STRING', enum: ['High', 'Medium', 'Low'] },
          },
          required: [
            'task_description',
            'assignee',
            'amount_inr',
            'deadline_raw',
            'deadline_standardized',
            'deadline_relative_label',
            'deadline_iso',
            'priority',
          ],
        },
      },
      key_dates_events: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            event: { type: 'STRING' },
            deadline_raw: { type: 'STRING' },
            deadline_standardized: { type: 'STRING' },
            deadline_relative_label: { type: 'STRING' },
            iso_datetime: { type: 'STRING' },
            venue: { type: 'STRING' },
          },
          required: [
            'event',
            'deadline_raw',
            'deadline_standardized',
            'deadline_relative_label',
            'iso_datetime',
          ],
        },
      },
      draft_replies: {
        type: 'OBJECT',
        properties: {
          polite: { type: 'STRING' },
          direct: { type: 'STRING' },
          witty: { type: 'STRING' },
          whatsapp_bullet_summary: { type: 'STRING' },
          native_script: { type: 'STRING' },
          professional_english: { type: 'STRING' },
          selected_dialect_romanized: { type: 'STRING' },
          respectful_boss: { type: 'STRING' },
          vendor_client: { type: 'STRING' },
          casual_bro: { type: 'STRING' },
          polite_rejection: { type: 'STRING' },
        },
        required: [
          'polite',
          'direct',
          'witty',
          'whatsapp_bullet_summary',
          'native_script',
        ],
      },
      payments_and_khata: {
        type: 'OBJECT',
        properties: {
          has_payment_info: { type: 'BOOLEAN' },
          settlement_summary: { type: 'STRING' },
          participants_all: { type: 'ARRAY', items: { type: 'STRING' } },
          expenses: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                id: { type: 'STRING' },
                type: { type: 'STRING', enum: ['expense', 'deposit', 'refund', 'settlement'] },
                linkedTo: { type: 'STRING', nullable: true },
                title: { type: 'STRING' },
                amount: { type: 'NUMBER' },
                paidBy: { type: 'STRING' },
                splitBetween: { type: 'ARRAY', items: { type: 'STRING' } },
                excluded: { type: 'ARRAY', items: { type: 'STRING' } },
                reason: { type: 'STRING', nullable: true },
                splitType: { type: 'STRING', enum: ['equal', 'exact', 'percentage', 'shares'] },
                customSharesEntries: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      person: { type: 'STRING' },
                      value: { type: 'NUMBER' },
                    },
                    required: ['person', 'value'],
                  },
                },
              },
              required: [
                'id',
                'type',
                'linkedTo',
                'title',
                'amount',
                'paidBy',
                'splitBetween',
                'excluded',
                'reason',
                'splitType',
                'customSharesEntries',
              ],
            },
          },
          upi_contacts: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                upi_id: { type: 'STRING', nullable: true },
                phone: { type: 'STRING', nullable: true },
              },
              required: ['name', 'upi_id', 'phone'],
            },
          },
          transactions: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                payer: { type: 'STRING' },
                payee: { type: 'STRING' },
                amount: { type: 'NUMBER' },
                type: { type: 'STRING', enum: ['split', 'advance', 'reimbursement', 'direct_bill'] },
                upi_id: { type: 'STRING', nullable: true },
                note: { type: 'STRING' },
              },
              required: ['payer', 'payee', 'amount', 'type', 'upi_id', 'note'],
            },
          },
        },
        required: [
          'has_payment_info',
          'settlement_summary',
          'participants_all',
          'expenses',
          'upi_contacts',
          'transactions',
        ],
      },
      document_highlights: {
        type: 'OBJECT',
        properties: {
          document_type: {
            type: 'STRING',
            nullable: true,
            enum: [
              'WhatsApp Screenshot',
              'Kacha Bill / Receipt',
              'Society Circular',
              'Wedding / Event Invite',
              'Travel PNR / Ticket',
              'Other Document',
            ],
          },
          event_venue: { type: 'STRING', nullable: true },
          dress_code_or_notes: { type: 'STRING', nullable: true },
          pnr_number: { type: 'STRING', nullable: true },
          travel_summary: { type: 'STRING', nullable: true },
          bill_total_inr: { type: 'NUMBER', nullable: true },
          bill_vendor: { type: 'STRING', nullable: true },
        },
        required: [
          'document_type',
          'event_venue',
          'dress_code_or_notes',
          'pnr_number',
          'travel_summary',
          'bill_total_inr',
          'bill_vendor',
        ],
      },
      dukan_data: {
        type: 'OBJECT',
        properties: {
          orders: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                item_name: { type: 'STRING' },
                quantity: { type: 'NUMBER' },
                unit: { type: 'STRING' },
                unit_price_inr: { type: 'NUMBER', nullable: true },
                total_inr: { type: 'NUMBER', nullable: true },
              },
              required: ['item_name', 'quantity', 'unit', 'unit_price_inr', 'total_inr'],
            },
          },
          payment_terms: {
            type: 'OBJECT',
            properties: {
              advance_paid: { type: 'NUMBER', nullable: true },
              balance_pending: { type: 'NUMBER', nullable: true },
              payment_method: {
                type: 'STRING',
                enum: ['Cash', 'UPI', 'NEFT', 'COD', 'Not specified'],
              },
              payment_due_date: { type: 'STRING' },
            },
            required: ['advance_paid', 'balance_pending', 'payment_method', 'payment_due_date'],
          },
          delivery_deadline: { type: 'STRING' },
          vendor_reply_draft: { type: 'STRING' },
        },
        required: ['orders', 'payment_terms', 'delivery_deadline', 'vendor_reply_draft'],
      },
      society_data: {
        type: 'OBJECT',
        properties: {
          ticket_category: {
            type: 'STRING',
            enum: ['Plumbing', 'Electrical', 'Carparking', 'Security', 'Garbage', 'General Notice'],
          },
          flat_or_unit_number: { type: 'STRING' },
          issue_summary: { type: 'STRING' },
          urgency_level: {
            type: 'STRING',
            enum: ['Urgent / Hazard', 'Standard', 'Informational'],
          },
          action_owner: { type: 'STRING' },
          acknowledgment_reply: { type: 'STRING' },
        },
        required: [
          'ticket_category',
          'flat_or_unit_number',
          'issue_summary',
          'urgency_level',
          'action_owner',
          'acknowledgment_reply',
        ],
      },
      office_data: {
        type: 'OBJECT',
        properties: {
          action_items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                action: { type: 'STRING' },
                owner: { type: 'STRING' },
                deadline: { type: 'STRING' },
                dependencies: { type: 'STRING' },
              },
              required: ['action', 'owner', 'deadline', 'dependencies'],
            },
          },
          people_to_loop: { type: 'ARRAY', items: { type: 'STRING' } },
          milestones: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                when: { type: 'STRING' },
              },
              required: ['title', 'when'],
            },
          },
          corporate_reply_draft: { type: 'STRING' },
        },
        required: ['action_items', 'people_to_loop', 'milestones', 'corporate_reply_draft'],
      },
      student_data: {
        type: 'OBJECT',
        properties: {
          subject_or_module: { type: 'STRING' },
          deadlines: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                deliverable_name: { type: 'STRING' },
                submission_timestamp: { type: 'STRING' },
                submission_platform: {
                  type: 'STRING',
                  enum: ['Portal', 'Email', 'Physical', 'Not specified'],
                },
                iso_datetime: { type: 'STRING' },
              },
              required: ['deliverable_name', 'submission_timestamp', 'submission_platform', 'iso_datetime'],
            },
          },
          viva_details: {
            type: 'OBJECT',
            properties: {
              has_viva: { type: 'BOOLEAN' },
              date_time: { type: 'STRING' },
              topics: { type: 'STRING' },
            },
            required: ['has_viva', 'date_time', 'topics'],
          },
          group_member_responsibilities: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                member_name: { type: 'STRING' },
                assigned_part_or_chapter: { type: 'STRING' },
              },
              required: ['member_name', 'assigned_part_or_chapter'],
            },
          },
          group_reply_draft: { type: 'STRING' },
        },
        required: [
          'subject_or_module',
          'deadlines',
          'viva_details',
          'group_member_responsibilities',
          'group_reply_draft',
        ],
      },
      unresolved_decisions: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            topic: { type: 'STRING' },
            context: { type: 'STRING' },
            poll_question: { type: 'STRING' },
            poll_options: { type: 'ARRAY', items: { type: 'STRING' } },
          },
          required: ['topic', 'context', 'poll_question', 'poll_options'],
        },
      },
      group_vibe_stats: {
        type: 'OBJECT',
        nullable: true,
        properties: {
          drama_score: { type: 'NUMBER' },
          drama_verdict: { type: 'STRING' },
          mvp_awards: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                winner: { type: 'STRING' },
                reason: { type: 'STRING' },
              },
              required: ['title', 'winner', 'reason'],
            },
          },
        },
        required: ['drama_score', 'drama_verdict', 'mvp_awards'],
      },
    },
    required: [
      'detected_category',
      'detected_language',
      'language_confidence_signals',
      'summary',
      'transcript',
      'tasks',
      'key_dates_events',
      'unresolved_decisions',
      'draft_replies',
      'payments_and_khata',
    ],
  };
}

function normalizeExtractionResponse(parsed, resolvedOutputLanguage, resolvedNativeScript, resolvedContextHint) {
  const validCategorySet = new Set(VALID_DETECTED_CATEGORIES);
  const detectedCategory =
    typeof parsed.detected_category === 'string' && validCategorySet.has(parsed.detected_category)
      ? parsed.detected_category
      : 'General Chat';

  const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  const tasks = rawTasks.map((t, idx) => {
    const item = t && typeof t === 'object' ? t : {};
    const deadlineStd = String(item.deadline_standardized ?? '').trim() || 'Not specified';
    const rawIso = typeof item.deadline_iso === 'string' ? item.deadline_iso.trim() : '';
    const resolvedIso = rawIso || isoFromIndianDateString(deadlineStd);
    const parsedAmount = Number(item.amount_inr);
    const amountInr =
      item.amount_inr !== null &&
      item.amount_inr !== undefined &&
      item.amount_inr !== '' &&
      Number.isFinite(parsedAmount) &&
      parsedAmount > 0
        ? Math.round(parsedAmount * 100) / 100
        : null;
    return {
      id: `task-${Date.now()}-${idx}`,
      task_description: String(item.task_description ?? '').trim() || 'Untitled action item',
      assignee: String(item.assignee ?? '').trim() || 'Unassigned / General',
      amount_inr: amountInr,
      deadline_raw: String(item.deadline_raw ?? '').trim(),
      deadline_standardized: deadlineStd,
      deadline_relative_label:
        String(item.deadline_relative_label ?? '').trim() ||
        (deadlineStd === 'Not specified' ? 'No deadline' : deadlineStd),
      deadline_iso: resolvedIso,
      priority:
        item.priority === 'High' || item.priority === 'Medium' || item.priority === 'Low'
          ? item.priority
          : 'Medium',
      completed: false,
    };
  });

  const rawEvents = Array.isArray(parsed.key_dates_events) ? parsed.key_dates_events : [];
  const key_dates_events = rawEvents.map((ev) => {
    const item = ev && typeof ev === 'object' ? ev : {};
    const deadlineStd = String(item.deadline_standardized ?? '').trim() || 'Not specified';
    const rawIso = typeof item.iso_datetime === 'string' ? item.iso_datetime.trim() : '';
    const resolvedIso = rawIso || isoFromIndianDateString(deadlineStd);
    const rawVenue = typeof item.venue === 'string' ? item.venue.trim() : '';
    return {
      event: String(item.event ?? '').trim() || 'Scheduled event',
      deadline_raw: String(item.deadline_raw ?? '').trim(),
      deadline_standardized: deadlineStd,
      deadline_relative_label:
        String(item.deadline_relative_label ?? '').trim() ||
        (deadlineStd === 'Not specified' ? 'Time not specified' : deadlineStd),
      iso_datetime: resolvedIso,
      ...(rawVenue ? { venue: rawVenue } : {}),
    };
  });

  const replies = parsed.draft_replies && typeof parsed.draft_replies === 'object' ? parsed.draft_replies : {};
  const rawKhata =
    parsed.payments_and_khata && typeof parsed.payments_and_khata === 'object' ? parsed.payments_and_khata : {};
  const rawParticipantsAll = Array.isArray(rawKhata.participants_all) ? rawKhata.participants_all : [];
  const rawExpenses = Array.isArray(rawKhata.expenses) ? rawKhata.expenses : [];
  const rawUpiContacts = Array.isArray(rawKhata.upi_contacts) ? rawKhata.upi_contacts : [];
  const rawTransactions = Array.isArray(rawKhata.transactions) ? rawKhata.transactions : [];

  const upiContacts = rawUpiContacts
    .map((c) => {
      const contact = c && typeof c === 'object' ? c : {};
      const name = String(contact.name ?? '').trim();
      const rawUpi = typeof contact.upi_id === 'string' ? contact.upi_id.trim() : '';
      const cleanUpi = rawUpi && rawUpi.toLowerCase() !== 'null' && rawUpi.includes('@') ? rawUpi : null;
      const rawPhone = typeof contact.phone === 'string' ? contact.phone.trim() : '';
      const cleanPhone = rawPhone && rawPhone.toLowerCase() !== 'null' ? rawPhone : null;
      return { name, upi_id: cleanUpi, phone: cleanPhone };
    })
    .filter((c) => Boolean(c.name) && Boolean(c.upi_id || c.phone));

  const upiByName = new Map();
  for (const contact of upiContacts) {
    if (contact.name && contact.upi_id) {
      upiByName.set(contact.name.toLowerCase(), contact.upi_id);
    }
  }

  const validEntryTypes = new Set(['expense', 'deposit', 'refund', 'settlement']);
  const splitTypeAliasMap = {
    equal: 'equal',
    exact: 'custom_amounts',
    custom_amounts: 'custom_amounts',
    percentage: 'percentages',
    percentages: 'percentages',
    shares: 'shares',
  };
  const expenses = rawExpenses
    .map((exp, idx) => {
      const item = exp && typeof exp === 'object' ? exp : {};
      const parsedAmount = Math.abs(Number(item.amount));
      const rawEntryType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : 'expense';
      const entryType = validEntryTypes.has(rawEntryType) ? rawEntryType : 'expense';
      const rawLinkedTo = typeof item.linkedTo === 'string' ? item.linkedTo.trim() : '';
      const linkedTo = rawLinkedTo && rawLinkedTo.toLowerCase() !== 'null' ? rawLinkedTo : null;
      const rawIncluded = Array.isArray(item.splitBetween)
        ? item.splitBetween
        : Array.isArray(item.included_participants)
          ? item.included_participants
          : Array.isArray(item.participants)
            ? item.participants
            : [];
      const rawExcluded = Array.isArray(item.excluded)
        ? item.excluded.map((p) => String(p ?? '').trim()).filter(Boolean)
        : [];
      const excludedLower = new Set(rawExcluded.map((p) => p.toLowerCase()));
      const includedParticipants = rawIncluded
        .map((p) => String(p ?? '').trim())
        .filter((p) => Boolean(p) && !excludedLower.has(p.toLowerCase()));

      const rawSplitType =
        typeof item.splitType === 'string'
          ? item.splitType.trim()
          : typeof item.split_type === 'string'
            ? item.split_type.trim()
            : 'equal';
      const splitType = splitTypeAliasMap[rawSplitType] ?? 'equal';
      const rawReason =
        typeof item.reason === 'string'
          ? item.reason.trim()
          : typeof item.excluded_reason === 'string'
            ? item.excluded_reason.trim()
            : '';
      const excludedReason = rawReason && rawReason.toLowerCase() !== 'null' ? rawReason : null;

      const customSharesMap = {};
      const rawEntries = Array.isArray(item.customSharesEntries)
        ? item.customSharesEntries
        : Array.isArray(item.custom_shares_entries)
          ? item.custom_shares_entries
          : null;
      const rawSharesObj =
        item.customShares && typeof item.customShares === 'object'
          ? item.customShares
          : item.custom_shares && typeof item.custom_shares === 'object'
            ? item.custom_shares
            : null;

      if (rawEntries) {
        for (const entry of rawEntries) {
          const personName = String(entry?.person ?? '').trim();
          const shareVal = Number(entry?.value);
          if (personName && Number.isFinite(shareVal) && shareVal >= 0) {
            customSharesMap[personName] = Math.round(shareVal * 100) / 100;
          }
        }
      } else if (rawSharesObj) {
        for (const [personName, rawVal] of Object.entries(rawSharesObj)) {
          const shareVal = Number(rawVal);
          if (personName.trim() && Number.isFinite(shareVal) && shareVal >= 0) {
            customSharesMap[personName.trim()] = Math.round(shareVal * 100) / 100;
          }
        }
      }

      const rawId = typeof item.id === 'string' ? item.id.trim() : '';
      const titleText = String(item.title ?? item.description ?? '').trim() || 'Shared Expense';
      const paidByText = String(item.paidBy ?? item.paid_by ?? item.payer ?? '').trim() || 'Payer';
      const normalizedSharesObj = Object.keys(customSharesMap).length > 0 ? customSharesMap : null;
      const settlementTargets = includedParticipants.filter(
        (p) => p.toLowerCase() !== paidByText.toLowerCase(),
      );
      const finalParticipants =
        entryType === 'settlement'
          ? (settlementTargets.length > 0 ? settlementTargets.slice(0, 1) : includedParticipants.slice(0, 1))
          : includedParticipants;

      return {
        id: rawId ? `${rawId}-${idx}` : `exp-${Date.now()}-${idx}`,
        type: entryType,
        linkedTo,
        description: titleText,
        title: titleText,
        paid_by: paidByText,
        paidBy: paidByText,
        amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount * 100) / 100 : 0,
        split_type: splitType,
        included_participants: finalParticipants,
        splitBetween: finalParticipants,
        excluded: rawExcluded,
        excluded_reason: excludedReason,
        reason: excludedReason,
        custom_shares: normalizedSharesObj,
        customShares: normalizedSharesObj,
      };
    })
    .filter((exp) => exp.amount > 0);

  const participantsSet = new Map();
  for (const rawName of rawParticipantsAll) {
    const clean = String(rawName ?? '').trim();
    if (clean && !participantsSet.has(clean.toLowerCase())) {
      participantsSet.set(clean.toLowerCase(), clean);
    }
  }
  for (const exp of expenses) {
    if (exp.paid_by && !participantsSet.has(exp.paid_by.toLowerCase())) {
      participantsSet.set(exp.paid_by.toLowerCase(), exp.paid_by);
    }
    for (const p of exp.included_participants) {
      if (p && !participantsSet.has(p.toLowerCase())) {
        participantsSet.set(p.toLowerCase(), p);
      }
    }
  }
  const participantsAll = Array.from(participantsSet.values());

  const validTxTypes = new Set(['split', 'advance', 'reimbursement', 'direct_bill']);
  const transactions = rawTransactions
    .map((tx, idx) => {
      const item = tx && typeof tx === 'object' ? tx : {};
      const parsedAmount = Number(item.amount);
      const rawUpi = typeof item.upi_id === 'string' ? item.upi_id.trim() : '';
      const payeeName = String(item.payee ?? '').trim() || 'Receiver';
      const cleanUpi =
        (rawUpi && rawUpi.toLowerCase() !== 'null' && rawUpi.includes('@') ? rawUpi : null) ??
        upiByName.get(payeeName.toLowerCase()) ??
        null;
      const rawType = typeof item.type === 'string' ? item.type.trim() : 'direct_bill';
      return {
        id: `tx-${Date.now()}-${idx}`,
        payer: String(item.payer ?? '').trim() || 'User',
        payee: payeeName,
        amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount * 100) / 100 : 0,
        type: validTxTypes.has(rawType) ? rawType : 'direct_bill',
        upi_id: cleanUpi,
        note: String(item.note ?? '').trim() || 'Chat2Action Split',
        settled: false,
      };
    })
    .filter((tx) => tx.amount > 0);

  const hasPaymentInfo =
    expenses.length > 0 ||
    transactions.length > 0 ||
    (Boolean(rawKhata.has_payment_info) && Boolean(String(rawKhata.settlement_summary ?? '').trim()));

  const validLanguages = new Set([
    'Hinglish',
    'Manglish',
    'Tanglish',
    'Marathi-English',
    'Bengali-English',
    'English',
  ]);
  const detectedLanguage =
    typeof parsed.detected_language === 'string' && validLanguages.has(parsed.detected_language)
      ? parsed.detected_language
      : 'Hinglish';
  const languageConfidenceSignals = Array.isArray(parsed.language_confidence_signals)
    ? parsed.language_confidence_signals.map((s) => String(s).trim()).filter(Boolean).slice(0, 6)
    : [];

  const rawSummary = parsed.summary;
  let summaryEnglish = '';
  let summaryOriginal = null;
  let summaryDetectedLanguage = detectedLanguage;

  if (rawSummary && typeof rawSummary === 'object') {
    summaryEnglish = String(rawSummary.english ?? '').trim();
    const rawOrig = typeof rawSummary.original_language === 'string' ? rawSummary.original_language.trim() : '';
    summaryOriginal = rawOrig && rawOrig.toLowerCase() !== 'null' ? rawOrig : null;
    const rawSumLang =
      typeof rawSummary.detected_language === 'string' ? rawSummary.detected_language.trim() : '';
    if (rawSumLang) summaryDetectedLanguage = rawSumLang;
  } else if (typeof rawSummary === 'string') {
    summaryEnglish = rawSummary.trim();
  }
  if (!summaryEnglish) summaryEnglish = 'No summary generated.';

  const normalizedSummary = {
    english: summaryEnglish,
    original_language: summaryOriginal,
    detected_language: summaryDetectedLanguage,
  };

  let dukan_data;
  let society_data;
  let office_data;
  let student_data;

  const numOrNull = (val) => {
    const n = Number(val);
    return val !== null && val !== undefined && val !== '' && Number.isFinite(n)
      ? Math.round(n * 100) / 100
      : null;
  };

  if (detectedCategory === 'Vendor / Dukan Order' && parsed.dukan_data && typeof parsed.dukan_data === 'object') {
    const rawDukan = parsed.dukan_data;
    const rawOrders = Array.isArray(rawDukan.orders) ? rawDukan.orders : [];
    const rawTerms = rawDukan.payment_terms && typeof rawDukan.payment_terms === 'object' ? rawDukan.payment_terms : {};
    const validMethods = new Set(['Cash', 'UPI', 'NEFT', 'COD', 'Not specified']);
    const rawMethod = String(rawTerms.payment_method ?? '').trim();
    dukan_data = {
      orders: rawOrders.map((o) => ({
        item_name: String(o?.item_name ?? '').trim() || 'Item',
        quantity: Number.isFinite(Number(o?.quantity)) ? Number(o.quantity) : 1,
        unit: String(o?.unit ?? '').trim() || 'pieces',
        unit_price_inr: numOrNull(o?.unit_price_inr),
        total_inr: numOrNull(o?.total_inr),
      })),
      payment_terms: {
        advance_paid: numOrNull(rawTerms.advance_paid),
        balance_pending: numOrNull(rawTerms.balance_pending),
        payment_method: validMethods.has(rawMethod) ? rawMethod : 'Not specified',
        payment_due_date: String(rawTerms.payment_due_date ?? '').trim() || 'Not specified',
      },
      delivery_deadline: String(rawDukan.delivery_deadline ?? '').trim() || 'Not specified',
      vendor_reply_draft: String(rawDukan.vendor_reply_draft ?? '').trim(),
    };
  } else if (
    detectedCategory === 'Society / RWA / Tenant' &&
    parsed.society_data &&
    typeof parsed.society_data === 'object'
  ) {
    const rawSociety = parsed.society_data;
    const validCats = new Set([
      'Plumbing',
      'Electrical',
      'Carparking',
      'Security',
      'Garbage',
      'General Notice',
    ]);
    const validUrgency = new Set(['Urgent / Hazard', 'Standard', 'Informational']);
    const rawCat = String(rawSociety.ticket_category ?? '').trim();
    const rawUrg = String(rawSociety.urgency_level ?? '').trim();
    society_data = {
      ticket_category: validCats.has(rawCat) ? rawCat : 'General Notice',
      flat_or_unit_number: String(rawSociety.flat_or_unit_number ?? '').trim() || 'Not mentioned',
      issue_summary: String(rawSociety.issue_summary ?? '').trim() || summaryEnglish,
      urgency_level: validUrgency.has(rawUrg) ? rawUrg : 'Standard',
      action_owner: String(rawSociety.action_owner ?? '').trim() || 'Estate Manager',
      acknowledgment_reply: String(rawSociety.acknowledgment_reply ?? '').trim(),
    };
  } else if (
    detectedCategory === 'Office / Corporate' &&
    parsed.office_data &&
    typeof parsed.office_data === 'object'
  ) {
    const rawOffice = parsed.office_data;
    const rawActions = Array.isArray(rawOffice.action_items) ? rawOffice.action_items : [];
    const rawMilestones = Array.isArray(rawOffice.milestones) ? rawOffice.milestones : [];
    const rawLoop = Array.isArray(rawOffice.people_to_loop) ? rawOffice.people_to_loop : [];
    const actionItems = rawActions.map((a) => ({
      action: String(a?.action ?? '').trim() || 'Follow up',
      owner: String(a?.owner ?? '').trim() || 'Unassigned',
      deadline: String(a?.deadline ?? '').trim() || 'Not specified',
      dependencies: String(a?.dependencies ?? '').trim() || 'None',
    }));

    if (tasks.length > 0 && actionItems.length > 0) {
      tasks.forEach((task, idx) => {
        const match = actionItems[idx];
        if (match && match.dependencies && match.dependencies.toLowerCase() !== 'none') {
          task.dependencies = match.dependencies;
        }
      });
    }

    office_data = {
      action_items: actionItems,
      people_to_loop: rawLoop.map((p) => String(p).trim()).filter(Boolean),
      milestones: rawMilestones.map((m) => ({
        title: String(m?.title ?? '').trim() || 'Milestone',
        when: String(m?.when ?? '').trim() || 'Not specified',
      })),
      corporate_reply_draft: String(rawOffice.corporate_reply_draft ?? '').trim(),
    };
  } else if (
    detectedCategory === 'Student / Assignment' &&
    parsed.student_data &&
    typeof parsed.student_data === 'object'
  ) {
    const rawStudent = parsed.student_data;
    const rawDeadlines = Array.isArray(rawStudent.deadlines) ? rawStudent.deadlines : [];
    const rawViva = rawStudent.viva_details && typeof rawStudent.viva_details === 'object' ? rawStudent.viva_details : {};
    const rawMembers = Array.isArray(rawStudent.group_member_responsibilities)
      ? rawStudent.group_member_responsibilities
      : [];
    const validPlatforms = new Set(['Portal', 'Email', 'Physical', 'Not specified']);
    student_data = {
      subject_or_module: String(rawStudent.subject_or_module ?? '').trim() || 'Coursework',
      deadlines: rawDeadlines.map((d) => {
        const plat = String(d?.submission_platform ?? '').trim();
        const subTime = String(d?.submission_timestamp ?? '').trim() || 'Not specified';
        const rawIso = typeof d?.iso_datetime === 'string' ? d.iso_datetime.trim() : '';
        return {
          deliverable_name: String(d?.deliverable_name ?? '').trim() || 'Deliverable',
          submission_timestamp: subTime,
          submission_platform: validPlatforms.has(plat) ? plat : 'Not specified',
          iso_datetime: rawIso || isoFromIndianDateString(subTime),
        };
      }),
      viva_details: {
        has_viva: Boolean(rawViva.has_viva),
        date_time: String(rawViva.date_time ?? '').trim() || 'Not applicable',
        topics: String(rawViva.topics ?? '').trim(),
      },
      group_member_responsibilities: rawMembers.map((m) => ({
        member_name: String(m?.member_name ?? '').trim() || 'Team Member',
        assigned_part_or_chapter: String(m?.assigned_part_or_chapter ?? '').trim() || 'TBD',
      })),
      group_reply_draft: String(rawStudent.group_reply_draft ?? '').trim(),
    };
  }

  const rawDocHighlights =
    parsed.document_highlights && typeof parsed.document_highlights === 'object'
      ? parsed.document_highlights
      : null;
  const cleanOptionalString = (val) => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed && trimmed.toLowerCase() !== 'null' ? trimmed : null;
  };
  const rawBillTotal = rawDocHighlights ? Number(rawDocHighlights.bill_total_inr) : NaN;
  const parsedBillTotal =
    rawDocHighlights &&
    rawDocHighlights.bill_total_inr !== null &&
    rawDocHighlights.bill_total_inr !== undefined &&
    rawDocHighlights.bill_total_inr !== '' &&
    Number.isFinite(rawBillTotal) &&
    rawBillTotal > 0
      ? Math.round(rawBillTotal * 100) / 100
      : null;

  const document_highlights = rawDocHighlights
    ? {
        document_type: cleanOptionalString(rawDocHighlights.document_type),
        event_venue: cleanOptionalString(rawDocHighlights.event_venue),
        dress_code_or_notes: cleanOptionalString(rawDocHighlights.dress_code_or_notes),
        pnr_number: cleanOptionalString(rawDocHighlights.pnr_number),
        travel_summary: cleanOptionalString(rawDocHighlights.travel_summary),
        bill_total_inr: parsedBillTotal,
        bill_vendor: cleanOptionalString(rawDocHighlights.bill_vendor),
      }
    : undefined;

  const hasAnyDocHighlight =
    document_highlights &&
    Boolean(
      document_highlights.document_type ||
        document_highlights.event_venue ||
        document_highlights.dress_code_or_notes ||
        document_highlights.pnr_number ||
        document_highlights.travel_summary ||
        document_highlights.bill_total_inr ||
        document_highlights.bill_vendor,
    );

  const cleanUtf8 = (val) => String(val ?? '').replace(/\uFFFD/g, '•').trim();
  const rawUnresolved = Array.isArray(parsed.unresolved_decisions) ? parsed.unresolved_decisions : [];
  const unresolved_decisions = rawUnresolved
    .map((item) => {
      const topic = cleanUtf8(item?.topic);
      const context = cleanUtf8(item?.context);
      const poll_question = cleanUtf8(item?.poll_question);
      const rawOptions = Array.isArray(item?.poll_options) ? item.poll_options : [];
      const poll_options = rawOptions.map((opt) => cleanUtf8(opt)).filter(Boolean).slice(0, 5);
      if (!poll_question || poll_options.length < 2) return null;
      return {
        topic: topic || poll_question,
        context: context || 'Open question awaiting group confirmation.',
        poll_question,
        poll_options,
      };
    })
    .filter(Boolean);

  const rawGroupVibe =
    resolvedContextHint === 'gossip' &&
    parsed.group_vibe_stats &&
    typeof parsed.group_vibe_stats === 'object'
      ? parsed.group_vibe_stats
      : null;

  const defaultAwardTitles = [
    '🗣️ Most Active Yapper',
    '🚫 Plan Canceller Alert',
    '👻 Silent Lurker / Late Replier',
  ];

  const group_vibe_stats = rawGroupVibe
    ? (() => {
        const rawScore = Number(rawGroupVibe.drama_score);
        const drama_score = Number.isFinite(rawScore) ? Math.max(1, Math.min(10, Math.round(rawScore))) : 6;
        const drama_verdict =
          String(rawGroupVibe.drama_verdict ?? '').trim() ||
          'Full Ekta Kapoor serial vibes, zero actual plan execution.';
        const rawAwards = Array.isArray(rawGroupVibe.mvp_awards) ? rawGroupVibe.mvp_awards : [];
        const mvp_awards = rawAwards.slice(0, 3).map((aw, idx) => ({
          title: String(aw?.title ?? '').trim() || defaultAwardTitles[idx] || '🏆 Group MVP',
          winner: String(aw?.winner ?? '').trim() || 'Mystery Member',
          reason:
            String(aw?.reason ?? '').trim() ||
            'Kept the group chat buzzing without locking a single plan.',
        }));
        if (mvp_awards.length === 0) return null;
        return { drama_score, drama_verdict, mvp_awards };
      })()
    : null;

  return {
    detected_category: detectedCategory,
    detected_language: detectedLanguage,
    output_language: resolvedOutputLanguage,
    language_confidence_signals: languageConfidenceSignals,
    summary: normalizedSummary,
    transcript: typeof parsed.transcript === 'string' ? parsed.transcript.trim() : '',
    tasks,
    key_dates_events,
    unresolved_decisions,
    ...(group_vibe_stats ? { group_vibe_stats } : {}),
    draft_replies: {
      polite:
        String(replies.polite ?? '').trim() ||
        String(replies.respectful_boss ?? '').trim() ||
        String(replies.professional_english ?? '').trim(),
      direct:
        String(replies.direct ?? '').trim() ||
        String(replies.vendor_client ?? '').trim() ||
        String(replies.selected_dialect_romanized ?? '').trim() ||
        String(replies.professional_english ?? '').trim(),
      witty:
        String(replies.witty ?? '').trim() ||
        String(replies.casual_bro ?? '').trim() ||
        String(replies.selected_dialect_romanized ?? '').trim(),
      professional_english:
        String(replies.professional_english ?? '').trim() ||
        String(replies.polite ?? '').trim(),
      selected_dialect_romanized:
        String(replies.selected_dialect_romanized ?? '').trim() ||
        String(replies.direct ?? '').trim(),
      native_script: resolvedNativeScript ? String(replies.native_script ?? '').trim() : '',
      respectful_boss:
        String(replies.respectful_boss ?? '').trim() ||
        String(replies.polite ?? '').trim(),
      vendor_client:
        String(replies.vendor_client ?? '').trim() ||
        String(replies.direct ?? '').trim(),
      casual_bro:
        String(replies.casual_bro ?? '').trim() ||
        String(replies.witty ?? '').trim(),
      polite_rejection: String(replies.polite_rejection ?? '').trim(),
      whatsapp_bullet_summary: String(replies.whatsapp_bullet_summary ?? '').trim(),
    },
    payments_and_khata: {
      has_payment_info: hasPaymentInfo,
      settlement_summary: hasPaymentInfo ? String(rawKhata.settlement_summary ?? '').trim() : '',
      participants_all: hasPaymentInfo ? participantsAll : [],
      expenses: hasPaymentInfo ? expenses : [],
      upi_contacts: hasPaymentInfo ? upiContacts : [],
      transactions: hasPaymentInfo ? transactions : [],
    },
    ...(hasAnyDocHighlight ? { document_highlights } : {}),
    ...(dukan_data ? { dukan_data } : {}),
    ...(society_data ? { society_data } : {}),
    ...(office_data ? { office_data } : {}),
    ...(student_data ? { student_data } : {}),
  };
}

export function resolveModelCascade(env) {
  const raw = typeof env?.GEMINI_MODEL === 'string' ? env.GEMINI_MODEL.trim() : '';
  if (raw && /^[a-zA-Z0-9._-]+$/.test(raw)) {
    return [raw, ...MODELS.filter((m) => m !== raw)];
  }
  return [...MODELS];
}

export async function callGeminiWithResilience(
  apiKey,
  payload,
  models = MODELS,
  telemetry = null,
  options = {},
) {
  const timeoutMs =
    typeof options?.timeoutMs === 'number' && options.timeoutMs > 0
      ? options.timeoutMs
      : UPSTREAM_TIMEOUT_MS;
  const bodyString = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const attemptedModels = [];
  let totalAttempts = 0;
  let lastTransientStatus = 503;
  let lastFetchError = null;
  let sawTimeout = false;

  for (let modelIdx = 0; modelIdx < models.length; modelIdx++) {
    const model = models[modelIdx];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    attemptedModels.push(model);

    for (let attempt = 1; attempt <= 3; attempt++) {
      totalAttempts += 1;
      try {
        const fetchOptions = {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: bodyString,
        };
        if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
          fetchOptions.signal = AbortSignal.timeout(timeoutMs);
        }

        console.log(`[Gemini] Trying ${model} (attempt ${attempt})`);
        const response = await fetch(endpoint, fetchOptions);

        if (response.ok) {
          let parsedJson;
          try {
            parsedJson = await response.json();
          } catch {
            const parseErr = new Error('Gemini API returned invalid JSON payload.');
            parseErr.status = 502;
            parseErr.code = 'INVALID_GEMINI_JSON';
            parseErr.isNonTransient = true;
            throw parseErr;
          }
          if (telemetry && typeof telemetry === 'object') {
            telemetry.model = model;
            telemetry.fallbackUsed = modelIdx > 0;
            telemetry.attempts = totalAttempts;
            telemetry.attemptedModels = attemptedModels;
          }
          return { data: parsedJson, modelUsed: model };
        }

        console.warn(`[Gemini] ${model} failed with HTTP ${response.status}`);

        const rawErrText = await response.text().catch(() => '');
        let apiErrMessage = '';
        try {
          const errJson = JSON.parse(rawErrText);
          apiErrMessage = errJson?.error?.message || '';
        } catch {
          apiErrMessage = rawErrText.slice(0, 300);
        }
        const safeMessage = sanitizeErrorText(apiErrMessage).trim();

        if (response.status === 503 || response.status === 429) {
          lastTransientStatus = response.status;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt - 1) + Math.random() * 200));
            continue;
          }
          break;
        }

        if (response.status === 404) {
          lastTransientStatus = 404;
          break;
        }

        // Non-transient client/auth errors (400, 401, 403, etc.) throw immediately without retrying
        const clientErr = new Error(
          safeMessage || `Gemini API error (HTTP ${response.status})`,
        );
        clientErr.status = response.status;
        clientErr.safeMessage = safeMessage;
        clientErr.isNonTransient = true;
        throw clientErr;
      } catch (err) {
        if (err && err.isNonTransient) {
          throw err;
        }
        console.warn(`[Gemini] ${model} attempt ${attempt} transport error`);
        lastFetchError = err;
        if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
          sawTimeout = true;
        }
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt - 1) + Math.random() * 200));
          continue;
        }
        break;
      }
    }
  }

  if (telemetry && typeof telemetry === 'object') {
    telemetry.attempts = totalAttempts;
    telemetry.attemptedModels = attemptedModels;
    telemetry.lastTransientStatus = lastTransientStatus;
  }

  if (lastFetchError && !lastTransientStatus) {
    lastFetchError.timedOut = sawTimeout;
    throw lastFetchError;
  }

  if (lastFetchError && lastTransientStatus === 503 && attemptedModels.length === models.length && sawTimeout) {
    lastFetchError.timedOut = true;
    throw lastFetchError;
  }

  const exhaustedErr = new Error(
    'AI servers are temporarily busy right now. Please tap Extract again in a few seconds.',
  );
  exhaustedErr.status = 503;
  exhaustedErr.code = 'MODELS_EXHAUSTED';
  exhaustedErr.attemptedModels = attemptedModels;
  exhaustedErr.attempts = totalAttempts;
  throw exhaustedErr;
}

function logWorkerEvent(payload) {
  try {
    const safeMetadata = {
      ...(typeof payload?.requestId === 'string' ? { requestId: payload.requestId } : {}),
      ...(typeof payload?.route === 'string' ? { route: payload.route } : {}),
      ...(typeof payload?.mode === 'string' ? { mode: payload.mode } : {}),
      ...(typeof payload?.model === 'string' ? { model: payload.model } : {}),
      ...(typeof payload?.fallbackUsed === 'boolean' ? { fallbackUsed: payload.fallbackUsed } : {}),
      ...(typeof payload?.attempts === 'number' ? { attempts: payload.attempts } : {}),
      ...(Array.isArray(payload?.attemptedModels)
        ? { attemptedModels: payload.attemptedModels.filter((m) => typeof m === 'string') }
        : {}),
      ...(typeof payload?.status === 'number' ? { status: payload.status } : {}),
      ...(typeof payload?.durationMs === 'number' ? { durationMs: payload.durationMs } : {}),
      ...(typeof payload?.errorCode === 'string' ? { errorCode: payload.errorCode } : {}),
    };
    console.log(JSON.stringify(safeMetadata));
  } catch {
    // Ignore logging errors
  }
}

export async function handleApiExtract(request, env) {
  const startedAt = Date.now();
  const requestId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${startedAt.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  if (request.method === 'OPTIONS') {
    return handleCorsPreflight(request, env);
  }

  const origin = request.headers.get('origin');
  const originAllowed = isOriginAllowed(origin, request.url, env);

  if (!originAllowed) {
    return jsonResponse(
      { error: 'Origin not allowed' },
      403,
      request,
      env,
    );
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      { error: `Method ${request.method} not allowed. Use POST /api/extract.` },
      405,
      request,
      env,
      { Allow: 'POST, OPTIONS' },
    );
  }

  const clientIp = getTrustedClientIp(request);
  const rateCheck = await checkWorkerRateLimit(clientIp, env);
  if (!rateCheck.allowed) {
    return jsonResponse(
      {
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this network. Please wait a moment and try again.',
      },
      429,
      request,
      env,
      { 'Retry-After': String(rateCheck.retryAfterSec) },
    );
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return jsonResponse(
      { error: 'Unsupported Media Type. Send application/json.' },
      415,
      request,
      env,
    );
  }

  const rawContentLength = Number(request.headers.get('content-length') || '0');
  if (Number.isFinite(rawContentLength) && rawContentLength > MAX_REQUEST_BODY_BYTES) {
    return jsonResponse(
      { error: 'Request payload is too large. Combined screenshots must stay under 20 MB and audio under 15 MB.' },
      413,
      request,
      env,
    );
  }

  const normalizeCandidateKey = (val) => {
    const trimmed = typeof val === 'string' ? val.trim() : '';
    return trimmed && trimmed !== 'MY_GEMINI_API_KEY' ? trimmed : '';
  };

  let isLocalHost = false;
  try {
    const host = new URL(request.url).hostname;
    isLocalHost = host === 'localhost' || host === '127.0.0.1';
  } catch {
    isLocalHost = false;
  }

  const apiKey =
    normalizeCandidateKey(env?.GEMINI_API_KEY) ||
    normalizeCandidateKey(env?.Secret) ||
    (isLocalHost ? normalizeCandidateKey(request.headers.get('x-gemini-api-key')) : '');

  if (!apiKey) {
    logWorkerEvent({
      requestId,
      route: '/api/extract',
      status: 503,
      durationMs: Date.now() - startedAt,
      errorCode: 'SERVICE_UNAVAILABLE',
    });
    return jsonResponse(
      {
        error: 'SERVICE_UNAVAILABLE',
        message: 'Extraction service is temporarily unavailable. Server configuration is incomplete.',
      },
      503,
      request,
      env,
    );
  }

  let body;
  try {
    const rawTextBody = await request.text();
    if (rawTextBody.length > MAX_REQUEST_BODY_BYTES) {
      return jsonResponse(
        { error: 'Request payload is too large. Combined screenshots must stay under 20 MB and audio under 15 MB.' },
        413,
        request,
        env,
      );
    }
    body = JSON.parse(rawTextBody);
  } catch {
    return jsonResponse({ error: 'Malformed JSON request body.' }, 400, request, env);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ error: 'Malformed request body.' }, 400, request, env);
  }

  const {
    mode,
    text,
    audioBase64,
    audio,
    imageBase64,
    image,
    images,
    mimeType,
    clientDateIso,
    istReferenceTimestamp,
    dialectPreset,
    includeNativeScript,
    contextHint,
    outputLanguage,
  } = body;

  const validContextHints = new Set(['auto', 'trip', 'gossip', 'family', 'office', 'dukan', 'khata']);
  const resolvedContextHint =
    typeof contextHint === 'string' && validContextHints.has(contextHint) ? contextHint : 'auto';

  const validOutputLanguages = new Set(['english', 'hinglish', 'hindi_devanagari', 'same_as_input']);
  const resolvedOutputLanguage =
    typeof outputLanguage === 'string' && validOutputLanguages.has(outputLanguage)
      ? outputLanguage
      : 'english';

  const hasImagesArray = Array.isArray(images) && images.length > 0;
  const resolvedMode =
    mode === 'text' || mode === 'audio' || mode === 'image'
      ? mode
      : hasImagesArray || typeof imageBase64 === 'string' || typeof image === 'string'
        ? 'image'
        : typeof text === 'string'
          ? 'text'
          : typeof audioBase64 === 'string' || typeof audio === 'string'
            ? 'audio'
            : null;

  if (!resolvedMode) {
    return jsonResponse(
      { error: 'Invalid input. Provide "text", base64 "audio", or base64 "image(s)".' },
      400,
      request,
      env,
    );
  }

  const validDialects = new Set(['auto', 'tanglish', 'manglish', 'marathi_english', 'bengali_english']);
  const resolvedDialect =
    typeof dialectPreset === 'string' && validDialects.has(dialectPreset) ? dialectPreset : 'auto';
  const resolvedNativeScript =
    Boolean(includeNativeScript) || resolvedOutputLanguage === 'hindi_devanagari';

  const nowDate = typeof clientDateIso === 'string' && clientDateIso ? new Date(clientDateIso) : new Date();
  const safeDate = Number.isNaN(nowDate.getTime()) ? new Date() : nowDate;
  const istAnchor =
    typeof istReferenceTimestamp === 'string' &&
    istReferenceTimestamp.trim().length >= 10 &&
    istReferenceTimestamp.trim().length <= 64
      ? istReferenceTimestamp.trim().replace(/[\r\n]/g, ' ')
      : formatIstAnchor(safeDate);

  const effectiveSystemInstruction = buildSystemInstruction(
    istAnchor,
    resolvedDialect,
    resolvedNativeScript,
    resolvedContextHint,
    resolvedOutputLanguage,
  );

  let userParts = [];

  if (resolvedMode === 'text') {
    if (typeof text !== 'string' || text.trim().length === 0) {
      return jsonResponse({ error: 'Please paste a chat message or conversation before extracting.' }, 400, request, env);
    }
    if (text.length > MAX_TEXT_CHARS) {
      return jsonResponse(
        {
          error: `Chat text is too long (${text.length.toLocaleString()} chars). Maximum allowed is ${MAX_TEXT_CHARS.toLocaleString()} characters.`,
        },
        400,
        request,
        env,
      );
    }
    userParts = [
      {
        text: `Parse this WhatsApp chat / forwarded message and extract all action items, key dates, and draft replies:\n\n"""\n${text.trim()}\n"""`,
      },
    ];
  } else if (resolvedMode === 'image') {
    const rawImageEntries = [];

    if (Array.isArray(images)) {
      if (images.length === 0) {
        return jsonResponse({ error: 'Please paste or upload 1 to 5 screenshots or images before extracting.' }, 400, request, env);
      }
      if (images.length > MAX_IMAGES_COUNT) {
        return jsonResponse({ error: 'Maximum 5 screenshots allowed per extraction.' }, 400, request, env);
      }
      for (const item of images) {
        if (!item || typeof item !== 'object') {
          return jsonResponse({ error: 'Malformed image item in images array.' }, 400, request, env);
        }
        const rawData =
          typeof item.imageBase64 === 'string'
            ? item.imageBase64
            : typeof item.data === 'string'
              ? item.data
              : '';
        const rawMime =
          typeof item.mimeType === 'string' && item.mimeType.trim() ? item.mimeType : 'image/jpeg';
        rawImageEntries.push({ rawData, rawMime });
      }
    } else {
      const rawImageInput =
        typeof imageBase64 === 'string' ? imageBase64 : typeof image === 'string' ? image : '';
      if (rawImageInput.trim().length === 0) {
        return jsonResponse({ error: 'Please paste or upload a screenshot or image before extracting.' }, 400, request, env);
      }
      const effectiveMimeInput =
        typeof mimeType === 'string' && mimeType.trim() ? mimeType : 'image/png';
      rawImageEntries.push({ rawData: rawImageInput, rawMime: effectiveMimeInput });
    }

    let totalImageBytes = 0;
    const imageParts = [];

    for (let idx = 0; idx < rawImageEntries.length; idx++) {
      const entry = rawImageEntries[idx];
      const normalizedImageMime = normalizeImageMimeType(entry.rawMime);
      if (!normalizedImageMime) {
        return jsonResponse(
          {
            error: `Unsupported image format "${entry.rawMime}" on image #${idx + 1}. Please use PNG, JPEG, or WebP images.`,
          },
          400,
          request,
          env,
        );
      }
      const cleanBase64 = entry.rawData.replace(/^data:[^,]+;base64,/i, '').trim();
      const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (estimatedBytes === 0) {
        return jsonResponse({ error: `Screenshot #${idx + 1} payload is empty.` }, 400, request, env);
      }
      totalImageBytes += estimatedBytes;
      if (totalImageBytes > MAX_COMBINED_IMAGES_BYTES) {
        return jsonResponse(
          {
            error:
              'Combined screenshots exceed the 20 MB payload limit. Please remove a screenshot or upload smaller images.',
          },
          400,
          request,
          env,
        );
      }
      imageParts.push({
        inlineData: {
          mimeType: normalizedImageMime,
          data: cleanBase64,
        },
      });
    }

    const extraContext =
      typeof text === 'string' && text.trim().length > 0 ? text.trim().slice(0, 1500) : '';
    const imageCount = imageParts.length;
    const baseImagePrompt =
      imageCount > 1
        ? `The user has provided ${imageCount} sequential screenshots of a continuous WhatsApp conversation or multi-page document (ordered #1 to #${imageCount} in the attached images). Read them chronologically from top to bottom across all ${imageCount} images, seamlessly stitching overlapping messages at the top/bottom edges without duplicating tasks or expenses, and generate one unified summary, action checklist, key dates list, and reply draft. Apply all Indian Visual Document OCR & Extraction rules (WhatsApp chat bubbles right=sent / left=received, handwritten kacha bills with INR totals, society circulars, event invite venues & dates, and travel PNR tickets).`
        : 'Analyze this uploaded Indian screenshot or document photo carefully. Apply all Indian Visual Document OCR & Extraction rules: read WhatsApp chat bubbles (right=sent, left=received), OCR handwritten kacha bills with INR totals, parse society circulars, extract wedding/event invite venues & dates, or extract train/flight/bus PNR details. Populate tasks, key_dates_events (with venue), payments_and_khata, document_highlights, and draft_replies.';

    userParts = [
      {
        text: extraContext
          ? `${baseImagePrompt}\n\nAdditional user note: "${extraContext}"`
          : baseImagePrompt,
      },
      ...imageParts,
    ];
  } else {
    const rawAudioInput =
      typeof audioBase64 === 'string' ? audioBase64 : typeof audio === 'string' ? audio : '';
    if (rawAudioInput.trim().length === 0) {
      return jsonResponse({ error: 'Please upload a voice note before extracting.' }, 400, request, env);
    }
    const effectiveMimeInput =
      typeof mimeType === 'string' && mimeType.trim() ? mimeType : 'audio/ogg';
    const normalizedMime = normalizeAudioMimeType(effectiveMimeInput);
    if (!normalizedMime) {
      return jsonResponse(
        {
          error: `Unsupported audio format "${effectiveMimeInput}". Please upload an MP3, AAC, M4A, OGG, OPUS, FLAC, WAV, AIFF, or WebM audio file.`,
        },
        400,
        request,
        env,
      );
    }

    const cleanBase64 = rawAudioInput.replace(/^data:[^,]+;base64,/i, '').trim();
    const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (estimatedBytes === 0 || estimatedBytes > MAX_AUDIO_BYTES) {
      return jsonResponse(
        {
          error:
            estimatedBytes === 0
              ? 'Audio payload is empty.'
              : 'Audio file exceeds the 15 MB limit. Please upload a shorter or compressed voice note.',
        },
        400,
        request,
        env,
      );
    }

    userParts = [
      {
        inlineData: {
          mimeType: normalizedMime,
          data: cleanBase64,
        },
      },
      {
        text: `Listen carefully to this voice note (it may be in Hindi, Hinglish, Marathi, Tamil, Telugu, Bengali, Gujarati, Punjabi, Kannada, Malayalam, or Indian English). Provide a faithful transcript, extract all action items with assignees and relative deadlines, identify key dates/events, and generate the summary, tasks, deadlines, unresolved decisions, and draft replies strictly in the requested output language (${resolvedOutputLanguage}).`,
      },
    ];
  }

  const modelCascade = resolveModelCascade(env);
  const geminiPayload = {
    systemInstruction: {
      parts: [{ text: effectiveSystemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: userParts,
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: buildExtractionSchema(),
    },
  };

  const resilienceMeta = {
    model: modelCascade[0],
    fallbackUsed: false,
    attempts: 0,
    attemptedModels: [],
  };

  let geminiJson;
  let modelUsed = modelCascade[0];
  try {
    const upstreamTimeoutMs =
      resolvedMode === 'audio' ? AUDIO_UPSTREAM_TIMEOUT_MS : UPSTREAM_TIMEOUT_MS;
    const resilienceResult = await callGeminiWithResilience(
      apiKey,
      geminiPayload,
      modelCascade,
      resilienceMeta,
      { timeoutMs: upstreamTimeoutMs },
    );
    geminiJson = resilienceResult.data;
    modelUsed = resilienceResult.modelUsed;
  } catch (err) {
    const errStatus = typeof err?.status === 'number' ? err.status : 0;
    const safeMessage = sanitizeErrorText(err?.safeMessage || err?.message || '').trim();

    if (
      errStatus === 401 ||
      errStatus === 403 ||
      /API_KEY_INVALID|PERMISSION_DENIED/i.test(safeMessage)
    ) {
      logWorkerEvent({
        requestId,
        route: '/api/extract',
        mode: resolvedMode,
        status: 502,
        attempts: resilienceMeta.attempts || 1,
        attemptedModels: resilienceMeta.attemptedModels,
        durationMs: Date.now() - startedAt,
        errorCode: 'GEMINI_AUTH_ERROR',
      });
      return jsonResponse(
        {
          error: 'GEMINI_AUTH_ERROR',
          message: 'Extraction service authentication failed. Please verify server API key configuration.',
        },
        502,
        request,
        env,
      );
    }

    if (err?.code === 'MODELS_EXHAUSTED') {
      logWorkerEvent({
        requestId,
        route: '/api/extract',
        mode: resolvedMode,
        status: 503,
        attempts: resilienceMeta.attempts,
        attemptedModels: resilienceMeta.attemptedModels,
        durationMs: Date.now() - startedAt,
        errorCode: 'MODELS_EXHAUSTED',
      });
      return jsonResponse(
        {
          error: 'AI servers are temporarily busy right now. Please tap Extract again in a few seconds.',
        },
        503,
        request,
        env,
      );
    }

    if (err?.code === 'INVALID_GEMINI_JSON') {
      return jsonResponse({ error: 'Gemini API returned invalid JSON payload.' }, 502, request, env);
    }

    if (err?.timedOut || (err && (err.name === 'TimeoutError' || err.name === 'AbortError'))) {
      logWorkerEvent({
        requestId,
        route: '/api/extract',
        mode: resolvedMode,
        status: 504,
        attempts: resilienceMeta.attempts,
        attemptedModels: resilienceMeta.attemptedModels,
        durationMs: Date.now() - startedAt,
        errorCode: 'UPSTREAM_TIMEOUT',
      });
      return jsonResponse(
        {
          error: 'UPSTREAM_TIMEOUT',
          message: 'AI extraction timed out. Please try again with a shorter chat or clip.',
        },
        504,
        request,
        env,
      );
    }

    if (errStatus >= 400 && errStatus < 500) {
      logWorkerEvent({
        requestId,
        route: '/api/extract',
        mode: resolvedMode,
        status: errStatus,
        attempts: resilienceMeta.attempts || 1,
        durationMs: Date.now() - startedAt,
        errorCode: `GEMINI_HTTP_${errStatus}`,
      });
      return jsonResponse(
        {
          error: `Gemini API error (HTTP ${errStatus}): ${safeMessage || 'Invalid request payload.'}`,
        },
        errStatus,
        request,
        env,
      );
    }

    logWorkerEvent({
      requestId,
      route: '/api/extract',
      mode: resolvedMode,
      status: 502,
      attempts: resilienceMeta.attempts,
      attemptedModels: resilienceMeta.attemptedModels,
      durationMs: Date.now() - startedAt,
      errorCode: 'UPSTREAM_FETCH_ERROR',
    });
    return jsonResponse(
      { error: `Failed to connect to Gemini API: ${safeMessage || 'Unknown network failure'}` },
      502,
      request,
      env,
    );
  }

  const usedModel = modelUsed || resilienceMeta.model;
  const fallbackUsed = resilienceMeta.fallbackUsed;
  const totalAttempts = resilienceMeta.attempts;

  const candidate = geminiJson?.candidates?.[0];
  const finishReason = candidate?.finishReason;
  const rawPartsText = Array.isArray(candidate?.content?.parts)
    ? candidate.content.parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('')
    : '';
  const cleanedText = stripMarkdownCodeFences(rawPartsText);

  if (!cleanedText) {
    const blockReason = geminiJson?.promptFeedback?.blockReason || finishReason;
    const fallbackReason = blockReason
      ? `Gemini could not complete extraction (${blockReason}).`
      : resolvedMode === 'audio'
        ? 'Could not understand any speech in this voice note. Please try a clearer recording.'
        : resolvedMode === 'image'
          ? 'Could not read actionable text from this screenshot. Please try a clearer image.'
          : 'Received an empty response from Gemini while analyzing the chat. Please try again.';
    return jsonResponse({ error: fallbackReason }, 502, request, env);
  }

  let parsed;
  try {
    parsed = JSON.parse(cleanedText);
  } catch {
    const firstBrace = cleanedText.indexOf('{');
    const lastBrace = cleanedText.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(cleanedText.slice(firstBrace, lastBrace + 1));
      } catch {
        parsed = null;
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return jsonResponse(
      { error: 'Could not parse structured JSON action items from Gemini response. Please try again.' },
      502,
      request,
      env,
    );
  }

  const normalized = normalizeExtractionResponse(
    parsed,
    resolvedOutputLanguage,
    resolvedNativeScript,
    resolvedContextHint,
  );

  logWorkerEvent({
    requestId,
    route: '/api/extract',
    mode: resolvedMode,
    model: usedModel,
    fallbackUsed,
    attempts: totalAttempts,
    status: 200,
    durationMs: Date.now() - startedAt,
  });

  return jsonResponse(normalized, 200, request, env, {
    'X-Model-Used': usedModel,
  });
}

function isStaticFilePath(pathname) {
  const lastSegment = pathname.split('/').pop() || '';
  return lastSegment.includes('.');
}

const worker = {
  async fetch(request, env, _ctx) {
    const url = new URL(request.url);
    const normalizedPath = url.pathname.replace(/\/+$/, '') || '/';

    if (normalizedPath.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return handleCorsPreflight(request, env);
      }

      try {
        if (normalizedPath === '/api/health') {
          if (request.method !== 'GET' && request.method !== 'HEAD') {
            return jsonResponse({ error: 'Method not allowed' }, 405, request, env, {
              Allow: 'GET, HEAD, OPTIONS',
            });
          }
          return jsonResponse(
            {
              ok: true,
              service: 'chat2action',
              timestamp: new Date().toISOString(),
            },
            200,
            request,
            env,
          );
        }

        if (normalizedPath === '/api/extract') {
          return await handleApiExtract(request, env);
        }

        return jsonResponse({ error: 'API endpoint not found.' }, 404, request, env);
      } catch {
        const safeRoute =
          normalizedPath === '/api/extract' || normalizedPath === '/api/health'
            ? normalizedPath
            : '/api/*';
        logWorkerEvent({
          route: safeRoute,
          status: 500,
          errorCode: 'INTERNAL_ERROR',
        });
        return jsonResponse(
          { error: 'INTERNAL_ERROR', message: 'Unexpected server error.' },
          500,
          request,
          env,
        );
      }
    }

    if (!isStaticFilePath(normalizedPath) && normalizedPath !== '/share-target' && !KNOWN_SPA_ROUTES.has(normalizedPath)) {
      const headers = new Headers({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      });
      applySecurityHeaders(headers, request.url, true);
      return new Response(
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>404 — Page Not Found | Chat2Action</title></head><body><h1>404 — Page Not Found</h1><p>This Chat2Action route does not exist. <a href="/">Return to Workspace</a></p></body></html>',
        { status: 404, headers },
      );
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    const contentType = (headers.get('content-type') || '').toLowerCase();
    const isHtml = contentType.includes('text/html');

    applySecurityHeaders(headers, request.url, isHtml);

    if (normalizedPath.startsWith('/assets/aistudio/')) {
      headers.set('Cache-Control', 'public, max-age=86400');
    } else if (normalizedPath.startsWith('/assets/')) {
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (isHtml || normalizedPath === '/sw.js' || normalizedPath === '/manifest.json') {
      headers.set('Cache-Control', 'no-cache');
    }

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};

export default worker;
