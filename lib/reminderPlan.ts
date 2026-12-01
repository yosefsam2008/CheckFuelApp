// Which reminder goes out when. Pure, so it runs under node (reminderPlan.check.ts).
export type Reminder = { at: Date; body: string; url: '/calculator' | '/history' | '/vehicles' };
/** a car's license expiry (YYYY-MM-DD) and the name the user gave it */
export type License = { name: string; until: string };
/** a shared trip bill some passengers have not marked as paid */
export type OpenBill = { to: string; sharedAt: number };
/** the latest saved trip that has a destination, so the weekend reminder can name it */
export type LastTrip = { to: string; cost: number };

const WEEKEND = 'יוצאים לסופ״ש? בדוק כמה יעלה הדלק';
const SPLIT = 'נוסעים כמה? בדוק כמה כל אחד שם';
const PRICE = 'מחיר הדלק מתעדכן בחצות. בדוק כמה זה ישפיע עליך';
const TRIP = 'מתכננים טיול? בדוק כמה יעלה הדלק';
const MONTH = 'כמה הוצאת על דלק החודש? בדוק בהיסטוריה';

// shortcut: holiday send days (a few days before each holiday) are hard-coded; add the next year's before Oct 2027.
const HOLIDAYS = ['2026-12-02', '2027-04-16', '2027-06-06', '2027-10-11']; // חנוכה, פסח, שבועות, סוכות

const WEEK = 7 * 86_400_000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (d: Date, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);

/** The reminders for the next `days` days, at most one a week besides the dated ones.
 * License reminders (a month and a week before expiry) are planned however far off: they are few and they matter. */
export function planReminders(now: Date, days = 60, licenses: License[] = [], bills: OpenBill[] = [], last?: LastTrip): Reminder[] {
  // a real place and price from the user's own history beats a generic line
  const weekend = last?.to ? `יוצאים לסופ״ש? בפעם הקודמת ל${last.to} יצא ${Math.round(last.cost)} ש״ח. בדוק כמה יעלה הפעם` : WEEKEND;
  // a shared bill not everyone marked as paid: one nudge to the driver the next evening
  const nudges: Reminder[] = bills.map(({ to, sharedAt }) => {
    const d = new Date(sharedAt);
    return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 19), body: `עוד לא כולם שילמו על הנסיעה${to ? ` ל${to}` : ''}. אפשר לשלוח להם תזכורת מההיסטוריה`, url: '/history' as const };
  });
  const dated: Reminder[] = [...nudges, ...licenses.flatMap(({ name, until }) => {
    const [y, m, d] = until.split('-').map(Number);
    const date = `${d}.${m}`;
    return [
      { at: new Date(y, m - 1, d - 30, 10), body: `רישיון הרכב של ${name} בתוקף עד ${date}. זה הזמן לקבוע טסט`, url: '/vehicles' as const },
      { at: new Date(y, m - 1, d - 7, 10), body: `נשאר שבוע: רישיון הרכב של ${name} בתוקף עד ${date}. כבר עשית טסט?`, url: '/vehicles' as const },
    ];
  })];
  const weekly: Reminder[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const lastOfMonth = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getDate() === 1;
    if (lastOfMonth) dated.push({ at: at(d, 19), body: PRICE, url: '/calculator' });
    if (d.getDate() === 25) dated.push({ at: at(d, 20), body: MONTH, url: '/history' });
    if (HOLIDAYS.includes(iso(d))) dated.push({ at: at(d, 18), body: TRIP, url: '/calculator' });
    // Thursday and the Friday after it share a UTC epoch week (epochs start on a Thursday), so weeks alternate the two
    const odd = Math.floor(at(d, 12).getTime() / WEEK) % 2 === 1;
    if (d.getDay() === 4 && !odd) weekly.push({ at: at(d, 13), body: weekend, url: '/calculator' });
    if (d.getDay() === 5 && odd) weekly.push({ at: at(d, 9), body: SPLIT, url: '/calculator' });
  }
  // a weekly one within two days of a dated one would be too much
  const near = (r: Reminder) => dated.some((x) => Math.abs(x.at.getTime() - r.at.getTime()) < 2 * 86_400_000);
  return [...dated, ...weekly.filter((r) => !near(r))].filter((r) => r.at > now).sort((a, b) => +a.at - +b.at);
}
