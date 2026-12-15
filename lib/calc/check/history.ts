// Run: npx ts-node --compiler-options {\"module\":\"commonjs\"} lib/calc/check/history.ts
import assert from 'node:assert';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addRoute, attachBill, isSameTrip, MAX_ROUTES, nextId, saveTrip, type SavedRoute } from '../history';
import type { TripRecord } from '../../../types/trip';

const T = 1_700_000_000_000;
const rec = (o: Partial<TripRecord> = {}): TripRecord => ({
  id: '1', date: '', timestamp: T, distance: 63, vehicleName: 'Mazda', vehicleModel: '3', fuelType: 'Gasoline',
  totalCost: 35.2, fuelConsumed: 5, costPerKm: 0.5, consumption: 20, energyType: 'fuel', ...o,
});

const HOUR = 3_600_000;
const routed = { from: 'בית', to: 'חיפה' };
assert.equal(isSameTrip(undefined, rec()), false);
assert.equal(isSameTrip(rec(), rec({ timestamp: T + HOUR, totalCost: 50, vehicleName: 'Kia' })), true, 'same km with another car');
assert.equal(isSameTrip(rec(), rec({ timestamp: T + 2 * HOUR })), false, '2 hours = new trip');
assert.equal(isSameTrip(rec(), rec({ distance: 64 })), false);
assert.equal(isSameTrip(rec(routed), rec({ ...routed, distance: 126 })), true, 'same places, now a round trip');
assert.equal(isSameTrip(rec(routed), rec({ from: 'חיפה', to: 'בית' })), false, 'the way back is another trip');
assert.equal(isSameTrip(rec(routed), rec()), false, 'a typed distance is not the routed trip');

let r: SavedRoute[] = [];
r = addRoute(r, ' עבודה ', 18);
assert.deepEqual(r.map((x) => [x.label, x.km]), [['עבודה', 18]]);
assert.equal(addRoute(r, 'שוב', 18), r, 'same km is not saved twice');
assert.equal(addRoute(r, '', 25)[1].label, '25', 'empty name falls back to the km');
for (let i = 0; i < 20; i++) r = addRoute(r, 'x', 100 + i);
assert.equal(r.length, MAX_ROUTES, 'max 10 saved destinations');

assert.equal(nextId([], T), String(T));
assert.equal(nextId([rec({ id: String(T) })], T), String(T + 1), 'same millisecond -> next id');
assert.equal(nextId([rec({ id: String(T + 5) }), rec({ id: 'old-x' })], T), String(T + 6), 'non-numeric ids are ignored');

// saveTrip against an in-memory AsyncStorage
(async () => {
  const mem = new Map<string, string>();
  Object.assign(AsyncStorage, {
    getItem: async (k: string) => mem.get(k) ?? null,
    setItem: async (k: string, v: string) => void mem.set(k, v),
  });
  const stored = () => JSON.parse(mem.get('tripHistory')!) as TripRecord[];

  assert.equal(await saveTrip(rec()), String(T));
  assert.equal(await saveTrip(rec({ totalCost: 40 })), String(T), 'the same trip again -> one record, updated');
  assert.deepEqual(stored().map((t) => t.totalCost), [40]);
  assert.equal(await saveTrip(rec({ distance: 80 })), String(T + 1), 'another trip in the same millisecond');
  const ids = stored().map((t) => t.id);
  assert.deepEqual(ids, [String(T), String(T + 1)], 'two saves in the same millisecond -> two distinct ids');

  const bill = { id: 'Ab3dEf7hJk', url: 'https://x/t/Ab3dEf7hJk', payers: 2, perPerson: 29 };
  assert.equal(await attachBill(String(T), bill), true);
  assert.deepEqual(stored()[0].bill, bill);
  assert.equal(stored()[1].bill, undefined, 'only that trip');
  assert.equal(await attachBill('gone', bill), false);
  assert.equal(await saveTrip(rec({ distance: 126, totalCost: 70 }), String(T)), String(T), 'changed on the result screen -> its own record');
  assert.deepEqual([stored().length, stored()[0].totalCost, stored()[0].bill], [2, 70, bill], 'updated in place, the bill kept');
  assert.equal(await saveTrip(rec({ distance: 5 }), 'deleted'), String(T + 2), 'deleted meanwhile -> saved as new');

  console.log('history checks passed');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
