import { askAiTutor } from "./api";

const norm = (s: string) => s.toLowerCase().replace(/[’‘`]/g, "'");

export type TutorTurn = { role: "ai" | "user"; text: string };
export type TutorReply = { text: string; source: "ai" | "local" };

/** The real AI answer comes from the server; the local engine is the fallback. */
export async function askTutor(question: string, history: TutorTurn[] = []): Promise<TutorReply> {
  try {
    const res = await askAiTutor(question, history.slice(-8));
    if (res?.answer?.trim()) return { text: res.answer.trim(), source: "ai" };
  } catch {
    /* server AI unavailable — answer locally below */
  }
  return { text: localAnswer(question), source: "local" };
}

const fmt = (n: number) => {
  if (!Number.isFinite(n)) return String(n);
  const rounded = Math.round(n * 10000) / 10000;
  return String(rounded).replace(".", ",");
};

function safeEval(expr: string): number | null {
  try {
    // Only digits, operators and parentheses reach Function — nothing else.
    if (!/^[\d+\-*/().\s%]+$/.test(expr)) return null;
    // eslint-disable-next-line no-new-func
    const value = Function(`"use strict"; return (${expr});`)();
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

/** "12 + 7 * 3", "(45 - 5) / 8", "250 ning 15% i" — arithmetic with steps. */
function arithmetic(input: string): string | null {
  const percentOf = input.match(/([\d.,]+)\s*(?:ning|dan)?\s*([\d.,]+)\s*%/i);
  if (percentOf) {
    const base = Number(percentOf[1].replace(",", "."));
    const pct = Number(percentOf[2].replace(",", "."));
    if (Number.isFinite(base) && Number.isFinite(pct)) {
      const value = (base * pct) / 100;
      return (
        `**${fmt(base)} ning ${fmt(pct)}% i = ${fmt(value)}**\n\n` +
        `Hisoblash: ${fmt(base)} × ${fmt(pct)} ÷ 100 = ${fmt(value)}.\n\n` +
        `Eslatma: sonning p% ini topish uchun sonni p ga ko'paytirib, 100 ga bo'lamiz.`
      );
    }
  }

  const cleaned = input
    .replace(/[?=]/g, "")
    .replace(/nechaga teng|nechi|hisobla|hisoblang|hisoblab ber|qiymati|bo'ladi|teng|toping|javob/gi, "")
    .replace(/[×xX·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/\^/g, "**")
    .trim();
  if (!/^[\d+\-*/().\s%]+$/.test(cleaned)) return null;
  if (!/\d/.test(cleaned) || !/[+\-*/%]/.test(cleaned)) return null;
  const value = safeEval(cleaned);
  if (value === null) return null;
  return (
    `**${cleaned.replace(/\*\*/g, "^").replace(/\*/g, "×").trim()} = ${fmt(value)}**\n\n` +
    `Tekshirish tartibi:\n1. Qavs ichidagi amallar bajariladi.\n2. Ko'paytirish va bo'lish chapdan o'ngga.\n3. Qo'shish va ayirish eng oxirida.\n\n` +
    `Boshqa misol yuboring — birga yechamiz. 🧮`
  );
}

/** "2x + 6 = 14", "5y - 10 = 0" — one unknown, one solution. */
function linearEquation(input: string): string | null {
  const t = input.replace(/\s+/g, " ").replace(/,/g, ".");
  const m = t.match(/(-?\d*\.?\d*)\s*([a-z])\s*([+\-]\s*\d+\.?\d*)?\s*=\s*(-?\d+\.?\d*)/i);
  if (!m) return null;
  const unknown = m[2].toLowerCase();
  const rawA = m[1];
  const a = rawA === "" || rawA === "+" ? 1 : rawA === "-" ? -1 : Number(rawA);
  const b = m[3] ? Number(m[3].replace(/\s+/g, "")) : 0;
  const c = Number(m[4]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) return null;
  const x = (c - b) / a;
  return (
    `**${unknown} = ${fmt(x)}**\n\n` +
    `Qadamlar:\n1. Tenglama: ${fmt(a)}${unknown} ${b >= 0 ? "+ " + fmt(b) : "- " + fmt(Math.abs(b))} = ${fmt(c)}\n` +
    `2. ${unknown} qatnashmagan hadni o'ng tomonga o'tkazamiz: ${fmt(a)}${unknown} = ${fmt(c)} ${b >= 0 ? "- " + fmt(b) : "+ " + fmt(Math.abs(b))} = ${fmt(c - b)}\n` +
    `3. Ikkala tomonni ${fmt(a)} ga bo'lamiz: ${unknown} = ${fmt(c - b)} / ${fmt(a)} = **${fmt(x)}**\n\n` +
    `Tekshirish: ${fmt(a)} × ${fmt(x)} ${b >= 0 ? "+ " + fmt(b) : "- " + fmt(Math.abs(b))} = ${fmt(a * x + b)} ✓`
  );
}

