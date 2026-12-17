import type {
  AttendanceSource,
  AttendanceStatus,
  ChangeAction,
  ChangeEntityType,
  ComponentKind,
  ExamType,
  ExceptionType,
  ScheduleParity
} from "@/types/db";
import type { AttendanceRank } from "@/lib/attendance";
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

export function formatRankDisplay(rank: AttendanceRank): string {
  return rank === "FC" ? "FULL COMBO" : rank;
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
    showEmail: string;
    hideEmail: string;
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
    dayFullCombo: string;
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
    overallRank: string;
    fcSubjects: string;
    bestStreak: string;
    attendedRequired: string;
    ofCounted: (percent: number, counted: number) => string;
    remaining: string;
    slack: string;
    noMinimum: string;
    logGuestMakeup: string;
    adjust: string;
    catchUp: string;
    catchUpHint: string;
    logHistory: string;
    overdrive: string;
    componentOne: string;
    componentMany: string;
    bonusLeft: (count: number) => string;
    bonusReached: (threshold: number) => string;
    requiredMet: string;
    skipsLeft: (count: number) => string;
    shortBy: (count: number) => string;
    noLogsYet: string;
    proof: string;
  };
  exams: {
    label: string;
    title: string;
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
    updated: string;
    floor: string;
    allocated: (pct: number) => string;
    weightMissing: string;
    obtained: (val: string) => string;
  };
  rooms: {
    label: string;
    title: string;
    newRoom: string;
    addFirstRoom: string;
    searchPlaceholder: string;
    roomOne: string;
    roomMany: string;
    of: string;
    buildingUnset: string;
    floor: string;
    floorUnset: string;
    updated: string;
    noRoomsTitle: string;
    noMatchTitle: string;
    clearSearch: string;
  };
  subjects: {
    label: string;
    title: string;
    newSubject: string;
    newPersonalSubject: string;
    subjectOne: string;
    subjectMany: string;
    shared: string;
    personal: string;
    components: string;
    addComponent: string;
    resources: string;
    addLink: string;
    required: string;
    available: string;
    bonusAt: string;
    seriesSync: string;
    noComponents: string;
    noLinks: string;
    examOne: string;
    examMany: string;
  };
  history: {
    label: string;
    title: string;
    entries: string;
    revert: string;
    loadOlder: string;
    noEditsTitle: string;
    system: string;
    unknownMember: string;
    moreFields: (count: number) => string;
    actions: Record<ChangeAction, string>;
    entities: Record<ChangeEntityType, string>;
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
    profileTitle: string;
    avatarLabel: string;
    uploadPhoto: string;
    changePhoto: string;
    removePhoto: string;
    displayName: string;
    studentEmail: string;
    saveProfile: string;
    appearanceTitle: string;
    dark: string;
    light: string;
    language: string;
    langHybrid: string;
    langHybridSub: string;
    langEn: string;
    langEnSub: string;
    langRo: string;
    langRoSub: string;
    groupTitle: string;
    activeGroup: string;
    groupCode: string;
    pendingRequests: string;
    noPendingRequests: string;
    approve: string;
    inviteCodes: string;
    maxUses: string;
    expiry: string;
    generateCode: string;
    copy: string;
    copied: string;
    members: string;
    showEmails: string;
    hideEmails: string;
    semesterTitle: string;
    activeTag: string;
    semesterBreaks: string;
    addBreak: string;
    allSemesters: string;
    newSemester: string;
    activate: string;
    remindersTitle: string;
    installTitle: string;
    installSubtitle: string;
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
  attendanceSource: Record<AttendanceSource, string>;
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
    offline: "Offline. Shared edits are locked until the connection returns.",
    showEmail: "Show email",
    hideEmail: "Hide email"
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
      "Signed = +1 attended & counted. Missed = counted only. No sheet keeps your streak; make-ups offset earlier misses.",
    noSessions: "No sessions today.",
    noSessionsDesc: "Check the week view to see what is coming up.",
    examSessionTag: "Sesiune",
    weekWord: "week",
    oddWeek: "odd week",
    evenWeek: "even week",
    viewWeek: "View the week",
    openExams: "Open exams",
    examMeta: "scheduled exam",
    countedSeparately: "counted separately from attendance",
    dayFullCombo: "DAY FULL COMBO"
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
    overallRank: "overall rank",
    fcSubjects: "full combo",
    bestStreak: "best streak",
    attendedRequired: "attended / required",
    ofCounted: (percent, counted) => `${percent}% of ${counted} counted`,
    remaining: "sessions remaining",
    slack: "slack",
    noMinimum: "no minimum set",
    logGuestMakeup: "Log guest / make-up",
    adjust: "Adjust",
    catchUp: "catch-up",
    catchUpHint: "Manual adjustment; -1 disabled at zero.",
    logHistory: "log history",
    overdrive: "overdrive",
    componentOne: "component",
    componentMany: "components",
    bonusLeft: (count) => `${count} left for bonus`,
    bonusReached: (threshold) => `bonus threshold ${threshold} reached`,
    requiredMet: "Required met",
    skipsLeft: (count) => (count === 1 ? "1 skip left" : `${count} skips left`),
    shortBy: (count) => `Short by ${count} — recovery needed`,
    noLogsYet: "No logs for this component yet.",
    proof: "proof"
  },
  exams: {
    label: "exams",
    title: "Sesiune",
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
    inDays: (days) => `in ${days} days`,
    updated: "updated",
    floor: "floor",
    allocated: (pct) => `${pct}% allocated`,
    weightMissing: "weight missing",
    obtained: (val) => `obtained ${val}`
  },
  rooms: {
    label: "rooms",
    title: "Rooms",
    newRoom: "New room",
    addFirstRoom: "Add the first room",
    searchPlaceholder: "Search code, building, floor…",
    roomOne: "room",
    roomMany: "rooms",
    of: "of",
    buildingUnset: "building not set",
    floor: "floor",
    floorUnset: "floor not set",
    updated: "updated",
    noRoomsTitle: "No rooms yet.",
    noMatchTitle: "No rooms match that search.",
    clearSearch: "Clear search"
  },
  subjects: {
    label: "subjects",
    title: "Subjects",
    newSubject: "New subject",
    newPersonalSubject: "New personal subject",
    subjectOne: "subject",
    subjectMany: "subjects",
    shared: "shared",
    personal: "personal",
    components: "components",
    addComponent: "Add component",
    resources: "resources",
    addLink: "Add link",
    required: "required",
    available: "available",
    bonusAt: "bonus at",
    seriesSync: "Series sync",
    noComponents: "No components yet.",
    noLinks: "No links yet.",
    examOne: "exam",
    examMany: "exams"
  },
  history: {
    label: "history",
    title: "History",
    entries: "entries",
    revert: "Revert",
    loadOlder: "Load older changes",
    noEditsTitle: "No shared edits yet.",
    system: "System",
    unknownMember: "Unknown member",
    moreFields: (count) => `+${count} more ${count === 1 ? "field" : "fields"}`,
    actions: {
      insert: "added",
      update: "updated",
      soft_delete: "deleted",
      restore: "restored",
      delete: "removed"
    },
    entities: {
      subjects: "subject",
      subject_components: "component",
      schedule_slots: "slot",
      schedule_exceptions: "override",
      resource_links: "resource link"
    }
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
    profileTitle: "Profile",
    avatarLabel: "profile picture",
    uploadPhoto: "Upload photo",
    changePhoto: "Change photo",
    removePhoto: "Remove",
    displayName: "display name",
    studentEmail: "student email",
    saveProfile: "Save profile",
    appearanceTitle: "Appearance",
    dark: "Dark",
    light: "Light",
    language: "language",
    langHybrid: "EN + RO (ASE)",
    langHybridSub: "EN UI / RO dates",
    langEn: "English",
    langEnSub: "full english",
    langRo: "Română",
    langRoSub: "complet română",
    groupTitle: "Group, Invites & Roles",
    activeGroup: "active group",
    groupCode: "group code",
    pendingRequests: "pending join requests",
    noPendingRequests: "No pending requests.",
    approve: "Approve",
    inviteCodes: "invite codes",
    maxUses: "max uses",
    expiry: "expiry",
    generateCode: "Generate code",
    copy: "Copy",
    copied: "Copied",
    members: "members",
    showEmails: "Show emails",
    hideEmails: "Hide emails",
    semesterTitle: "Active semester",
    activeTag: "active",
    semesterBreaks: "semester breaks",
    addBreak: "Add break",
    allSemesters: "all semesters",
    newSemester: "New semester",
    activate: "Activate",
    remindersTitle: "OpenClaw reminders",
    installTitle: "Install on phone",
    installSubtitle: "Add apocrypha / ase to your home screen."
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
    dayFc: "100% signed today, zero misses.",
    combo: "Back-to-back signed classes today.",
    overdrive: "Above required or bonus target.",
    overallRank: "FULL COMBO 100% (3+) · S ≥90% · A ≥75% · B ≥60% · C <60%",
    fcSubjects: "Subjects at 100% FULL COMBO (3+ sessions).",
    bestStreak: "Longest consecutive Signed streak.",
    cardStreak: "Consecutive Signed sessions.",
    cardRank: "FULL COMBO 100% (3+) · S ≥90% · A ≥75% · B ≥60% · C <60%"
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
  attendanceSource: {
    regular: "regular",
    guest_group: "guest group",
    makeup: "make-up",
    manual_adjust: "manual"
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
    offline: "Offline. Modificările partajate sunt blocate până revine conexiunea.",
    showEmail: "Arată email",
    hideEmail: "Ascunde email"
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
      "Semnat = +1 la prezențe și total. Absent = doar la total. Fără foaie păstrează seria; recuperările anulează absențe.",
    noSessions: "Nicio oră astăzi.",
    noSessionsDesc: "Verifică săptămâna pentru ce urmează.",
    examSessionTag: "Sesiune",
    weekWord: "săptămâna",
    oddWeek: "săptămână impară",
    evenWeek: "săptămână pară",
    viewWeek: "Vezi săptămâna",
    openExams: "Deschide sesiunea",
    examMeta: "examen programat",
    countedSeparately: "numărat separat de prezențe",
    dayFullCombo: "DAY FULL COMBO"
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
    overallRank: "rang general",
    fcSubjects: "full combo",
    bestStreak: "cea mai lungă serie",
    attendedRequired: "prezențe / necesar",
    ofCounted: (percent, counted) => `${percent}% din ${counted} contorizate`,
    remaining: "ore rămase",
    slack: "absențe permise",
    noMinimum: "fără minim setat",
    logGuestMakeup: "Adaugă recuperare / altă grupă",
    adjust: "Ajustează",
    catchUp: "corecție",
    catchUpHint: "Ajustare manuală; -1 dezactivat la zero.",
    logHistory: "istoric prezențe",
    overdrive: "overdrive",
    componentOne: "componentă",
    componentMany: "componente",
    bonusLeft: (count) => `mai ai ${count} pentru bonus`,
    bonusReached: (threshold) => `prag bonus ${threshold} atins`,
    requiredMet: "Necesar atins",
    skipsLeft: (count) => (count === 1 ? "1 absență permisă" : `${count} absențe permise`),
    shortBy: (count) => `Lipsesc ${count} — necesită recuperare`,
    noLogsYet: "Nicio prezență înregistrată încă.",
    proof: "dovadă"
  },
  exams: {
    label: "sesiune",
    title: "Sesiune",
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
    inDays: (days) => `în ${days} zile`,
    updated: "actualizat",
    floor: "etaj",
    allocated: (pct) => `${pct}% alocat`,
    weightMissing: "pondere lipsă",
    obtained: (val) => `notă ${val}`
  },
  rooms: {
    label: "săli",
    title: "Săli",
    newRoom: "Sală nouă",
    addFirstRoom: "Adaugă prima sală",
    searchPlaceholder: "Caută cod, clădire, etaj…",
    roomOne: "sală",
    roomMany: "săli",
    of: "din",
    buildingUnset: "clădire nesetată",
    floor: "etaj",
    floorUnset: "etaj nesetat",
    updated: "actualizat",
    noRoomsTitle: "Nicio sală încă.",
    noMatchTitle: "Nicio sală nu corespunde căutării.",
    clearSearch: "Șterge căutarea"
  },
  subjects: {
    label: "materii",
    title: "Materii",
    newSubject: "Materie nouă",
    newPersonalSubject: "Materie personală",
    subjectOne: "materie",
    subjectMany: "materii",
    shared: "comun",
    personal: "personal",
    components: "componente",
    addComponent: "Adaugă componentă",
    resources: "resurse",
    addLink: "Adaugă link",
    required: "necesare",
    available: "disponibile",
    bonusAt: "bonus la",
    seriesSync: "Sincr. serie",
    noComponents: "Nicio componentă încă.",
    noLinks: "Niciun link încă.",
    examOne: "examen",
    examMany: "examene"
  },
  history: {
    label: "istoric",
    title: "Istoric",
    entries: "intrări",
    revert: "Revenire",
    loadOlder: "Încarcă modificări mai vechi",
    noEditsTitle: "Nicio modificare partajată încă.",
    system: "Sistem",
    unknownMember: "Membru necunoscut",
    moreFields: (count) => `+${count} ${count === 1 ? "câmp" : "câmpuri"} în plus`,
    actions: {
      insert: "adăugat",
      update: "actualizat",
      soft_delete: "șters",
      restore: "restaurat",
      delete: "eliminat"
    },
    entities: {
      subjects: "materie",
      subject_components: "componentă",
      schedule_slots: "oră",
      schedule_exceptions: "modificare",
      resource_links: "resursă"
    }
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
    profileTitle: "Profil",
    avatarLabel: "poză de profil",
    uploadPhoto: "Încarcă poză",
    changePhoto: "Schimbă poza",
    removePhoto: "Elimină",
    displayName: "nume afișat",
    studentEmail: "email student",
    saveProfile: "Salvează profilul",
    appearanceTitle: "Aspect",
    dark: "Întunecat",
    light: "Luminos",
    language: "limbă",
    langHybrid: "EN + RO (ASE)",
    langHybridSub: "UI EN / date RO",
    langEn: "English",
    langEnSub: "complet engleză",
    langRo: "Română",
    langRoSub: "complet română",
    groupTitle: "Grupă, invitații și roluri",
    activeGroup: "grupă activă",
    groupCode: "cod grupă",
    pendingRequests: "cereri în așteptare",
    noPendingRequests: "Nicio cerere în așteptare.",
    approve: "Aprobă",
    inviteCodes: "coduri de invitație",
    maxUses: "utilizări max.",
    expiry: "expirare",
    generateCode: "Generează cod",
    copy: "Copiază",
    copied: "Copiat",
    members: "membri",
    showEmails: "Arată emailuri",
    hideEmails: "Ascunde emailuri",
    semesterTitle: "Semestru activ",
    activeTag: "activ",
    semesterBreaks: "vacanțe",
    addBreak: "Adaugă vacanță",
    allSemesters: "toate semestrele",
    newSemester: "Semestru nou",
    activate: "Activează",
    remindersTitle: "Notificări OpenClaw",
    installTitle: "Instalare pe telefon",
    installSubtitle: "Adaugă apocrypha / ase pe ecranul principal."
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
    dayFc: "100% semnat azi, fără absențe.",
    combo: "Ore consecutive marcate Semnat azi.",
    overdrive: "Peste minimul necesar sau pragul bonus.",
    overallRank: "FULL COMBO 100% (3+) · S ≥90% · A ≥75% · B ≥60% · C <60%",
    fcSubjects: "Materii cu 100% FULL COMBO (3+ ore).",
    bestStreak: "Cea mai lungă serie consecutivă Semnat.",
    cardStreak: "Ore consecutive marcate Semnat.",
    cardRank: "FULL COMBO 100% (3+) · S ≥90% · A ≥75% · B ≥60% · C <60%"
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
  attendanceSource: {
    regular: "obișnuit",
    guest_group: "altă grupă",
    makeup: "recuperare",
    manual_adjust: "manual"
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
