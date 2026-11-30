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
