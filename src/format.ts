const UZ_MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

const UZ_WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

const parse = (value: string | number | Date) => {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "2026-yil 6-dekabr" */
export function formatUzDate(value: string | number | Date): string {
  const d = parse(value);
  if (!d) return "—";
  return `${d.getFullYear()}-yil ${d.getDate()}-${UZ_MONTHS[d.getMonth()]}`;
}

/** "shanba, 6-dekabr" */
export function formatUzDateFull(value: string | number | Date): string {
  const d = parse(value);
  if (!d) return "—";
  return `${UZ_WEEKDAYS[d.getDay()]}, ${d.getDate()}-${UZ_MONTHS[d.getMonth()]}`;
}

/** "6-dekabr, 09:03" */
export function formatUzDateTime(value: string | number | Date): string {
  const d = parse(value);
  if (!d) return "—";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${hh}:${mm}`;
}
