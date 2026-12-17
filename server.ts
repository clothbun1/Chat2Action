import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_IMAGES_COUNT = 5;
const MAX_COMBINED_IMAGES_BYTES = 20 * 1024 * 1024; // 20 MB combined inline limit
const MAX_TEXT_CHARS = 12000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_RATE_LIMIT_ENTRIES = 5000;
const UPSTREAM_TIMEOUT_MS = 25000;

const rateLimitLog = new Map<string, number[]>();

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://chat2action.app',
  'https://www.chat2action.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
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

const PROD_HTML_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

function isOriginAllowed(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  const allowed = new Set(DEFAULT_ALLOWED_ORIGINS);
  const host = req.get('host');
  if (host) {
    const proto = req.headers['x-forwarded-proto'] === 'https' || req.secure ? 'https' : 'http';
    allowed.add(`${proto}://${host}`);
    allowed.add(`https://${host}`);
  }
  const extra = process.env.ALLOWED_ORIGINS || '';
  if (extra.trim()) {
    for (const part of extra.split(',')) {
      const trimmed = part.trim().replace(/\/+$/, '');
      if (trimmed) allowed.add(trimmed);
    }
  }
  return allowed.has(normalized);
}

function resolveGeminiModel(): string {
  const raw = process.env.GEMINI_MODEL?.trim() || '';
  if (raw && /^[a-zA-Z0-9._-]+$/.test(raw)) {
    return raw;
  }
  return 'gemini-3.5-flash-lite';
}

function getRateLimitKey(req: Request): string {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  return `ip:${clientIp}`;
}

function checkRateLimit(rateKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  // Prune expired timestamps older than 60s across the map on every check
  for (const [key, timestamps] of rateLimitLog.entries()) {
    const recent = timestamps.filter((t) => t > windowStart);
    if (recent.length === 0) {
      rateLimitLog.delete(key);
    } else if (recent.length !== timestamps.length) {
      rateLimitLog.set(key, recent);
    }
  }

  if (!rateLimitLog.has(rateKey) && rateLimitLog.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = rateLimitLog.keys().next().value;
    if (oldestKey !== undefined) rateLimitLog.delete(oldestKey);
  }

  const timestamps = rateLimitLog.get(rateKey) ?? [];
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldestInWindow = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateLimitLog.set(rateKey, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

const SUPPORTED_AUDIO_MIME_MAP: Record<string, string> = {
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

function normalizeAudioMimeType(rawMime: string): string | null {
  const base = rawMime.split(';')[0]?.trim().toLowerCase() || '';
  return SUPPORTED_AUDIO_MIME_MAP[base] ?? null;
}

const SUPPORTED_IMAGE_MIME_MAP: Record<string, string> = {
  'image/png': 'image/png',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/webp': 'image/webp',
};

function normalizeImageMimeType(rawMime: string): string | null {
  const base = rawMime.split(';')[0]?.trim().toLowerCase() || '';
  return SUPPORTED_IMAGE_MIME_MAP[base] ?? null;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: UPSTREAM_TIMEOUT_MS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatIstAnchor(date: Date = new Date()): string {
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

  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? '';

  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')} ${get('dayPeriod').toUpperCase() || 'AM'}, ${get('weekday')}`;
}

function isoFromIndianDateString(raw: string): string {
  const match = raw
    .trim()
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})\s*(AM|PM))?/i);
  if (!match) return '';
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const isoDate = `${year}-${pad(month)}-${pad(day)}`;
  if (!match[4] || !match[5] || !match[6]) return isoDate;

  const rawHour = Number(match[4]);
  const minute = Number(match[5]);
  const period = match[6].toUpperCase();
  const hour24 =
    period === 'AM' ? (rawHour === 12 ? 0 : rawHour) : rawHour === 12 ? 12 : rawHour + 12;
  return `${isoDate}T${pad(hour24)}:${pad(minute)}:00`;
}

type DialectPreset =
  | 'auto'
  | 'tanglish'
  | 'manglish'
  | 'marathi_english'
  | 'bengali_english';

const DIALECT_LABEL_MAP: Record<DialectPreset, string> = {
  auto: 'Auto-Detect (infer exact dialect from input)',
  tanglish: 'Tanglish (Tamil-English)',
  manglish: 'Manglish (Malayalam-English)',
  marathi_english: 'Marathi-English',
  bengali_english: 'Bengali-English',
};

type OutputLanguage = 'english' | 'hinglish' | 'hindi_devanagari' | 'same_as_input';

