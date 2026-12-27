# CheckFuel

**כמה תעלה הנסיעה?** אפליקציה ישראלית חינמית שמחשבת כמה תעלה נסיעה ברכב, כולל דלק או חשמל וכביש 6, ומחלקת את הסכום בין הנוסעים.

[App Store](https://apps.apple.com/il/app/checkfuel-fuel-calculator/id6777985598) · [Google Play](https://play.google.com/store/apps/details?id=com.checkfuel.app) · [אתר](https://checkfuel-seven.vercel.app)

*English below.*

## מה האפליקציה עושה

- **עלות נסיעה לפי יעד.** בוחרים יעד ומקבלים מרחק, זמן ומחיר, עם עד 3 מסלולים להשוואה. אפשר גם להקליד מרחק ידנית.
- **כביש 6.** האגרה מחושבת לפי המקטעים שהמסלול עובר בהם ונכנסת למחיר.
- **הוספת רכב לפי מספר רישוי.** פרטי הרכב מגיעים ממאגר משרד התחבורה. אפשר גם להזין רכב ידנית.
- **בנזין, סולר וחשמל.**
- **חלוקה בין נוסעים.** שולחים לחברים קישור לדף תשלום בביט או בפייבוקס.
- **התאמה לנסיעה.** סגנון נהיגה, מזגן ותוספת לק״מ עבור ביטוח או בלאי.
- **היסטוריה** וסיכום הוצאות חודשי.

## מאיפה הנתונים

| נתון | מקור |
| --- | --- |
| פרטי הרכב | משרד התחבורה, דרך data.gov.il |
| צריכת דלק | נתוני WLTP רשמיים מ-data.gov.il עם תיקון לנהיגה אמיתית. כשאין נתון רשמי, הערכה לפי סוג הרכב, המשקל והמנוע |
| מחיר בנזין 95 | מחושב מנתוני משרד האנרגיה, לפי המחיר המרבי בשירות עצמי |
| מחיר סולר | הערכה, כי המחיר בתחנות לא מפוקח |
| מחיר חשמל | התעריף הביתי, לפי הלשכה המרכזית לסטטיסטיקה |
| מסלול ומרחק | Google Routes |
| כביש 6 | מחירון כביש 6 למנוי וידאו. מיקום הכביש: © OpenStreetMap contributors, ODbL |

## מה חשוב לדעת

- התוצאה היא **הערכה**. הצריכה בפועל תלויה ברכב, בעומס ובנהיגה. מי שיודע את הצריכה האמיתית של הרכב יכול להזין אותה ידנית.
- כביש 6 מצפון לעין תות ומנהרות הכרמל מצוינים בתוצאה, אבל המחיר שלהם לא נכלל.
- זו לא אפליקציה לרישום תדלוקים וטיפולים.
- הרכבים וההיסטוריה נשמרים במכשיר. אין חשבון משתמש ואין סנכרון לענן.
- האפליקציה חינמית וממומנת בפרסומות של Google AdMob.
- [מדיניות הפרטיות](https://sites.google.com/view/checkfuelpolicy/home)

---

## English

CheckFuel is a free Hebrew-language app for drivers in Israel. It estimates what a car trip will cost, including fuel or electricity and the Road 6 toll, and splits the total between passengers.

- Trip cost by destination, with up to 3 routes to compare, or by a distance you type
- Cars added by Israeli licence plate, from the Ministry of Transport registry on data.gov.il, or by hand
- Consumption from official WLTP data, corrected for real driving; an estimate from the car's type, weight and engine when there is no official figure
- Gasoline, diesel and electric cars, with Israeli fuel and electricity prices
- A split link that passengers can pay with Bit or PayBox
- Trip history and a monthly summary, stored on the device

Results are estimates. Road 6 north of Ein Tut and the Carmel Tunnels are named in the result but not priced. There is no cloud sync, and the app is supported by ads.

## Development

React Native and Expo (SDK 54), TypeScript, Expo Router.

```bash
npm install
npm start
```

Ads need a native build (`npm run android` or `npm run ios`), not Expo Go.