/** "x^2 - 5x + 6 = 0" — quadratic with real roots. */
function quadraticEquation(input: string): string | null {
  const t = norm(input).replace(/\s+/g, "").replace(/,/g, ".").replace(/=0$/, "");
  const m = t.match(/(-?\d*)([a-z])\^?2([+\-]\d*)([a-z])?([+\-]\d+\.?\d*)?$/i);
  if (!m) return null;
  const a = m[1] === "" || m[1] === "+" ? 1 : m[1] === "-" ? -1 : Number(m[1]);
  const b = m[3] === "" || m[3] === "+" ? 0 : m[3] === "-" ? -1 : Number(m[3]);
  const c = m[5] ? Number(m[5]) : 0;
  if (![a, b, c].every(Number.isFinite) || a === 0) return null;
  const D = b * b - 4 * a * c;
  const head = `Tenglama: ${fmt(a)}x² ${b >= 0 ? "+ " + fmt(b) : "- " + fmt(Math.abs(b))}x ${c >= 0 ? "+ " + fmt(c) : "- " + fmt(Math.abs(c))} = 0\n\n`;
  if (D < 0) {
    return head + `Diskriminant: D = b² - 4ac = ${fmt(b)}² - 4·${fmt(a)}·${fmt(c)} = ${fmt(D)}\n\nD < 0 bo'lgani uchun **haqiqiy ildiz yo'q** (kompleks ildizlar mavjud).`;
  }
  if (D === 0) {
    const x = -b / (2 * a);
    return head + `Diskriminant: D = ${fmt(b)}² - 4·${fmt(a)}·${fmt(c)} = 0\n\nD = 0 → bitta ildiz: x = -b / 2a = ${fmt(-b)} / ${fmt(2 * a)} = **${fmt(x)}**`;
  }
  const root = Math.sqrt(D);
  const x1 = (-b + root) / (2 * a);
  const x2 = (-b - root) / (2 * a);
  return (
    head +
    `1. Diskriminant: D = b² - 4ac = ${fmt(b)}² - 4·${fmt(a)}·${fmt(c)} = ${fmt(D)}\n` +
    `2. √D = ${fmt(root)}\n` +
    `3. x = (-b ± √D) / 2a = (${fmt(-b)} ± ${fmt(root)}) / ${fmt(2 * a)}\n\n` +
    `**x₁ = ${fmt(x1)}, x₂ = ${fmt(x2)}**\n\n` +
    `Tekshirish (Viet teoremasi): x₁ + x₂ = ${fmt(x1 + x2)} = -b/a, x₁·x₂ = ${fmt(x1 * x2)} = c/a ✓`
  );
}

const UNITS: Record<string, { base: string; factor: number }> = {
  km: { base: "m", factor: 1000 },
  m: { base: "m", factor: 1 },
  sm: { base: "m", factor: 0.01 },
  mm: { base: "m", factor: 0.001 },
  kg: { base: "g", factor: 1000 },
  g: { base: "g", factor: 1 },
  mg: { base: "g", factor: 0.001 },
  soat: { base: "min", factor: 60 },
  minut: { base: "min", factor: 1 },
  sekund: { base: "s", factor: 1 },
  litr: { base: "l", factor: 1 },
  ml: { base: "l", factor: 0.001 },
};

function convertUnits(input: string): string | null {
  const m = norm(input).match(/([\d.,]+)\s*([a-z]+)\s*(?:ni|ni\s*)?(?:->|ga|dan)?\s*([a-z]+)?/);
  if (!m) return null;
  const value = Number(m[1].replace(",", "."));
  const from = m[2];
  const to = m[3];
  if (!Number.isFinite(value) || !UNITS[from] || !to || !UNITS[to]) return null;
  if (UNITS[from].base !== UNITS[to].base) return null;
  const result = (value * UNITS[from].factor) / UNITS[to].factor;
  return `**${fmt(value)} ${from} = ${fmt(result)} ${to}**\n\nQoida: avval asosiy birlikka (${UNITS[from].base}) o'tkazamiz, keyin kerakli birlikka bo'lamiz.`;
}

