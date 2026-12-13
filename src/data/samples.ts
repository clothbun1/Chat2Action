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
    id: 'trip-kasol-chaos',
    label: 'Kasol Trip Chaos',
    mode: 'trip',
    dialect: 'auto',
    text: `[10:14 PM] Rohan: Bhai log final batao, Friday night Majnu Ka Tilla se Volvo pakadni hai ya self-drive Creta leke chalein?
[10:15 PM] Kabir: Creta mein 5 log + luggage nahi aayega yaar, Volvo hi best hai. Maine RedBus pe dekha ₹1,450 per head pad raha hai.
[10:16 PM] Ananya: Main aur Priya in hain! Par hotel booking kaun kar raha hai? Last time ki tarah spot pe mat dhundhna please.
[10:17 PM] Siddharth: Guys mera thoda dicey lag raha hai, kal manager se leave approve karwake subah 11 baje tak confirm karta hoon.
[10:18 PM] Rohan: Classic Sid 😂 Chal kal 12 PM tak bata dena warna teri seat skip karke tickets book kar dunga. Ananya tu Kasol homestay check kar le ₹3,000/night ke andar.`,
  },
  {
    id: 'khata-koramangala-flat',
    label: 'Koramangala Flat & Khata',
    mode: 'khata',
    dialect: 'auto',
    text: `[8:42 PM] Vikram: Guys Blinkit aur Zepto ka hisab clear kar lete hain weekend se pehle. Maine kal groceries aur filter coffee mangwayi thi ₹1,680 ki.
[8:44 PM] Neha: Maine Friday night Truffles se dinner order kiya tha sabka, ₹2,400 total tha.
[8:45 PM] Arjun: Aur aaj subah maid aunty ko ₹3,000 aur Wi-Fi bill ₹1,199 maine GPay kar diya hai.
[8:47 PM] Vikram: Badhiya, sab equally 3 mein divide kar lete hain. Koi total nikal ke UPI id bhej do, main abhi settle kar deta hoon.`,
  },
  {
    id: 'vyapar-chandni-chowk-order',
    label: 'Chandni Chowk Wholesale Order',
    mode: 'dukan',
    dialect: 'auto',
    text: `[2:15 PM] Sharma Traders: Namaste ji, Shaadi season ke liye 25 box Kaju Katli (500g pack) aur 15 tin Gulab Jamun chahiye Thursday sham tak.
[2:18 PM] Gupta Sweets: Ji bilkul ho jayega. Kaju Katli ₹420/box aur Gulab Jamun ₹280/tin lagega. Transport tempo ka ₹600 extra rahega.
[2:20 PM] Sharma Traders: Done bhaiya, rate sahi hai. Abhi ₹5,000 advance UPI kar raha hoon, baaki delivery pe cash/UPI ho jayega. Bill GST wala bana dena.`,
  },
  {
    id: 'office-bangalore-escalation',
    label: 'Bangalore Tech Team Escalation',
    mode: 'office',
    dialect: 'auto',
    text: `[4:50 PM] Karthik (PM): Hi team, client demo kal subah 10:30 AM ko pre-pone ho gaya hai. Staging pe checkout flow abhi bhi 500 error de raha hai.
[4:52 PM] Sneha: Looking into it Karthik, payment webhook timeout ho raha hai. Fix push karke 7 PM EOD tak update deti hoon.
[4:54 PM] Karthik (PM): Thanks Sneha. Rahul please update the deck slides with the new metrics and share on email before 8 PM tonight. Please do the needful.`,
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
