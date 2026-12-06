export type Subject = {
  id: string;
  name: string;
  icon: string;
  color: string;
};

export const subjects: Subject[] = [
  { id: "mat", name: "Matematika", icon: "∑", color: "#7c5cff" },
  { id: "eng", name: "Ingliz tili", icon: "A", color: "#3ddcff" },
  { id: "fiz", name: "Fizika", icon: "⚛", color: "#c6ff4a" },
  { id: "kim", name: "Kimyo", icon: "⚗", color: "#ff5ca8" },
  { id: "bio", name: "Biologiya", icon: "✿", color: "#4ade80" },
  { id: "tar", name: "Tarix", icon: "⌛", color: "#ffb340" },
  { id: "inf", name: "Informatika", icon: "</>", color: "#a78bfa" },
  { id: "ona", name: "Ona tili", icon: "✍", color: "#f472b6" },
];

export const subjectName = (id: string) =>
  subjects.find((s) => s.id === id)?.name ?? "Fan";

export const subjectColor = (id: string) =>
  subjects.find((s) => s.id === id)?.color ?? "#7c5cff";

export type Lesson = {
  id: string;
  title: string;
  minutes: number;
  xp: number;
};

export type Course = {
  id: string;
  title: string;
  subject: string;
  teacher: string;
  level: "Boshlang'ich" | "O'rta" | "Ilg'or";
  emoji: string;
  gradient: string;
  rating: number;
  students: number;
  tag: string;
  lessons: Lesson[];
};

