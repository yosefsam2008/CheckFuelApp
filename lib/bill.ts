// Trip bills: a page per shared split (checkfuel-data /t/<id>) where passengers open Bit or PayBox and tap "שילמתי".
// The app creates one when the driver shares, keeps it on the history record, and reads back how many paid.
// Network and storage are passed in so lib/bill.check.ts runs under node.
import type { TripBill, TripRecord } from '../types/trip';

export const BILL_API = 'https://checkfuel-data.vercel.app/api/bill';
const DAY = 86_400_000;
const LIVE_MS = 30 * DAY; // the server keeps a bill 30 days

export interface NewBill {
  from: string;
  to: string;
  km: number;
  roundTrip: boolean;
  total: number;
  toll: number;
  extra: number; // the ₪-per-km part of total, so the passengers' page can name it
  people: number;
}

async function request(url: string, init: RequestInit, fetchImpl: typeof fetch, ms: number) {
  const ctl = new AbortController(); // not AbortSignal.timeout: React Native's polyfill lacks it
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetchImpl(url, { ...init, signal: ctl.signal });
    return res.ok ? await res.json() : null;
  } finally {
    clearTimeout(timer);
  }
}

/** A bill for this split, or null (offline, server down, alone in the car): the share then goes out without it.
 * `replaces`: the bill this phone shared for the same trip before (other passengers or route); whoever marked
 * "שילמתי" there moves over, and its link opens the new one. */
export async function createBill(b: NewBill, replaces?: TripBill | null, fetchImpl: typeof fetch = fetch): Promise<TripBill | null> {
  if (b.people < 2) return null;
  try {
    const body = { ...b, ...(replaces?.key ? { replaces: { id: replaces.id, key: replaces.key } } : {}) };
    const r = await request(BILL_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, fetchImpl, 4000);
    if (typeof r?.id !== 'string' || typeof r?.url !== 'string' || !r.url.startsWith('https://')) return null;
    return {
      id: r.id, url: r.url, payers: Number(r.payers) || b.people - 1, perPerson: Number(r.perPerson) || 0,
      paid: replaces ? Math.min(replaces.paid ?? 0, b.people - 1) : 0, names: replaces?.names ?? [],
      ...(typeof r.key === 'string' ? { key: r.key } : {}),
    };
  } catch {
    return null;
  }
}

/** still worth asking about: shared in the last 30 days and not everyone has paid */
export const billOpen = (t: TripRecord, now: number) => !!t.bill && (t.bill.paid ?? 0) < t.bill.payers && now - t.timestamp < LIVE_MS;

export interface BillIO {
  fetchImpl: typeof fetch;
  get: (k: string) => Promise<string | null>;
  set: (k: string, v: string) => Promise<void>;
}

/** Reads the paid counts of the open bills and stores the ones that changed. Returns the stored history, or null when
 * storage could not be read (callers keep what they have). Never throws. */
export async function refreshBills(io: BillIO, now = Date.now()): Promise<TripRecord[] | null> {
  const read = async (): Promise<TripRecord[]> => JSON.parse((await io.get('tripHistory')) ?? '[]');
  try {
    const stored = await read();
    const open = stored.filter((t) => billOpen(t, now)).slice(-30);
    if (!open.length) return stored; // no request ran, so nothing can have changed since the read
    const r = await request(`${BILL_API}?ids=${open.map((t) => t.bill!.id).join(',')}`, {}, io.fetchImpl, 5000).catch(() => null);
    const paid: Record<string, number> = r?.paid ?? {};
    const names: Record<string, string[]> = r?.names ?? {};
    // re-read right before writing: a trip may have been saved or deleted while the request ran
    const list = await read();
    let changed = false;
    const next = list.map((t) => {
      const n = t.bill ? paid[t.bill.id] : undefined;
      if (typeof n !== 'number') return t;
      const who = Array.isArray(names[t.bill!.id]) ? names[t.bill!.id].filter((x) => typeof x === 'string').slice(0, 8) : t.bill!.names ?? [];
      if (n === t.bill!.paid && who.join('|') === (t.bill!.names ?? []).join('|')) return t;
      changed = true;
      return { ...t, bill: { ...t.bill!, paid: Math.min(n, t.bill!.payers), names: who } };
    });
    if (changed) await io.set('tripHistory', JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

/** "שילמו: דנה · 1 מתוך 2" (or "1 מתוך 2 שילמו" when nobody typed a name) for a history row; empty without a bill */
export function billLabel(b: TripBill | undefined) {
  if (!b) return '';
  const n = b.paid ?? 0;
  if (n >= b.payers) return 'כולם שילמו';
  return b.names?.length ? `שילמו: ${b.names.join(', ')} · ${n} מתוך ${b.payers}` : `${n} מתוך ${b.payers} שילמו`;
}
