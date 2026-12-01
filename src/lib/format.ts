/** Date → "2026.11.22" (한국 시간 기준) */
export function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(date).replaceAll("-", ".");
}

/** Date → "2026.11.22 14:05" (한국 시간 기준) */
export function formatDateTime(date: Date) {
  const time = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return `${formatDate(date)} ${time}`;
}
