const FAQ_ITEMS = [
  {
    question: 'How do I convert a WhatsApp .opus or .m4a voice note into tasks?',
    answer:
      'Save or share your WhatsApp voice note (.opus on Android or .m4a on iPhone) from Files, or share it directly from WhatsApp on Android to the installed Chat2Action PWA. Chat2Action normalizes the audio locally in your browser and extracts structured action items, deadlines, and ready-to-send replies without login.',
  },
  {
    question: 'Are my WhatsApp chats stored on your server?',
    answer:
      "No. Nothing is saved on our servers—your pasted chats, voice notes, and screenshots are handled transiently in memory via Google Gemini API and immediately discarded without being written to any database. Your extracted items live only in your browser's localStorage, and you can toggle on Auto-Mask Sensitive Info to redact phone numbers, bank accounts, and emails locally before sending.",
  },
  {
    question: 'Does Chat2Action understand Hinglish and Indian currency (₹)?',
    answer:
      'Yes. Chat2Action understands natural Indian Hinglish along with Hindi, Marathi, Tamil/Tanglish, Telugu, Bengali, Gujarati, Punjabi, Kannada, and Malayalam/Manglish—resolving relative Indian dates like kal subah, parso, and aaj sham tak as well as ₹ amounts, unequal Khata splits, and UPI handles.',
  },
  {
    question: 'How do I export a WhatsApp group chat without media?',
    answer:
      "Open your WhatsApp group chat, tap the Group Name at the top, open the three-dots (···) menu in the top-right corner (or scroll down to Export Chat on iPhone), tap 'Export chat', and choose 'Without Media' to save the lightweight .txt or .zip file and drop it into Chat2Action.",
  },
] as const;

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="no-print mx-auto mt-10 max-w-[780px] scroll-mt-20"
    >
      <div>
        <h2
          id="faq-heading"
          className="text-lg font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]"
        >
          Frequently asked questions
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
          Answers about voice notes, zero-server privacy, Hinglish &amp; ₹ splits, and exports.
        </p>
      </div>

      <div className="mt-3.5 space-y-2.5">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.question}
            className="group rounded-[10px] border border-[#E4E2DD] bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[10px] px-4 py-3.5 text-left text-[15px] font-semibold text-[#18181B] transition-colors hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:text-base dark:text-[#F4F3EF] dark:hover:text-[#22C55E] [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <span
                aria-hidden="true"
                className="relative flex h-4 w-4 shrink-0 items-center justify-center text-[#57534E] transition-transform duration-200 group-open:rotate-180 dark:text-[#A8A29E]"
              >
                <span className="h-[1.5px] w-3 rounded-full bg-current" />
                <span className="absolute h-3 w-[1.5px] rounded-full bg-current transition-all duration-200 group-open:rotate-90 group-open:opacity-0" />
              </span>
            </summary>
            <div className="border-t border-[#E4E2DD]/70 px-4 pt-3 pb-4 dark:border-[#2E2C29]">
              <p className="pr-2 text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
                {item.answer}
              </p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

