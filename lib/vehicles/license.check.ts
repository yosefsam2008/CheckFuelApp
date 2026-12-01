// Self-check for the license (test) date.
// Run: npx ts-node --compiler-options {\"module\":\"commonjs\"} lib/vehicles/license.check.ts
import assert from 'node:assert/strict';
import type { Vehicle } from '../data/vehiclesData';
import { daysLeft, dueForCheck, formatDay, isoDay, refreshLicenses, testLight } from './license';

const now = new Date(2026, 10, 30, 12); // 30 Nov 2026, noon

assert.equal(isoDay('2027-10-26'), '2027-10-26');
assert.equal(isoDay('2027-10-26T00:00:00'), '2027-10-26');
assert.equal(isoDay('2027-02-30'), undefined, 'no such day');
assert.equal(isoDay(''), undefined);
assert.equal(isoDay(null), undefined);
assert.equal(formatDay('2027-10-26'), '26.10.2027');
assert.equal(daysLeft('2026-11-30', now), 0, 'today');
assert.equal(daysLeft('2026-12-01', now), 1);
assert.equal(daysLeft('2026-11-29', now), -1, 'expired yesterday');
assert.equal(daysLeft('2027-03-30', now), 120, 'across the DST change');
assert.deepEqual(testLight('2027-10-26', now), { text: 'טסט עד 10.2027', warn: false });
assert.deepEqual(testLight('2026-12-20', now), { text: 'טסט בעוד 20 ימים', warn: true });
assert.deepEqual(testLight('2026-12-01', now), { text: 'טסט מחר', warn: true });
assert.deepEqual(testLight('2026-11-30', now), { text: 'טסט היום', warn: true });
assert.equal(testLight('2026-11-01', now).warn, true, 'expired');

const car = (id: string, licenseUntil?: string, extra: Partial<Vehicle> = {}): Vehicle =>
  ({ id, plate: '12345678', name: 'Honda', model: 'Jazz', engine: 'L15', type: 'car', licenseUntil, ...extra }) as Vehicle;
const due = (vs: Vehicle[], checked = {}) => dueForCheck(vs, checked, now).map((v) => v.id);
assert.deepEqual(due([car('a'), car('b', '2027-10-26'), car('c', '2026-12-20'), car('d', '2026-11-01')]), ['a', 'c', 'd'], 'missing, near, past');
assert.deepEqual(due([car('a')], { a: now.getTime() - 3600_000 }), [], 'asked an hour ago');
assert.deepEqual(due([car('a')], { a: now.getTime() - 25 * 3600_000 }), ['a'], 'asked yesterday');
assert.deepEqual(due([car('m', undefined, { type: 'motorcycle' }), car('p', undefined, { plate: '' })]), [], 'cars with a plate only');

// refresh: asks the registry, writes the new date, keeps what the user changed meanwhile
(async () => {
  const store: Record<string, string> = { vehicles: JSON.stringify([car('a'), car('b', '2027-10-26')]) };
  const asked: string[] = [];
  const fetchImpl = (async (url: string) => {
    asked.push(url);
    store.vehicles = JSON.stringify([{ ...car('a'), name: 'Renamed' }, car('b', '2027-10-26')]); // an edit while the request runs
    return { ok: true, json: async () => ({ result: { records: [{ tokef_dt: '2027-06-01' }] } }) };
  }) as unknown as typeof fetch;
  const io = { fetchImpl, get: async (k: string) => store[k] ?? null, set: async (k: string, v: string) => void (store[k] = v) };
  const list = await refreshLicenses(io, now);
  assert.equal(asked.length, 1, 'only the car without a date');
  assert.ok(asked[0].includes(encodeURIComponent('"mispar_rechev":"12345678"')));
  assert.deepEqual(list.map((v) => [v.name, v.licenseUntil]), [['Renamed', '2027-06-01'], ['Honda', '2027-10-26']]);
  assert.equal(JSON.parse(store.vehicles)[0].licenseUntil, '2027-06-01', 'stored');
  assert.equal((await refreshLicenses(io, now)).length, 2);
  assert.equal(asked.length, 1, 'not asked again the same day');

  // offline: nothing stored, retried next launch
  const off = { ...io, fetchImpl: (async () => { throw new Error('offline'); }) as unknown as typeof fetch };
  store.vehicles = JSON.stringify([car('z')]);
  await refreshLicenses(off, now);
  assert.equal(JSON.parse(store.licenseCheckedAt).z, undefined, 'a failed request is not marked as checked');
  console.log('license.check: ok');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
