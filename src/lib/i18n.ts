import type { AttendanceStatus, ComponentKind, ExamType, ExceptionType, ScheduleParity } from "@/types/db";
import type { DateLocale } from "@/lib/time";

export type LanguageMode = "hybrid" | "en" | "ro";

export const LANGUAGE_STORAGE_KEY = "apocrypha-lang";

export function isLanguageMode(value: unknown): value is LanguageMode {
  return value === "hybrid" || value === "en" || value === "ro";
}

export function localeForMode(mode: LanguageMode): DateLocale {
  return mode === "en" ? "en-GB" : "ro-RO";
}

export function htmlLangForMode(mode: LanguageMode): "ro" | "en" {
  return mode === "ro" ? "ro" : "en";
}

export interface CopyBundle {
  nav: {
    today: string;
    week: string;
    attendance: string;
    exams: string;
    rooms: string;
    subjects: string;
    history: string;
    settings: string;
    quickLog: string;
    more: string;
    signOut: string;
    signedIn: string;
    switchGroup: string;
    chooseGroup: string;
    offline: string;
  };
  mobileTabs: {
    today: string;
    week: string;
    attendance: string;
    exams: string;
    more: string;
  };
  today: {
    label: string;
    agenda: string;
    classOne: string;
    classMany: string;
    examOne: string;
    examMany: string;
    openWeek: string;
    thisWeeksGrid: string;
    logged: string;
    logLabel: string;
    noteProof: string;
    nextExam: string;
    activeSemester: string;
    shorthand: string;
    shorthandBody: string;
    arcadeLegend: string;
    noSessions: string;
    noSessionsDesc: string;
    examSessionTag: string;
    weekWord: string;
    oddWeek: string;
    evenWeek: string;
    viewWeek: string;
    openExams: string;
    examMeta: string;
    countedSeparately: string;
  };
  week: {
    label: string;
    thisWeek: string;
    showCancelled: string;
    addMakeup: string;
    addSlot: string;
    todayTag: string;
    noSessions: string;
    noSessionsDay: string;
    paused: string;
    breakLabel: string;
    beforeSemester: string;
    afterSemester: string;
    weekPrefix: string;
  };
  attendance: {
    label: string;
    title: string;
    description: string;
    overallRank: string;
    fcSubjects: string;
    bestStreak: string;
    attendedRequired: string;
    remaining: string;
    slack: string;
    noMinimum: string;
    logGuestMakeup: string;
    adjust: string;
    catchUp: string;
    catchUpHint: string;
    logHistory: string;
    arcadeLegend: string;
    overdrive: string;
  };
  exams: {
    label: string;
    title: string;
    description: string;
    gradeCalculator: string;
    addExam: string;
    upcoming: string;
    past: string;
    myGrade: string;
    editExam: string;
    removeExam: string;
    roomTbd: string;
    nothingUpcoming: string;
    nextExamToday: string;
    nextExamTomorrow: string;
    nextExamInDays: (days: number) => string;
    dayOne: string;
    dayMany: string;
    dayAgo: string;
    daysAgo: string;
    today: string;
    tomorrow: string;
    inDays: (days: number) => string;
  };
  calculator: {
    eyebrow: string;
    title: string;
    projectedAvg: string;
    creditWeighted: string;
    bursaWord: string;
    on: string;
    off: string;
    target: string;
    noExams: string;
    allGraded: string;
  };
  settings: {
    label: string;
    title: string;
    description: string;
    language: string;
    languageHint: string;
    langHybrid: string;
    langHybridSub: string;
    langEn: string;
    langEnSub: string;
    langRo: string;
    langRoSub: string;
  };
  datePicker: {
    placeholder: string;
    today: string;
    clear: string;
    openCalendar: string;
    prevMonth: string;
    nextMonth: string;
    weekdaysShort: [string, string, string, string, string, string, string];
  };
  arcadeTips: {
    dayFc: string;
    combo: string;
    overdrive: string;
    overallRank: string;
    fcSubjects: string;
    bestStreak: string;
    cardStreak: string;
    cardRank: string;
  };
  examTypeLabel: Record<ExamType, string>;
  examTypeTag: Record<ExamType, string>;
  attendanceStatus: Record<AttendanceStatus, string>;
  componentKind: Record<ComponentKind, string>;
  exceptionType: Record<ExceptionType, string>;
  parity: Record<ScheduleParity, string>;
}

