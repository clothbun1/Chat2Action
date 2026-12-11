export type SampleScenarioKey = 'dukan' | 'society' | 'office' | 'student';

export interface TestSampleEntry {
  id: SampleScenarioKey;
  title: string;
  icon: string;
  tag: string;
  text: string;
}

export const TEST_SAMPLES: Record<SampleScenarioKey, TestSampleEntry> = {
  dukan: {
    id: 'dukan',
    title: 'Kirana Bulk Order',
    icon: '🏪',
    tag: 'Order & COD',
    text: `Sharma ji, kal subah 11 baje se pehle dukan pe delivery bhej dena har hal me. 
Ye items note kar lo:
- 15 kg Basmati chawal (Fortune wala)
- 4 peti Fortune Mustard Oil (1L pouches)
- 25 packet Tata Salt
- 10 kg chini
- 6 tray ande (safe packaging me)

Maine ₹3,500 GPay kar diya hai advance. Screenshot bhej raha hu dekh lena. Baaki jo final bill banega wo delivery ke time cash settlement kar denge. Kripya karke invoice print karke bhejiyega sath me.`,
  },
  society: {
    id: 'society',
    title: 'Apartment Water Leakage',
    icon: '🏢',
    tag: 'Urgent Grievance',
    text: `Secretary sahab / Maintenance team,
Flat 402, B-Block se bol raha hu. Kal raat se master bathroom ke geyser pipe se pani leak ho raha hai continuous. Pura bathroom overflow ho gaya hai aur pani lobby tak aa raha hai. Short circuit ka bhi darr lag raha hai.

Plumber ko turant bhejiye priority basis pe. Sath me lift B2 ka button panel bhi 3rd floor pe kaam nahi kar raha, pichle do din se bol rahe hai.

Owner Gupta ji ko bhi CC me rakha hai maine WhatsApp pe. Plumber ko boliyega pehle call karke aaye kyuki sham 4 se 5 ke beech ghar pe koi nahi hoga. Urgent basis pe sort karwaiye isko please.`,
  },
  office: {
    id: 'office',
    title: 'Pitch Deck & EOD SLA',
    icon: '💼',
    tag: 'Corporate Slang',
    text: `Hi team, catching up on the Q3 retail pitch deck. 

Aman, please do the needful on the financial models and EBITDA projections by today EOD without fail. Client meeting kal first half me scheduled hai 11:30 AM sharp, so we need the deck locked before that.

Pooja, can you loop in Rohit from compliance? We need a sanity check on the vendor onboarding SLAs. Make sure you get his sign-off by tomorrow 9 AM. 

Also, whoever has the latest master template, please revert back on this thread with the updated Figma link. Let’s connect for a quick 10-minute huddle at 5:30 PM today to review open blockers.`,
  },
  student: {
    id: 'student',
    title: 'Mini-Project & Viva',
    icon: '🎓',
    tag: 'Deadlines & Viva',
    text: `Arrey suno sab log, Prof. Verma ne Data Structures wale mini-project ki final deadline pre-pone kar di hai. Next Monday (14th) shaam 5 baje tak portal pe zip upload karni hai har hal me.

Kaam divide kar lete hai taaki mess na ho:
- Rahul: Tu ER diagram aur system architecture wala report section ready karle Friday tak.
- Simran: Tu frontend UI aur authentication module ka testing complete karke documentation ready rakh.
- Main backend APIs ka deployment aur Readme file likh dunga Sunday night tak.

Viva slot Tuesday morning 10 AM ko mila hai lab 3 me. Prof ne bola hai code run karke dikhana padega on spot, toh koi hardcoded values mat chhodna. Ek baar weekend pe Google Meet pe dry run kar lenge.`,
  },
};

export interface SampleChatPreset {
  id: string;
  label: string;
  mode: 'auto' | 'trip' | 'gossip' | 'family' | 'office' | 'dukan' | 'khata';
  dialect: 'auto' | 'manglish' | 'tanglish';
  text: string;
}

