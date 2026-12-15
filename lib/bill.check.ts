// Self-check for trip bills (no network: fetch is faked).
// Run: npx ts-node --compiler-options {\"module\":\"commonjs\"} lib/bill.check.ts
import assert from 'node:assert/strict';
import type { TripRecord } from '../types/trip';
import { billLabel, billOpen, createBill, refreshBills } from './bill';

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;
const trip = (id: string, extra: Partial<TripRecord> = {}): TripRecord =>
  ({ id, date: '', timestamp: NOW - DAY, distance: 100, vehicleName: 'Honda', vehicleModel: 'Jazz', fuelType: 'Gasoline', totalCost: 60, fuelConsumed: 7, costPerKm: 0.6, consumption: 14, energyType: 'fuel', ...extra }) as TripRecord;
const bill = (id: string, paid = 0) => ({ id, url: `https://checkfuel-data.vercel.app/t/${id}`, payers: 2, perPerson: 20, paid });
const reply = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

assert.equal(billLabel(undefined), '');
assert.equal(billLabel(bill('a', 1)), '1 מתוך 2 שילמו');
assert.equal(billLabel({ ...bill('a', 1), names: ['דנה'] }), 'שילמו: דנה · 1 מתוך 2');
assert.equal(billLabel(bill('a', 2)), 'כולם שילמו');
assert.equal(billOpen(trip('a', { bill: bill('a') }), NOW), true);
assert.equal(billOpen(trip('a', { bill: bill('a', 2) }), NOW), false, 'everyone paid');
assert.equal(billOpen(trip('a', { bill: bill('a'), timestamp: NOW - 31 * DAY }), NOW), false, 'the server dropped it');
assert.equal(billOpen(trip('a'), NOW), false, 'no bill');

(async () => {
  const input = { from: 'כפר סבא', to: 'אילת', km: 300, roundTrip: false, total: 120, toll: 0, extra: 0, people: 3 };
  assert.deepEqual(await createBill(input, null, reply({ id: 'Ab3dEf7hJk', url: 'https://checkfuel-data.vercel.app/t/Ab3dEf7hJk', key: 'k'.repeat(20), perPerson: 40, payers: 2 })), {
    id: 'Ab3dEf7hJk', url: 'https://checkfuel-data.vercel.app/t/Ab3dEf7hJk', payers: 2, perPerson: 40, paid: 0, names: [], key: 'k'.repeat(20),
  });
  // a re-share with more passengers: the old bill goes along (with its key), its payers carry over
  let sent: any;
  const spy = (async (_u: string, init: RequestInit) => ((sent = JSON.parse(String(init.body))), { ok: true, json: async () => ({ id: 'Cccccccccc', url: 'https://checkfuel-data.vercel.app/t/Cccccccccc', key: 'n'.repeat(20), perPerson: 30, payers: 3 }) })) as unknown as typeof fetch;
  const prev = { ...bill('Ab3dEf7hJk', 1), key: 'k'.repeat(20), names: ['דנה'] };
  const replaced = await createBill({ ...input, people: 4 }, prev, spy);
  assert.deepEqual(sent.replaces, { id: 'Ab3dEf7hJk', key: 'k'.repeat(20) });
  assert.deepEqual([replaced!.id, replaced!.paid, replaced!.names, replaced!.payers], ['Cccccccccc', 1, ['דנה'], 3]);
  assert.equal(await createBill({ ...input, people: 1 }, null, reply({})), null, 'alone: no bill, no request');
  assert.equal(await createBill(input, null, reply({}, false)), null, 'server error');
  assert.equal(await createBill(input, null, reply({ id: 'x', url: 'javascript:alert(1)' })), null, 'only an https page is shared');
  assert.equal(await createBill(input, null, (async () => { throw new Error('offline'); }) as unknown as typeof fetch), null);

  // refresh: asks once for the open bills, stores the new count, keeps trips saved meanwhile
  const store: Record<string, string> = { tripHistory: JSON.stringify([trip('1', { bill: bill('Aaaaaaaaaa') }), trip('2', { bill: bill('Bbbbbbbbbb', 2) }), trip('3')]) };
  const asked: string[] = [];
  const fetchImpl = (async (url: string) => {
    asked.push(url);
    store.tripHistory = JSON.stringify([...JSON.parse(store.tripHistory), trip('4')]); // a trip saved while the request runs
    return { ok: true, json: async () => ({ paid: { Aaaaaaaaaa: 1 }, names: { Aaaaaaaaaa: ['יוני'] } }) };
  }) as unknown as typeof fetch;
  const io = { fetchImpl, get: async (k: string) => store[k] ?? null, set: async (k: string, v: string) => void (store[k] = v) };
  const next = (await refreshBills(io, NOW))!;
  assert.equal(asked.length, 1);
  assert.ok(asked[0].endsWith('?ids=Aaaaaaaaaa'), 'only the open bill');
  assert.equal(next.find((t) => t.id === '1')!.bill!.paid, 1);
  assert.deepEqual(next.find((t) => t.id === '1')!.bill!.names, ['יוני']);
  assert.equal(next.length, 4, 'the trip saved meanwhile is kept');
  assert.equal(JSON.parse(store.tripHistory)[0].bill.paid, 1, 'stored');

  // nothing open: no request; unreadable storage: null, so callers keep what they show
  store.tripHistory = JSON.stringify([trip('3')]);
  await refreshBills(io, NOW);
  assert.equal(asked.length, 1);
  assert.equal(await refreshBills({ ...io, get: async () => '{broken' }, NOW), null);
  console.log('bill.check: ok');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