export const courses: Course[] = [
  {
    id: "c_mat_algebra",
    title: "Algebra asoslari",
    subject: "mat",
    teacher: "Dilnoza Karimova",
    level: "O'rta",
    emoji: "📐",
    gradient: "linear-gradient(135deg,#7c5cff,#3ddcff)",
    rating: 4.9,
    students: 12480,
    tag: "Eng ko'p ko'rilgan",
    lessons: [
      { id: "l1", title: "Sonlar va amallar tartibi", minutes: 12, xp: 60 },
      { id: "l2", title: "Chiziqli tenglamalar", minutes: 18, xp: 80 },
      { id: "l3", title: "Kvadrat tenglamalar", minutes: 22, xp: 90 },
      { id: "l4", title: "Viet teoremasi", minutes: 15, xp: 70 },
      { id: "l5", title: "Amaliy masalalar", minutes: 20, xp: 85 },
    ],
  },
  {
    id: "c_eng_speak",
    title: "Speaking 0 dan B2 gacha",
    subject: "eng",
    teacher: "Jasur Ahmetov",
    level: "Boshlang'ich",
    emoji: "🗣️",
    gradient: "linear-gradient(135deg,#3ddcff,#4ade80)",
    rating: 4.8,
    students: 20115,
    tag: "Yangi",
    lessons: [
      { id: "l1", title: "Salomlashish va tanishuv", minutes: 10, xp: 50 },
      { id: "l2", title: "Present Simple sirlari", minutes: 16, xp: 70 },
      { id: "l3", title: "100 ta eng kerakli fe'l", minutes: 24, xp: 95 },
      { id: "l4", title: "Kundalik suhbat iboralari", minutes: 19, xp: 80 },
      { id: "l5", title: "Talaffuz mashqi", minutes: 14, xp: 65 },
    ],
  },
  {
    id: "c_fiz_mex",
    title: "Mexanika: kuch va harakat",
    subject: "fiz",
    teacher: "Rustam Yo'ldoshev",
    level: "O'rta",
    emoji: "🚀",
    gradient: "linear-gradient(135deg,#c6ff4a,#3ddcff)",
    rating: 4.7,
    students: 8320,
    tag: "Mashhur",
    lessons: [
      { id: "l1", title: "Nyuton qonunlari", minutes: 21, xp: 85 },
      { id: "l2", title: "Tezlik va tezlanish", minutes: 17, xp: 75 },
      { id: "l3", title: "Ish va energiya", minutes: 19, xp: 80 },
      { id: "l4", title: "Momentum va impulsi", minutes: 16, xp: 70 },
    ],
  },
  {
    id: "c_kim_basic",
    title: "Kimyo: atomdan molekulaga",
    subject: "kim",
    teacher: "Malika Rasulova",
    level: "Boshlang'ich",
    emoji: "⚗️",
    gradient: "linear-gradient(135deg,#ff5ca8,#7c5cff)",
    rating: 4.9,
    students: 6940,
    tag: "Top o'qituvchi",
    lessons: [
      { id: "l1", title: "Atom tuzilishi", minutes: 15, xp: 65 },
      { id: "l2", title: "Davriy jadval bilan tanishuv", minutes: 20, xp: 80 },
      { id: "l3", title: "Kimyoviy bog'lanishlar", minutes: 18, xp: 75 },
      { id: "l4", title: "Reaksiya tenglamalari", minutes: 23, xp: 90 },
    ],
  },
  {
    id: "c_bio_hujayra",
    title: "Biologiya: hayot kodi",
    subject: "bio",
    teacher: "Nodira Sattorova",
    level: "O'rta",
    emoji: "🧬",
    gradient: "linear-gradient(135deg,#4ade80,#c6ff4a)",
    rating: 4.8,
    students: 9120,
    tag: "Yangi",
    lessons: [
      { id: "l1", title: "Hujayra — hayot birligi", minutes: 14, xp: 60 },
      { id: "l2", title: "Fotosintez mo''jizasi", minutes: 17, xp: 75 },
      { id: "l3", title: "DNK va irsiyat", minutes: 22, xp: 90 },
      { id: "l4", title: "Odam anatomiyasi", minutes: 25, xp: 95 },
    ],
  },
  {
    id: "c_tar_vatan",
    title: "Vatan tarixi: 1000 savol",
    subject: "tar",
    teacher: "Bekzod Ergashev",
    level: "O'rta",
    emoji: "🏛️",
    gradient: "linear-gradient(135deg,#ffb340,#ff5ca8)",
    rating: 4.6,
    students: 15340,
    tag: "Imtihonga tayyorlov",
    lessons: [
      { id: "l1", title: "Buyuk ipak yo'li", minutes: 18, xp: 70 },
      { id: "l2", title: "Amir Temur davri", minutes: 21, xp: 85 },
      { id: "l3", title: "Mustaqillik yillari", minutes: 19, xp: 80 },
      { id: "l4", title: "Buyuk allomalar", minutes: 16, xp: 70 },
    ],
  },
  {
    id: "c_inf_python",
    title: "Python: noldan loyihagacha",
    subject: "inf",
    teacher: "Sardor Mirzayev",
    level: "Boshlang'ich",
    emoji: "🐍",
    gradient: "linear-gradient(135deg,#a78bfa,#3ddcff)",
    rating: 5.0,
    students: 18760,
    tag: "🔥 Trendda",
    lessons: [
      { id: "l1", title: "Birinchi dasturing", minutes: 11, xp: 55 },
      { id: "l2", title: "O'zgaruvchilar va tiplar", minutes: 16, xp: 70 },
      { id: "l3", title: "Shartlar va sikllar", minutes: 20, xp: 85 },
      { id: "l4", title: "Funksiyalar", minutes: 18, xp: 75 },
      { id: "l5", title: "Mini loyiha: kalkulyator", minutes: 26, xp: 110 },
    ],
  },
  {
    id: "c_ona_esse",
    title: "Esse yozish san'ati",
    subject: "ona",
    teacher: "Gulnora Ismoilova",
    level: "Ilg'or",
    emoji: "✒️",
    gradient: "linear-gradient(135deg,#f472b6,#ffb340)",
    rating: 4.7,
    students: 5410,
    tag: "Ijodiy",
    lessons: [
      { id: "l1", title: "Kirish qismi qanday yoziladi", minutes: 13, xp: 60 },
      { id: "l2", title: "Asosiy fikr va dalillar", minutes: 17, xp: 75 },
      { id: "l3", title: "Xulosa va ta'sirchan yakun", minutes: 15, xp: 70 },
    ],
  },
];

