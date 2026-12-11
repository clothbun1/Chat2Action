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
      "No. Chat2Action is 100% ephemeral—your pasted chats, voice notes, and screenshots are processed in memory and immediately discarded without being written to any server database. Your extracted boards live only in your browser's localStorage, and you can toggle on Auto-Mask Sensitive Info to redact phone numbers, bank accounts, and emails locally before AI processing.",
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
      className="mx-auto mt-12 max-w-4xl scroll-mt-20 sm:mt-14"
    >
      <div className="text-center">
        <h2
          id="faq-heading"
          className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
        >
          Frequently Asked Questions
        </h2>
        <p className="mt-2 text-sm text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
          Quick answers about WhatsApp voice notes, ephemeral zero-server privacy, Hinglish &amp; INR (₹) splits, and chat exports.
        </p>
      </div>

      <div className="mt-6 divide-y divide-slate-200/80 rounded-2xl border border-[#E2E8F0] bg-white shadow-sm dark:divide-[#1E293B] dark:border-[#1E293B] dark:bg-[#111827] rose:divide-[#FECDD3]/70 rose:border-[#FECDD3] rose:bg-white">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-[#0F172A] transition-colors hover:text-[#059669] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:text-[#F8FAFC] dark:hover:text-[#34D399] rose:text-[#1E1B1E] rose:hover:text-[#E11D48]">
              <span>{item.question}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[#475569] transition-transform duration-200 group-open:rotate-180 dark:text-[#94A3B8] rose:text-[#645359]"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-2.5 pr-6 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