const TOPICS: { keys: string[]; answer: string }[] = [
  {
    keys: ["fotosintez"],
    answer:
      "**Fotosintez** — o'simliklar yorug'lik energiyasi hisobiga suv va karbonat angidriddan organik modda (glyukoza) sintez qilishi. 🌿\n\n**Tenglama:**\n6CO₂ + 6H₂O + yorug'lik → C₆H₁₂O₆ + 6O₂\n\n**Qayerda:** xloroplastlarda, xlorofill ishtirokida.\n**Ikki bosqich:**\n1. Yorug'lik bosqichi — suv parchalanishi, kislorod ajraladi, ATF hosil bo'ladi.\n2. Qorong'ilik (Kalvin) bosqichi — CO₂ dan glyukoza yig'iladi.\n\n**Nima uchun muhim:** atmosferaga kislorod beradi va oziq zanjirining asosi bo'ladi.",
  },
  {
    keys: ["hujayra", "mitoxondri", "yadro"],
    answer:
      "**Hujayra** — tirik organizmning tuzilish va funksiya birligi. 🧬\n\nAsosiy qismlari:\n• **Membrana** — himoya va moddalar transporti\n• **Sitoplazma** — reaksiyalar muhiti\n• **Yadro** — irsiy axborot (DNK) saqlaydi\n• **Mitoxondriya** — nafas olish, ATF (energiya) hosil qiladi\n• **Ribosoma** — oqsil sintezi\n• **Xloroplast** (faqat o'simlikda) — fotosintez\n\nO'simlik hujayrasida yana vakuola va qattiq tsellyuloza qobig'i bor, hayvon hujayrasida ular yo'q.",
  },
  {
    keys: ["dnk", "irsiyat", "gen"],
    answer:
      "**DNK** — irsiy axborotni saqlovchi qo'sh spirall i molekula. 🧬\n\n• Monomeri — **nukleotid**: azotli asos + dezoksiriboza + fosfat qoldig'i.\n• Azotli asoslar: A (adenin), T (timin), G (guanin), S (sitozin).\n• **Komplementarlik:** A–T, G–S.\n• Gen — DNK ning bitta belgi (oqsil) haqidagi bo'limi.\n\nDNK → (transkripsiya) → iRNK → (translatsiya) → oqsil. Bu jarayon **gen ekspressiyasi** deyiladi.",
  },
  {
    keys: ["nyuton", "kuch", "tezlanish"],
    answer:
      "**Nyuton qonunlari** ⚙️\n\n1. **Inersiya qonuni:** tashqi kuch ta'sir qilmasa, jism tinch holatini yoki tekis harakatini saqlaydi.\n2. **Asosiy qonun:** F = m · a — kuch massani tezlanishga ko'paytirganiga teng.\n3. **Ta'sir va aks ta'sir:** har bir ta'sirga teng va qarama-qarshi aks ta'sir bor.\n\n**Misol:** massasi 2 kg jismga 10 N kuch ta'sir qilsa, a = F/m = 10/2 = **5 m/s²**.\n\nBirliklar: kuch — nyuton (N), massa — kilogramm, tezlanish — m/s².",
  },
  {
    keys: ["tezlik", "harakat", "yol"],
    answer:
      "**Tekis harakat formulalari** 🚗\n\n• Tezlik: **v = S / t**\n• Yo'l: **S = v · t**\n• Vaqt: **t = S / v**\n\n**Misol:** 120 km yo'lni 2 soatda bosib o'tgan avtomobilning tezligi v = 120/2 = **60 km/soat**.\n\nO'rtacha tezlik butun yo'lni butun vaqtga bo'lish bilan topiladi. Tezlanish bilan harakatda esa S = v₀t + at²/2.",
  },
  {
    keys: ["zichlik"],
    answer:
      "**Zichlik** — moddaning birlik hajmdagi massasi: **ρ = m / V**.\n\n• Birligi: kg/m³ yoki g/sm³.\n• Suvning zichligi 1000 kg/m³ (1 g/sm³).\n\n**Misol:** massasi 780 g, hajmi 100 sm³ bo'lgan jismning zichligi ρ = 780/100 = **7,8 g/sm³** — bu temir.",
  },
  {
    keys: ["pifagor", "gipotenuza"],
    answer:
      "**Pifagor teoremasi:** to'g'ri burchakli uchburchakda **a² + b² = c²**, bu yerda c — gipotenuza.\n\n**Misol:** katetlar 3 va 4 bo'lsa, c = √(9 + 16) = √25 = **5**.\n\nTeskari teorema ham o'rinli: agar a² + b² = c² bo'lsa, uchburchak to'g'ri burchakli.",
  },
  {
    keys: ["yuza", "perimetr", "aylana", "doira"],
    answer:
      "**Asosiy geometriya formulalari** 📐\n\n• To'g'ri to'rtburchak: S = a·b, P = 2(a+b)\n• Kvadrat: S = a², P = 4a\n• Uchburchak: S = (a·h)/2\n• Aylana uzunligi: C = 2πr\n• Doira yuzi: S = πr²\n• Trapetsiya: S = ((a+b)/2)·h\n\n**Misol:** radiusi 5 sm doiraning yuzi S = 3,14 · 25 = **78,5 sm²**.",
  },
  {
    keys: ["present perfect", "have been", "has been"],
    answer:
      "**Present Perfect** — o'tmishda boshlanib, hozirgi natijasi muhim bo'lgan ish-harakat.\n\n**Tuzilishi:** have/has + V3 (past participle)\n• I **have finished** my homework. (natija: hozir tayyor)\n• She **has lived** here since 2020.\n\n**Belgilovchi so'zlar:** just, already, yet, ever, never, since, for.\n\n**Farqi:** Present Simple — odat («I read every day»), Present Perfect — natija («I have read this book»).",
  },
  {
    keys: ["present simple", "present continuous", "grammatika", "articles", "a/an", "the"],
    answer:
      "**Ingliz tilida eng ko'p uchraydigan 3 mavzu** 🇬🇧\n\n1. **Present Simple** — odat va faktlar: I work, he work**s**. (do/does bilan savol va inkor)\n2. **Present Continuous** — hozir davom etayotgan ish: am/is/are + Ving. I **am studying** now.\n3. **Artikllar:** a/an — birinchi marta tilga olinayotgan sanaladigan birlik (a book, an apple); the — aniq, tinglovchiga ma'lum narsa (the book on the table).\n\nMashq: «Men har kuni kitob o'qiyman» → I read a book every day. «Hozir kitob o'qiyapman» → I am reading a book now.",
  },
  {
    keys: ["python", "dasturlash", "algoritm", "kod"],
    answer:
      "**Python asoslari** 🐍\n\n```python\nism = \"Ali\"            # matn (str)\nyosh = 15               # butun son (int)\nbaholar = [4, 5, 3]     # ro'yxat (list)\n\nif yosh >= 14:\n    print(\"O'quvchi\")\n\nfor b in baholar:\n    print(b)\n\ndef orta(sonlar):\n    return sum(sonlar) / len(sonlar)\n\nprint(orta(baholar))    # 4.0\n```\n\n**Muhim tushunchalar:** o'zgaruvchi, shart (if/elif/else), sikl (for/while), funksiya (def), ro'yxat va lug'at (dict).\n\nAlgoritm — masalani yechishning aniq qadamlar ketma-ketligi: kirish → ishlov berish → chiqish.",
  },
  {
    keys: ["kislota", "asos", "ph", "neytrallash"],
    answer:
      "**Kislota va asoslar** 🧪\n\n• **Kislota** — H⁺ ionlari beradi (HCl, H₂SO₄, HNO₃). pH < 7.\n• **Asos** — OH⁻ ionlari beradi (NaOH, KOH, Ca(OH)₂). pH > 7.\n• **Neytrallash:** kislota + asos → tuz + suv.\n  Misol: HCl + NaOH → NaCl + H₂O\n\n**Indikatorlar:** lakmus kislotada qizil, asosda ko'k; fenolftalein asosda pushti.\n\n**Muhim:** reaksiya tenglamasini har doim tenglashtiring — atomlar soni ikki tomonda teng bo'lsin.",
  },
  {
    keys: ["davriy jadval", "mendeleyev", "element"],
    answer:
      "**Davriy jadval** — elementlar atom yadrosidagi protonlar soni (tartib raqami) bo'yicha joylashgan. ⚗️\n\n• **Davr** — gorizontal qator (7 ta), elektron qatlamlari sonini bildiradi.\n• **Guruh** — vertikal ustun (18 ta), tashqi qatlamdagi elektronlar sonini bildiradi.\n• I guruh — ishqoriy metallar, VII guruh — galogenlar, VIII — inert gazlar.\n• Metallar chapda va pastda, nommetallar o'ng yuqorida.\n\nTartib raqami = protonlar soni = elektronlar soni (neytral atomda).",
  },
  {
    keys: ["tarix", "1991", "mustaqillik", "temuriylar", "amir temur"],
    answer:
      "**O'zbekiston tarixidan asosiy sanalar** 📜\n\n• 1991-yil 31-avgust — O'zbekiston mustaqilligi e'lon qilindi.\n• 1991-yil 1-sentabr — Mustaqillik kuni.\n• 1992-yil 8-dekabr — O'zbekiston Konstitutsiyasi qabul qilindi.\n• 1992-yil 2-iyul — O'zbekiston Respublikasining Davlat gerbi va bayrog'i tasdiqlandi.\n• 1993-yil — milliy valyuta (so'm) muomalaga kiritildi.\n\nAmir Temur (1336–1405) — markazlashgan davlat asoschisi, Samarqandni poytaxt qilgan.\n\nSanalarni yodlashda **sabab → voqea → natija** zanjirini tuzing.",
  },
  {
    keys: ["esse", "insho", "ona tili"],
    answer:
      "**Esse yozish strukturasi** ✍️\n\n1. **Kirish** (2–3 jumla): mavzuni qo'ying, muammoni aniq ifodalang, tezis bering.\n2. **Asosiy qism** (2–3 xatboshi): har xatboshida bitta fikr + dalil + hayotiy misol. Bog'lovchilar: birinchidan, bundan tashqari, shu sababli.\n3. **Xulosa**: tezisni takrorlamasdan yakunlang, kuchli savol yoki chaqiriq bilan tugating.\n\n**Baholashda qaraladi:** mavzuga moslik, fikr izchilligi, dalillarning ishonchliligi, til savodxonligi.\n\nHar kuni bitta kichik esse yozsangiz, bir oyda sezilarli o'sish bo'ladi.",
  },
];