export type Question = {
  id: string;
  subject: string;
  q: string;
  options: string[];
  answer: number;
  explain: string;
};

export const questions: Question[] = [
  { id: "m1", subject: "mat", q: "2x + 6 = 14 tenglamada x nechaga teng?", options: ["3", "4", "5", "7"], answer: 1, explain: "2x = 14 − 6 = 8, demak x = 4." },
  { id: "m2", subject: "mat", q: "(a + b)² formulasi qanday yoyiladi?", options: ["a² + b²", "a² + 2ab + b²", "a² − 2ab + b²", "2a + 2b"], answer: 1, explain: "(a + b)² = a² + 2ab + b² — kvadrat yig'indining asosiy formulasi." },
  { id: "m3", subject: "mat", q: "200 sonining 15% i qancha?", options: ["15", "25", "30", "35"], answer: 2, explain: "200 · 0.15 = 30." },
  { id: "m4", subject: "mat", q: "Uchburchak ichki burchaklari yig'indisi necha gradus?", options: ["90°", "180°", "270°", "360°"], answer: 1, explain: "Har qanday uchburchakda burchaklar yig'indisi 180° ga teng." },
  { id: "m5", subject: "mat", q: "√144 nechaga teng?", options: ["11", "12", "13", "14"], answer: 1, explain: "12 · 12 = 144, shuning uchun √144 = 12." },
  { id: "m6", subject: "mat", q: "3⁴ ifodaning qiymati nechaga teng?", options: ["12", "27", "64", "81"], answer: 3, explain: "3⁴ = 3·3·3·3 = 81." },
  { id: "m7", subject: "mat", q: "Aylana yuzasi qaysi formula bilan topiladi?", options: ["2πr", "πr²", "πd", "r²"], answer: 1, explain: "Aylana yuzasi S = πr², aylana uzunligi esa L = 2πr." },
  { id: "m8", subject: "mat", q: "45° necha radianga teng?", options: ["π/6", "π/4", "π/3", "π/2"], answer: 1, explain: "180° = π radian, demak 45° = π/4." },
  { id: "m9", subject: "mat", q: "2, 6, 12, 20, 30, ... ketma-ketlikning keyingi hadi?", options: ["36", "40", "42", "44"], answer: 2, explain: "Farqlar: 4, 6, 8, 10, keyingisi 12. 30 + 12 = 42." },
  { id: "m10", subject: "mat", q: "0.25 kasr ko'rinishida qanday yoziladi?", options: ["1/2", "1/3", "1/4", "1/5"], answer: 2, explain: "0.25 = 25/100 = 1/4." },

  { id: "e1", subject: "eng", q: "I ___ a student.", options: ["is", "am", "are", "be"], answer: 1, explain: "I olmoshi bilan doim 'am' ishlatiladi: I am a student." },
  { id: "e2", subject: "eng", q: "'Go' fe'lining Past Simple shakli qaysi?", options: ["goed", "gone", "went", "going"], answer: 2, explain: "Go — noto'g'ri fe'l: go → went → gone." },
  { id: "e3", subject: "eng", q: "She ___ to school every day.", options: ["go", "goes", "going", "gone"], answer: 1, explain: "Present Simple'da 3-shaxs birlikda fe'lga -es qo'shiladi: she goes." },
  { id: "e4", subject: "eng", q: "'Beautiful' so'zining sinonimi qaysi?", options: ["ugly", "pretty", "angry", "heavy"], answer: 1, explain: "Beautiful = go'zal, sinonimi 'pretty'." },
  { id: "e5", subject: "eng", q: "'Child' so'zining ko'plik shakli qanday?", options: ["childs", "childes", "children", "child"], answer: 2, explain: "Child — istisno: ko'pligi 'children'." },
  { id: "e6", subject: "eng", q: "I have lived here ___ 2010.", options: ["for", "since", "from", "at"], answer: 1, explain: "Aniq vaqtdan boshlab → since. Davr uchun → for." },
  { id: "e7", subject: "eng", q: "'Quickly' so'zi qaysi so'z turkumiga kiradi?", options: ["Ot", "Sifat", "Ravish", "Olmosh"], answer: 2, explain: "-ly qo'shimchasi bilan yasalgan ravish (adverb)." },

  { id: "f1", subject: "fiz", q: "Nyutonning ikkinchi qonuni qanday ifodalanadi?", options: ["F = ma", "E = mc²", "P = IV", "v = s/t"], answer: 0, explain: "F = ma — kuch massaning tezlanishga ko'paytmasiga teng." },
  { id: "f2", subject: "fiz", q: "Vakuumda yorug'lik tezligi qanchaga teng?", options: ["3·10⁶ m/s", "3·10⁸ m/s", "3·10¹⁰ m/s", "9·10⁸ m/s"], answer: 1, explain: "c ≈ 3·10⁸ m/s (aniqrog'i 299 792 458 m/s)." },
  { id: "f3", subject: "fiz", q: "Kuch qaysi birlikda o'lchanadi?", options: ["Joul", "Vatt", "Nyuton", "Paskal"], answer: 2, explain: "Kuch — Nyuton (N) da o'lchanadi." },
  { id: "f4", subject: "fiz", q: "Erkin tushish tezlanishi taxminan qancha?", options: ["5.8 m/s²", "7.2 m/s²", "9.8 m/s²", "12 m/s²"], answer: 2, explain: "g ≈ 9.8 m/s²." },
  { id: "f5", subject: "fiz", q: "Quvvat qaysi birlikda o'lchanadi?", options: ["Nyuton", "Vatt", "Om", "Amper"], answer: 1, explain: "Quvvat — Vatt (W), 1 W = 1 J/s." },
  { id: "f6", subject: "fiz", q: "Elektr qarshiligi qaysi birlikda o'lchanadi?", options: ["Volt", "Om", "Farad", "Tesla"], answer: 1, explain: "Qarshilik — Om (Ω), Om qonuni: I = U/R." },

  { id: "k1", subject: "kim", q: "Suvning kimyoviy formulasi qanday?", options: ["H₂O", "CO₂", "O₂", "H₂O₂"], answer: 0, explain: "Suv — H₂O: ikki vodorod va bir kislorod atomi." },
  { id: "k2", subject: "kim", q: "Kislorod elementining belgisi qaysi?", options: ["K", "O", "C", "Os"], answer: 1, explain: "Kislorod — O (Oxygen)." },
  { id: "k3", subject: "kim", q: "Davriy jadvaldagi birinchi element qaysi?", options: ["Geliy", "Vodorod", "Litiy", "Kislorod"], answer: 1, explain: "Vodorod (H) — 1-raqamli element." },
  { id: "k4", subject: "kim", q: "pH = 7 bo'lgan eritma qanday hisoblanadi?", options: ["Kislotali", "Ishqoriy", "Neytral", "Tuzli"], answer: 2, explain: "pH 7 — neytral, 7 dan kichik kislotali, katta ishqoriy." },
  { id: "k5", subject: "kim", q: "CO₂ moddasining nomi nima?", options: ["Karbonat angidrid", "Uglerod oksidi", "Karbonat kislota", "Metan"], answer: 0, explain: "CO₂ — karbonat angidrid gazi." },
  { id: "k6", subject: "kim", q: "Osh tuzining formulasi qanday?", options: ["NaCl", "KCl", "CaCO₃", "NaOH"], answer: 0, explain: "Osh tuzi — natriy xlorid, NaCl." },

  { id: "b1", subject: "bio", q: "Hujayraning 'energiya stansiyasi' nima deb ataladi?", options: ["Yadro", "Mitoxondriya", "Ribosoma", "Vakuola"], answer: 1, explain: "Mitoxondriya ATP ishlab chiqaradi — hujayraning energetik markazi." },
  { id: "b2", subject: "bio", q: "Fotosintez qaysi organoidda sodir bo'ladi?", options: ["Xloroplast", "Lizosoma", "Yadrocha", "Golji"], answer: 0, explain: "Xloroplast tarkibidagi xlorofill yorug'likni yutadi." },
  { id: "b3", subject: "bio", q: "Katta odam skeletida nechta suyak bo'ladi?", options: ["186", "206", "226", "246"], answer: 1, explain: "Katta odamda 206 ta suyak bor." },
  { id: "b4", subject: "bio", q: "Yurak nechta kameradan iborat?", options: ["2", "3", "4", "5"], answer: 2, explain: "Ikki bo'lmacha va ikki qorinchadan — jami 4 ta." },
  { id: "b5", subject: "bio", q: "O'simliklarda suvni ildizdan bargga tashiydi?", options: ["Floema", "Ksilema", "Kambiy", "Epiderma"], answer: 1, explain: "Ksilema suv va mineral tuzlarni yuqoriga tashiydi." },

  { id: "t1", subject: "tar", q: "O'zbekiston qaysi yilda mustaqillikka erishdi?", options: ["1989", "1990", "1991", "1992"], answer: 2, explain: "1991-yil 1-sentabr — Mustaqillik kuni." },
  { id: "t2", subject: "tar", q: "Amir Temur davlatining poytaxti qaysi shahar edi?", options: ["Buxoro", "Samarqand", "Xiva", "Toshkent"], answer: 1, explain: "Amir Temur poytaxtni Samarqandga ko'chirgan." },
  { id: "t3", subject: "tar", q: "Algebra faniga asos solgan alloma kim?", options: ["Al-Beruniy", "Al-Xorazmiy", "Ibn Sino", "Ulug'bek"], answer: 1, explain: "Al-Xorazmiy 'Al-jabr' asari bilan algebraga asos soldi." },
  { id: "t4", subject: "tar", q: "Mirzo Ulug'bek nimasi bilan mashhur?", options: ["Rasadxonasi", "Saroyi", "Karvonsaroyi", "Qal'asi"], answer: 0, explain: "Ulug'bek Samarqandda mashhur rasadxona qurdirgan." },
  { id: "t5", subject: "tar", q: "Buyuk ipak yo'li qaysi ikki hududni bog'lagan?", options: ["Xitoy va Yevropa", "Hindiston va Afrika", "Rossiya va Yaponiya", "Arabiston va Amerika"], answer: 0, explain: "Buyuk ipak yo'li Xitoyni O'rta Osiyo orqali Yevropa bilan bog'lagan." },

  { id: "i1", subject: "inf", q: "HTML nima?", options: ["Dasturlash tili", "Belgilash tili", "Ma'lumotlar bazasi", "Operatsion tizim"], answer: 1, explain: "HTML — HyperText Markup Language, sahifa tuzilishini belgilaydigan til." },
  { id: "i2", subject: "inf", q: "1 bayt necha bitga teng?", options: ["4", "8", "16", "32"], answer: 1, explain: "1 bayt = 8 bit." },
  { id: "i3", subject: "inf", q: "Ikkilik sanoqdagi 1010 soni o'nlikda nechaga teng?", options: ["8", "10", "12", "16"], answer: 1, explain: "1·8 + 0·4 + 1·2 + 0·1 = 10." },
  { id: "i4", subject: "inf", q: "CPU nima vazifani bajaradi?", options: ["Rasm chizadi", "Hisob-kitob qiladi", "Internet beradi", "Ovoz chiqaradi"], answer: 1, explain: "CPU (protsessor) buyruqlarni bajaradi va hisob-kitob qiladi." },
  { id: "i5", subject: "inf", q: "Python'da ekranga matn chiqarish buyrug'i qaysi?", options: ["echo()", "print()", "write()", "show()"], answer: 1, explain: "print('Salom') — ekranga matn chiqaradi." },

  { id: "o1", subject: "ona", q: "Ega so'rog'i qaysi?", options: ["Kim? Nima?", "Qanday?", "Nega?", "Qayerda?"], answer: 0, explain: "Ega 'Kim? Nima?' so'roqlariga javob bo'ladi." },
  { id: "o2", subject: "ona", q: "'Kitob' so'zida nechta bo'g'in bor?", options: ["1", "2", "3", "4"], answer: 1, explain: "Ki-tob — ikki bo'g'in." },
  { id: "o3", subject: "ona", q: "'Go'zal' so'zining sinonimi qaysi?", options: ["Xunuk", "Chiroyli", "Katta", "Tez"], answer: 1, explain: "Go'zal va chiroyli — ma'nodoshlar." },
  { id: "o4", subject: "ona", q: "'Katta' so'zining antonimi qaysi?", options: ["Ulkan", "Kichik", "Baland", "Keng"], answer: 1, explain: "Katta ↔ kichik — qarama-qarshi ma'no." },
  { id: "o5", subject: "ona", q: "Fe'l qaysi so'roqqa javob bo'ladi?", options: ["Kim?", "Qanday?", "Nima qildi?", "Nechta?"], answer: 2, explain: "Fe'l harakatni bildiradi: nima qildi? nima qilmoqda?" },
];