export const MODE_SAMPLE_PRESETS: SampleChatPreset[] = [
  {
    id: 'trip-goa-plan',
    label: 'Trip Group',
    mode: 'trip',
    dialect: 'auto',
    text: `Kabir: Guys final kar lo yaar, Goa ya Kasol? 18th Dec Friday night nikalna hai aur Monday morning wapas.
Rohan: Goa done hai bro! Vande Bharat ki 4 tickets main book kar raha hu aaj shaam 7 PM tak. Confirmed log apna Aadhaar bhej do.
Meera: Anjuna wala Airbnb ₹14,400 mein lock ho gaya hai 3 nights ka (₹3,600 per head). Maine ₹4,000 advance diya hai, baaki log GPay kar dena.
Siddharth: Main JBL speaker aur travel medical kit le aunga. Cab booking North Goa ke liye abhi undecided hai, kal subah confirm karta hu.
Ananya: Guys mera Sunday night return flight hai, cab Airport drop ke liye 5:30 PM pe chahiye hogi!`,
  },
  {
    id: 'family-shaadi-pickup',
    label: 'Family Group',
    mode: 'family',
    dialect: 'auto',
    text: `Bua ji: 🌞✨ Suprabhat! Bhagwan aap sabka din mangalmay kare 🙏🌸
Mama ji: Forwarded many times: *Drink warm lemon water daily for good immunity...*
Papa: Beta suno, Chacha ji aur Chachi kal subah 6:45 AM ki Shatabdi se New Delhi station aa rahe hain. Koi ek gaadi leke station pickup ke liye pahunch jana time pe.
Mummy: Aur shaadi ke liye halwai ko ₹10,000 advance aaj sham tak bhejna hai aur Didi ke mehendi wale phoolon ka order kal dopahar 12 baje se pehle confirm karna hai.
Ritu Didi: Dadi ki blood sugar checkup appointment Friday 10:30 AM Max Hospital me hai, Rohan tum le jaoge kya?
Mama ji: 🙏🌺 Shubh Prabhat sabko!`,
  },
  {
    id: 'vyapar-kirana-order',
    label: 'Vyapar Order',
    mode: 'dukan',
    dialect: 'auto',
    text: TEST_SAMPLES.dukan.text,
  },
  {
    id: 'office-corporate-sla',
    label: 'Office Group',
    mode: 'office',
    dialect: 'auto',
    text: TEST_SAMPLES.office.text,
  },
  {
    id: 'friends-gossip-tldr',
    label: 'Friends Gossip',
    mode: 'gossip',
    dialect: 'auto',
    text: `Neha: Omg guys tum log ne suna kya?! Rohan ne bina bataye job switch kar li aur Goa trip se bhi back out maar raha hai 😂👀
Aryan: Wait WHAT?! Kal tak toh bol raha tha increment wait kar raha hu 🤣
Zoya: Haha classic Rohan! Chhodo usko, Saturday shaam 7 PM Bandra Third Wave Coffee pe mil rahe hain na sab?
Kabir: Main aur Neha 100% aa rahe hain. Sameer bol raha tha uska shaadi invite aaya hai toh shayad flake karega.
Aryan: Main bhi in hu! Aur Zoya tera pichle dinner ka ₹650 pending tha, Saturday pe coffee ke saath clear kar dunga.`,
  },
  {
    id: 'khata-trip-split',
    label: 'Khata & Splits',
    mode: 'khata',
    dialect: 'auto',
    text: `Amit: Bhai log, kal Lonavala site visit mein petrol ke ₹900 maine diye the aur lunch bill ₹1,360 tha, toh total ₹2,260 hua. Rohit aur main 50-50 kar lenge, par Rohit ne toll ke ₹450 diye the. Mera hisaab clear kar dena sham tak!
Rohit: Haan Amit main adjust karke bhej deta hu. Mera UPI id nahi hai abhi, apna GPay bhej.
Amit: Mera UPI hai amit.sharma@okhdfcbank — petrol aur lunch split likh dena note mein.
Priya: Aur haan guys, Sharma printers ko banner ke liye ₹1,500 advance aaj hi bhejna hai kal subah 10 baje se pehle, urgent hai!`,
  },
];

export const SAMPLE_HINGLISH_CHATS: SampleChatPreset[] = [
  ...MODE_SAMPLE_PRESETS,
  {
    id: 'manglish-sync',
    label: 'Manglish Office Chat',
    mode: 'office',
    dialect: 'manglish',
    text: `Arjun: Machan, naale ravile 10 AM client demo und. Slide deck innu vaikiit 6 PM mumbu update cheyyaam alle?
Meera: Njan design slides innu thanne nokkikolloo. Pakshe backend API fix parso second half vare wait cheyyendi varum, Rahul onnu check cheyyumo?
Rahul: Sheriyaakkam bro! Naale morning first half il njan deploy cheyyaam. Pinne lunch bill ₹840 aayirunnu, ente UPI rahul.k@okicici aanu, ₹420 settle aakkiya mathi.`,
  },
  {
    id: 'tanglish-vendor',
    label: 'Tanglish Vendor & Ops',
    mode: 'dukan',
    dialect: 'tanglish',
    text: `Karthik: Bro romba urgent, naalaikku morning 11 AM client review irukku. Antha Q4 report inikki EOD-kulla anuparen nu Rajesh solliruntharu, pannidunga bro!
Rajesh: Seri paathukalam machan, inikki second half-la final sheet share panren. Vendor-ku ₹1,200 advance naalaikku 10 AM munnadi anuppanum.`,
  },
  {
    id: 'society-water-leakage',
    label: TEST_SAMPLES.society.title,
    mode: 'auto',
    dialect: 'auto',
    text: TEST_SAMPLES.society.text,
  },
  {
    id: 'student-mini-project',
    label: TEST_SAMPLES.student.title,
    mode: 'auto',
    dialect: 'auto',
    text: TEST_SAMPLES.student.text,
  },
];
