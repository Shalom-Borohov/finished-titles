import { COMMON_COPY } from '../../copy/common'

const DATE_TIME_FORMAT = new Intl.DateTimeFormat('he-IL', { dateStyle: 'short', timeStyle: 'short' })

export const SETTINGS_COPY = {
  backup: 'גיבוי',
  lastBackup: (time: number) => `גיבוי אחרון: ${DATE_TIME_FORMAT.format(time)}`,
  storageNote: 'הרשימה שמורה רק בטלפון הזה. כדאי לייצא גיבוי מדי פעם.',
  backupRestored: 'הגיבוי שוחזר',
  tmdbFill: 'השלמה מ-TMDB',
  fillFromTmdb: 'השלמת ז׳אנרים ואורכים',
  tmdbFillWaiting: (count: number) =>
    count === 1
      ? 'לכותר אחד מ-TMDB חסרים ז׳אנרים או אורך, ולכן הסינון לפי ז׳אנר והשעות בסטטיסטיקה לא כוללים אותו.'
      : `ל-${count} כותרים מ-TMDB חסרים ז׳אנרים או אורך, ולכן הסינון לפי ז׳אנר והשעות בסטטיסטיקה לא כוללים אותם.`,
  filling: (done: number, total: number) => `משלים… ${done} מתוך ${total}`,
  tmdbFillProgress: 'התקדמות ההשלמה מ-TMDB',
  tmdbFilled: (filled: number, failed: number) => {
    const filledLine = filled === 1 ? 'הושלם כותר אחד.' : `הושלמו ${filled} כותרים.`

    if (failed === 0) {
      return filledLine
    }

    const failedLine = `${failed === 1 ? 'כותר אחד לא הצליח' : `${failed} לא הצליחו`}, ואפשר לנסות שוב.`

    return filled === 0 ? failedLine : `${filledLine} ${failedLine}`
  },
  retryTmdbFill: (count: number) => (count === 1 ? 'ניסיון חוזר לכותר אחד' : `ניסיון חוזר ל-${count} כותרים`),
  feedback: 'משוב',
  reportBugOrIdea: 'דיווח על באג / הצעה',
  report: 'דיווח',
  bug: 'באג',
  idea: 'הצעה',
  description: 'תיאור',
  bugPlaceholder: 'מה קרה, ומה ציפית שיקרה?',
  ideaPlaceholder: 'מה היה עוזר לך?',
  feedbackFooter: 'הדיווח נפתח ב-GitHub, עם סוג הדפדפן והגרסה. רשימת הכותרים לא נשלחת.',
  openInGitHub: 'פתיחה ב-GitHub',
  feedbackOpened: 'אם GitHub לא נפתח, אפשר ללחוץ שוב או להעתיק את הטקסט.',
  feedbackTooLong: 'הדיווח ארוך מדי לקישור. ב-GitHub תופיע רק ההתחלה, ואת השאר אפשר להעתיק מכאן ולהדביק שם.',
  issueCutMarker: '… (הדיווח נחתך כאן)',
  issueBody: (text: string, userAgent: string, version: string, builtAt: string) =>
    `${text}\n\n### מכשיר\n${userAgent}\nגרסה: ${version} (${builtAt})`,
  dataSources: 'מקורות',
  tmdbLogoAlt: 'TMDB',
  tmdbNotice: 'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
  version: (version: string, builtAt: string) =>
    [`גרסה ${version}`, `עודכנה ${DATE_TIME_FORMAT.format(new Date(builtAt))}`].join(COMMON_COPY.separator),
} as const