export type Player = {
  id: string;
  name: string;
  avatar: string;
  color: string;
  xp: number;
  streak: number;
  league: string;
  online: boolean;
  level: number;
};

export const players: Player[] = [
  { id: "p1", name: "Sevinch A.", avatar: "SA", color: "#ff5ca8", xp: 18420, streak: 61, league: "Olmos", online: true, level: 46 },
  { id: "p2", name: "Doniyor K.", avatar: "DK", color: "#7c5cff", xp: 17150, streak: 44, league: "Olmos", online: true, level: 43 },
  { id: "p3", name: "Zuhra M.", avatar: "ZM", color: "#3ddcff", xp: 15980, streak: 38, league: "Olmos", online: false, level: 40 },
  { id: "p4", name: "Aziz T.", avatar: "AT", color: "#c6ff4a", xp: 14260, streak: 27, league: "Oltin", online: true, level: 36 },
  { id: "p5", name: "Madina R.", avatar: "MR", color: "#ffb340", xp: 13010, streak: 52, league: "Oltin", online: true, level: 33 },
  { id: "p6", name: "Javohir S.", avatar: "JS", color: "#4ade80", xp: 11840, streak: 19, league: "Oltin", online: false, level: 30 },
  { id: "p7", name: "Nilufar Q.", avatar: "NQ", color: "#a78bfa", xp: 10490, streak: 31, league: "Kumush", online: true, level: 27 },
  { id: "p8", name: "Temur B.", avatar: "TB", color: "#f472b6", xp: 9210, streak: 12, league: "Kumush", online: true, level: 24 },
  { id: "p9", name: "Gulnora I.", avatar: "GI", color: "#3ddcff", xp: 8340, streak: 25, league: "Kumush", online: false, level: 21 },
  { id: "p10", name: "Shohruh N.", avatar: "SN", color: "#ff5ca8", xp: 7120, streak: 9, league: "Bronza", online: true, level: 18 },
  { id: "p11", name: "Laylo D.", avatar: "LD", color: "#c6ff4a", xp: 5980, streak: 15, league: "Bronza", online: true, level: 15 },
  { id: "p12", name: "Islom H.", avatar: "IH", color: "#7c5cff", xp: 4310, streak: 6, league: "Bronza", online: false, level: 11 },
];

