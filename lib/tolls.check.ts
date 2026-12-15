// Self-check for the road 6 toll estimate.
// Run: npx ts-node --transpile-only -O "{\"module\":\"commonjs\",\"moduleResolution\":\"node\",\"customConditions\":null}" lib/tolls.check.ts
import assert from 'node:assert/strict';
import { OTHER_TOLLS, road6Price, road6Toll, ROAD6, SECTIONS, unpricedTolls } from './tolls';

// Google's polyline encoding, so the test builds its own inputs (same helper as routeShape.check.ts)
function encode(points: [number, number][]) {
  let out = '', pLat = 0, pLng = 0;
  const num = (v: number) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    while (n >= 0x20) {
      out += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
      n >>= 5;
    }
    out += String.fromCharCode(n + 63);
  };
  for (const [lat, lng] of points) {
    const a = Math.round(lat * 1e5), b = Math.round(lng * 1e5);
    num(a - pLat);
    num(b - pLng);
    pLat = a;
    pLng = b;
  }
  return out;
}

const along = (from: number, to: number) => encode(SECTIONS.slice(from, to + 1).flat());
const sections = (on: number[]) => SECTIONS.map((_, i) => on.includes(i));

// the price list: up to 3 central sections, 4, 5 and more, section 18 on top or alone
assert.equal(road6Price(sections([])), 0);
assert.equal(road6Price(sections([3])), ROAD6.upTo3);
assert.equal(road6Price(sections([3, 4, 5])), ROAD6.upTo3);
assert.equal(road6Price(sections([3, 4, 5, 6])), ROAD6.four);
assert.equal(road6Price(sections([0, 1, 2, 3, 4, 5, 6, 7, 8])), ROAD6.fivePlus);
assert.equal(road6Price(sections([9])), ROAD6.s18Only);
assert.equal(road6Price(sections([7, 8, 9])), ROAD6.upTo3 + ROAD6.s18Add);

// a route drawn along road 6
assert.equal(road6Toll(along(3, 5)), ROAD6.upTo3); // Nahshonim to Eyal
assert.equal(road6Toll(along(0, 9)), ROAD6.fivePlus + ROAD6.s18Add); // Sorek to Ein Tut
assert.equal(road6Toll(along(9, 9)), ROAD6.s18Only); // Iron to Ein Tut
// 30 m off the road (the other carriageway) still counts
assert.equal(road6Toll(encode(SECTIONS.slice(3, 6).flat().map(([a, b]) => [a + 0.00027, b] as [number, number]))), ROAD6.upTo3);

// a road crossing road 6 east to west, and a road running 200 m beside it, cost nothing
assert.equal(road6Toll(encode([[32.17, 34.80], [32.17, 35.10]])), 0);
assert.equal(road6Toll(encode(SECTIONS.slice(3, 6).flat().map(([a, b]) => [a, b + 0.0021] as [number, number]))), 0);
// south of Sorek is free; no polyline or a broken one prices nothing
assert.equal(road6Toll(encode([[31.30, 34.89], [31.60, 34.81], [31.78, 34.83]])), 0);
assert.equal(road6Toll(''), 0);
assert.equal(road6Toll('!!!'), 0);

// toll roads the price leaves out are named once, also when only one of their stretches is driven
const [west, east, yokneam] = OTHER_TOLLS.map((t) => t.probes);
assert.deepEqual(unpricedTolls(encode([...west, ...east])), ['מנהרות הכרמל']);
assert.deepEqual(unpricedTolls(encode(east)), ['מנהרות הכרמל']);
assert.deepEqual(unpricedTolls(encode([...yokneam, ...west])), ['מנהרות הכרמל', 'כביש 6 צפון']);
// a street crossing above the tunnel, the priced part of road 6, and no route: nothing to say
assert.deepEqual(unpricedTolls(encode([[32.80, 34.9870], [32.78, 34.9870]])), []);
assert.deepEqual(unpricedTolls(along(0, 9)), []);
assert.deepEqual(unpricedTolls(''), []);

console.log('tolls.check: ok');