const HYBRID_COPY: CopyBundle = {
  nav: {
    today: "today",
    week: "week",
    attendance: "attendance",
    exams: "exams",
    rooms: "rooms",
    subjects: "subjects",
    history: "history",
    settings: "settings",
    quickLog: "quick log",
    more: "More",
    signOut: "Sign out",
    signedIn: "signed in",
    switchGroup: "switch",
    chooseGroup: "Choose ASE group",
    offline: "Offline. Shared edits are locked until the connection returns."
  },
  mobileTabs: {
    today: "Today",
    week: "Week",
    attendance: "Attendance",
    exams: "Exams",
    more: "More"
  },
  today: {
    label: "today",
    agenda: "agenda",
    classOne: "class",
    classMany: "classes",
    examOne: "exam",
    examMany: "exams",
    openWeek: "Open week",
    thisWeeksGrid: "This week's grid",
    logged: "logged",
    logLabel: "log",
    noteProof: "note / proof",
    nextExam: "next exam",
    activeSemester: "active semester",
    shorthand: "shorthand",
    shorthandBody:
      "Signed adds one to attended and counted. Missed counts in the total only. No sheet never breaks a streak, and a make-up offsets an earlier missed session.",
    arcadeLegend: "DAY FC = all classes signed · COMBO = back-to-back signed · Overdrive = above target · Rank S/A/B/C = attendance rate.",
    noSessions: "No sessions today.",
    noSessionsDesc: "The timetable is clear. Check the week to see what is coming.",
    examSessionTag: "Sesiune",
    weekWord: "week",
    oddWeek: "odd week",
    evenWeek: "even week",
    viewWeek: "View the week",
    openExams: "Open exams",
    examMeta: "scheduled exam",
    countedSeparately: "counted separately from attendance"
  },
  week: {
    label: "week",
    thisWeek: "This week",
    showCancelled: "Show cancelled",
    addMakeup: "Add make-up",
    addSlot: "Add recurring slot",
    todayTag: "today",
    noSessions: "no sessions",
    noSessionsDay: "no sessions on this day",
    paused: "regular slots paused",
    breakLabel: "break",
    beforeSemester: "Before the semester",
    afterSemester: "After the semester",
    weekPrefix: "Week"
  },
  attendance: {
    label: "attendance",
    title: "Attendance",
    description:
      "A private ledger for the whole semester: what you have, what remains, your ranks, streaks, and how many skips the calendar can still absorb.",
    overallRank: "overall rank",
    fcSubjects: "fc subjects",
    bestStreak: "best streak",
    attendedRequired: "attended / required",
    remaining: "sessions remaining",
    slack: "slack",
    noMinimum: "no minimum set",
    logGuestMakeup: "Log guest / make-up",
    adjust: "Adjust",
    catchUp: "catch-up",
    catchUpHint: "Manual catch-up adjustment; -1 is disabled at zero.",
    logHistory: "log history",
    arcadeLegend: "FC (Full Combo) = 100% attended (3+ sessions) · S ≥ 90% · A ≥ 75% · B ≥ 60% · Overdrive = past required/bonus target.",
    overdrive: "overdrive"
  },
  exams: {
    label: "exams",
    title: "Sesiune",
    description: "Every exam in one chronological line, with type, weight, passing math, and a credit-weighted projection.",
    gradeCalculator: "Grade calculator",
    addExam: "Add exam",
    upcoming: "upcoming",
    past: "past",
    myGrade: "My grade",
    editExam: "Edit exam",
    removeExam: "Remove exam",
    roomTbd: "room TBD",
    nothingUpcoming: "nothing upcoming",
    nextExamToday: "next exam today",
    nextExamTomorrow: "next exam tomorrow",
    nextExamInDays: (days) => `next exam in ${days} days`,
    dayOne: "day",
    dayMany: "days",
    dayAgo: "day ago",
    daysAgo: "days ago",
    today: "today",
    tomorrow: "tomorrow",
    inDays: (days) => `in ${days} days`
  },
  calculator: {
    eyebrow: "grade simulator",
    title: "Grade calculator",
    projectedAvg: "projected avg",
    creditWeighted: "credit-weighted",
    bursaWord: "Bursă",
    on: "on",
    off: "off",
    target: "target",
    noExams: "no exams scheduled",
    allGraded: "all exams graded"
  },
  settings: {
    label: "settings",
    title: "Settings",
    description: "Your profile, appearance, language, active semester, group invites & roles, and reminder token.",
    language: "language",
    languageHint: "Stored on this device. Choose English UI with Romanian ASE terms/dates, full English, or full Romanian.",
    langHybrid: "EN + RO (ASE)",
    langHybridSub: "EN UI / RO dates",
    langEn: "English",
    langEnSub: "full english",
    langRo: "Română",
    langRoSub: "complet română"
  },
  datePicker: {
    placeholder: "dd/mm/yyyy",
    today: "Today",
    clear: "Clear",
    openCalendar: "Open calendar",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    weekdaysShort: ["L", "Ma", "Mi", "J", "V", "S", "D"]
  },
  arcadeTips: {
    dayFc: "Day Full Combo: every scheduled class today is logged as Signed with zero misses.",
    combo: "Current streak of back-to-back Signed classes today. 'No sheet' pauses without breaking it.",
    overdrive: "Overdrive: you've passed the required minimum or reached the bonus attendance threshold.",
    overallRank: "Your combined attendance rank across all counted sessions: FC (100%, 3+), S (≥90%), A (≥75%), B (≥60%), C (<60%).",
    fcSubjects: "Number of subjects where you currently hold a 100% Full Combo (3+ counted sessions).",
    bestStreak: "Longest consecutive Signed streak across any subject component this semester.",
    cardStreak: "Consecutive Signed sessions for this component. 'No sheet' does not break the streak.",
    cardRank: "Attendance grade for this component: FC = 100% (3+), S ≥ 90%, A ≥ 75%, B ≥ 60%, C < 60%."
  },
  examTypeLabel: {
    partial: "Parțial",
    sesiune: "Sesiune",
    verificare: "Verificare",
    activitate: "Activitate"
  },
  examTypeTag: {
    partial: "PARȚIAL",
    sesiune: "SESIUNE",
    verificare: "VERIFICARE",
    activitate: "ACTIVITATE"
  },
  attendanceStatus: {
    present: "Signed",
    absent: "Missed",
    no_sheet: "No sheet",
    manual: "Manual"
  },
  componentKind: {
    lecture: "lecture",
    seminar: "seminar",
    lab: "lab",
    sport: "sport",
    other: "other"
  },
  exceptionType: {
    room_change: "room change",
    moved: "moved",
    cancelled: "cancelled",
    makeup: "make-up"
  },
  parity: {
    all: "every week",
    odd: "odd weeks",
    even: "even weeks"
  }
};

