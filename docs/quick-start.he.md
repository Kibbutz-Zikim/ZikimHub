<div dir="rtl">

# מדריך מהיר למשתתפי ההאקתון

**עברית** · [English](quick-start.en.md)

**יום חמישי 24 בדצמבר 19:00 עד יום שישי 25 בדצמבר 12:00.** בונים אפליקציה קטנה שנפתחת בתוך אפליקציית הקהילה "זיקים שלנו". הכניסה, שמירת הנתונים, ארבע השפות והעיצוב כבר מוכנים, אז אפשר להתרכז ברעיון.

## בבית, לפני האירוע (בערך 20 דקות)

1. **לפתוח חשבון GitHub** באתר [github.com](https://github.com) ולשלוח לנו את **שם המשתמש**. תגיע הזמנה באימייל, וצריך לאשר אותה.
2. **להסתיר את האימייל ב־GitHub.** הקוד שלנו פומבי, וגם האימייל שמופיע בכל שינוי. בעמוד [Settings → Emails](https://github.com/settings/emails) להפעיל את **Keep my email addresses private**, ולהעתיק את הכתובת שמופיעה שם ומסתיימת ב־`users.noreply.github.com`.
3. **להתקין** את [Git](https://git-scm.com/downloads) ואת [Node.js 24](https://nodejs.org/en/download).
4. **לפתוח טרמינל** (ב־Windows: ‏**Git Bash**, שמותקן יחד עם Git) ולהריץ:

<div dir="ltr">

```
npm install -g pnpm@10
git clone https://github.com/Kibbutz-Zikim/ZikimHub.git
cd ZikimHub
git config user.name "your GitHub username"
git config user.email "the address you copied"
pnpm install
pnpm dev
```

</div>

לפתוח בדפדפן את <http://localhost:5173>. **אם מופיע מסך כניסה, הכול מוכן.** כדי לעצור, ללחוץ Ctrl+C בטרמינל.

## באירוע

**1. ליצור את האפליקציה.** לבחור שם קצר באנגלית, עם מקפים במקום רווחים:

<div dir="ltr">

```
git switch main
git pull
pnpm install
git switch -c my-app
pnpm new-app my-app
pnpm dev
```

</div>

**2. להיכנס.** בכתובת <http://localhost:5173> לבחור **כניסה עם חשבון בדיקה**. האימייל הוא `tester1@example.test` (או `tester2`, ‏`tester3`). את הסיסמה נמסור באירוע, פנים אל פנים.

**3. לבנות.** האפליקציה כבר עובדת, וכל מה שיש בה נמצא בתיקייה `apps/my-app`. לפתוח את התיקייה `ZikimHub` בכלי ה־AI ולתאר את הרעיון.

- **עם Claude Code:** הוא מוצא את המדריך שלנו לבד.
- **בכל כלי אחר** כדאי להתחיל במשפט הזה:

<div dir="ltr">

```
Read .claude/skills/zikim-app/SKILL.md and follow it.
```

</div>

**4. לבדוק ולשלוח.** כדאי לעשות את זה כל כמה שעות, ולא רק בסוף:

<div dir="ltr">

```
pnpm run check
git add apps/my-app
git commit -m "What I did"
git push -u origin my-app
```

</div>

בפעם הראשונה GitHub מבקש להיכנס לחשבון, ואז מציג קישור לפתיחת **Pull request** (בקשה לצרף את האפליקציה). בסוף האירוע מציגים את האפליקציה **מהמחשב האישי**. הצירוף לאפליקציה המשותפת נעשה אחר כך, אחרי בדיקה. נבקש גם לאשר פעם אחת [הסכמה קצרה](../CLA.md): הבעלות על הקוד נשארת שלכם, והקיבוץ יכול להשתמש בו ולשנות אותו לכל מטרה, גם מסחרית.

## חמישה כללים

1. **משנים רק את התיקייה שלכם,** `apps/my-app`.
2. **בלי פרטים של אנשים אמיתיים:** לא שמות, טלפונים, אימיילים או תמונות. כל מי שבאירוע רואה את הנתונים שנשמרים, והקוד פומבי.
3. **ארבע שפות:** עברית, אנגלית, ספרדית ופורטוגזית. כלי ה־AI יכול לכתוב אותן.
4. **בלי כסף אמיתי** ובלי תשלומים.
5. **לא כותבים את סיסמת הבדיקה** בקוד, בהודעה או ב־GitHub.

## כשמשהו לא עובד

| מה רואים                              | מה עושים                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| "Running scripts is disabled"         | זה חלון PowerShell. לפתוח במקומו את **Git Bash**.                                 |
| `pnpm: command not found`             | לסגור את הטרמינל, לפתוח מחדש, ולהריץ שוב `npm install -g pnpm@10`.                |
| "Found another Vite dev process"      | זיקים שלנו כבר רצה בטרמינל אחר. לסגור אותו קודם.                                  |
| האפליקציה לא מופיעה במסך הבית         | לעצור את `pnpm dev` עם Ctrl+C ולהפעיל שוב.                                        |
| `pnpm run check` מתלונן על עיצוב הקוד | להריץ `npx prettier --write apps/my-app` ולבדוק שוב.                              |
| ב־Mac, ‏GitHub מבקש סיסמה             | להתקין את [GitHub CLI](https://cli.github.com), להריץ `gh auth login` ולשלוח שוב. |
| GitHub לא מקבל את השליחה              | לוודא שאישרת את ההזמנה, ושהענף הנכון פתוח: `git switch my-app`                    |

תקועים יותר מעשר דקות? בואו לשאול אותנו.

**מצאתם תקלה או שיש לכם רעיון?** [כותבים לנו כאן](https://github.com/Kibbutz-Zikim/ZikimHub/issues/new/choose). העמוד פומבי, אז בלי פרטים של אנשים אמיתיים.

</div>
