// Small helpers used all over the app: ids, dates, numbers and unit conversion.
import type { DistanceUnit, EnergyUnit, WeightUnit } from '@/store/types';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ---------- Dates ----------
const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date | number = new Date()) => {
  const x = typeof d === 'number' ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
export const keyToMs = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};
/** Monday 00:00 of the week containing `ms`. */
export function weekStart(ms: number) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
export const shortDate = (ms: number, locale?: string) => new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
export const longDate = (ms: number, locale?: string) =>
  new Date(ms).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });

export const clock = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
};

// ---------- Numbers ----------
export const fmtInt = (n: number, locale?: string) => Math.round(n).toLocaleString(locale);
export const round1 = (n: number) => Math.round(n * 10) / 10;
export function compact(n: number) {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return Math.round(n).toLocaleString();
}
/** Parse a typed number; accepts "72,5" as well as "72.5". Returns undefined when empty or invalid. */
export function parseNum(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

// ---------- Units (stored as kg / km) ----------
export const LB_PER_KG = 2.20462;
export const MI_PER_KM = 0.621371;
export const kgTo = (kg: number, u: WeightUnit) => round1(u === 'lb' ? kg * LB_PER_KG : kg);
export const toKg = (v: number, u: WeightUnit) => (u === 'lb' ? v / LB_PER_KG : v);
export const kmTo = (km: number, u: DistanceUnit) => Math.round((u === 'mi' ? km * MI_PER_KM : km) * 100) / 100;
export const toKm = (v: number, u: DistanceUnit) => (u === 'mi' ? v / MI_PER_KM : v);
export const KJ_PER_KCAL = 4.184;
export const kcalTo = (kcal: number, u: EnergyUnit) => (u === 'kJ' ? kcal * KJ_PER_KCAL : kcal);
export const toKcal = (v: number, u: EnergyUnit) => (u === 'kJ' ? v / KJ_PER_KCAL : v);

/** Estimated one-rep max (Epley), used to compare sets with different reps. */
export const e1rm = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));
