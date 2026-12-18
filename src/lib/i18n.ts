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
    workspaceGroup: string;
    knowledgeGroup: string;
    preferencesGroup: string;
    quickSearch: string;
    collapseSidebar: string;
    expandSidebar: string;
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
    now: string;
    upNext: string;
    nextClass: string;
    notLogged: string;
    cancelledLog: string;
    onlyYou: string;
    reconnect: string;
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
    noExamsToday: string;
    breakToday: (name: string) => string;
    examSessionTag: string;
    weekWord: string;
    oddWeek: string;
    evenWeek: string;
    viewWeek: string;
    openExams: string;
    examMeta: string;
    countedSeparately: string;
    dayFullCombo: string;
    undo: string;
    undone: string;
    classesLeft: (count: number) => string;
    allDone: string;
    endsIn: (duration: string) => string;
    startsIn: (duration: string) => string;
    catchUpTitle: string;
    catchUpCount: (count: number) => string;
    recentChangesTitle: string;
    viewAllHistory: string;
    sesiuneDashboardTitle: string;
    sesiuneDashboardDesc: string;
    openCalculator: string;
  };
  week: {
    label: string;
    thisWeek: string;
    previousWeek: string;
    nextWeek: string;
    temporalNavigation: string;
    selectDay: string;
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
    viewTimetable: string;
    viewAgenda: string;
    addMenu: string;
    addExam: string;
    overlapWarning: string;
    possibleDuplicate: string;
    examAt: string;
    viewHistory: string;
  };
  attendance: {
    label: string;
    title: string;
    overallRank: string;
    fcSubjects: string;
    bestStreak: string;
    attendedRequired: string;
    required: (count: number) => string;
    ofCounted: (percent: number, counted: number) => string;
    remaining: (count: number) => string;
    slack: string;
    noMinimum: string;
    attendedCount: (count: number) => string;
    attendRemaining: (needed: number, remaining: number) => string;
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
    viewByRisk: string;
    viewBySubject: string;
    filterAll: string;
    filterAttention: string;
    filterSafe: string;
    filterOptional: string;
    groupNeedsAttention: string;
    groupOnTrack: string;
    groupMet: string;
    groupOptional: string;
    safeRemainingNote: (remaining: number) => string;
    noSkipsNote: (remaining: number) => string;
    heatmapTitle: string;
    heatmapSubtitle: string;
    heatmapEmpty: string;
    heatmapLegendFc: string;
    heatmapLegendAttended: string;
    heatmapLegendPartial: string;
    heatmapLegendMissed: string;
    heatmapLegendNoSheet: string;
    heatmapLegendUnlogged: string;
    heatmapLegendFuture: string;
    recapButton: string;
    recapTitle: string;
    recapEyebrow: string;
    recapPrivateNote: string;
    recapAttended: string;
    recapFullCombos: string;
    recapBestStreak: string;
    recapRecovered: string;
    recapRequirementsMet: string;
    recapRecordedAvg: string;
    recapCreditsEarned: string;
    recapBursaSecured: string;
    recapCopySummary: string;
    recapCopied: string;
    recapStandout: string;
    recapEmpty: string;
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
    standingEyebrow: string;
    recordedAvg: string;
    projectedAvg: string;
    subjectsGraded: (graded: number, total: number) => string;
    bursaStatus: (secured: number, active: number) => string;
    atRiskCount: (count: number) => string;
    openSimulator: string;
    privateStandingNote: string;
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
    filterAll: string;
    searchPlaceholder: string;
    tabChanges: string;
    tabSuggestions: string;
    suggestCorrection: string;
    noSuggestionsTitle: string;
    noSuggestionsDesc: string;
    suggestionTypes: {
      schedule_slot: string;
      exam: string;
      subject: string;
      room: string;
      duplicate: string;
      other: string;
    };
    suggestionStatus: {
      open: string;
      resolved: string;
      dismissed: string;
    };
    markResolved: string;
    markDismissed: string;
    withdrawSuggestion: string;
    sourceLink: string;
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
    recordedTag: string;
    simulatedTag: string;
    resetSimulation: string;
    bankedLabel: string;
    projectedLabel: string;
    simulationOnlyNote: string;
  };
  command: {
    placeholder: string;
    empty: string;
    pagesGroup: string;
    subjectsGroup: string;
    roomsGroup: string;
    actionsGroup: string;
    toggleTheme: string;
    switchLanguage: string;
    switchGroup: string;
    openNextExam: string;
    shortcutHint: string;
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
    hideEmail: "Hide email",
    workspaceGroup: "workspace",
    knowledgeGroup: "knowledge base",
    preferencesGroup: "preferences",
    quickSearch: "Quick search",
    collapseSidebar: "Collapse sidebar",
    expandSidebar: "Expand sidebar"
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
    now: "In progress",
    upNext: "Up next",
    nextClass: "Next class",
    notLogged: "Attendance not logged",
    cancelledLog: "No attendance to log for this cancelled session.",
    onlyYou: "Just for you",
    reconnect: "Reconnect to log attendance",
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
    noExamsToday: "No classes or exams today.",
    breakToday: (name) => `Academic break · ${name}`,
    examSessionTag: "Sesiune",
    weekWord: "week",
    oddWeek: "odd week",
    evenWeek: "even week",
    viewWeek: "View the week",
    openExams: "Open exams",
    examMeta: "scheduled exam",
    countedSeparately: "counted separately from attendance",
    dayFullCombo: "DAY FULL COMBO",
    undo: "Undo",
    undone: "Attendance change undone.",
    classesLeft: (count) => (count === 1 ? "1 class left" : `${count} classes left`),
    allDone: "All classes finished",
    endsIn: (duration) => `Ends in ${duration}`,
    startsIn: (duration) => `Starts in ${duration}`,
    catchUpTitle: "Unlogged past classes",
    catchUpCount: (count) => (count === 1 ? "1 session to log" : `${count} sessions to log`),
    recentChangesTitle: "Recent group changes",
    viewAllHistory: "Full history",
    sesiuneDashboardTitle: "Sesiune mode",
    sesiuneDashboardDesc: "Regular classes are paused. Focus on upcoming exams and your grade projections.",
    openCalculator: "Open grade calculator"
  },
  week: {
    label: "week",
    thisWeek: "This week",
    previousWeek: "Previous week",
    nextWeek: "Next week",
    temporalNavigation: "Week navigation",
    selectDay: "Select day",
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
    weekPrefix: "Week",
    viewTimetable: "Timetable",
    viewAgenda: "Agenda",
    addMenu: "Add",
    addExam: "Add exam",
    overlapWarning: "Overlaps another session",
    possibleDuplicate: "Possible duplicate",
    examAt: "Exam",
    viewHistory: "View shared history"
  },
  attendance: {
    label: "attendance",
    title: "Attendance",
    overallRank: "overall rank",
    fcSubjects: "full combo",
    bestStreak: "best streak",
    attendedRequired: "attended / required",
    required: (count) => `${count} required`,
    ofCounted: (percent, counted) => `${percent}% of ${counted} counted`,
    remaining: (count) => count === 1 ? "1 session remaining" : `${count} sessions remaining`,
    slack: "slack",
    noMinimum: "no minimum set",
    attendedCount: (count) => `${count} attended`,
    attendRemaining: (needed, remaining) =>
      remaining === 1 ? "Attend the last scheduled session." : `Attend at least ${needed} of the ${remaining} remaining sessions.`,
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
    proof: "proof",
    viewByRisk: "By risk",
    viewBySubject: "By subject",
    filterAll: "All",
    filterAttention: "Needs attention",
    filterSafe: "Safe",
    filterOptional: "No minimum",
    groupNeedsAttention: "needs attention",
    groupOnTrack: "on track",
    groupMet: "requirement met",
    groupOptional: "no minimum required",
    safeRemainingNote: (remaining) =>
      remaining === 0
        ? "Requirement met for the semester."
        : remaining === 1
          ? "The last scheduled session is optional for attendance eligibility."
          : `All ${remaining} remaining sessions are optional for attendance eligibility.`,
    noSkipsNote: (remaining) =>
      remaining === 1
        ? "No skips left — attend the last scheduled session."
        : `No skips left — attend all ${remaining} remaining sessions.`,
    heatmapTitle: "Semester activity",
    heatmapSubtitle: "Daily attendance pattern across the active semester.",
    heatmapEmpty: "Select a day to inspect logged attendance.",
    heatmapLegendFc: "Full combo",
    heatmapLegendAttended: "Attended",
    heatmapLegendPartial: "Mixed",
    heatmapLegendMissed: "Missed",
    heatmapLegendNoSheet: "No sheet",
    heatmapLegendUnlogged: "Unlogged",
    heatmapLegendFuture: "Upcoming",
    recapButton: "Semester recap",
    recapTitle: "Semester recap",
    recapEyebrow: "private summary",
    recapPrivateNote: "Private to your account. Nothing here is shared unless you copy it.",
    recapAttended: "classes attended",
    recapFullCombos: "full combos",
    recapBestStreak: "longest streak",
    recapRecovered: "recovered absences",
    recapRequirementsMet: "requirements met",
    recapRecordedAvg: "recorded ECTS avg",
    recapCreditsEarned: "credits finalized",
    recapBursaSecured: "bursă targets met",
    recapCopySummary: "Copy text summary",
    recapCopied: "Copied summary",
    recapStandout: "Standout subjects",
    recapEmpty: "Log attendance or grades during the semester to build your recap."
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
    obtained: (val) => `obtained ${val}`,
    standingEyebrow: "academic standing",
    recordedAvg: "recorded avg",
    projectedAvg: "projected avg",
    subjectsGraded: (graded, total) => `${graded} of ${total} subjects finalized`,
    bursaStatus: (secured, active) => `${secured}/${active} bursă targets secured`,
    atRiskCount: (count) => (count === 1 ? "1 subject needs attention" : `${count} subjects need attention`),
    openSimulator: "Simulate grades",
    privateStandingNote: "Private to your account · ECTS-weighted"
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
    filterAll: "All",
    searchPlaceholder: "Filter by subject, room, or member…",
    tabChanges: "Change log",
    tabSuggestions: "Suggestions",
    suggestCorrection: "Suggest correction",
    noSuggestionsTitle: "No correction suggestions yet.",
    noSuggestionsDesc: "Students can flag room changes, wrong exam dates, or duplicate entries for editors to review.",
    suggestionTypes: {
      schedule_slot: "Timetable / room",
      exam: "Exam date / details",
      subject: "Subject / requirements",
      room: "Room directory",
      duplicate: "Duplicate entry",
      other: "Other"
    },
    suggestionStatus: {
      open: "open",
      resolved: "resolved",
      dismissed: "dismissed"
    },
    markResolved: "Resolve",
    markDismissed: "Dismiss",
    withdrawSuggestion: "Withdraw",
    sourceLink: "Source",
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
    allGraded: "all exams graded",
    recordedTag: "Recorded",
    simulatedTag: "Simulated",
    resetSimulation: "Reset simulation",
    bankedLabel: "Banked",
    projectedLabel: "Simulated",
    simulationOnlyNote: "Simulations stay local and never overwrite your recorded grades."
  },
  command: {
    placeholder: "Jump to a page, subject, room, or action…",
    empty: "No matching pages, subjects, or rooms.",
    pagesGroup: "Pages",
    subjectsGroup: "Subjects",
    roomsGroup: "Rooms",
    actionsGroup: "Actions",
    toggleTheme: "Toggle dark / light theme",
    switchLanguage: "Cycle language (Hybrid / EN / RO)",
    switchGroup: "Switch ASE group",
    openNextExam: "Open exams & grade simulator",
    shortcutHint: "Esc to close · ↑↓ to navigate · Enter to open"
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
    hideEmail: "Ascunde email",
    workspaceGroup: "spațiu de lucru",
    knowledgeGroup: "bază de date",
    preferencesGroup: "preferințe",
    quickSearch: "Căutare rapidă",
    collapseSidebar: "Restrânge meniul",
    expandSidebar: "Extinde meniul"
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
    now: "În desfășurare",
    upNext: "Urmează",
    nextClass: "Următoarea oră",
    notLogged: "Prezență neînregistrată",
    cancelledLog: "Prezența nu se înregistrează la o oră anulată.",
    onlyYou: "Doar pentru tine",
    reconnect: "Reconectează-te pentru a înregistra prezența",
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
    noExamsToday: "Nici ore, nici examene astăzi.",
    breakToday: (name) => `Vacanță · ${name}`,
    examSessionTag: "Sesiune",
    weekWord: "săptămâna",
    oddWeek: "săptămână impară",
    evenWeek: "săptămână pară",
    viewWeek: "Vezi săptămâna",
    openExams: "Deschide sesiunea",
    examMeta: "examen programat",
    countedSeparately: "numărat separat de prezențe",
    dayFullCombo: "DAY FULL COMBO",
    undo: "Anulează",
    undone: "Modificarea prezenței a fost anulată.",
    classesLeft: (count) => (count === 1 ? "1 oră rămasă" : `${count} ore rămase`),
    allDone: "Toate orele s-au încheiat",
    endsIn: (duration) => `Se termină în ${duration}`,
    startsIn: (duration) => `Începe în ${duration}`,
    catchUpTitle: "Ore trecute neînregistrate",
    catchUpCount: (count) => (count === 1 ? "1 oră de completat" : `${count} ore de completat`),
    recentChangesTitle: "Modificări recente în grupă",
    viewAllHistory: "Tot istoricul",
    sesiuneDashboardTitle: "Mod Sesiune",
    sesiuneDashboardDesc: "Orele obișnuite sunt în pauză. Concentrează-te pe examenele care urmează și media estimată.",
    openCalculator: "Deschide calculatorul"
  },
  week: {
    label: "săptămână",
    thisWeek: "Săptămâna curentă",
    previousWeek: "Săptămâna anterioară",
    nextWeek: "Săptămâna următoare",
    temporalNavigation: "Navigare săptămânală",
    selectDay: "Alege ziua",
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
    weekPrefix: "Săptămâna",
    viewTimetable: "Orar",
    viewAgenda: "Agendă",
    addMenu: "Adaugă",
    addExam: "Adaugă examen",
    overlapWarning: "Se suprapune cu altă oră",
    possibleDuplicate: "Posibil duplicat",
    examAt: "Examen",
    viewHistory: "Vezi istoricul comun"
  },
  attendance: {
    label: "prezențe",
    title: "Prezențe",
    overallRank: "rang general",
    fcSubjects: "full combo",
    bestStreak: "cea mai lungă serie",
    attendedRequired: "prezențe / necesar",
    required: (count) => count === 1 ? "1 necesară" : `${count} necesare`,
    ofCounted: (percent, counted) => `${percent}% din ${counted} contorizate`,
    remaining: (count) => count === 1 ? "1 oră rămasă" : `${count} ore rămase`,
    slack: "absențe permise",
    noMinimum: "fără minim setat",
    attendedCount: (count) => count === 1 ? "1 prezență" : `${count} prezențe`,
    attendRemaining: (needed, remaining) =>
      remaining === 1 ? "Participă la ultima oră programată." : `Participă la cel puțin ${needed} din cele ${remaining} ore rămase.`,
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
    proof: "dovadă",
    viewByRisk: "După risc",
    viewBySubject: "După materie",
    filterAll: "Toate",
    filterAttention: "Necesită atenție",
    filterSafe: "În siguranță",
    filterOptional: "Fără minim",
    groupNeedsAttention: "necesită atenție",
    groupOnTrack: "în grafic",
    groupMet: "minim atins",
    groupOptional: "fără minim obligatoriu",
    safeRemainingNote: (remaining) =>
      remaining === 0
        ? "Minimul de prezențe pentru semestru este îndeplinit."
        : remaining === 1
          ? "Ultima oră programată este opțională pentru eligibilitate."
          : `Toate cele ${remaining} ore rămase sunt opționale pentru eligibilitate.`,
    noSkipsNote: (remaining) =>
      remaining === 1
        ? "Nicio absență rămasă — participă la ultima oră programată."
        : `Nicio absență rămasă — participă la toate cele ${remaining} ore rămase.`,
    heatmapTitle: "Activitate pe semestru",
    heatmapSubtitle: "Ritmul zilnic al prezențelor pe parcursul semestrului activ.",
    heatmapEmpty: "Selectează o zi pentru a vedea prezențele înregistrate.",
    heatmapLegendFc: "Full combo",
    heatmapLegendAttended: "Prezent",
    heatmapLegendPartial: "Mixt",
    heatmapLegendMissed: "Absent",
    heatmapLegendNoSheet: "Fără foaie",
    heatmapLegendUnlogged: "Neînregistrat",
    heatmapLegendFuture: "Viitor",
    recapButton: "Rezumat semestru",
    recapTitle: "Rezumat de semestru",
    recapEyebrow: "raport privat",
    recapPrivateNote: "Privat în contul tău. Nimic nu este public decât dacă alegi să copiezi textul.",
    recapAttended: "ore frecventate",
    recapFullCombos: "full combo-uri",
    recapBestStreak: "cea mai lungă serie",
    recapRecovered: "absențe recuperate",
    recapRequirementsMet: "minime îndeplinite",
    recapRecordedAvg: "medie reală ECTS",
    recapCreditsEarned: "credite finalizate",
    recapBursaSecured: "ținte bursă atinse",
    recapCopySummary: "Copiază rezumatul",
    recapCopied: "Rezumat copiat",
    recapStandout: "Materii de top",
    recapEmpty: "Înregistrează prezențe sau note pe parcursul semestrului pentru a genera rezumatul."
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
    obtained: (val) => `notă ${val}`,
    standingEyebrow: "situație academică",
    recordedAvg: "medie reală",
    projectedAvg: "medie estimată",
    subjectsGraded: (graded, total) => `${graded} din ${total} materii cu notă finală`,
    bursaStatus: (secured, active) => `${secured}/${active} ținte de bursă atinse`,
    atRiskCount: (count) => (count === 1 ? "1 materie necesită atenție" : `${count} materii necesită atenție`),
    openSimulator: "Simulează note",
    privateStandingNote: "Privat în contul tău · ponderat ECTS"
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
    filterAll: "Toate",
    searchPlaceholder: "Filtrează după materie, sală sau membru…",
    tabChanges: "Istoric modificări",
    tabSuggestions: "Sugestii",
    suggestCorrection: "Propune o corecție",
    noSuggestionsTitle: "Nicio sugestie de corecție încă.",
    noSuggestionsDesc: "Studenții pot semnala schimbări de sală, date greșite de examen sau duplicate pentru ca editorii să le actualizeze.",
    suggestionTypes: {
      schedule_slot: "Orar / sală",
      exam: "Dată / detalii examen",
      subject: "Materie / cerințe",
      room: "Director săli",
      duplicate: "Intrare duplicată",
      other: "Altele"
    },
    suggestionStatus: {
      open: "deschisă",
      resolved: "rezolvată",
      dismissed: "respinsă"
    },
    markResolved: "Rezolvă",
    markDismissed: "Respinge",
    withdrawSuggestion: "Retrage",
    sourceLink: "Sursă",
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
    allGraded: "toate examenele au notă",
    recordedTag: "Înregistrată",
    simulatedTag: "Simulată",
    resetSimulation: "Resetează simularea",
    bankedLabel: "Acumulat",
    projectedLabel: "Simulat",
    simulationOnlyNote: "Simulările rămân locale și nu suprascriu notele tale înregistrate."
  },
  command: {
    placeholder: "Caută o pagină, materie, sală sau acțiune…",
    empty: "Nicio pagină, materie sau sală potrivită.",
    pagesGroup: "Pagini",
    subjectsGroup: "Materii",
    roomsGroup: "Săli",
    actionsGroup: "Acțiuni",
    toggleTheme: "Comută tema (întunecat / luminos)",
    switchLanguage: "Schimbă limba (Hibrid / EN / RO)",
    switchGroup: "Schimbă grupa ASE",
    openNextExam: "Deschide sesiunea și simulatorul",
    shortcutHint: "Esc pentru închidere · ↑↓ navigare · Enter deschide"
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
