// Which reminder goes out when. Pure, so it runs under node (reminderPlan.check.ts).
export type Reminder = { at: Date; body: string; url: '/calculator' | '/history' | '/vehicles' };
/** a car's license expiry (YYYY-MM-DD) and the name the user gave it */
export type License = { name: string; until: string };
/** a shared trip bill some passengers have not marked as paid */
export type OpenBill = { to: string; sharedAt: number };
/** the latest saved trip that has a destination, so the weekend reminder can name it */
export type LastTrip = { to: string; cost: number };

const WEEKEND = 'יוצאים לסופ״ש? בדקו כמה יעלה הדלק';
const SPLIT = 'נוסעים כמה חברים? בדקו כמה כל אחד משלם';
const PRICE = 'מחיר הדלק מתעדכן בחצות. בדקו כמה זה ישפיע עליכם';
const TRIP = 'מתכננים טיול? בדקו כמה יעלה הדלק';
const MONTH = 'כמה הוצאתם על דלק החודש? בדקו בהיסטוריה';

// shortcut: holiday send days (a few days before each holiday) are hard-coded; add the next year's before Oct 2027.
const HOLIDAYS = ['2026-12-02', '2027-04-16', '2027-06-06', '2027-10-11']; // חנוכה, פסח, שבועות, סוכות

const WEEK = 7 * 86_400_000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (d: Date, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);

const GAP = 6 * 86_400_000; // Thu 13:00 to the next week's Fri 09:00 and back are both just over 6 days

/** The reminders for the next `days` days. License and unpaid-bill reminders always go out; the rest are at most one a
 * week (holiday, then price change, then monthly spend, then the weekly one), never within two days of a must-send.
 * 28 days: the schedule is redone on every launch, so a user who stops opening the app stops hearing from it.
 * License reminders are planned however far off: they are few and they matter. */
export function planReminders(now: Date, days = 28, licenses: License[] = [], bills: OpenBill[] = [], last?: LastTrip): Reminder[] {
  // a real place and price from the user's own history beats a generic line
  const weekend = last?.to ? `יוצאים לסופ״ש? בפעם הקודמת ל${last.to} יצא ${Math.round(last.cost)} ש״ח. בדקו כמה יעלה הפעם` : WEEKEND;
  // a shared bill not everyone marked as paid: one nudge to the driver the next evening
  const nudges: Reminder[] = bills.map(({ to, sharedAt }) => {
    const d = new Date(sharedAt);
    return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 19), body: `עוד לא כולם שילמו על הנסיעה${to ? ` ל${to}` : ''}. אפשר לשלוח להם תזכורת מההיסטוריה`, url: '/history' as const };
  });
  const must: Reminder[] = [...nudges, ...licenses.flatMap(({ name, until }) => {
    const [y, m, d] = until.split('-').map(Number);
    const date = `${d}.${m}`;
    return [
      { at: new Date(y, m - 1, d - 30, 10), body: `רישיון הרכב של ${name} בתוקף עד ${date}. זה הזמן לקבוע טסט`, url: '/vehicles' as const },
      { at: new Date(y, m - 1, d - 7, 10), body: `נשאר שבוע: רישיון הרכב של ${name} בתוקף עד ${date}. כבר עשית טסט?`, url: '/vehicles' as const },
    ];
  })];
  const holiday: Reminder[] = [], price: Reminder[] = [], month: Reminder[] = [], weekly: Reminder[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const lastOfMonth = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getDate() === 1;
    if (lastOfMonth) price.push({ at: at(d, 19), body: PRICE, url: '/calculator' });
    if (d.getDate() === 25) month.push({ at: at(d, 20), body: MONTH, url: '/history' });
    if (HOLIDAYS.includes(iso(d))) holiday.push({ at: at(d, 18), body: TRIP, url: '/calculator' });
    // Thursday and the Friday after it share a UTC epoch week (epochs start on a Thursday), so weeks alternate the two
    const odd = Math.floor(at(d, 12).getTime() / WEEK) % 2 === 1;
    if (d.getDay() === 4 && !odd) weekly.push({ at: at(d, 13), body: weekend, url: '/calculator' });
    if (d.getDay() === 5 && odd) weekly.push({ at: at(d, 9), body: SPLIT, url: '/calculator' });
  }
  const future = (r: Reminder) => r.at > now;
  const kept: Reminder[] = [];
  for (const r of [...holiday, ...price, ...month, ...weekly].filter(future))
    if (!must.some((x) => Math.abs(+x.at - +r.at) < 2 * 86_400_000) && !kept.some((x) => Math.abs(+x.at - +r.at) < GAP)) kept.push(r);
  return [...must.filter(future), ...kept].sort((a, b) => +a.at - +b.at);
}