const OUTPUT_LANGUAGE_DIRECTIVES: Record<OutputLanguage, string> = {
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

type DetectedCategory =
  | 'Vendor / Dukan Order'
  | 'Office / Corporate'
  | 'Expense & Splits'
  | 'Society / RWA / Tenant'
  | 'Student / Assignment'
  | 'General Chat';

const VALID_DETECTED_CATEGORIES: DetectedCategory[] = [
  'Vendor / Dukan Order',
  'Office / Corporate',
  'Expense & Splits',
  'Society / RWA / Tenant',
  'Student / Assignment',
  'General Chat',
];

type CommandModeHint =
  | 'auto'
  | 'trip'
  | 'gossip'
  | 'family'
  | 'office'
  | 'dukan'
  | 'khata';

const CONTEXT_HINT_LABEL: Record<CommandModeHint, string> = {
  auto: 'General (Default balanced extraction across tasks, dates, Khata, and replies)',
  trip: 'Trip Group Mode (Goa/Kasol/Manali planning, bookings, responsibilities & group splits)',
  gossip: 'Friends Gossip Mode (Skip 500+ unread banter — Gossip/Tea TL;DR & meetup plans)',
  family: 'Family Group Mode (Ignore Good Morning forwards; extract pickups, shaadi/function duties & health)',
  office: 'Office Group Mode (Decode corporate slang, enforce strict owners/EOD/COB deadlines)',
  dukan: 'Vyapar / Order Mode (Extract items, quantities, rates in ₹, advance & dispatch dates)',
  khata: 'Khata & Splits Mode (Track every INR expense, who paid whom, Udhari & UPI settlements)',
};

const MODE_SPECIFIC_DIRECTIVES: Record<CommandModeHint, string> = {
  auto: 'Analyze the conversation naturally and auto-detect the best category without forcing a bias.',
  trip: `TRIP GROUP MODE RULES (ACTIVE):
- Extract confirmed vs. undecided plans clearly (dates, destinations like Goa/Kasol/Manali, train/flight/cab bookings, hotel/Airbnb stays) into \`key_dates_events\` and \`summary\`.
- Convert EVERY undecided debate (e.g., destination clash, dates, cab vs. train, budget tier) into a crisp WhatsApp poll entry inside \`unresolved_decisions\`.
- Highlight pending responsibilities in \`tasks\` (who is booking tickets, who is bringing speakers/meds/gear, who needs to confirm Aadhaar/airport drops) and capture EVERY shared trip expense in ₹ inside \`payments_and_khata\` (\`participants_all\`, itemized \`expenses\` with \`paid_by\`, \`split_type\`, \`included_participants\`, \`excluded_reason\`, and \`custom_shares_entries\`, plus \`upi_contacts\`, \`transactions\`, and \`amount_inr\`).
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
- Track EVERY INR (₹) expense into \`payments_and_khata.expenses\` with \`paid_by\`, \`amount\`, \`description\`, \`split_type\` ("equal" | "custom_amounts" | "percentages"), \`included_participants\` (omitting anyone explicitly excluded like non-drinkers or people who left early), \`excluded_reason\`, and \`custom_shares_entries\` when unequal rupee/percentage splits are mentioned.
- Extract all UPI IDs/phone numbers into \`payments_and_khata.upi_contacts\`, and list net pending settlements clearly in \`payments_and_khata.transactions\` and \`settlement_summary\`.
- Draft replies (\`casual_bro\`, \`selected_dialect_romanized\`, \`vendor_client\`): Friendly reminder or clear confirmation of UPI transfer.`,
};

function buildSystemInstruction(
  istAnchor: string,
  dialectPreset: DialectPreset,
  includeNativeScript: boolean,
  contextHint: CommandModeHint = 'auto',
  outputLanguage: OutputLanguage = 'english',
): string {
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
3. "Expense & Splits": Shared trip bills, flatmate/friend splits, reimbursements, Khata/udhar settlements, or UPI payment requests in INR.
   - Automatically set \`payments_and_khata.has_payment_info\` to \`true\`, break down exact \`transactions\` (payer, payee, amount, type, upi_id, note) + \`settlement_summary\`, and extract \`amount_inr\` on each payment task.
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

Multi-Dialect Phonetics & Cross-Lingual Colloquial Markers:
- Hinglish: "bhai dekh le", "parso sham tak", "ho gaya", "kal subah" (tomorrow morning).
- Marathi / Marathi-English: "udya sakali" (tomorrow morning), "lavkar kar" (do quickly), "udya paryant pathav" (send by tomorrow), "aaj" (today), "parva" (day after tomorrow), "baghun gheto".
- Tamil / Tanglish: "nalaikku kalaila" / "naalaikku kaalaila" (tomorrow morning), "romba urgent", "naalaikku anuparen", "inikki" (today), "pannidunga bro", "seri paathukalam", "kulla" (by/within).
- Telugu / Tenglish: "repu morning" / "repu udayam" (tomorrow morning), "ee roju" (today), "ventane cheyyandi" (do immediately), "pampinchandi" (send it).
- Bengali / Bengali-English: "kal sokale" / "kal shokal e" (tomorrow morning), "taratari pathiye dao" (send quickly), "porshu" (day after tomorrow), "dekhchi".
- Gujarati: "kale savare" (tomorrow morning), "aaje sanje" (this evening), "jaldi mokli do" (send quickly).
- Punjabi: "kal savere" (tomorrow morning), "ajj shaam tak" (by tonight), "jaldi bhej do".
- Kannada / Manglish: "naale beligge" (Kannada: tomorrow morning), "naale ravile" (Malayalam: tomorrow morning), "innu vaikiit" (today evening), "settle aakkiya mathi", "sheriyaakkam".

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
6. Draft Replies (generate ALL fields cleanly):
   - Determine target reply dialect: if Selected Dialect Preset is explicit (not "auto"), craft \`selected_dialect_romanized\` and \`native_script\` in THAT selected dialect; if "auto", use \`detected_language\` (falling back to natural Hinglish if input is pure English).
   - Tailor every reply tone specifically to \`detected_category\` (e.g., dispatch/invoice clarity for Vendor orders, crisp EOD/SLA ownership for Office, resident ETA for Society, peer coordination for Student, clear UPI settlement for Expense & Splits).
   - \`professional_english\`: Formal corporate English acknowledgment confirming tasks, owners, and timelines.
   - \`selected_dialect_romanized\`: Authentic, natural casual reply in the target romanized dialect (e.g. Manglish "Sheri machan, naale ravile 10 AM mumbu cheyyaam!", Tanglish "Seri bro, inikki EOD-kulla anuparen!", Marathi-English "Ho done, udya paryant pathavto!", Bengali-English "Hyaan thik ache, kal shokal e pathiye debo!", or Hinglish "Done bhai, sham tak bhejta hu!").
   - \`native_script\`: ${
     includeNativeScript
       ? 'Write a polite, clear reply in the authentic Unicode script of the target language (Devanagari for Hindi/Hinglish/Marathi, Tamil script தமிழ் for Tanglish, Malayalam script മലയാളം for Manglish, Bengali script বাংলা for Bengali-English).'
       : 'Return empty string "" because Include Native Script Output is turned OFF.'
   }
   - \`respectful_boss\`: Formal, deferential Indian corporate tone ("Sure sir, noted. Will keep you posted by EOD.").
   - \`vendor_client\`: Firm, direct follow-up for Indian vendors/clients covering deliverables, bills, and timelines.
   - \`casual_bro\`: Natural urban conversational reply in the detected/selected dialect or Hinglish for peer colleagues.
   - \`polite_rejection\`: Tactful, culturally soft decline / timeline pushback that avoids bluntness.
   - \`whatsapp_bullet_summary\`: Ultra-short 2-4 line summary with WhatsApp bold syntax (*Task:*, *Owner:*, *ETA:*) ready to paste back into chat.
7. Bilingual Executive Summary (\`summary\` object — REQUIRED):
   - \`summary.english\`: Always write a crisp 1-2 sentence neutral summary in clear English covering who needs to do what and key outcomes/deadlines.
   - \`summary.original_language\`: Write a natural 1-2 sentence summary in the EXACT primary language and script of the input chat or voice note (e.g., if the input was Hinglish in Roman script, write in natural Hinglish; if Hindi in Devanagari, write in Hindi Devanagari; if Tamil/Tanglish, Marathi, Bengali, or Manglish, match that input language and script; if the input was already pure English, provide a concise alternate 1-line takeaway or return \`null\`).
   - \`summary.detected_language\`: Name the primary language/style of the input (e.g., "Hinglish", "Hindi", "English", "Tamil", "Marathi", "Tanglish", "Manglish", "Bengali-English").
8. Audio Handling:
   - Listen carefully to code-switched regional speech (Tamil, Malayalam, Marathi, Bengali, Hindi, English). Populate \`transcript\` faithfully; if silent/unintelligible, explain in both \`summary.english\` and \`summary.original_language\`.
9. Khata, Bill Splits, Exclusions & UPI Payment Extraction (\`payments_and_khata\`):
   - Detect money owed, shared group expenses, unequal splits, participant exclusions, vendor advances, reimbursements, or direct bills in INR (₹).
   - Populate \`payments_and_khata.participants_all\` with ALL unique people identified in the group conversation (e.g. \`["Rahul", "Amit", "Sneha", "Vikram"]\`).
   - For EVERY paid expense/bill item, populate \`payments_and_khata.expenses\` with:
     - \`id\`: unique short slug (e.g. \`"exp-cab"\`, \`"exp-drinks"\`)
     - \`description\`: concise item/bill name (e.g. \`"Cab to Manali"\`, \`"Drinks & Starters"\`, \`"Veg Thali"\`)
     - \`amount\`: numeric INR value
     - \`paid_by\`: person who paid the bill
     - \`split_type\`: \`"equal"\` (default), \`"custom_amounts"\` (when exact per-person ₹ shares are mentioned, e.g. *"Rahul's burger was ₹350, rest ₹850 split between Amit and Sneha"* -> compute exact ₹ shares for Rahul=350, Amit=425, Sneha=425), or \`"percentages"\` (when explicit % splits are stated)
     - \`included_participants\`: array of people who share THIS specific item. If the chat says someone did not partake (e.g. *"Amit didn't drink so exclude him from the ₹1,800 bar bill"*, *"Sneha left early before dinner"*), OMIT that person from \`included_participants\` for that item! Otherwise include all group participants.
     - \`excluded_reason\`: short note when anyone is excluded (e.g. \`"Non-drinker"\`, \`"Left early"\`, \`"Paid separately"\`), or \`null\`.
     - \`custom_shares_entries\`: array of \`{ person, value }\` when \`split_type\` is \`"custom_amounts"\` or \`"percentages"\`, or empty array \`[]\` for \`"equal"\`.
   - Extract any UPI IDs (e.g. \`something@okaxis\`, \`@okicici\`, \`@ybl\`, \`@paytm\`, \`@upi\`) or phone numbers mentioned in the chat into \`payments_and_khata.upi_contacts\` matched to the owner's \`name\`, AND copy matching \`upi_id\` onto corresponding \`transactions\` entries.
   - Extract net \`transactions\` with \`payer\`, \`payee\`, \`amount\`, \`type\`, \`upi_id\` (or null), and \`note\`. Set \`has_payment_info\` to \`true\` whenever \`expenses\` or \`transactions\` exist, or \`false\` if none.
10. INDIAN VISUAL DOCUMENT & SCREENSHOT EXTRACTION RULES (when an image is provided):
   Inspect the uploaded screenshot or photo thoroughly and apply the matching Indian document rules:
   - **WhatsApp Chat Screenshots**: Read multi-speaker chat bubbles accurately by distinguishing right-aligned green/dark/tinted outgoing ("You" / Sender) bubbles from left-aligned incoming bubbles (identify speaker names or phone numbers above bubbles). Extract tasks, owners, deadlines, and craft contextual replies. Set \`document_highlights.document_type\` = "WhatsApp Screenshot".
   - **Handwritten Kacha Bills & Receipts**: Perform meticulous OCR on handwritten or printed Hindi-English / regional kacha bills, kirana slips, and vendor receipts. Itemize line items, quantities, and INR rates into \`dukan_data.orders\` (when a shop/vendor bill), compute/verify the total payable, populate \`payments_and_khata\` with \`direct_bill\` transaction(s), and set \`document_highlights.document_type\` = "Kacha Bill / Receipt", \`document_highlights.bill_total_inr\` = total payable numeric INR amount, and \`document_highlights.bill_vendor\` = shop/vendor name if visible.
   - **Society Circulars & Notices**: Classify \`detected_category\` = "Society / RWA / Tenant", extract maintenance due dates, water/power cut timings, lift/gate rules, and RWA contact actions into \`tasks\`, \`key_dates_events\`, and \`society_data\`. Set \`document_highlights.document_type\` = "Society Circular".
   - **Wedding / Event Invitation Cards**: Extract event name (e.g., Haldi, Sangeet, Wedding, Reception, Griha Pravesh), date strictly formatted as \`DD/MM/YYYY\`, muhurat / start time, venue name/address, and dress code or special instructions. Populate \`key_dates_events\` (including \`venue\` on each event!) for 1-click calendar export, and set \`document_highlights.document_type\` = "Wedding / Event Invite", \`document_highlights.event_venue\`, and \`document_highlights.dress_code_or_notes\`.
   - **Train / Flight / Bus PNR Screenshots**: Extract PNR number, train/flight/bus number & name, boarding station/airport & destination, departure date/time (\`DD/MM/YYYY, hh:mm A\`), coach/seat/berth/terminal, and passenger details. Add the departure/journey into \`key_dates_events\` (with \`venue\` = boarding station/airport) and populate \`document_highlights.document_type\` = "Travel PNR / Ticket", \`document_highlights.pnr_number\`, and \`document_highlights.travel_summary\` (concise 1-line summary e.g. "12952 Rajdhani · NDLS → MMCT · Coach B2, Berth 34").
   - **Multi-Screenshot Chronological Stitching (2–5 Sequential Images)**: When multiple images are attached in sequence, follow this rule strictly: "The user has provided multiple sequential screenshots of a continuous WhatsApp conversation or multi-page document (ordered #1 to #N). Read them chronologically from top to bottom across all images, seamlessly stitching overlapping messages at the top/bottom edges without duplicating tasks or expenses, and generate one unified summary, action checklist, key dates list, and reply draft."
   - Also capture verbatim/key readable text lines in \`transcript\` when helpful so the user can review the OCR text if needed.
11. CLIENT-SIDE PII PLACEHOLDER PRESERVATION:
    - If the input contains [PHONE_MASKED], [ACCOUNT_MASKED], or [EMAIL_MASKED] privacy tokens, preserve them as-is when referencing those items and NEVER guess or invent fake phone numbers, bank accounts, or email addresses.
12. GROUP CATCH-UP, UNRESOLVED DEBATES & POLL GENERATION (\`unresolved_decisions\`):
    - Actively scan Hinglish, regional, and English chats for arguments, competing suggestions, unanswered questions, and half-baked plans (e.g., "bhai decide kar lo", "kya scene hai", "kaun kaun aa raha hai", "confirm batao", "Goa ya Manali", "time kya rakhna hai", "cab ya train").
    - Convert EVERY genuine impasse or open group question into an entry in \`unresolved_decisions\`:
      - \`topic\`: Short title of the undecided debate (e.g., "Destination: Goa vs. Manali", "Dinner Meetup Time").
      - \`context\`: Crisp 1-sentence summary of who wants what or what is blocking the decision.
      - \`poll_question\`: Punchy, natural Indian WhatsApp group poll question (e.g., "Final destination lock karte hain — kahan chalna hai?").
      - \`poll_options\`: Array of 2 to 5 concrete voting choices extracted directly from the chat as plain text (no leading numbers, no multi-codepoint keycap number emojis, and no broken characters).
    - Whenever formatting WhatsApp poll draft text, use clean \`\\n\` line breaks and standard numbered options (\`1.\`, \`2.\`, \`3.\`):
      📊 *POLL: [Question]*
      1. [Option 1]
      2. [Option 2]
      3. [Option 3]
      _Reply with option number or react to lock it!_
    - If there are NO open debates or undecided questions (e.g., a straightforward 1-on-1 confirmation or already-decided order), return an empty array \`[]\`.
13. GROUP VIBE & MVP STATS (\`group_vibe_stats\` — ONLY WHEN Workspace Mode Focus IS Friends Gossip Mode):
    - When Workspace Mode Focus is **Friends Gossip Mode**, you MUST populate \`group_vibe_stats\`:
      - \`drama_score\`: Number from 1 to 10 based on arguments, gossip intensity, or chaotic energy.
      - \`drama_verdict\`: Witty 1-line Hinglish roast summarizing the group's energy (e.g. "Full Ekta Kapoor serial vibes, zero actual plan execution").
      - \`mvp_awards\`: Exactly 3 fun India-relatable awards derived from speakers in the chat (use "Mystery Member" if sender names are missing):
        1. \`title\`: "🗣️ Most Active Yapper" — \`winner\` + 1 witty roast sentence \`reason\`.
        2. \`title\`: "🚫 Plan Canceller Alert" — \`winner\` + 1 witty \`reason\` (e.g. excuses like "bhai kal dekhte hain" or "mummy mana kar rahi hain").
        3. \`title\`: "👻 Silent Lurker / Late Replier" — \`winner\` + 1 witty \`reason\` (e.g. showed up late with just "hmm" or an emoji).
    - For ALL OTHER Workspace Modes (General, Trip Group, Family Group, Office Group, Vyapar / Order, Khata & Splits), omit \`group_vibe_stats\` or set it to \`null\`.`;
}

function buildExtractionSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      detected_category: {
        type: Type.STRING,
        enum: [
          'Vendor / Dukan Order',
          'Office / Corporate',
          'Expense & Splits',
          'Society / RWA / Tenant',
          'Student / Assignment',
          'General Chat',
        ],
        description: 'Auto-detected primary conversation context category.',
      },
      detected_language: {
        type: Type.STRING,
        enum: [
          'Hinglish',
          'Manglish',
          'Tanglish',
          'Marathi-English',
          'Bengali-English',
          'English',
        ],
        description: 'Detected code-mixed language classification from the pre-check.',
      },
      language_confidence_signals: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: '2-6 exact words or phonetic suffixes from the input supporting detected_language.',
      },
      summary: {
        type: Type.OBJECT,
        description:
          'Bilingual executive summary providing both an English summary and a summary in the input chat/voice language and script.',
        properties: {
          english: {
            type: Type.STRING,
            description: 'A crisp 1-2 sentence neutral summary in clear English.',
          },
          original_language: {
            type: Type.STRING,
            nullable: true,
            description:
              'A natural 1-2 sentence summary written in the exact same language and script as the input chat/voice note (e.g., Hinglish if Hinglish, Hindi Devanagari if Devanagari, Tamil/Marathi if Tamil/Marathi; if already pure English, provide a concise alternate takeaway or null).',
          },
          detected_language: {
            type: Type.STRING,
            description: 'Detected primary language/style, e.g., Hinglish, Hindi, English, Tamil, Marathi.',
          },
        },
        required: ['english', 'original_language', 'detected_language'],
      },
      transcript: {
        type: Type.STRING,
        description: 'Verbatim transcript if input is audio; empty string if input is text.',
      },
      tasks: {
        type: Type.ARRAY,
        description: 'Actionable tasks extracted from the input.',
        items: {
          type: Type.OBJECT,
          properties: {
            task_description: {
              type: Type.STRING,
              description: 'Clear, actionable task item.',
            },
            assignee: {
              type: Type.STRING,
              description: 'Person responsible, or "Unassigned / General" if unclear.',
            },
            amount_inr: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Numeric INR amount directly linked to this task (advance, split, invoice, fee), or null if none.',
            },
            deadline_raw: {
              type: Type.STRING,
              description: 'Exact colloquial time/date phrase detected in input (e.g., "parso second half me", "Diwali ke baad"), or "" if none.',
            },
            deadline_standardized: {
              type: Type.STRING,
              description: 'Resolved IST timestamp strictly formatted as DD/MM/YYYY, hh:mm A or DD/MM/YYYY (never MM/DD/YYYY), or "Not specified".',
            },
            deadline_relative_label: {
              type: Type.STRING,
              description: 'Concise UI badge label (e.g., "Tomorrow by 1:30 PM", "In 2 days", "Next Monday EOD", or "No deadline").',
            },
            deadline_iso: {
              type: Type.STRING,
              description: 'ISO 8601 date or datetime string if inferable, otherwise empty string "".',
            },
            priority: {
              type: Type.STRING,
              enum: ['High', 'Medium', 'Low'],
              description: 'Task urgency based on conversational tone.',
            },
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
      type: Type.ARRAY,
      description: 'Meetings, calls, or hard deadlines mentioned.',
      items: {
        type: Type.OBJECT,
        properties: {
          event: {
            type: Type.STRING,
            description: 'Short title of the meeting, call, or event.',
          },
          deadline_raw: {
            type: Type.STRING,
            description: 'Exact colloquial time/date phrase from input, or "".',
          },
          deadline_standardized: {
            type: Type.STRING,
            description: 'Resolved IST timestamp strictly formatted as DD/MM/YYYY, hh:mm A or DD/MM/YYYY (never MM/DD/YYYY), or "Not specified".',
          },
          deadline_relative_label: {
            type: Type.STRING,
            description: 'Concise UI badge label (e.g., "Tomorrow 11:00 AM", "In 2 days").',
          },
          iso_datetime: {
            type: Type.STRING,
            description: 'ISO 8601 date or datetime string if inferable, otherwise empty string "".',
          },
          venue: {
            type: Type.STRING,
            description: 'Event venue, banquet hall, boarding station/airport, or location if mentioned, otherwise empty string "".',
          },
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
      type: Type.OBJECT,
      properties: {
        professional_english: {
          type: Type.STRING,
          description: 'Formal corporate English acknowledgment confirming tasks, owners, and timelines.',
        },
        selected_dialect_romanized: {
          type: Type.STRING,
          description: 'Casual, natural reply in the detected or selected romanized Indian dialect.',
        },
        native_script: {
          type: Type.STRING,
          description: 'Polite reply written in authentic Devanagari/Tamil/Malayalam/Bengali Unicode script when enabled, otherwise empty string "".',
        },
        respectful_boss: {
          type: Type.STRING,
          description:
            'Formal, deferential Indian corporate reply for a senior or manager (e.g., "Sure sir, noted. Will keep you posted by EOD.").',
        },
        vendor_client: {
          type: Type.STRING,
          description:
            'Firm, direct, professional follow-up for Indian vendors, freelancers, or clients covering deliverables, bills, and timelines.',
        },
        casual_bro: {
          type: Type.STRING,
          description:
            'Natural, conversational reply for friends and peer colleagues in the target dialect or Hinglish.',
        },
        polite_rejection: {
          type: Type.STRING,
          description:
            'Tactful, culturally soft decline or timeline pushback that avoids bluntness.',
        },
        whatsapp_bullet_summary: {
          type: Type.STRING,
          description:
            'Ultra-short 2-4 line summary with WhatsApp bold syntax (*Task:*, *Owner:*, *ETA:*) ready to paste back into the chat.',
        },
      },
      required: [
        'professional_english',
        'selected_dialect_romanized',
        'native_script',
        'respectful_boss',
        'vendor_client',
        'casual_bro',
        'polite_rejection',
        'whatsapp_bullet_summary',
      ],
    },
    payments_and_khata: {
      type: Type.OBJECT,
      description: 'Extracted money, group participants, itemized group expenses with exclusions/custom splits, UPI contacts, and net settlement details.',
      properties: {
        has_payment_info: {
          type: Type.BOOLEAN,
          description: 'True if money, bills, advances, reimbursements, or expense splits are detected.',
        },
        settlement_summary: {
          type: Type.STRING,
          description: 'Brief 1-line overview of who owes whom in INR, or empty string if none.',
        },
        participants_all: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Array of all unique people identified in the group conversation (e.g., ["Rahul", "Amit", "Sneha", "Vikram"]).',
        },
        expenses: {
          type: Type.ARRAY,
          description: 'Individual paid expense items with item-level participant inclusions, exclusion notes, and custom shares.',
          items: {
            type: Type.OBJECT,
            properties: {
              id: {
                type: Type.STRING,
                description: 'Short unique identifier for this expense item.',
              },
              description: {
                type: Type.STRING,
                description: 'Item or bill name (e.g., "Cab to Manali", "Drinks & Starters", "Veg Thali").',
              },
              amount: {
                type: Type.NUMBER,
                description: 'Clean numeric INR amount paid.',
              },
              paid_by: {
                type: Type.STRING,
                description: 'Person who paid this bill.',
              },
              split_type: {
                type: Type.STRING,
                enum: ['equal', 'custom_amounts', 'percentages'],
                description: 'How this bill is split among included_participants.',
              },
              included_participants: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Array of names who share this specific item; omit excluded members such as non-drinkers.',
              },
              excluded_reason: {
                type: Type.STRING,
                nullable: true,
                description: 'Short note explaining why someone was excluded (e.g., "Non-drinker", "Left early"), or null.',
              },
              custom_shares_entries: {
                type: Type.ARRAY,
                description: 'Per-person ₹ amounts or % values when split_type is custom_amounts or percentages; empty [] for equal split.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    person: { type: Type.STRING },
                    value: { type: Type.NUMBER },
                  },
                  required: ['person', 'value'],
                },
              },
            },
            required: [
              'id',
              'description',
              'amount',
              'paid_by',
              'split_type',
              'included_participants',
              'excluded_reason',
              'custom_shares_entries',
            ],
          },
        },
        upi_contacts: {
          type: Type.ARRAY,
          description: 'Any UPI IDs or phone numbers associated with people in the chat.',
          items: {
            type: Type.OBJECT,
            properties: {
              name: {
                type: Type.STRING,
                description: 'Name of the person who owns this UPI ID or phone number.',
              },
              upi_id: {
                type: Type.STRING,
                nullable: true,
                description: 'Extracted UPI handle (e.g. rahul@okicici), or null if only phone was given.',
              },
              phone: {
                type: Type.STRING,
                nullable: true,
                description: 'Extracted phone number if present, otherwise null.',
              },
            },
            required: ['name', 'upi_id', 'phone'],
          },
        },
        transactions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              payer: {
                type: Type.STRING,
                description: 'Person who owes money or needs to pay.',
              },
              payee: {
                type: Type.STRING,
                description: 'Person or vendor who should receive money.',
              },
              amount: {
                type: Type.NUMBER,
                description: 'Clean numeric amount in INR.',
              },
              type: {
                type: Type.STRING,
                enum: ['split', 'advance', 'reimbursement', 'direct_bill'],
                description: 'Category of payment.',
              },
              upi_id: {
                type: Type.STRING,
                nullable: true,
                description: 'Extracted UPI ID (e.g., name@okhdfcbank) if present, otherwise null.',
              },
              note: {
                type: Type.STRING,
                description: 'Short UPI transaction note.',
              },
            },
            required: ['payer', 'payee', 'amount', 'type', 'upi_id', 'note'],
          },
        },
      },
      required: ['has_payment_info', 'settlement_summary', 'participants_all', 'expenses', 'upi_contacts', 'transactions'],
    },
      document_highlights: {
        type: Type.OBJECT,
        description:
          'Structured highlights extracted from uploaded images/documents (event venue, PNR ticket info, or bill total). Populate relevant fields or null when not applicable.',
        properties: {
          document_type: {
            type: Type.STRING,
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
          event_venue: {
            type: Type.STRING,
            nullable: true,
            description: 'Extracted venue name/address from an invite or event notice.',
          },
          dress_code_or_notes: {
            type: Type.STRING,
            nullable: true,
            description: 'Dress code, muhurat note, or gate instruction if visible.',
          },
          pnr_number: {
            type: Type.STRING,
            nullable: true,
            description: 'Extracted PNR / booking reference number for train, flight, or bus tickets.',
          },
          travel_summary: {
            type: Type.STRING,
            nullable: true,
            description: 'Concise 1-line summary of train/flight number, route, coach/seat, and passenger info.',
          },
          bill_total_inr: {
            type: Type.NUMBER,
            nullable: true,
            description: 'Numeric total payable amount in INR calculated or read from a bill/receipt.',
          },
          bill_vendor: {
            type: Type.STRING,
            nullable: true,
            description: 'Merchant, kirana, or vendor name read from the bill/receipt.',
          },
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
        type: Type.OBJECT,
        description: 'Populate ONLY when detected_category is "Vendor / Dukan Order".',
        properties: {
          orders: {
            type: Type.ARRAY,
            description: 'Normalized itemized commercial orders.',
            items: {
              type: Type.OBJECT,
              properties: {
                item_name: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                unit: { type: Type.STRING, description: 'Normalized metric: kg, gm, packets, cartons, pieces, boxes, liters, etc.' },
                unit_price_inr: { type: Type.NUMBER, nullable: true },
                total_inr: { type: Type.NUMBER, nullable: true },
              },
              required: ['item_name', 'quantity', 'unit', 'unit_price_inr', 'total_inr'],
            },
          },
          payment_terms: {
            type: Type.OBJECT,
            properties: {
              advance_paid: { type: Type.NUMBER, nullable: true },
              balance_pending: { type: Type.NUMBER, nullable: true },
              payment_method: {
                type: Type.STRING,
                enum: ['Cash', 'UPI', 'NEFT', 'COD', 'Not specified'],
              },
              payment_due_date: { type: Type.STRING },
            },
            required: ['advance_paid', 'balance_pending', 'payment_method', 'payment_due_date'],
          },
          delivery_deadline: {
            type: Type.STRING,
            description: 'Expected delivery date and time slot.',
          },
          vendor_reply_draft: {
            type: Type.STRING,
            description: 'Concise order confirmation receipt formatted with WhatsApp bold *asterisks*.',
          },
        },
        required: ['orders', 'payment_terms', 'delivery_deadline', 'vendor_reply_draft'],
      },
      society_data: {
        type: Type.OBJECT,
        description: 'Populate ONLY when detected_category is "Society / RWA / Tenant".',
        properties: {
          ticket_category: {
            type: Type.STRING,
            enum: ['Plumbing', 'Electrical', 'Carparking', 'Security', 'Garbage', 'General Notice'],
          },
          flat_or_unit_number: {
            type: Type.STRING,
            description: 'Extracted flat/unit number or "Not mentioned".',
          },
          issue_summary: {
            type: Type.STRING,
            description: 'Crisp 1-line description of the complaint or action required.',
          },
          urgency_level: {
            type: Type.STRING,
            enum: ['Urgent / Hazard', 'Standard', 'Informational'],
          },
          action_owner: {
            type: Type.STRING,
            description: 'Assigned staff (e.g., Estate Manager, Society Secretary, Plumber).',
          },
          acknowledgment_reply: {
            type: Type.STRING,
            description: 'Polite acknowledgment confirming receipt and target resolution window.',
          },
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
        type: Type.OBJECT,
        description: 'Populate ONLY when detected_category is "Office / Corporate".',
        properties: {
          action_items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                action: { type: Type.STRING },
                owner: { type: Type.STRING },
                deadline: { type: Type.STRING },
                dependencies: { type: Type.STRING },
              },
              required: ['action', 'owner', 'deadline', 'dependencies'],
            },
          },
          people_to_loop: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          milestones: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                when: { type: Type.STRING },
              },
              required: ['title', 'when'],
            },
          },
          corporate_reply_draft: {
            type: Type.STRING,
            description: 'Professional, clear corporate email/chat acknowledgment confirming next steps.',
          },
        },
        required: ['action_items', 'people_to_loop', 'milestones', 'corporate_reply_draft'],
      },
      student_data: {
        type: Type.OBJECT,
        description: 'Populate ONLY when detected_category is "Student / Assignment".',
        properties: {
          subject_or_module: {
            type: Type.STRING,
            description: 'Course/subject name or code.',
          },
          deadlines: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                deliverable_name: { type: Type.STRING },
                submission_timestamp: { type: Type.STRING },
                submission_platform: {
                  type: Type.STRING,
                  enum: ['Portal', 'Email', 'Physical', 'Not specified'],
                },
                iso_datetime: { type: Type.STRING },
              },
              required: ['deliverable_name', 'submission_timestamp', 'submission_platform', 'iso_datetime'],
            },
          },
          viva_details: {
            type: Type.OBJECT,
            properties: {
              has_viva: { type: Type.BOOLEAN },
              date_time: { type: Type.STRING },
              topics: { type: Type.STRING },
            },
            required: ['has_viva', 'date_time', 'topics'],
          },
          group_member_responsibilities: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                member_name: { type: Type.STRING },
                assigned_part_or_chapter: { type: Type.STRING },
              },
              required: ['member_name', 'assigned_part_or_chapter'],
            },
          },
          group_reply_draft: {
            type: Type.STRING,
            description: 'Casual student response confirming responsibilities in Hinglish or English.',
          },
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
        type: Type.ARRAY,
        description:
          'Open group debates, competing suggestions, unanswered questions, or undecided plans converted into ready-to-paste WhatsApp polls. Return [] when no open debates exist.',
        items: {
          type: Type.OBJECT,
          properties: {
            topic: {
              type: Type.STRING,
              description: 'Short title of the undecided debate or open question (e.g., "Destination: Goa vs. Manali").',
            },
            context: {
              type: Type.STRING,
              description: '1-sentence summary of the conflicting opinions or blockers in the chat.',
            },
            poll_question: {
              type: Type.STRING,
              description: 'Crisp, punchy poll question phrased naturally for an Indian WhatsApp group.',
            },
            poll_options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 5 concrete voting choices extracted from the conversation.',
            },
          },
          required: ['topic', 'context', 'poll_question', 'poll_options'],
        },
      },
      group_vibe_stats: {
        type: Type.OBJECT,
        nullable: true,
        description:
          'Populate ONLY when Workspace Mode Focus is Friends Gossip Mode; otherwise null/omit.',
        properties: {
          drama_score: {
            type: Type.NUMBER,
            description: 'Drama intensity score from 1 to 10.',
          },
          drama_verdict: {
            type: Type.STRING,
            description:
              'Witty 1-line Hinglish roast summarizing the group energy (e.g., "Full Ekta Kapoor serial vibes, zero actual plan execution").',
          },
          mvp_awards: {
            type: Type.ARRAY,
            description:
              '3 fun India-relatable MVP awards: "🗣️ Most Active Yapper", "🚫 Plan Canceller Alert", and "👻 Silent Lurker / Late Replier".',
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                winner: { type: Type.STRING },
                reason: { type: Type.STRING },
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

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const status = (err as { status?: number })?.status;
      const isRetryable =
        status === 429 ||
        status === 500 ||
        status === 503 ||
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('ECONNRESET');
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (
      process.env.NODE_ENV === 'production' &&
      req.headers['x-forwarded-proto'] === 'http' &&
      req.headers.host &&
      !req.headers.host.startsWith('localhost')
    ) {
      res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      return;
    }

    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=()');
    if (process.env.NODE_ENV === 'production') {
      res.set('X-Frame-Options', 'DENY');
      res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: '28mb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object') {
      const e = err as { type?: string; status?: number };
      if (e.type === 'entity.too.large' || e.status === 413) {
        res.status(413).set('Cache-Control', 'no-store').json({
          error: 'Request payload is too large. Combined screenshots must stay under 20 MB and audio under 15 MB.',
        });
        return;
      }
      if (err instanceof SyntaxError || e.type === 'entity.parse.failed') {
        res.status(400).set('Cache-Control', 'no-store').json({
          error: 'Malformed JSON request body.',
        });
        return;
      }
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store').json({
      ok: true,
      service: 'chat2action',
      timestamp: new Date().toISOString(),
    });
  });

  app.options('/api/extract', (req: Request, res: Response) => {
    if (!isOriginAllowed(req)) {
      res.status(403).set('Cache-Control', 'no-store').end();
      return;
    }
    const origin = req.headers.origin;
    if (origin) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
    }
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, x-session-id');
    res.set('Cache-Control', 'no-store');
    res.status(204).end();
  });

  app.post('/api/extract', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');

    if (!isOriginAllowed(req)) {
      res.status(403).json({
        error: 'FORBIDDEN_ORIGIN',
        message: 'Cross-origin requests from this origin are not allowed.',
      });
      return;
    }

    const origin = req.headers.origin;
    if (origin) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
    }

    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Unsupported Media Type. Send application/json.' });
      return;
    }

    const rateKey = getRateLimitKey(req);
    const rateCheck = checkRateLimit(rateKey);
    if (!rateCheck.allowed) {
      res.set('Retry-After', String(rateCheck.retryAfterSec));
      res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this network. Please wait 30 seconds before trying again.',
      });
      return;
    }

    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: 'Malformed request body.' });
        return;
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
      } = body as {
        mode?: unknown;
        text?: unknown;
        audioBase64?: unknown;
        audio?: unknown;
        imageBase64?: unknown;
        image?: unknown;
        images?: unknown;
        mimeType?: unknown;
        clientDateIso?: unknown;
        istReferenceTimestamp?: unknown;
        dialectPreset?: unknown;
        includeNativeScript?: unknown;
        contextHint?: unknown;
        outputLanguage?: unknown;
      };

      const validContextHints = new Set<CommandModeHint>([
        'auto',
        'trip',
        'gossip',
        'family',
        'office',
        'dukan',
        'khata',
      ]);
      const resolvedContextHint: CommandModeHint =
        typeof contextHint === 'string' && validContextHints.has(contextHint as CommandModeHint)
          ? (contextHint as CommandModeHint)
          : 'auto';

      const validOutputLanguages = new Set<OutputLanguage>([
        'english',
        'hinglish',
        'hindi_devanagari',
        'same_as_input',
      ]);
      const resolvedOutputLanguage: OutputLanguage =
        typeof outputLanguage === 'string' && validOutputLanguages.has(outputLanguage as OutputLanguage)
          ? (outputLanguage as OutputLanguage)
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
        res.status(400).json({ error: 'Invalid input. Provide "text", base64 "audio", or base64 "image(s)".' });
        return;
      }

      const validDialects = new Set<DialectPreset>([
        'auto',
        'tanglish',
        'manglish',
        'marathi_english',
        'bengali_english',
      ]);
      const resolvedDialect: DialectPreset =
        typeof dialectPreset === 'string' && validDialects.has(dialectPreset as DialectPreset)
          ? (dialectPreset as DialectPreset)
          : 'auto';
      const resolvedNativeScript =
        Boolean(includeNativeScript) || resolvedOutputLanguage === 'hindi_devanagari';

      const nowDate = typeof clientDateIso === 'string' && clientDateIso ? new Date(clientDateIso) : new Date();
      const safeDate = Number.isNaN(nowDate.getTime()) ? new Date() : nowDate;
      const istAnchor =
        typeof istReferenceTimestamp === 'string' && istReferenceTimestamp.trim().length >= 10
          ? istReferenceTimestamp.trim()
          : formatIstAnchor(safeDate);

      const ai = getGeminiClient();
      const systemInstruction = buildSystemInstruction(
        istAnchor,
        resolvedDialect,
        resolvedNativeScript,
        resolvedContextHint,
        resolvedOutputLanguage,
      );
      const extractionResponseSchema = buildExtractionSchema();

      let contents: unknown;

      if (resolvedMode === 'text') {
        if (typeof text !== 'string' || text.trim().length === 0) {
          res.status(400).json({ error: 'Please paste a chat message or conversation before extracting.' });
          return;
        }
        if (text.length > MAX_TEXT_CHARS) {
          res.status(400).json({
            error: `Chat text is too long (${text.length.toLocaleString()} chars). Maximum allowed is ${MAX_TEXT_CHARS.toLocaleString()} characters.`,
          });
          return;
        }
        contents = `Parse this WhatsApp chat / forwarded message and extract all action items, key dates, and draft replies:\n\n"""\n${text.trim()}\n"""`;
      } else if (resolvedMode === 'image') {
        const rawImageEntries: Array<{ rawData: string; rawMime: string }> = [];

        if (Array.isArray(images)) {
          if (images.length === 0) {
            res.status(400).json({ error: 'Please paste or upload 1 to 5 screenshots or images before extracting.' });
            return;
          }
          if (images.length > MAX_IMAGES_COUNT) {
            res.status(400).json({ error: 'Maximum 5 screenshots allowed per extraction.' });
            return;
          }
          for (const item of images) {
            if (!item || typeof item !== 'object') {
              res.status(400).json({ error: 'Malformed image item in images array.' });
              return;
            }
            const candidate = item as { imageBase64?: unknown; data?: unknown; mimeType?: unknown };
            const rawData =
              typeof candidate.imageBase64 === 'string'
                ? candidate.imageBase64
                : typeof candidate.data === 'string'
                  ? candidate.data
                  : '';
            const rawMime =
              typeof candidate.mimeType === 'string' && candidate.mimeType.trim()
                ? candidate.mimeType
                : 'image/jpeg';
            rawImageEntries.push({ rawData, rawMime });
          }
        } else {
          const rawImageInput =
            typeof imageBase64 === 'string' ? imageBase64 : typeof image === 'string' ? image : '';
          if (rawImageInput.trim().length === 0) {
            res.status(400).json({ error: 'Please paste or upload a screenshot or image before extracting.' });
            return;
          }
          const effectiveMimeInput =
            typeof mimeType === 'string' && mimeType.trim() ? mimeType : 'image/png';
          rawImageEntries.push({ rawData: rawImageInput, rawMime: effectiveMimeInput });
        }

        let totalImageBytes = 0;
        const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];

        for (let idx = 0; idx < rawImageEntries.length; idx++) {
          const entry = rawImageEntries[idx];
          const normalizedImageMime = normalizeImageMimeType(entry.rawMime);
          if (!normalizedImageMime) {
            res.status(400).json({
              error: `Unsupported image format "${entry.rawMime}" on image #${idx + 1}. Please use PNG, JPEG, or WebP images.`,
            });
            return;
          }
          const cleanBase64 = entry.rawData.replace(/^data:[^;]+;base64,/, '').trim();
          const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
          if (estimatedBytes === 0) {
            res.status(400).json({ error: `Screenshot #${idx + 1} payload is empty.` });
            return;
          }
          totalImageBytes += estimatedBytes;
          if (totalImageBytes > MAX_COMBINED_IMAGES_BYTES) {
            res.status(400).json({
              error: 'Combined screenshots exceed the 20 MB payload limit. Please remove a screenshot or upload smaller images.',
            });
            return;
          }
          imageParts.push({
            inlineData: {
              mimeType: normalizedImageMime,
              data: cleanBase64,
            },
          });
        }

        const extraContext =
          typeof text === 'string' && text.trim().length > 0
            ? text.trim().slice(0, 1500)
            : '';

        const imageCount = imageParts.length;
        const baseImagePrompt =
          imageCount > 1
            ? `The user has provided ${imageCount} sequential screenshots of a continuous WhatsApp conversation or multi-page document (ordered #1 to #${imageCount} in the attached images). Read them chronologically from top to bottom across all ${imageCount} images, seamlessly stitching overlapping messages at the top/bottom edges without duplicating tasks or expenses, and generate one unified summary, action checklist, key dates list, and reply draft. Apply all Indian Visual Document OCR & Extraction rules (WhatsApp chat bubbles right=sent / left=received, handwritten kacha bills with INR totals, society circulars, event invite venues & dates, and travel PNR tickets).`
            : 'Analyze this uploaded Indian screenshot or document photo carefully. Apply all Indian Visual Document OCR & Extraction rules: read WhatsApp chat bubbles (right=sent, left=received), OCR handwritten kacha bills with INR totals, parse society circulars, extract wedding/event invite venues & dates, or extract train/flight/bus PNR details. Populate tasks, key_dates_events (with venue), payments_and_khata, document_highlights, and draft_replies.';

        const textPromptPart = {
          text: extraContext
            ? `${baseImagePrompt}\n\nAdditional user note: "${extraContext}"`
            : baseImagePrompt,
        };

        contents = {
          parts: [textPromptPart, ...imageParts],
        };
      } else {
        const rawAudioInput = typeof audioBase64 === 'string' ? audioBase64 : typeof audio === 'string' ? audio : '';
        if (rawAudioInput.trim().length === 0) {
          res.status(400).json({ error: 'Please upload a voice note before extracting.' });
          return;
        }
        const effectiveMimeInput =
          typeof mimeType === 'string' && mimeType.trim() ? mimeType : 'audio/ogg';

        const normalizedMime = normalizeAudioMimeType(effectiveMimeInput);
        if (!normalizedMime) {
          res.status(400).json({
            error: `Unsupported audio format "${effectiveMimeInput}". Please upload an MP3, AAC, M4A, OGG, OPUS, FLAC, WAV, AIFF, or WebM audio file.`,
          });
          return;
        }

        const cleanBase64 = rawAudioInput.replace(/^data:[^;]+;base64,/, '').trim();
        const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
        if (estimatedBytes === 0 || estimatedBytes > MAX_AUDIO_BYTES) {
          res.status(400).json({
            error:
              estimatedBytes === 0
                ? 'Audio payload is empty.'
                : 'Audio file exceeds the 15 MB limit. Please upload a shorter or compressed voice note.',
          });
          return;
        }

        contents = {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: cleanBase64,
              },
            },
            {
              text: `Listen carefully to this voice note (it may be in Hindi, Hinglish, Marathi, Tamil, Telugu, Bengali, Gujarati, Punjabi, Kannada, Malayalam, or Indian English). Provide a faithful transcript, extract all action items with assignees and relative deadlines, identify key dates/events, and generate the summary, tasks, deadlines, unresolved decisions, and draft replies strictly in the requested output language (${resolvedOutputLanguage}).`,
            },
          ],
        };
      }

      const modelId = resolveGeminiModel();
      const response = await Promise.race([
        callWithRetry(() =>
          ai.models.generateContent({
            model: modelId,
            contents: contents as string,
            config: {
              systemInstruction,
              ...(modelId.includes('gemini-4')
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: extractionResponseSchema,
            },
          }),
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('UPSTREAM_TIMEOUT')), UPSTREAM_TIMEOUT_MS + 1000),
        ),
      ]);

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error:
            resolvedMode === 'audio'
              ? 'Could not understand any speech in this voice note. Please try a clearer recording.'
              : resolvedMode === 'image'
                ? 'Could not read actionable text from this screenshot. Please try a clearer image.'
                : 'Received an empty response while analyzing the chat. Please try again.',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error: 'Could not parse structured action items from the response. Please try again.',
        });
        return;
      }

      const validCategorySet = new Set<DetectedCategory>(VALID_DETECTED_CATEGORIES);
      const detectedCategory: DetectedCategory =
        typeof parsed.detected_category === 'string' &&
        validCategorySet.has(parsed.detected_category as DetectedCategory)
          ? (parsed.detected_category as DetectedCategory)
          : 'General Chat';

      const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
      const tasks = rawTasks.map((t: Record<string, unknown>, idx: number) => {
        const deadlineStd = String(t.deadline_standardized ?? '').trim() || 'Not specified';
        const rawIso = typeof t.deadline_iso === 'string' ? t.deadline_iso.trim() : '';
        const resolvedIso = rawIso || isoFromIndianDateString(deadlineStd);
        const parsedAmount = Number(t.amount_inr);
        const amountInr =
          t.amount_inr !== null &&
          t.amount_inr !== undefined &&
          t.amount_inr !== '' &&
          Number.isFinite(parsedAmount) &&
          parsedAmount > 0
            ? Math.round(parsedAmount * 100) / 100
            : null;
        return {
          id: `task-${Date.now()}-${idx}`,
          task_description: String(t.task_description ?? '').trim() || 'Untitled action item',
          assignee: String(t.assignee ?? '').trim() || 'Unassigned / General',
          amount_inr: amountInr,
          deadline_raw: String(t.deadline_raw ?? '').trim(),
          deadline_standardized: deadlineStd,
          deadline_relative_label: String(t.deadline_relative_label ?? '').trim() || (deadlineStd === 'Not specified' ? 'No deadline' : deadlineStd),
          deadline_iso: resolvedIso,
          priority:
            t.priority === 'High' || t.priority === 'Medium' || t.priority === 'Low' ? t.priority : 'Medium',
          completed: false,
        };
      });

      const rawEvents = Array.isArray(parsed.key_dates_events) ? parsed.key_dates_events : [];
      const key_dates_events = rawEvents.map((ev: Record<string, unknown>) => {
        const deadlineStd = String(ev.deadline_standardized ?? '').trim() || 'Not specified';
        const rawIso = typeof ev.iso_datetime === 'string' ? ev.iso_datetime.trim() : '';
        const resolvedIso = rawIso || isoFromIndianDateString(deadlineStd);
        const rawVenue = typeof ev.venue === 'string' ? ev.venue.trim() : '';
        return {
          event: String(ev.event ?? '').trim() || 'Scheduled event',
          deadline_raw: String(ev.deadline_raw ?? '').trim(),
          deadline_standardized: deadlineStd,
          deadline_relative_label: String(ev.deadline_relative_label ?? '').trim() || (deadlineStd === 'Not specified' ? 'Time not specified' : deadlineStd),
          iso_datetime: resolvedIso,
          ...(rawVenue ? { venue: rawVenue } : {}),
        };
      });

      const replies = (parsed.draft_replies as Record<string, unknown>) ?? {};
      const rawKhata = (parsed.payments_and_khata as Record<string, unknown>) ?? {};
      const rawParticipantsAll = Array.isArray(rawKhata.participants_all)
        ? rawKhata.participants_all
        : [];
      const rawExpenses = Array.isArray(rawKhata.expenses) ? rawKhata.expenses : [];
      const rawUpiContacts = Array.isArray(rawKhata.upi_contacts) ? rawKhata.upi_contacts : [];
      const rawTransactions = Array.isArray(rawKhata.transactions) ? rawKhata.transactions : [];

      const upiContacts = rawUpiContacts
        .map((c: Record<string, unknown>) => {
          const name = String(c.name ?? '').trim();
          const rawUpi = typeof c.upi_id === 'string' ? c.upi_id.trim() : '';
          const cleanUpi =
            rawUpi && rawUpi.toLowerCase() !== 'null' && rawUpi.includes('@') ? rawUpi : null;
          const rawPhone = typeof c.phone === 'string' ? c.phone.trim() : '';
          const cleanPhone = rawPhone && rawPhone.toLowerCase() !== 'null' ? rawPhone : null;
          return {
            name,
            upi_id: cleanUpi,
            phone: cleanPhone,
          };
        })
        .filter((c) => Boolean(c.name) && Boolean(c.upi_id || c.phone));

      const upiByName = new Map<string, string>();
      for (const contact of upiContacts) {
        if (contact.name && contact.upi_id) {
          upiByName.set(contact.name.toLowerCase(), contact.upi_id);
        }
      }

      const validSplitTypes = new Set(['equal', 'custom_amounts', 'percentages']);
      const expenses = rawExpenses
        .map((exp: Record<string, unknown>, idx: number) => {
          const parsedAmount = Number(exp.amount);
          const rawIncluded = Array.isArray(exp.included_participants)
            ? exp.included_participants
            : Array.isArray(exp.participants)
              ? exp.participants
              : [];
          const includedParticipants = rawIncluded
            .map((p) => String(p ?? '').trim())
            .filter(Boolean);
          const rawSplitType = typeof exp.split_type === 'string' ? exp.split_type.trim() : 'equal';
          const splitType = validSplitTypes.has(rawSplitType) ? rawSplitType : 'equal';
          const rawExcl = typeof exp.excluded_reason === 'string' ? exp.excluded_reason.trim() : '';
          const excludedReason =
            rawExcl && rawExcl.toLowerCase() !== 'null' ? rawExcl : null;

          const customSharesMap: Record<string, number> = {};
          if (Array.isArray(exp.custom_shares_entries)) {
            for (const entry of exp.custom_shares_entries as Array<Record<string, unknown>>) {
              const personName = String(entry?.person ?? '').trim();
              const shareVal = Number(entry?.value);
              if (personName && Number.isFinite(shareVal) && shareVal >= 0) {
                customSharesMap[personName] = Math.round(shareVal * 100) / 100;
              }
            }
          } else if (exp.custom_shares && typeof exp.custom_shares === 'object') {
            for (const [personName, rawVal] of Object.entries(
              exp.custom_shares as Record<string, unknown>,
            )) {
              const shareVal = Number(rawVal);
              if (personName.trim() && Number.isFinite(shareVal) && shareVal >= 0) {
                customSharesMap[personName.trim()] = Math.round(shareVal * 100) / 100;
              }
            }
          }

          const rawId = typeof exp.id === 'string' ? exp.id.trim() : '';
          return {
            id: rawId ? `${rawId}-${idx}` : `exp-${Date.now()}-${idx}`,
            description: String(exp.description ?? '').trim() || 'Shared Expense',
            paid_by: String(exp.paid_by ?? exp.payer ?? '').trim() || 'Payer',
            amount:
              Number.isFinite(parsedAmount) && parsedAmount > 0
                ? Math.round(parsedAmount * 100) / 100
                : 0,
            split_type: splitType,
            included_participants: includedParticipants,
            excluded_reason: excludedReason,
            custom_shares: Object.keys(customSharesMap).length > 0 ? customSharesMap : null,
          };
        })
        .filter((exp) => exp.amount > 0);

      const participantsSet = new Map<string, string>();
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
        .map((tx: Record<string, unknown>, idx: number) => {
          const parsedAmount = Number(tx.amount);
          const rawUpi = typeof tx.upi_id === 'string' ? tx.upi_id.trim() : '';
          const payeeName = String(tx.payee ?? '').trim() || 'Receiver';
          const cleanUpi =
            (rawUpi && rawUpi.toLowerCase() !== 'null' && rawUpi.includes('@') ? rawUpi : null) ??
            upiByName.get(payeeName.toLowerCase()) ??
            null;
          const rawType = typeof tx.type === 'string' ? tx.type.trim() : 'direct_bill';
          return {
            id: `tx-${Date.now()}-${idx}`,
            payer: String(tx.payer ?? '').trim() || 'User',
            payee: payeeName,
            amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount * 100) / 100 : 0,
            type: validTxTypes.has(rawType) ? rawType : 'direct_bill',
            upi_id: cleanUpi,
            note: String(tx.note ?? '').trim() || 'Chat2Action Split',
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
      let summaryOriginal: string | null = null;
      let summaryDetectedLanguage: string = detectedLanguage;

      if (rawSummary && typeof rawSummary === 'object') {
        const sumObj = rawSummary as Record<string, unknown>;
        summaryEnglish = String(sumObj.english ?? '').trim();
        const rawOrig =
          typeof sumObj.original_language === 'string'
            ? sumObj.original_language.trim()
            : '';
        summaryOriginal =
          rawOrig && rawOrig.toLowerCase() !== 'null' ? rawOrig : null;
        const rawSumLang =
          typeof sumObj.detected_language === 'string'
            ? sumObj.detected_language.trim()
            : '';
        if (rawSumLang) {
          summaryDetectedLanguage = rawSumLang;
        }
      } else if (typeof rawSummary === 'string') {
        summaryEnglish = rawSummary.trim();
      }

      if (!summaryEnglish) {
        summaryEnglish = 'No summary generated.';
      }

      const normalizedSummary = {
        english: summaryEnglish,
        original_language: summaryOriginal,
        detected_language: summaryDetectedLanguage,
      };

      let dukan_data;
      let society_data;
      let office_data;
      let student_data;

      if (detectedCategory === 'Vendor / Dukan Order' && parsed.dukan_data && typeof parsed.dukan_data === 'object') {
        const rawDukan = parsed.dukan_data as Record<string, unknown>;
        const rawOrders = Array.isArray(rawDukan.orders) ? rawDukan.orders : [];
        const rawTerms = (rawDukan.payment_terms as Record<string, unknown>) ?? {};
        const numOrNull = (val: unknown) => {
          const n = Number(val);
          return val !== null && val !== undefined && val !== '' && Number.isFinite(n)
            ? Math.round(n * 100) / 100
            : null;
        };
        const validMethods = new Set(['Cash', 'UPI', 'NEFT', 'COD', 'Not specified']);
        const rawMethod = String(rawTerms.payment_method ?? '').trim();
        dukan_data = {
          orders: rawOrders.map((o: Record<string, unknown>) => ({
            item_name: String(o.item_name ?? '').trim() || 'Item',
            quantity: Number.isFinite(Number(o.quantity)) ? Number(o.quantity) : 1,
            unit: String(o.unit ?? '').trim() || 'pieces',
            unit_price_inr: numOrNull(o.unit_price_inr),
            total_inr: numOrNull(o.total_inr),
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
        const rawSociety = parsed.society_data as Record<string, unknown>;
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
        const rawOffice = parsed.office_data as Record<string, unknown>;
        const rawActions = Array.isArray(rawOffice.action_items) ? rawOffice.action_items : [];
        const rawMilestones = Array.isArray(rawOffice.milestones) ? rawOffice.milestones : [];
        const rawLoop = Array.isArray(rawOffice.people_to_loop) ? rawOffice.people_to_loop : [];
        const actionItems = rawActions.map((a: Record<string, unknown>) => ({
          action: String(a.action ?? '').trim() || 'Follow up',
          owner: String(a.owner ?? '').trim() || 'Unassigned',
          deadline: String(a.deadline ?? '').trim() || 'Not specified',
          dependencies: String(a.dependencies ?? '').trim() || 'None',
        }));

        if (tasks.length > 0 && actionItems.length > 0) {
          tasks.forEach((task, idx) => {
            const match = actionItems[idx];
            if (match && match.dependencies && match.dependencies.toLowerCase() !== 'none') {
              (task as Record<string, unknown>).dependencies = match.dependencies;
            }
          });
        }

        office_data = {
          action_items: actionItems,
          people_to_loop: rawLoop.map((p) => String(p).trim()).filter(Boolean),
          milestones: rawMilestones.map((m: Record<string, unknown>) => ({
            title: String(m.title ?? '').trim() || 'Milestone',
            when: String(m.when ?? '').trim() || 'Not specified',
          })),
          corporate_reply_draft: String(rawOffice.corporate_reply_draft ?? '').trim(),
        };
      } else if (
        detectedCategory === 'Student / Assignment' &&
        parsed.student_data &&
        typeof parsed.student_data === 'object'
      ) {
        const rawStudent = parsed.student_data as Record<string, unknown>;
        const rawDeadlines = Array.isArray(rawStudent.deadlines) ? rawStudent.deadlines : [];
        const rawViva = (rawStudent.viva_details as Record<string, unknown>) ?? {};
        const rawMembers = Array.isArray(rawStudent.group_member_responsibilities)
          ? rawStudent.group_member_responsibilities
          : [];
        const validPlatforms = new Set(['Portal', 'Email', 'Physical', 'Not specified']);
        student_data = {
          subject_or_module: String(rawStudent.subject_or_module ?? '').trim() || 'Coursework',
          deadlines: rawDeadlines.map((d: Record<string, unknown>) => {
            const plat = String(d.submission_platform ?? '').trim();
            const subTime = String(d.submission_timestamp ?? '').trim() || 'Not specified';
            const rawIso = typeof d.iso_datetime === 'string' ? d.iso_datetime.trim() : '';
            return {
              deliverable_name: String(d.deliverable_name ?? '').trim() || 'Deliverable',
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
          group_member_responsibilities: rawMembers.map((m: Record<string, unknown>) => ({
            member_name: String(m.member_name ?? '').trim() || 'Team Member',
            assigned_part_or_chapter: String(m.assigned_part_or_chapter ?? '').trim() || 'TBD',
          })),
          group_reply_draft: String(rawStudent.group_reply_draft ?? '').trim(),
        };
      }

      const rawDocHighlights =
        parsed.document_highlights && typeof parsed.document_highlights === 'object'
          ? (parsed.document_highlights as Record<string, unknown>)
          : null;
      const cleanOptionalString = (val: unknown): string | null => {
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

      const cleanUtf8 = (val: unknown) => String(val ?? '').replace(/\uFFFD/g, '•').trim();
      const rawUnresolved = Array.isArray(parsed.unresolved_decisions)
        ? parsed.unresolved_decisions
        : [];
      const unresolved_decisions = rawUnresolved
        .map((item: Record<string, unknown>) => {
          const topic = cleanUtf8(item?.topic);
          const context = cleanUtf8(item?.context);
          const poll_question = cleanUtf8(item?.poll_question);
          const rawOptions = Array.isArray(item?.poll_options) ? item.poll_options : [];
          const poll_options = rawOptions
            .map((opt) => cleanUtf8(opt))
            .filter(Boolean)
            .slice(0, 5);
          if (!poll_question || poll_options.length < 2) {
            return null;
          }
          return {
            topic: topic || poll_question,
            context: context || 'Open question awaiting group confirmation.',
            poll_question,
            poll_options,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      const rawGroupVibe =
        resolvedContextHint === 'gossip' &&
        parsed.group_vibe_stats &&
        typeof parsed.group_vibe_stats === 'object'
          ? (parsed.group_vibe_stats as Record<string, unknown>)
          : null;

      const defaultAwardTitles = [
        '🗣️ Most Active Yapper',
        '🚫 Plan Canceller Alert',
        '👻 Silent Lurker / Late Replier',
      ];

      const group_vibe_stats = rawGroupVibe
        ? (() => {
            const rawScore = Number(rawGroupVibe.drama_score);
            const drama_score = Number.isFinite(rawScore)
              ? Math.max(1, Math.min(10, Math.round(rawScore)))
              : 6;
            const drama_verdict =
              String(rawGroupVibe.drama_verdict ?? '').trim() ||
              'Full Ekta Kapoor serial vibes, zero actual plan execution.';
            const rawAwards = Array.isArray(rawGroupVibe.mvp_awards)
              ? rawGroupVibe.mvp_awards
              : [];
            const mvp_awards = rawAwards.slice(0, 3).map((aw: Record<string, unknown>, idx) => ({
              title: String(aw?.title ?? '').trim() || defaultAwardTitles[idx] || '🏆 Group MVP',
              winner: String(aw?.winner ?? '').trim() || 'Mystery Member',
              reason:
                String(aw?.reason ?? '').trim() ||
                'Kept the group chat buzzing without locking a single plan.',
            }));
            if (mvp_awards.length === 0) return null;
            return {
              drama_score,
              drama_verdict,
              mvp_awards,
            };
          })()
        : null;

      res.json({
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
          professional_english: String(replies.professional_english ?? '').trim(),
          selected_dialect_romanized: String(replies.selected_dialect_romanized ?? '').trim(),
          native_script: resolvedNativeScript ? String(replies.native_script ?? '').trim() : '',
          respectful_boss: String(replies.respectful_boss ?? '').trim(),
          vendor_client: String(replies.vendor_client ?? '').trim(),
          casual_bro: String(replies.casual_bro ?? '').trim(),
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
      });
      console.log(
        JSON.stringify({
          route: '/api/extract',
          mode: resolvedMode,
          status: 200,
          durationMs: Date.now() - startedAt,
        }),
      );
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const errStatus = (err as { status?: number })?.status;
      if (errMsg === 'UPSTREAM_TIMEOUT' || errMsg.toLowerCase().includes('timeout')) {
        res.status(504).json({
          error: 'UPSTREAM_TIMEOUT',
          message: 'AI extraction timed out. Please try again with a shorter chat or clip.',
        });
        return;
      }
      if (errMsg === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'SERVICE_UNAVAILABLE',
          message: 'Extraction service is temporarily unavailable. Server configuration is incomplete.',
        });
        return;
      }
      if (
        errStatus === 403 ||
        errMsg.includes('API_KEY_INVALID') ||
        errMsg.includes('PERMISSION_DENIED') ||
        errMsg.includes('403')
      ) {
        res.status(502).json({
          error: 'GEMINI_AUTH_ERROR',
          message: 'Extraction service authentication failed. Please verify server API key configuration.',
        });
        return;
      }
      if (
        errStatus === 429 ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.includes('429') ||
        /quota/i.test(errMsg)
      ) {
        res.status(429).json({
          error: 'GEMINI_QUOTA_EXCEEDED',
          message:
            'Google Gemini API free-tier limit reached. Please wait 60 seconds or check API key billing quota.',
        });
        return;
      }
      if (errStatus === 503 || errMsg.includes('UNAVAILABLE') || errMsg.includes('503')) {
        res.status(503).json({
          error: 'GEMINI_UNAVAILABLE',
          message: 'AI model is experiencing temporary high demand. Please retry in a few seconds.',
        });
        return;
      }
      console.error(
        JSON.stringify({
          route: '/api/extract',
          status: 500,
          durationMs: Date.now() - startedAt,
          errorCode: 'EXTRACTION_FAILED',
          errorName: err instanceof Error ? err.name : 'UnknownError',
        }),
      );
      res.status(500).json({
        error: 'EXTRACTION_FAILED',
        message:
          'Unable to process your request right now. If uploading audio, ensure the file is clear and under 15 MB.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    app.use('/@vite/client', (req: Request, res: Response, next: NextFunction) => {
      delete req.headers['accept-encoding'];
      const chunks: Buffer[] = [];
      const origSetHeader = res.setHeader.bind(res);
      const origWriteHead = res.writeHead.bind(res);
      const origWrite = res.write.bind(res);
      const origEnd = res.end.bind(res);

      res.setHeader = ((name: string, value: number | string | readonly string[]) => {
        if (name.toLowerCase() === 'content-length') return res;
        return origSetHeader(name, value);
      }) as typeof res.setHeader;

      res.writeHead = ((
        statusCode: number,
        reasonOrHeaders?: string | Record<string, unknown>,
        maybeHeaders?: Record<string, unknown>,
      ) => {
        if (reasonOrHeaders && typeof reasonOrHeaders === 'object') {
          const filtered = Object.fromEntries(
            Object.entries(reasonOrHeaders).filter(([k]) => k.toLowerCase() !== 'content-length'),
          );
          return origWriteHead(statusCode, filtered as never);
        }
        if (maybeHeaders && typeof maybeHeaders === 'object') {
          const filtered = Object.fromEntries(
            Object.entries(maybeHeaders).filter(([k]) => k.toLowerCase() !== 'content-length'),
          );
          return origWriteHead(statusCode, reasonOrHeaders as string, filtered as never);
        }
        return origWriteHead(statusCode, reasonOrHeaders as never, maybeHeaders as never);
      }) as typeof res.writeHead;

      res.write = ((chunk: unknown, ...args: unknown[]) => {
        if (chunk) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        }
        const cb =
          typeof args[args.length - 1] === 'function'
            ? (args[args.length - 1] as () => void)
            : undefined;
        cb?.();
        return true;
      }) as typeof res.write;

      res.end = ((chunk?: unknown, ...args: unknown[]) => {
        if (chunk && typeof chunk !== 'function') {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        }
        let body = Buffer.concat(chunks).toString('utf8');
        body = body.replace(
          'const createWebSocketModuleRunnerTransport = (options) => {',
          'const createWebSocketModuleRunnerTransport = (options) => {\n\treturn { async connect() {}, disconnect() {}, send() {} };',
        );
        res.setHeader = origSetHeader;
        res.writeHead = origWriteHead;
        res.write = origWrite;
        res.end = origEnd;
        const cb =
          typeof chunk === 'function'
            ? (chunk as () => void)
            : typeof args[args.length - 1] === 'function'
              ? (args[args.length - 1] as () => void)
              : undefined;
        return cb ? origEnd(body, 'utf8', cb) : origEnd(body, 'utf8');
      }) as typeof res.end;

      next();
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use((req: Request, res: Response, next: NextFunction) => {
        if (req.path.startsWith('/assets/aistudio/')) {
          res.set('Cache-Control', 'public, max-age=86400');
        } else if (req.path.startsWith('/assets/')) {
          res.set('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (req.path === '/sw.js' || req.path === '/manifest.json') {
          res.set('Cache-Control', 'no-cache');
        }
        next();
      });
      app.use(express.static(distDir, { index: false }));
      app.get('*', (req: Request, res: Response) => {
        const normalizedPath = req.path.replace(/\/+$/, '') || '/';
        if (!KNOWN_SPA_ROUTES.has(normalizedPath)) {
          res
            .status(404)
            .set('Content-Security-Policy', PROD_HTML_CSP)
            .set('Cache-Control', 'no-store')
            .set('X-Robots-Tag', 'noindex, nofollow')
            .send(
              '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>404 — Page Not Found | Chat2Action</title></head><body><h1>404 — Page Not Found</h1><p>This Chat2Action route does not exist. <a href="/">Return to Workspace</a></p></body></html>',
            );
          return;
        }
        res
          .set('Content-Security-Policy', PROD_HTML_CSP)
          .set('Cache-Control', 'no-cache')
          .sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chat2Action server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
