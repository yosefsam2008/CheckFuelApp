// Run: npx ts-node --compiler-options {\"module\":\"commonjs\"} lib/reminderPlan.check.ts
import assert from 'node:assert';
import { planReminders } from './reminderPlan';

const now = new Date(2026, 10, 30, 12); // Mon 30 Nov 2026, noon
const plan = planReminders(now);
const day = (r: { at: Date }) => `${r.at.getMonth() + 1}/${r.at.getDate()} ${r.at.getHours()}h`;
console.log(plan.map((r) => `${day(r)}  ${r.body}`).join('\n'));

assert.ok(plan.every((r) => r.at > now), 'nothing in the past');
assert.ok(plan.length < 64, 'iOS keeps at most 64 pending');
assert.ok(plan.some((r) => day(r) === '11/30 19h'), 'price change tonight (last of month)');
assert.ok(plan.some((r) => day(r) === '12/2 18h'), 'Hanukkah trip');
assert.ok(plan.some((r) => day(r) === '12/25 20h' && r.url === '/history'), 'monthly spend');
// weekly ones never closer than two days to each other or to a dated one
for (let i = 1; i < plan.length; i++) assert.ok(+plan[i].at - +plan[i - 1].at >= 86_400_000, `too close: ${day(plan[i - 1])} / ${day(plan[i])}`);
const weekly = plan.filter((r) => [4, 5].includes(r.at.getDay()) && [9, 13].includes(r.at.getHours()));
for (let i = 1; i < weekly.length; i++) assert.ok(+weekly[i].at - +weekly[i - 1].at > 5 * 86_400_000, 'at most one weekly a week');
console.log('ok');

// license reminders: a month and a week before, at 10:00, to the vehicles tab; past ones dropped; never near a weekly one
const withCar = planReminders(now, 60, [{ name: 'Honda', until: '2027-10-26' }, { name: 'Old', until: '2026-12-03' }]);
const lic = withCar.filter((r) => r.url === '/vehicles');
assert.deepEqual(lic.map(day), ['9/26 10h', '10/19 10h'], 'a month and a week before; the expired-soon car only had past ones');
assert.ok(lic[0].body.includes('Honda') && lic[0].body.includes('26.10'));
for (const r of lic) assert.ok(!withCar.some((x) => x !== r && x.url === '/calculator' && Math.abs(+x.at - +r.at) < 2 * 86_400_000 && [9, 13].includes(x.at.getHours())), 'no weekly next to it');
console.log('licenses ok');

// an unpaid bill: one nudge the evening after it was shared, to the history tab; an old one only if still ahead
const shared = new Date(2026, 10, 30, 9).getTime();
const withBill = planReminders(now, 60, [], [{ to: 'אילת', sharedAt: shared }, { to: '', sharedAt: shared - 3 * 86_400_000 }]);
const nudges = withBill.filter((r) => r.body.startsWith('עוד לא כולם שילמו'));
assert.deepEqual(nudges.map(day), ['12/1 19h'], 'next evening; the bill from three days ago is past');
assert.ok(nudges[0].body.includes('לאילת') && nudges[0].url === '/history');
console.log('bills ok');

// the weekend reminder names the last destination and its cost; without one it stays generic
const named = planReminders(now, 60, [], [], { to: 'אילת', cost: 404.6 }).filter((r) => r.at.getDay() === 4 && r.at.getHours() === 13);
assert.ok(named.length && named.every((r) => r.body.includes('לאילת') && r.body.includes('405 ש״ח')), 'personal weekend line');
assert.ok(planReminders(now).filter((r) => r.at.getDay() === 4 && r.at.getHours() === 13).every((r) => r.body.startsWith('יוצאים לסופ״ש? בדוק')), 'generic without a trip');
console.log('last trip ok');