export type Room = {
  id: string;
  name: string;
  topic: string;
  color: string;
};

export const rooms: Room[] = [
  { id: "umumiy", name: "Umumiy", topic: "Hamma uchun ochiq suhbat", color: "#7c5cff" },
  { id: "matematika", name: "Matematika", topic: "Masala va tenglamalar", color: "#3ddcff" },
  { id: "ingliz", name: "Ingliz tili", topic: "Practice makes perfect", color: "#4ade80" },
  { id: "motivatsiya", name: "Motivatsiya", topic: "Birga kuchlimiz 💪", color: "#ffb340" },
  { id: "imtihon", name: "Imtihon 2027", topic: "DTM ga tayyorgarlik", color: "#ff5ca8" },
];

export type ChatMessage = {
  id: string;
  room: string;
  author: string;
  avatar: string;
  color: string;
  text: string;
  time: string;
  me?: boolean;
};

export const seedMessages: ChatMessage[] = [
  { id: "s1", room: "umumiy", author: "Sevinch A.", avatar: "SA", color: "#ff5ca8", text: "Assalomu alaykum, hammaga! Bugun kim qaysi fandan shug'ullanadi?", time: "09:12" },
  { id: "s2", room: "umumiy", author: "Doniyor K.", avatar: "DK", color: "#7c5cff", text: "Men matematikadan kvadratchalar bilan ishlayapman. Kim birga? 🔥", time: "09:13" },
  { id: "s3", room: "umumiy", author: "Zuhra M.", avatar: "ZM", color: "#3ddcff", text: "Men ham qo'shilaman! 25 daqiqa Pomodoro qilamizmi?", time: "09:14" },
  { id: "s4", room: "umumiy", author: "Aziz T.", avatar: "AT", color: "#c6ff4a", text: "Qabul! Streakimni uzmaslik uchun bugun kamida 1 dars tugataman 😅", time: "09:15" },
  { id: "s5", room: "matematika", author: "Madina R.", avatar: "MR", color: "#ffb340", text: "Kimda diskriminant bo'yicha qisqa yodda qoladigan qoida bor?", time: "08:51" },
  { id: "s6", room: "matematika", author: "Javohir S.", avatar: "JS", color: "#4ade80", text: "D = b² − 4ac. D > 0 → 2 ildiz, D = 0 → 1 ildiz, D < 0 → haqiqiy ildiz yo'q ✅", time: "08:53" },
  { id: "s7", room: "ingliz", author: "Nilufar Q.", avatar: "NQ", color: "#a78bfa", text: "Today's word: 'perseverance' — matonat, tirishqoqlik. Misol: Success needs perseverance.", time: "07:40" },
  { id: "s8", room: "ingliz", author: "Temur B.", avatar: "TB", color: "#f472b6", text: "Nice! I'll use it in my essay today ✍️", time: "07:42" },
  { id: "s9", room: "motivatsiya", author: "Gulnora I.", avatar: "GI", color: "#3ddcff", text: "Bugun 1% yaxshiroq bo'lsang, bir yilda 37 barobar o'sasan. Kichik qadamlar muhim 🌱", time: "06:30" },
  { id: "s10", room: "motivatsiya", author: "Shohruh N.", avatar: "SN", color: "#ff5ca8", text: "Kerak edi, rahmat! Ketdim 20 ta test yechishga 🚀", time: "06:33" },
  { id: "s11", room: "imtihon", author: "Laylo D.", avatar: "LD", color: "#c6ff4a", text: "DTM gacha 180 kun. Kimda kunlik reja bor? Meniki: 2 soat matematika, 1 soat ingliz.", time: "10:02" },
  { id: "s12", room: "imtihon", author: "Islom H.", avatar: "IH", color: "#7c5cff", text: "Men ertalab 6 da turaman, 2 soat test. Kechqurun xato tahlili qilaman. Ishlaydi 💯", time: "10:05" },
];

