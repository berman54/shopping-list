# רשימת קניות משפחתית — GitHub Pages + Firebase

רשימת קניות משותפת בעברית: הילדים מוסיפים מוצרים מהטלפון, כולם רואים את אותה רשימה בזמן אמת.
האתר עצמו מתארח בחינם ב-GitHub Pages, והנתונים נשמרים ב-Firebase (תוכנית Spark החינמית).

## הקמה חד-פעמית

### 1. Firebase
1. נכנסים ל-https://console.firebase.google.com ויוצרים פרויקט חדש (למשל `family-shopping`), בלי Google Analytics.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable** ושומרים.
3. **Build → Firestore Database → Create database** → Production mode → אזור קרוב (למשל `eur3`).
4. בלשונית **Rules** של Firestore מדביקים את תוכן `firestore.rules` (עם המיילים של בני המשפחה) ולוחצים **Publish**.
5. **Project settings (גלגל שיניים) → Your apps → Web (`</>`)** → רושמים אפליקציה בשם `shopping-list`.
   מעתיקים את ערכי `firebaseConfig` לתוך `config.js`.
6. **Authentication → Settings → Authorized domains → Add domain** ומוסיפים את הדומיין של GitHub Pages:
   `<username>.github.io`

### 2. מי מורשה
מוסיפים את מיילי ה-Google של הילדים בשני מקומות (חייבים להיות זהים):
- `config.js` → `allowedEmails`
- `firestore.rules` → רשימת המיילים בפונקציה `family()`

אחרי שינוי ב-`firestore.rules` חובה לפרסם מחדש בלשונית Rules ב-Firebase Console.

### 3. GitHub Pages
1. יוצרים מאגר חדש ב-GitHub (למשל `shopping-list`), ציבורי.
2. מעלים את כל קבצי התיקייה הזו למאגר.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch → main / (root)** ושומרים.
4. אחרי דקה-שתיים האתר חי בכתובת `https://<username>.github.io/shopping-list/`.

שולחים לילדים את הקישור; כל אחד מתחבר עם חשבון ה-Google שלו ומוסיף את הדף למסך הבית.

## הערות
- בלי הגדרת Firebase (`REPLACE_ME` ב-`config.js`) האתר רץ במצב הדגמה מקומי על המכשיר בלבד.
- `seed-data.js` מכיל עותק מדויק של רשימת ה-Claude כפי שנקראה ב-18.12.2026 (22 פריטים, מחירים, קבלה); בכניסה הראשונה הוא מיובא אוטומטית ל-Firebase.
- מפתח ה-`apiKey` ב-`config.js` אינו סוד; ההגנה היא ההתחברות + כללי Firestore.
