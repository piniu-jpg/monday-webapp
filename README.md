# מערכת חיפוש לקוחות - Monday.com

Web app לחיפוש ועריכת נתוני לקוחות ב-Monday.com לפי מספר טלפון.

## מבנה הפרויקט

```
├── api/
│   ├── login.js          # POST /api/login - כניסה למערכת
│   ├── search.js         # GET  /api/search?phone=XXX - חיפוש
│   └── update.js         # POST /api/update - עדכון שדה
├── lib/
│   └── auth.js           # JWT middleware
├── public/
│   ├── index.html        # דף כניסה
│   ├── app.html          # ממשק ראשי
│   └── style.css         # עיצוב
├── .env.example          # דוגמה לקובץ הגדרות
├── package.json
└── vercel.json
```

## הוראות פריסה ל-Vercel

### שלב 1 - מציאת פרטי Monday.com

**API Token:**
1. היכנס ל-Monday.com
2. לחץ על תמונת הפרופיל > **Developers** > **My Access Tokens**
3. העתק את ה-token

**Board ID:**
- נמצא ב-URL של הלוח: `monday.com/boards/XXXXXXXX`

**Phone Column ID:**
1. ב-Monday.com, לחץ על חץ ליד שם עמודת הטלפון
2. בחר **Column Settings**
3. ה-ID מופיע בחלק התחתון או ב-URL
4. לרוב: `phone`, `phone_1`, `phone0`

---

### שלב 2 - העלאה ל-Vercel

```bash
# התקן את Vercel CLI
npm install -g vercel

# כנס לתיקיית הפרויקט
cd /path/to/project

# התחבר לVercel והעלה
vercel
```

בזמן ה-setup בחר:
- Project name: `monday-webapp` (או כל שם שתרצה)
- Directory: `.` (הנוכחי)

---

### שלב 3 - הגדרת Environment Variables ב-Vercel

ב-Vercel Dashboard:
1. לך ל-**Project Settings** > **Environment Variables**
2. הוסף את כל המשתנים:

| שם המשתנה | ערך לדוגמה |
|---|---|
| `APP_USERNAME` | `admin` |
| `APP_PASSWORD` | `SomeSecurePassword123` |
| `JWT_SECRET` | `random-32+-char-string` |
| `MONDAY_API_KEY` | `eyJhbGci...` |
| `MONDAY_BOARD_ID` | `1234567890` |
| `MONDAY_PHONE_COLUMN_ID` | `phone` |

3. לחץ **Redeploy** לאחר הוספת המשתנים

---

### שלב 4 - הרצה מקומית (לבדיקות)

```bash
# התקן dependencies
npm install

# צור קובץ .env
cp .env.example .env
# ערוך את .env עם הפרטים האמיתיים

# הרץ עם vercel dev
npx vercel dev
```

הגלש אל: `http://localhost:3000`

---

## שימוש

1. **כניסה** - הזן שם משתמש וסיסמה שהגדרת ב-`APP_USERNAME` / `APP_PASSWORD`
2. **חיפוש** - הזן מספר טלפון (בפורמט שמוכנס ב-Monday.com, לדוגמה: `0501234567`)
3. **עריכה** - לחץ על כל שדה כדי לערוך אותו
4. **שמירה** - לחץ "שמור" לאחר עריכה - הנתונים יתעדכנו ב-Monday.com

## הערות

- מושבות לעריכה: עמודות מסוג `formula`, `auto_number`, `creation_log`, `last_updated`
- הסיסמה מאובטחת - מוצפנת ב-JWT token עם תוקף של 8 שעות
- הכל תומך בעברית (RTL)
