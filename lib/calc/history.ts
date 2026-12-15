// Saving a calculation to tripHistory (shape unchanged) and the saved-destination chips.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TripRecord } from '../../types/trip';

export const SAME_TRIP_MS = 2 * 3600 * 1000;
export const MAX_ROUTES = 10;
export interface SavedRoute { id: string; label: string; km: number }

// Every result is saved, so the same trip worked out again (another car, round trip, a new price) within 2 hours must
// update its record: same places, or with no places the same km.
export const isSameTrip = (last: TripRecord | undefined, next: TripRecord) =>
  !!last &&
  next.timestamp - last.timestamp < SAME_TRIP_MS &&
  last.from === next.from &&
  last.to === next.to &&
  (!!next.to || last.distance === next.distance);

const latest = (h: TripRecord[]) => h.reduce<TripRecord | undefined>((m, t) => (!m || t.timestamp > m.timestamp ? t : m), undefined);

async function readHistory(): Promise<TripRecord[]> {
  const stored = await AsyncStorage.getItem('tripHistory');
  return stored ? JSON.parse(stored) : [];
}

// ids stay Date.now()-style strings, but never repeat: two saves in the same millisecond get now and now + 1
export const nextId = (history: TripRecord[], now: number) =>
  String(Math.max(now, ...history.map((t) => Number(t.id) + 1).filter(Number.isFinite)));

/** Saves the trip and returns the stored record's id. `id`: the record this result already has, so a change made on the
 * result screen updates it; without one, the latest record is updated when it is the same trip. A shared bill is kept. */
export async function saveTrip(rec: TripRecord, id?: string | null): Promise<string> {
  const history = await readHistory();
  const last = latest(history);
  const old = history.find((t) => t.id === id) ?? (isSameTrip(last, rec) ? last : undefined);
  const next = { ...rec, id: old?.id ?? nextId(history, rec.timestamp), ...(old?.bill && { bill: old.bill }) };
  await AsyncStorage.setItem('tripHistory', JSON.stringify(old ? history.map((t) => (t === old ? next : t)) : [...history, next]));
  return next.id;
}

/** puts a shared bill on a saved trip; false when the trip is gone */
export async function attachBill(id: string, bill: NonNullable<TripRecord['bill']>) {
  const history = await readHistory();
  if (!history.some((t) => t.id === id)) return false;
  await AsyncStorage.setItem('tripHistory', JSON.stringify(history.map((t) => (t.id === id ? { ...t, bill } : t))));
  return true;
}

export async function removeTrip(id: string) {
  const history = await readHistory();
  await AsyncStorage.setItem('tripHistory', JSON.stringify(history.filter((t) => t.id !== id)));
}


export const hasRoute = (routes: SavedRoute[], km: number) => routes.some((r) => r.km === km);
export function addRoute(routes: SavedRoute[], label: string, km: number): SavedRoute[] {
  if (routes.length >= MAX_ROUTES || hasRoute(routes, km)) return routes;
  return [...routes, { id: Date.now().toString(), label: label.trim() || `${km}`, km }];
}
export async function loadRoutes(): Promise<SavedRoute[]> {
  try {
    const r = JSON.parse((await AsyncStorage.getItem('savedRoutes')) ?? '[]');
    return Array.isArray(r) ? r.filter((x) => x && typeof x.km === 'number' && typeof x.label === 'string').slice(0, MAX_ROUTES) : [];
  } catch {
    return [];
  }
}
export const storeRoutes = (r: SavedRoute[]) => AsyncStorage.setItem('savedRoutes', JSON.stringify(r)).catch(() => {});
