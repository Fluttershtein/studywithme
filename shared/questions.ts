export type BankQuestion = {
  id: string;
  subject: string;
  q: string;
  options: string[];
  answer: number;
};

/** Server-side question bank used for real 1v1 battles (answers never sent to clients). */
export const battleBank: BankQuestion[] = [
  { id: "bm1", subject: "mat", q: "2x + 6 = 14 tenglamada x nechaga teng?", options: ["3", "4", "5", "7"], answer: 1 },
  { id: "bm2", subject: "mat", q: "(a + b)² formulasi qanday yoyiladi?", options: ["a² + b²", "a² + 2ab + b²", "a² − 2ab + b²", "2a + 2b"], answer: 1 },
  { id: "bm3", subject: "mat", q: "200 sonining 15% i qancha?", options: ["15", "25", "30", "35"], answer: 2 },
  { id: "bm4", subject: "mat", q: "Uchburchak ichki burchaklari yig'indisi necha gradus?", options: ["90°", "180°", "270°", "360°"], answer: 1 },
  { id: "bm5", subject: "mat", q: "√144 nechaga teng?", options: ["11", "12", "13", "14"], answer: 1 },
  { id: "bm6", subject: "mat", q: "3⁴ ifodaning qiymati nechaga teng?", options: ["12", "27", "64", "81"], answer: 3 },
  { id: "bm7", subject: "mat", q: "2, 6, 12, 20, 30, ... ketma-ketlikning keyingi hadi?", options: ["36", "40", "42", "44"], answer: 2 },
  { id: "bm8", subject: "eng", q: "I ___ a student.", options: ["is", "am", "are", "be"], answer: 1 },
  { id: "bm9", subject: "eng", q: "'Go' fe'lining Past Simple shakli qaysi?", options: ["goed", "gone", "went", "going"], answer: 2 },
  { id: "bm10", subject: "eng", q: "She ___ to school every day.", options: ["go", "goes", "going", "gone"], answer: 1 },
  { id: "bm11", subject: "eng", q: "'Child' so'zining ko'plik shakli qanday?", options: ["childs", "childes", "children", "child"], answer: 2 },
  { id: "bm12", subject: "eng", q: "I have lived here ___ 2010.", options: ["for", "since", "from", "at"], answer: 1 },
  { id: "bm13", subject: "fiz", q: "Nyutonning ikkinchi qonuni qanday ifodalanadi?", options: ["F = ma", "E = mc²", "P = IV", "v = s/t"], answer: 0 },
  { id: "bm14", subject: "fiz", q: "Vakuumda yorug'lik tezligi qanchaga teng?", options: ["3·10⁶ m/s", "3·10⁸ m/s", "3·10¹⁰ m/s", "9·10⁸ m/s"], answer: 1 },
  { id: "bm15", subject: "fiz", q: "Kuch qaysi birlikda o'lchanadi?", options: ["Joul", "Vatt", "Nyuton", "Paskal"], answer: 2 },
  { id: "bm16", subject: "fiz", q: "Erkin tushish tezlanishi taxminan qancha?", options: ["5.8 m/s²", "7.2 m/s²", "9.8 m/s²", "12 m/s²"], answer: 2 },
  { id: "bm17", subject: "kim", q: "Suvning kimyoviy formulasi qanday?", options: ["H₂O", "CO₂", "O₂", "H₂O₂"], answer: 0 },
  { id: "bm18", subject: "kim", q: "Kislorod elementining belgisi qaysi?", options: ["K", "O", "C", "Os"], answer: 1 },
  { id: "bm19", subject: "kim", q: "Osh tuzining formulasi qanday?", options: ["NaCl", "KCl", "CaCO₃", "NaOH"], answer: 0 },
  { id: "bm20", subject: "bio", q: "Hujayraning 'energiya stansiyasi' nima deb ataladi?", options: ["Yadro", "Mitoxondriya", "Ribosoma", "Vakuola"], answer: 1 },
  { id: "bm21", subject: "bio", q: "Fotosintez qaysi organoidda sodir bo'ladi?", options: ["Xloroplast", "Lizosoma", "Yadrocha", "Golji"], answer: 0 },
  { id: "bm22", subject: "bio", q: "Katta odam skeletida nechta suyak bo'ladi?", options: ["186", "206", "226", "246"], answer: 1 },
  { id: "bm23", subject: "tar", q: "O'zbekiston qaysi yilda mustaqillikka erishdi?", options: ["1989", "1990", "1991", "1992"], answer: 2 },
  { id: "bm24", subject: "tar", q: "Amir Temur davlatining poytaxti qaysi shahar edi?", options: ["Buxoro", "Samarqand", "Xiva", "Toshkent"], answer: 1 },
  { id: "bm25", subject: "inf", q: "1 bayt necha bitga teng?", options: ["4", "8", "16", "32"], answer: 1 },
  { id: "bm26", subject: "inf", q: "Ikkilik sanoqdagi 1010 soni o'nlikda nechaga teng?", options: ["8", "10", "12", "16"], answer: 1 },
  { id: "bm27", subject: "ona", q: "'Kitob' so'zida nechta bo'g'in bor?", options: ["1", "2", "3", "4"], answer: 1 },
  { id: "bm28", subject: "ona", q: "Ega so'roq'i qaysi?", options: ["Kim? Nima?", "Qanday?", "Nega?", "Qayerda?"], answer: 0 },
];
