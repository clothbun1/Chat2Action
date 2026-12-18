export const STATIC_SEO_FALLBACK_HTML = `
<div class="min-h-[100dvh] bg-[#FAF9F6] text-[#18181B] dark:bg-[#141413] dark:text-[#F4F3EF]">
  <header class="mx-auto flex max-w-[780px] items-center justify-between border-b border-[#E4E2DD] px-4 py-3 dark:border-[#2E2C29]">
    <a href="/" class="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]">Chat2Action</a>
    <nav aria-label="Primary sections" class="flex items-center gap-4 text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
      <a href="#before-after-example">Example</a>
      <a href="#export-guide">How to Export</a>
      <a href="#faq">FAQ</a>
    </nav>
  </header>

  <main class="mx-auto max-w-[780px] px-4 py-7 sm:px-6">
    <section aria-label="Workspace overview" class="text-left">
      <h1 class="text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]">
        Turn messy WhatsApp chats &amp; voice notes into <span class="text-[#15803D]">clear actions.</span>
      </h1>
      <p class="mt-2 text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
        Dumped into a 400-message Goa trip group or received a 3-minute voice note while driving? Paste it here. Get the actual tasks, ₹ splits, and a ready reply in 5 seconds.
      </p>
      <p class="mt-2 text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
        No login required • Nothing saved on our servers • Works with Hinglish
      </p>
    </section>

    <section id="before-after-example" aria-labelledby="before-after-heading" class="mt-10">
      <h2 id="before-after-heading" class="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]">
        From messy group chat to ready-to-act plan
      </h2>
      <div class="mt-3 grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <article class="rounded-[10px] border border-[#E4E2DD] bg-white p-4 dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
          <h3 class="text-xs font-semibold uppercase text-[#57534E] dark:text-[#A8A29E]">Before · Messy WhatsApp Chat</h3>
          <p class="mt-2 text-sm text-[#18181B] dark:text-[#F4F3EF]">
            &ldquo;Bhai kal 7 baje Kasol bus hai, Rohan ₹2,400 cab ka de chuka hai, aur Ananya ko speaker lana hai. Return Sunday ka abhi decide karna hai.&rdquo;
          </p>
        </article>
        <article class="rounded-[10px] border border-[#E4E2DD] bg-white p-4 dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
          <h3 class="text-xs font-semibold uppercase text-[#15803D]">After · Action Items &amp; Deadlines</h3>
          <ul class="mt-2 space-y-1 text-sm text-[#18181B] dark:text-[#F4F3EF]">
            <li>Board Kasol bus — Tomorrow 07:00 AM</li>
            <li>Ananya — Pack JBL speaker &amp; powerbank</li>
            <li>Cab split — Rohan paid ₹2,400 (₹800/head)</li>
          </ul>
        </article>
      </div>
    </section>

    <section id="export-guide" aria-labelledby="export-guide-heading" class="mt-10 rounded-[10px] border border-[#E4E2DD] bg-white p-5 dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
      <h2 id="export-guide-heading" class="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]">
        How to Export a WhatsApp Group Chat
      </h2>
      <ol class="mt-3 space-y-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
        <li>1. Open your group chat and tap the Group Name at the top.</li>
        <li>2. Tap the three dots icon (···) in the top-right corner.</li>
        <li>3. Tap &lsquo;Export chat&rsquo; &rarr; &lsquo;Without Media&rsquo; to save the .txt file.</li>
      </ol>
    </section>

    <section id="faq" aria-labelledby="faq-heading" class="mt-10">
      <h2 id="faq-heading" class="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]">
        Frequently Asked Questions
      </h2>
      <div class="mt-3 divide-y divide-[#E4E2DD] rounded-[10px] border border-[#E4E2DD] bg-white dark:divide-[#2E2C29] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
        <details class="px-4 py-3">
          <summary class="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EF]">
            How do I convert a WhatsApp .opus or .m4a voice note into tasks?
          </summary>
          <p class="mt-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
            Save or share your WhatsApp voice note (.opus on Android or .m4a on iPhone) from Files, or share it directly from WhatsApp on Android to the installed Chat2Action PWA.
          </p>
        </details>
        <details class="px-4 py-3">
          <summary class="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EF]">
            Are my WhatsApp chats stored on your server?
          </summary>
          <p class="mt-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
            No. Chat2Action has no database—your pasted chats, voice notes, and screenshots are sent transiently over HTTPS to the Google Gemini API solely for extraction and immediately discarded from server memory.
          </p>
        </details>
        <details class="px-4 py-3">
          <summary class="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EF]">
            Does Chat2Action understand Hinglish and Indian currency (₹)?
          </summary>
          <p class="mt-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
            Yes. Chat2Action understands natural Indian Hinglish along with regional Indian languages, relative dates like kal subah or parso, and ₹ Khata splits.
          </p>
        </details>
      </div>
    </section>
  </main>

  <footer class="mx-auto mt-10 max-w-[780px] border-t border-[#E4E2DD] px-4 py-6 text-xs text-[#57534E] dark:border-[#2E2C29] dark:text-[#A8A29E]">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p>Chat2Action · Ephemeral in-memory processing — no database storage · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a></p>
      <nav aria-label="Popular Tools &amp; Guides" class="flex flex-wrap gap-4">
        <a href="/">Home</a>
        <a href="/whatsapp-voice-note-to-text">Voice Note to Text</a>
        <a href="/whatsapp-trip-planner">Trip Planner</a>
        <a href="/whatsapp-khata-split">Khata Split Calculator</a>
        <a href="/whatsapp-chat-summarizer">Chat Summarizer</a>
        <a href="/whatsapp-vyapar-order">Vyapar Orders</a>
        <a href="/whatsapp-group-roast">Group Roast</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </nav>
    </div>
  </footer>
</div>
`.trim();