const EN_COPY: CopyBundle = {
  ...HYBRID_COPY,
  today: {
    ...HYBRID_COPY.today,
    examSessionTag: "Exam session"
  },
  exams: {
    ...HYBRID_COPY.exams,
    title: "Exams"
  },
  calculator: {
    ...HYBRID_COPY.calculator,
    bursaWord: "Scholarship"
  },
  datePicker: {
    ...HYBRID_COPY.datePicker,
    weekdaysShort: ["M", "T", "W", "T", "F", "S", "S"]
  },
  examTypeLabel: {
    partial: "Midterm",
    sesiune: "Final exam",
    verificare: "Quiz",
    activitate: "Coursework"
  },
  examTypeTag: {
    partial: "MIDTERM",
    sesiune: "FINAL",
    verificare: "QUIZ",
    activitate: "COURSEWORK"
  }
};

const RO_COPY: CopyBundle = {
  nav: {
    today: "astăzi",
    week: "săptămână",
    attendance: "prezențe",
    exams: "sesiune",
    rooms: "săli",
    subjects: "materii",
    history: "istoric",
    settings: "setări",
    quickLog: "log rapid",
    more: "Mai mult",
    signOut: "Deconectare",
    signedIn: "conectat ca",
    switchGroup: "schimbă",
    chooseGroup: "Alege grupa ASE",
    offline: "Offline. Modificările partajate sunt blocate până revine conexiunea."
  },
  mobileTabs: {
    today: "Astăzi",
    week: "Săptămână",
    attendance: "Prezențe",
    exams: "Sesiune",
    more: "Mai mult"
  },
  today: {
    label: "astăzi",
    agenda: "program",
    classOne: "oră",
    classMany: "ore",
    examOne: "examen",
    examMany: "examene",
    openWeek: "Vezi săptămâna",
    thisWeeksGrid: "Orarul săptămânii",
    logged: "înregistrate",
    logLabel: "prezență",
    noteProof: "notă / dovadă",
    nextExam: "următorul examen",
    activeSemester: "semestru activ",
    shorthand: "legendă",
    shorthandBody:
      "Semnat adaugă +1 la prezențe și total. Absent intră doar la total. Fără foaie nu rupe seria, iar o recuperare anulează o absență anterioară.",
    arcadeLegend: "DAY FC = toate orele semnate · COMBO = ore semnate consecutiv · Overdrive = peste prag · Rank S/A/B/C = rata de prezență.",
    noSessions: "Nicio oră astăzi.",
    noSessionsDesc: "Programul este liber. Verifică săptămâna pentru ce urmează.",
    examSessionTag: "Sesiune",
    weekWord: "săptămâna",
    oddWeek: "săptămână impară",
    evenWeek: "săptămână pară",
    viewWeek: "Vezi săptămâna",
    openExams: "Deschide sesiunea",
    examMeta: "examen programat",
    countedSeparately: "numărat separat de prezențe"
  },
  week: {
    label: "săptămână",
    thisWeek: "Săptămâna curentă",
    showCancelled: "Arată anulate",
    addMakeup: "Adaugă recuperare",
    addSlot: "Adaugă oră recurentă",
    todayTag: "azi",
    noSessions: "fără ore",
    noSessionsDay: "nicio oră în această zi",
    paused: "orele recurente sunt în pauză",
    breakLabel: "vacanță",
    beforeSemester: "Înainte de semestru",
    afterSemester: "După semestru",
    weekPrefix: "Săptămâna"
  },
  attendance: {
    label: "prezențe",
    title: "Prezențe",
    description:
      "Registrul tău privat pe tot semestrul: câte prezențe ai, câte ore mai rămân, rangul, seria curentă și câte absențe îți mai permiți.",
    overallRank: "rang general",
    fcSubjects: "materii fc",
    bestStreak: "cea mai lungă serie",
    attendedRequired: "prezențe / necesar",
    remaining: "ore rămase",
    slack: "absențe permise",
    noMinimum: "fără minim setat",
    logGuestMakeup: "Adaugă recuperare / altă grupă",
    adjust: "Ajustează",
    catchUp: "corecție",
    catchUpHint: "Ajustare manuală; -1 este dezactivat la zero.",
    logHistory: "istoric prezențe",
    arcadeLegend: "FC (Full Combo) = 100% prezent (3+ ore) · S ≥ 90% · A ≥ 75% · B ≥ 60% · Overdrive = peste minimul necesar sau bonus.",
    overdrive: "overdrive"
  },
  exams: {
    label: "sesiune",
    title: "Sesiune",
    description: "Toate examenele în ordine cronologică, cu pondere, prag minim, calcul de promovare și proiecție pe credite ECTS.",
    gradeCalculator: "Calculator medie",
    addExam: "Adaugă examen",
    upcoming: "urmează",
    past: "trecute",
    myGrade: "Nota mea",
    editExam: "Editează examen",
    removeExam: "Șterge examen",
    roomTbd: "sală nestabilită",
    nothingUpcoming: "nimic programat",
    nextExamToday: "următorul examen azi",
    nextExamTomorrow: "următorul examen mâine",
    nextExamInDays: (days) => `următorul examen în ${days} zile`,
    dayOne: "zi",
    dayMany: "zile",
    dayAgo: "zi în urmă",
    daysAgo: "zile în urmă",
    today: "azi",
    tomorrow: "mâine",
    inDays: (days) => `în ${days} zile`
  },
  calculator: {
    eyebrow: "simulator de medie",
    title: "Calculator de medie",
    projectedAvg: "medie estimată",
    creditWeighted: "ponderat ECTS",
    bursaWord: "Bursă",
    on: "activă",
    off: "oprită",
    target: "țintă",
    noExams: "niciun examen programat",
    allGraded: "toate examenele au notă"
  },
  settings: {
    label: "setări",
    title: "Setări",
    description: "Profilul tău, tema, limba, semestrul activ, invitațiile/rolurile grupei și token-ul de notificări.",
    language: "limbă",
    languageHint: "Salvat local pe acest dispozitiv. Alege interfață EN cu termeni/date ASE, complet Engleză sau complet Română.",
    langHybrid: "EN + RO (ASE)",
    langHybridSub: "UI EN / date RO",
    langEn: "English",
    langEnSub: "complet engleză",
    langRo: "Română",
    langRoSub: "complet română"
  },
  datePicker: {
    placeholder: "zz/ll/aaaa",
    today: "Azi",
    clear: "Șterge",
    openCalendar: "Deschide calendarul",
    prevMonth: "Luna anterioară",
    nextMonth: "Luna următoare",
    weekdaysShort: ["L", "Ma", "Mi", "J", "V", "S", "D"]
  },
  arcadeTips: {
    dayFc: "Day Full Combo: toate orele programate azi au fost marcate Semnat, fără absențe.",
    combo: "Seria curentă de ore marcate Semnat consecutiv azi. „Fără foaie” nu rupe seria.",
    overdrive: "Overdrive: ai depășit numărul necesar de prezențe sau ai atins pragul de bonus.",
    overallRank: "Rangul tău general pe toate orele contorizate: FC (100%, 3+), S (≥90%), A (≥75%), B (≥60%), C (<60%).",
    fcSubjects: "Numărul de materii la care ai 100% Full Combo (cel puțin 3 ore contorizate).",
    bestStreak: "Cea mai lungă serie consecutivă de ore Semnate la o componentă în acest semestru.",
    cardStreak: "Ore consecutive marcate Semnat la această componentă. „Fără foaie” nu întrerupe seria.",
    cardRank: "Rangul de prezență: FC = 100% (3+), S ≥ 90%, A ≥ 75%, B ≥ 60%, C < 60%."
  },
  examTypeLabel: {
    partial: "Parțial",
    sesiune: "Sesiune",
    verificare: "Verificare",
    activitate: "Activitate"
  },
  examTypeTag: {
    partial: "PARȚIAL",
    sesiune: "SESIUNE",
    verificare: "VERIFICARE",
    activitate: "ACTIVITATE"
  },
  attendanceStatus: {
    present: "Semnat",
    absent: "Absent",
    no_sheet: "Fără foaie",
    manual: "Manual"
  },
  componentKind: {
    lecture: "curs",
    seminar: "seminar",
    lab: "laborator",
    sport: "sport",
    other: "altele"
  },
  exceptionType: {
    room_change: "sală schimbată",
    moved: "mutat",
    cancelled: "anulat",
    makeup: "recuperare"
  },
  parity: {
    all: "săptămânal",
    odd: "săptămâni impare",
    even: "săptămâni pare"
  }
};

export const COPY_BY_MODE: Record<LanguageMode, CopyBundle> = {
  hybrid: HYBRID_COPY,
  en: EN_COPY,
  ro: RO_COPY
};