const SUBJECT_HINTS: { keys: string[]; tip: string }[] = [
  {
    keys: ["matematika", "algebra", "geometriya", "tenglama", "foiz", "kasr", "logarifm"],
    tip: "Matematikada avval **qoidani** tushunib, keyin misol yechish kerak. Menga aniq misolni yozing (masalan: «3x - 7 = 14 ni yechib ber» yoki «200 ning 15% ini top») — qadam-baqadam yechib beraman.",
  },
  {
    keys: ["fizika"],
    tip: "Fizikada formulaning ma'nosini tushunish muhim: qanday kattaliklar bog'lanyapti, birliklari qanday. Aniq masalani bering (masalan: «10 N kuch, 2 kg massa — tezlanish qancha?») — hisoblab beraman.",
  },
  {
    keys: ["kimyo"],
    tip: "Kimyoda reaksiya tenglamasini tenglashtirish va davriy jadvaldan foydalanish asosiy ko'nikma. Qaysi mavzu: atom tuzilishi, bog'lanish, kislota-asos yoki organik kimyo?",
  },
  {
    keys: ["biologiya"],
    tip: "Biologiyada rasm va sxemalar bilan o'rganish samarali. Qaysi bo'lim: hujayra, irsiyat, anatomiya yoki ekologiya?",
  },
  {
    keys: ["ingliz", "english", "grammatika", "speaking"],
    tip: "Ingliz tilida har kuni 20 daqiqa: 5 daq yangi so'z, 10 daq tinglash va takrorlash, 5 daq ovoz chiqarib gapirish. Savolingizni aniq yozing (masalan: «Present Perfect qachon ishlatiladi?») — misollar bilan tushuntiraman.",
  },
  {
    keys: ["tarix"],
    tip: "Tarixni sanalar ro'yxati emas, **sabab → voqea → natija** zanjiri sifatida o'rganing. Qaysi davr kerak: qadimgi davr, Temuriylar, xonliklar yoki mustaqillik?",
  },
  {
    keys: ["informatika", "dasturlash", "python"],
    tip: "Dasturlashni faqat o'qib emas, kod yozib o'rganiladi. Qaysi til va qaysi mavzu: o'zgaruvchi, shart, sikl, funksiya yoki algoritm?",
  },
];

