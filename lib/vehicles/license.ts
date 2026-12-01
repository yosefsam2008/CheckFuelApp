// The vehicle license ("רישיון רכב") expiry from the Ministry of Transport registry (tokef_dt), the date the annual test
// (טסט) must be passed by. Read when a car is added by plate, refreshed from the registry when it nears or passes,
// so a renewed license replaces the old date. Cars only: the motorcycle and truck datasets carry no tokef_dt.
import type { Vehicle } from '../data/vehiclesData';

const CARS = '053cea08-09bc-40ec-8f7a-156f0677aff3'; // same dataset as plateLookup's "car"
const CHECKED_KEY = 'licenseCheckedAt'; // { [vehicleId]: epoch ms }
const RECHECK_MS = 20 * 3600_000; // at most once a day per car
const NEAR_DAYS = 45; // from here on the registry is asked again, to catch a renewal
const DAY = 86_400_000;

/** "2027-10-26" (or "2027-10-26T00:00:00") -> "2027-10-26"; anything else -> undefined */
export function isoDay(v: unknown): string | undefined {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})/.exec(v) : null;
  if (!m) return undefined;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

/** the local date at midnight */
export const dayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** whole days from today to the expiry: 0 = expires today, negative = expired */
export const daysLeft = (iso: string, now: Date) =>
  Math.round((+dayOf(iso) - +new Date(now.getFullYear(), now.getMonth(), now.getDate())) / DAY);

/** "2027-10-26" -> "26.10.2027" */
export const formatDay = (iso: string) => iso.split('-').reverse().join('.');

/** The car card's test light: quiet month.year far off, a countdown from 30 days, "פג" after */
export function testLight(iso: string, now: Date): { text: string; warn: boolean } {
  const left = daysLeft(iso, now);
  if (left < 0) return { text: 'הרישיון פג, צריך טסט', warn: true };
  if (left <= 30) return { text: left === 0 ? 'טסט היום' : left === 1 ? 'טסט מחר' : `טסט בעוד ${left} ימים`, warn: true };
  const [y, m] = iso.split('-');
  return { text: `טסט עד ${m}.${y}`, warn: false };
}

const plateOf = (v: Vehicle) => (v.plate ?? '').replace(/\D/g, '');

/** cars with a plate whose date is missing, near or past, and not asked about in the last day */
export function dueForCheck(vehicles: Vehicle[], checked: Record<string, number>, now: Date) {
  return vehicles.filter(
    (v) =>
      v.type === 'car' &&
      plateOf(v).length >= 7 &&
      (!v.licenseUntil || daysLeft(v.licenseUntil, now) <= NEAR_DAYS) &&
      !(now.getTime() - (checked[v.id] ?? 0) < RECHECK_MS),
  );
}

async function fetchLicense(plate: string, fetchImpl: typeof fetch): Promise<string | undefined> {
  const filters = encodeURIComponent(JSON.stringify({ mispar_rechev: plate }));
  const ctl = new AbortController(); // not AbortSignal.timeout: React Native's polyfill lacks it
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetchImpl(`https://data.gov.il/api/3/action/datastore_search?resource_id=${CARS}&filters=${filters}&limit=1`, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return isoDay((await res.json())?.result?.records?.[0]?.tokef_dt);
  } finally {
    clearTimeout(timer);
  }
}

export interface LicenseIO {
  fetchImpl: typeof fetch;
  get: (k: string) => Promise<string | null>;
  set: (k: string, v: string) => Promise<void>;
}

/** Asks the registry for the cars that need it and stores what changed. Returns the stored list. Never throws.
 * Storage is passed in (AsyncStorage in the app) so the check runs under node. */
export async function refreshLicenses(io: LicenseIO, now = new Date()): Promise<Vehicle[]> {
  try {
    const read = async (): Promise<Vehicle[]> => JSON.parse((await io.get('vehicles')) ?? '[]');
    const checked: Record<string, number> = JSON.parse((await io.get(CHECKED_KEY)) ?? '{}');
    const due = dueForCheck(await read(), checked, now);
    if (!due.length) return await read();
    const found = new Map<string, string>();
    await Promise.all(
      due.map(async (v) => {
        try {
          const until = await fetchLicense(plateOf(v), io.fetchImpl);
          checked[v.id] = now.getTime(); // only after an answer, so a failed request is retried next launch
          if (until && until !== v.licenseUntil) found.set(v.id, until);
        } catch {}
      }),
    );
    await io.set(CHECKED_KEY, JSON.stringify(checked));
    // re-read right before writing: the user may have edited the list while the requests ran
    const list = await read();
    if (!found.size) return list;
    const next = list.map((v) => (found.has(v.id) ? { ...v, licenseUntil: found.get(v.id) } : v));
    await io.set('vehicles', JSON.stringify(next));
    return next;
  } catch {
    return []; // storage unreadable: no license reminders this time, nothing else depends on it
  }
}
