/**
 * Times of day in the site's house style (18 December 2026): "11 am", "10:30 pm", "12 noon", "12 midnight", and a
 * range as "6 am – 10:30 pm". Hotel settings pass through `houseHours()` when they are read and saved (db.ts), so the
 * website and Admin → Settings show one format whatever staff typed ("11:00 AM", "23:00", "6.30 a.m.").
 */

const TIME = /^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|noon|midnight)?$/i;
const RANGE = /\s*(?:–|—|-|\bto\b)\s*/i;

/** One time of day in the house style, or null when `text` is not exactly one time ("12" alone is not). */
export function houseTime(text: string): string | null {
  const match = text.trim().match(TIME);
  if (!match || (!match[2] && !match[3])) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const suffix = (match[3] ?? "").toLowerCase().replace(/[.\s]/g, "");
  if (minutes > 59) return null;
  if (suffix === "noon") return hours === 12 && minutes === 0 ? "12 noon" : null;
  if (suffix === "midnight") return hours === 12 && minutes === 0 ? "12 midnight" : null;
  if (suffix) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (suffix === "pm" ? 12 : 0);
  } else if (hours > 23) return null;
  if (minutes === 0 && hours === 12) return "12 noon";
  if (minutes === 0 && hours === 0) return "12 midnight";
  const clock = String(hours % 12 || 12) + (minutes ? ":" + String(minutes).padStart(2, "0") : "");
  return clock + (hours < 12 ? " am" : " pm");
}

/** Both ends of a range of times ("6:00 am – 10:30 pm" → ["6 am", "10:30 pm"]), or null when it isn't one. */
export function houseRange(text: string): [string, string] | null {
  const parts = text.trim().split(RANGE);
  if (parts.length !== 2) return null;
  const [from, to] = parts.map(houseTime);
  return from && to ? [from, to] : null;
}

/** A time or a range of times in the house style; any other text ("Ask at reception") is kept as written, trimmed. */
export function houseHours(text: string): string {
  const range = houseRange(text);
  return range ? range.join(" – ") : (houseTime(text) ?? text.trim());
}