const normSubject = (s: string) => s.toLowerCase().replace(/[’‘`]/g, "'");

function localAnswer(input: string): string {
  const raw = input.trim();
  const t = norm(raw);
  if (!t) return "Savolingizni yozing — men tushuntirish, masala yechish va o'quv reja tuzishda yordam beraman. 🙂";

  if (/^(salom|assalom|hello|hi|hayrli kun)/.test(t)) {
    return "Salom! Men **StudyWithMe AI ustoziman** 🤖\n\nMenga istalgan fandan savol bering — matematika, fizika, kimyo, biologiya, tarix, ingliz tili, dasturlash yoki boshqa mavzu. Misol, tenglama, grammatika, reja, tushuntirish — hammasini yechib beraman.\n\nNimadan boshlaymiz?";
  }

  const quadratic = quadraticEquation(raw);
  if (quadratic) return quadratic;
  const linear = linearEquation(raw);
  if (linear) return linear;
  const percentOrMath = arithmetic(raw);
  if (percentOrMath) return percentOrMath;
  const units = convertUnits(raw);
  if (units) return units;

  if (/reja|plan|jadval|tayyorla/.test(t)) {
    return "Mana **7 kunlik samarali o'quv rejasi** 📅\n\n**Du–Ju (intensiv):**\n• 07:00–07:30 — kechagi mavzuni takrorlash\n• 16:00–17:30 — yangi mavzu + 20 ta test\n• 20:00–20:30 — xatolar tahlili\n\n**Shanba:** haftalik nazorat testi (40 savol)\n**Yakshanba:** dam + 30 daqiqa yengil takrorlash\n\nQoida: **Pomodoro** — 25 daqiqa ish, 5 daqiqa dam; har 4 sikldan keyin 20 daqiqa dam.\n\nQaysi fanga ko'proq vaqt ajratamiz? Shu fan uchun alohida reja tuzib beraman.";
  }

  if (/motivatsiya|charchadim|dangasalik|tashlab|qiyin/.test(t)) {
    return "Sizni tushunaman — bu normal holat 💙\n\nUchta ishlaydigan usul:\n1. **2 daqiqa qoidasi** — «faqat 2 daqiqa o'qiyman» deb boshlang; boshlash eng qiyin qismi.\n2. **Kichik maqsad** — «1 bob» emas, «5 ta savol». Kichik g'alabalar turtki beradi.\n3. **Streak** — bu yerda har kunlik o'qish seriyangiz bor; uni uzmaslik o'zi kuchli motivatsiya.\n\nBugun eng kichik qadam nima bo'ladi? Bitta dars yoki 5 ta test — boshlang, men kuzatib turaman. 🚀";
  }

  if (/test|savol ber|mashq|sinab/.test(t)) {
    return "Mana 4 ta tezkor savol — javobini yozing, tekshiraman ✍️\n\n**1.** 3x − 5 = 10, x = ?\n**2.** 15% of 200 = ?\n**3.** Present Perfect: «I ___ (finish) my homework.»\n**4.** Suvning kimyoviy formulasi nima?\n\nJavoblarni yuboring — har birini izoh bilan tekshirib beraman. Yoki «Testlar» bo'limida vaqtli imtihon topshiring.";
  }

  for (const topic of TOPICS) {
    if (topic.keys.some((k) => t.includes(k))) return topic.answer;
  }

  for (const subj of SUBJECT_HINTS) {
    if (subj.keys.some((k) => t.includes(k))) {
      return `**${raw.charAt(0).toUpperCase() + raw.slice(1)}** bo'yicha yordam beraman.\n\n${subj.tip}\n\nSavolni aniqroq yozsangiz (mavzu yoki misol bilan), to'liq va aniq javob beraman.`;
    }
  }

  if (/rahmat|tashakkur|zo'r|ajoyib/.test(normSubject(raw))) {
    return "Arzimaydi! 🙌 Eslab qoling: **har kuni kichik qadam** — katta natija. Yana savol bo'lsa, shu yerdaman.";
  }

  return (
    `Savolingizni tushundim: «${raw.slice(0, 120)}».\n\n` +
    `Aniq javob berishim uchun bitta detal yetishmayapti. Iltimos, quyidagilardan birini qo'shing:\n` +
    `• **Fan va mavzu** (masalan: «fizika — Nyutonning 2-qonuni»)\n` +
    `• **Misol yoki sonlar** (masalan: «2x + 6 = 14»)\n` +
    `• **Nima qilish kerakligi** (tushuntirish, yechish, reja tuzish yoki test berish)\n\n` +
    `Shunda to'liq, qadam-baqadam javob beraman.`
  );
}


