export const STATIC_SEO_FALLBACK_HTML = `
<div class="min-h-screen bg-[#FFF1F2] text-[#1E1B1E] dark:bg-[#090D16] dark:text-[#F8FAFC]">
  <header class="mx-auto flex max-w-6xl items-center justify-between border-b border-[#FECDD3] px-4 py-3 sm:px-6 dark:border-[#1E293B]">
    <a href="/" class="text-base font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">Chat2Action</a>
    <nav aria-label="Primary sections" class="flex items-center gap-4 text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
      <a href="#export-guide">How to Export</a>
      <a href="#key-features">Features</a>
      <a href="#workflow-tools">Workflows</a>
      <a href="#faq">FAQ</a>
    </nav>
  </header>

  <main class="mx-auto max-w-6xl px-4 py-7 sm:px-6">
    <section aria-label="Workspace overview" class="mx-auto max-w-3xl text-center">
      <h1 class="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
        Turn messy Hinglish chats into clean actions &amp; replies.
      </h1>
      <p class="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
        Extract owners, Indian dates, Khata &amp; UPI splits, Excel tables, and WhatsApp drafts in seconds.
      </p>
      <p class="mt-3 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#059669] dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-[#34D399]">
        100% Ephemeral — Zero Chats Stored on Server
      </p>
    </section>

    <section id="export-guide" aria-labelledby="export-guide-heading" class="mt-12">
      <h2 id="export-guide-heading" class="text-center text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
        How to Export a WhatsApp Group Chat
      </h2>
      <p class="mt-2 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
        Follow these 3 quick steps to download your chat history and paste or upload it here.
      </p>
      <div class="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">Step 1: Tap Group Name</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Open your group chat and tap on the Group Name or Icon at the top.
          </p>
        </article>
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">Step 2: Tap the 3 Dots (···)</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            On the Group Info screen, tap the three dots icon (···) in the top right corner.
          </p>
        </article>
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">Step 3: Tap 'Export Chat'</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Select 'Export chat' from the menu. Tap 'Without Media' to download the .txt chat file instantly.
          </p>
        </article>
      </div>
    </section>

    <section id="key-features" aria-labelledby="key-features-heading" class="mt-12">
      <h2 id="key-features-heading" class="text-center text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
        Everything You Need to Turn Chaos into Clarity
      </h2>
      <p class="mt-2 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
        Zero server storage. Instant extraction from WhatsApp forwards, voice notes, and exported chats.
      </p>
      <div class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">Hinglish &amp; Voice Note AI</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Upload .opus, .m4a, or .mp3 WhatsApp voice notes or paste messy Hinglish chats—understands 'kal subah', 'parso', and regional context.
          </p>
        </article>
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">Smart Khata &amp; UPI Splits</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Automatically detects ₹ amounts, advance payments, and who owes whom—complete with one-tap UPI settlement links.
          </p>
        </article>
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">3-Tone Indian Reply Studio</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Generates ready-to-send replies in Formal Sir Mode, Natural Hinglish, and Vendor Order Confirmation with one-tap WhatsApp sharing.
          </p>
        </article>
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">Direct .txt &amp; .zip Chat Imports</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Drop exported WhatsApp _chat.txt or .zip archives directly—automatically strips repetitive timestamps and trims long histories locally.
          </p>
        </article>
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">1-Click Sheets, CSV &amp; Calendar</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Copy tasks straight into Excel/Google Sheets, download UTF-8 ₹ CSVs, or export deadlines to Google &amp; Apple Calendar (.ics).
          </p>
        </article>
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">100% Private &amp; Installable PWA</h3>
          <p class="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Chats are processed in memory and saved only in your browser's local storage. Install on Android to share directly from WhatsApp.
          </p>
        </article>
      </div>
    </section>

    <section id="workflow-tools" aria-labelledby="workflow-tools-heading" class="mt-12">
      <h2 id="workflow-tools-heading" class="text-center text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
        Specialized WhatsApp Workflows &amp; Free Tools
      </h2>
      <div class="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Convert WhatsApp Voice Note to Text Online (Hinglish &amp; .opus)
          </h3>
          <p class="mt-2 text-sm text-[#475569] dark:text-[#94A3B8]">
            Upload raw Android .opus/.ogg or iPhone .m4a voice messages and convert Hinglish, Hindi, or English speech into clean action items, deadlines, and replies—no login required.
          </p>
          <p class="mt-4 text-xs font-semibold">
            <a href="/whatsapp-voice-note-to-text" class="text-[#059669]">Open Voice Note Converter ↑</a>
          </p>
        </article>

        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Summarize Exported WhatsApp Group Chats (.txt &amp; .zip)
          </h3>
          <p class="mt-2 text-sm text-[#475569] dark:text-[#94A3B8]">
            Drop an exported .txt or .zip WhatsApp group history to extract tasks, decode corporate jargon, and catch up on 500+ unread messages in seconds.
          </p>
          <p class="mt-4 text-xs font-semibold">
            <a href="/whatsapp-chat-summarizer" class="text-[#059669]">Analyze Group Chat ↑</a>
          </p>
        </article>

        <article class="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
          <h3 class="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            WhatsApp Khata Split Calculator, Vyapar Order Parser &amp; Group Roast
          </h3>
          <p class="mt-2 text-sm text-[#475569] dark:text-[#94A3B8]">
            Automatically calculate trip and group splits in INR (₹), parse shop orders and quantities for small businesses, or generate a shareable Group Drama Meter roast card for friends.
          </p>
          <p class="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
            <a href="/whatsapp-khata-split" class="text-[#059669]">Explore Indian Group Modes ↑</a>
            <a href="/whatsapp-trip-planner" class="text-[#059669]">Trip Planner</a>
            <a href="/whatsapp-vyapar-order" class="text-[#059669]">Vyapar</a>
            <a href="/whatsapp-group-roast" class="text-[#059669]">Roast</a>
          </p>
        </article>
      </div>
    </section>

    <section id="faq" aria-labelledby="faq-heading" class="mx-auto mt-12 max-w-4xl">
      <h2 id="faq-heading" class="text-center text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
        Frequently Asked Questions
      </h2>
      <div class="mt-6 space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#111827]">
        <details>
          <summary class="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            How do I convert a WhatsApp .opus or .m4a voice note into tasks?
          </summary>
          <p class="mt-2 text-sm text-[#475569] dark:text-[#94A3B8]">
            Save or share your WhatsApp voice note (.opus on Android or .m4a on iPhone) from Files, or share it directly from WhatsApp on Android to the installed Chat2Action PWA. Chat2Action normalizes the audio locally in your browser and extracts structured action items, deadlines, and ready-to-send replies without login.
          </p>
        </details>
        <details>
          <summary class="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            Are my WhatsApp chats stored on your server?
          </summary>
          <p class="mt-2 text-sm text-[#475569] dark:text-[#94A3B8]">
            No. Chat2Action is 100% ephemeral—your pasted chats, voice notes, and screenshots are processed in memory and immediately discarded without being written to any server database. Your extracted boards live only in your browser's localStorage, and you can toggle on Auto-Mask Sensitive Info to redact phone numbers, bank accounts, and emails locally before AI processing.
          </p>
        </details>
        <details>
          <summary class="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            Does Chat2Action understand Hinglish and Indian currency (₹)?
          </summary>
          <p class="mt-2 text-sm text-[#475569] dark:text-[#94A3B8]">
            Yes. Chat2Action understands natural Indian Hinglish along with Hindi, Marathi, Tamil/Tanglish, Telugu, Bengali, Gujarati, Punjabi, Kannada, and Malayalam/Manglish—resolving relative Indian dates like kal subah, parso, and aaj sham tak as well as ₹ amounts, unequal Khata splits, and UPI handles.
          </p>
        </details>
        <details>
          <summary class="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            How do I export a WhatsApp group chat without media?
          </summary>
          <p class="mt-2 text-sm text-[#475569] dark:text-[#94A3B8]">
            Open your WhatsApp group chat, tap the Group Name at the top, open the three-dots (···) menu in the top-right corner (or scroll down to Export Chat on iPhone), tap 'Export chat', and choose 'Without Media' to save the lightweight .txt or .zip file and drop it into Chat2Action.
          </p>
        </details>
      </div>
    </section>
  </main>

  <footer class="mx-auto mt-10 max-w-6xl border-t border-[#E2E8F0] px-4 py-6 text-xs text-[#475569] sm:px-6 dark:border-[#1E293B] dark:text-[#94A3B8]">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p>Chat2Action · 100% Ephemeral — Zero Chats Stored on Server</p>
      <nav aria-label="Popular Tools &amp; Guides" class="flex flex-wrap gap-4">
        <a href="/">Home</a>
        <a href="/whatsapp-voice-note-to-text">Voice Note to Text</a>
        <a href="/whatsapp-trip-planner">Trip Planner</a>
        <a href="/whatsapp-khata-split">Khata Split Calculator</a>
        <a href="/whatsapp-chat-summarizer">Chat Summarizer</a>
        <a href="/whatsapp-vyapar-order">Vyapar Orders</a>
        <a href="/whatsapp-group-roast">Group Roast</a>
      </nav>
    </div>
  </footer>
</div>
`.trim();
