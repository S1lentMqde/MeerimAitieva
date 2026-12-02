const formatter = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });

/** 5000 → «5 000 сом» */
export function formatKgs(amount: number): string {
  return `${formatter.format(amount)} сом`;
}

/** Для уведомлений и таблиц: «5 000 KGS» */
export function formatKgsCode(amount: number): string {
  return `${formatter.format(amount)} KGS`;
}
