import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    question: 'How do I convert a WhatsApp .opus or .m4a voice note into tasks?',
    answer:
      'Save or share your WhatsApp voice note (.opus on Android or .m4a on iPhone) from Files, or share it directly from WhatsApp on Android to the installed Chat2Action PWA. Chat2Action normalizes the audio locally in your browser and extracts structured action items, deadlines, and ready-to-send replies without login.',
  },
  {
    question: 'Are my WhatsApp chats stored on your server?',
    answer:
      "No. Nothing is saved on our servers—your pasted chats, voice notes, and screenshots are handled in memory and immediately discarded without being written to any database. Your extracted items live only in your browser's localStorage, and you can toggle on Auto-Mask Sensitive Info to redact phone numbers, bank accounts, and emails locally before sending.",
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
      className="mx-auto mt-10 max-w-[780px] scroll-mt-20"
    >
      <div>
        <h2
          id="faq-heading"
          className="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
        >
          Frequently asked questions
        </h2>
        <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#A1A1AA]">
          Answers about voice notes, zero-server privacy, Hinglish &amp; ₹ splits, and exports.
        </p>
      </div>

      <div className="mt-3 divide-y divide-[#E5E2DC] rounded-[10px] border border-[#E5E2DC] bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:divide-[#27272A] dark:border-[#27272A] dark:bg-[#18181B]">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group px-4 py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-[#18181B] transition-colors hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#F4F4F5] dark:hover:text-[#4ADE80]">
              <span>{item.question}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-200 group-open:rotate-180 dark:text-[#A1A1AA]"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-2 pr-6 text-xs leading-relaxed text-[#57534E] sm:text-sm dark:text-[#A1A1AA]">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
