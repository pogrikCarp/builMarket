export function moscowDateInput(iso?: string | null) {
  return iso ? new Date(new Date(iso).getTime() + 3 * 3600000).toISOString().slice(0, 16) : "";
}
export function moscowInputIso(value: string) {
  return value ? new Date(`${value}:00+03:00`).toISOString() : null;
}
export function deadlineLabel(iso: string) {
  return new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}
