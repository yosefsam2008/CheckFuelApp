# מדיניות הפרטיות: מה להדביק ב־Google Sites לפני 1.8.0

הדף: https://sites.google.com/view/checkfuelpolicy/home

1. בפסקה על קטינים (בעברית וגם באנגלית): **18 → 17**. באנגלית: "aged 17 and over".
2. התאריך "עודכן לאחרונה": יום ההדבקה. באנגלית "Last updated".
3. להחליף את הפסקאות שלמטה. אם הנוסח בדף שונה קצת, להחליף את המשפט שאומר את אותו דבר.

הנוסח המלא והמעודכן נמצא גם ב־[privacy-policy.html](../legal/privacy-policy.html).

## עברית

### סעיף 2, הפסקה הראשונה

**במקום:**

> ואין לנו מאגר של משתמשים או של המידע שאתם מזינים. שתי פעולות עוברות דרך שרת קטן שאנחנו מפעילים: חישוב מרחק הנסיעה (סעיף 3) והורדת מחירי הדלק (סעיף 4).

**לכתוב:**

> ואין לנו מאגר של משתמשים. ארבע פעולות עוברות דרך שרת קטן שאנחנו מפעילים: חיפוש יעד וחישוב מרחק הנסיעה (סעיף 3), הורדת מחירי הדלק (סעיף 4), ודף התשלום שנוצר כששולחים לחברים חלוקה (בהמשך הסעיף הזה).

### סעיף 2, מידע שאתם מזינים

**במקום:**

> החריג היחיד: כשאתם מחפשים רכב לפי מספר רישוי, המספר נשלח למאגר כלי הרכב של משרד התחבורה ב־data.gov.il, כדי לקבל את פרטי הרכב.

**לכתוב:**

> יש שני חריגים: כשאתם מחפשים רכב לפי מספר רישוי, המספר נשלח למאגר כלי הרכב של משרד התחבורה ב־data.gov.il, כדי לקבל את פרטי הרכב. וכשאתם שולחים לחברים חלוקה, נוצר דף תשלום, כמו שמוסבר כאן.
>
> **דפי תשלום**
>
> כששולחים לחברים חלוקה של נסיעה, השרת שלנו יוצר דף תשלום ושומר בו את שמות המקומות, המרחק, הסכומים ומספר הנוסעים. כל מי שיש לו את הקישור יכול לפתוח את הדף. כשנוסע מסמן ״שילמתי״, נשמר מזהה אקראי מהדפדפן שלו, כדי שלא ייספר פעמיים, וגם השם שהקליד, אם הקליד. השם מוצג לכל מי שפותח את הדף ולנהג. הדף וכל מה שנשמר בו נמחקים אחרי 30 יום. הכסף עובר בביט או בפייבוקס, לא דרכנו, ואיננו רואים את פרטי התשלום.

### סעיף 3, הפסקה על השרת

**במקום:**

> כדי לא לשלוח שוב את אותה בקשה, השרת שומר את התוצאה בזיכרון זמני, לפי מיקום שמעוגל לכ־100 מטר וטקסט היעד. הזיכרון הזה לא נכתב למסד נתונים, ונמחק כשהשרת מופעל מחדש.

**לכתוב:**

> כשמקלידים יעד, הטקסט נשלח באותה דרך ל־Google Places API, כדי להציע מקומות. כדי לא לשלוח שוב את אותה בקשה, השרת שומר את המסלול ליממה, לפי מיקום שמעוגל לכ־100 מטר והיעד, ואת הצעות החיפוש עד 7 ימים, לפי הטקסט שהוקלד ואזור של כ־10 ק״מ. בשתי השמירות אין שם, מספר רכב או מזהה מכשיר.

### סעיף 7, הפסקה השנייה

**במקום:**

> לשרת שלנו אין מסד נתונים.

**לכתוב:**

> השרת שלנו שומר את דפי התשלום ל־30 יום, את הצעות החיפוש עד 7 ימים ואת המסלולים ליממה, והם נמחקים מעצמם.

## English

### Section 2, first paragraph

**Replace:**

> and we keep no database of users or of the data you enter. Two features pass through a small server we operate: driving-distance calculation (Section 3) and fuel-price downloads (Section 4).

**With:**

> and we keep no database of users. Four features pass through a small server we operate: destination search and driving-distance calculation (Section 3), fuel-price downloads (Section 4), and the payment page created when you send a split to friends (later in this section).

### Section 2, Information you enter

**Replace:**

> The one exception: when you look up a vehicle by plate number, the plate number is sent to the Israeli Ministry of Transport vehicle registry on data.gov.il to retrieve the vehicle details.

**With:**

> There are two exceptions: when you look up a vehicle by plate number, the plate number is sent to the Israeli Ministry of Transport vehicle registry on data.gov.il to retrieve the vehicle details; and when you send a split to friends, a payment page is created, as explained here.
>
> **Payment pages**
>
> When you send a trip split to friends, our server creates a payment page and stores the place names, the distance, the amounts and the number of passengers. Anyone who has the link can open the page. When a passenger taps “I paid”, we store a random identifier from their browser, so they are not counted twice, and the name they typed, if any. The name is shown to anyone who opens the page and to the driver. The page and everything stored with it are deleted after 30 days. The money moves in Bit or PayBox, not through us, and we do not see payment details.

### Section 3, the paragraph about the server

**Replace:**

> To avoid repeating identical requests, the server keeps the result in temporary memory, keyed by your location rounded to about 100 meters and the destination text. This memory is not written to any database and is cleared when the server restarts.

**With:**

> When you type a destination, the text is sent the same way to the Google Places API to suggest places. To avoid repeating identical requests, the server keeps the route for one day, keyed by your location rounded to about 100 meters and the destination, and keeps search suggestions for up to 7 days, keyed by the typed text and an area of about 10 km. Neither contains a name, a plate number or a device identifier.

### Section 7, second paragraph

**Replace:**

> Our server has no database.

**With:**

> Our server keeps payment pages for 30 days, search suggestions for up to 7 days and routes for one day; they are then deleted automatically.