export const liveReplies: Record<string, { author: string; avatar: string; color: string; text: string }[]> = {
  umumiy: [
    { author: "Sevinch A.", avatar: "SA", color: "#ff5ca8", text: "Zo'r! Men ham shu fikrdaman 🙌" },
    { author: "Doniyor K.", avatar: "DK", color: "#7c5cff", text: "Kim bellashuvga chiqadi? Men tayyorman 😎" },
    { author: "Zuhra M.", avatar: "ZM", color: "#3ddcff", text: "Bugun 3-darsni tugatdim, XP lar uchib ketdi 🚀" },
    { author: "Aziz T.", avatar: "AT", color: "#c6ff4a", text: "AI ustoz menga tenglamalarni juda yaxshi tushuntirdi." },
  ],
  matematika: [
    { author: "Madina R.", avatar: "MR", color: "#ffb340", text: "Tushunarli bo'ldi, rahmat! Yana misol tashlaysizmi?" },
    { author: "Javohir S.", avatar: "JS", color: "#4ade80", text: "x² − 5x + 6 = 0 → ildizlari 2 va 3. Tekshirib ko'ring 😉" },
  ],
  ingliz: [
    { author: "Nilufar Q.", avatar: "NQ", color: "#a78bfa", text: "Let's practice: 'I have been learning English for two years.'" },
    { author: "Temur B.", avatar: "TB", color: "#f472b6", text: "Perfect tense — eng qiyin mavzu, lekin mashq bilan osonlashadi!" },
  ],
  motivatsiya: [
    { author: "Gulnora I.", avatar: "GI", color: "#3ddcff", text: "Bugungi maqsadingiz nima? Yozib qo'ying, kuzatamiz 📝" },
    { author: "Shohruh N.", avatar: "SN", color: "#ff5ca8", text: "Maqsadim: 30 ta test, xatosiz! 💪" },
  ],
  imtihon: [
    { author: "Laylo D.", avatar: "LD", color: "#c6ff4a", text: "Kunlik reja tuzdikmi? Birga nazorat qilamiz." },
    { author: "Islom H.", avatar: "IH", color: "#7c5cff", text: "Men bugun 40 ta savol yechdim, xato 6 ta. O'sish bor!" },
  ],
};

export type Quest = {
  id: string;
  label: string;
  target: number;
  reward: number;
  key: string;
  icon: string;
};

export const quests: Quest[] = [
  { id: "q_lesson", label: "1 ta video darsni yakunla", target: 1, reward: 40, key: "lessons", icon: "▶" },
  { id: "q_test", label: "1 ta testni yech", target: 1, reward: 50, key: "tests", icon: "✓" },
  { id: "q_practice", label: "Mashqlarda 10 ta to'g'ri javob ber", target: 10, reward: 60, key: "practice", icon: "⚡" },
  { id: "q_ai", label: "AI ustoz bilan suhbatlash", target: 1, reward: 30, key: "ai", icon: "✦" },
  { id: "q_battle", label: "Bellashuvda g'alaba qozon", target: 1, reward: 80, key: "battle", icon: "⚔" },
];

export const badges = [
  { id: "b1", icon: "🔥", name: "7 kun streak", desc: "Bir hafta uzluksiz o'qish" },
  { id: "b2", icon: "🎯", name: "Snayper", desc: "Testda 100% natija" },
  { id: "b3", icon: "⚔️", name: "Jangchi", desc: "Birinchi bellashuv g'alabasi" },
  { id: "b4", icon: "🧠", name: "Bilimdon", desc: "50 ta mashq bajarildi" },
  { id: "b5", icon: "📚", name: "Kitobxon", desc: "5 ta dars yakunlandi" },
  { id: "b6", icon: "💎", name: "Olmos liga", desc: "10 000 XP to'plandi" },
];
