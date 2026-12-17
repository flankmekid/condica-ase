export type AcademicCalendarCategory = "semester" | "breaks" | "exams" | "finance" | "academic";

export interface AcademicCalendarEvent {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (same as startDate for single-day events)
  category: AcademicCalendarCategory;
  semester: 1 | 2 | "summer";
  titleRo: string;
  titleEn: string;
  detailRo?: string;
  detailEn?: string;
  portal?: string;
  highlight?: boolean;
}

export const ACADEMIC_CALENDAR_SOURCE = {
  year: "2026–2027",
  decision: "Hotărârea CA nr. 751 / 21.09.2026",
  institution: "Academia de Studii Economice din București"
} as const;

export const ASE_ACADEMIC_CALENDAR_2026_2027: AcademicCalendarEvent[] = [
  // ── Semestrul I (Septembrie 2026 – Februarie 2027) ─────────────────────────
  {
    id: "opening-2026",
    startDate: "2026-09-25",
    endDate: "2026-09-25",
    category: "semester",
    semester: 1,
    titleRo: "Festivitatea de deschidere a anului universitar 2026–2027",
    titleEn: "2026–2027 academic year opening ceremony"
  },
  {
    id: "sem1-start",
    startDate: "2026-09-28",
    endDate: "2027-01-23",
    category: "semester",
    semester: 1,
    titleRo: "Activități didactice — Semestrul I (14 săptămâni)",
    titleEn: "Semester I classes (14 teaching weeks)",
    detailRo: "Include cursurile și seminarele de sâmbătă până pe 23 ianuarie 2027.",
    detailEn: "Includes Saturday lectures and seminars through 23 January 2027."
  },
  {
    id: "sem1-contracts-tuition",
    startDate: "2026-09-28",
    endDate: "2026-10-16",
    category: "finance",
    semester: 1,
    titleRo: "Semnarea contractelor de studii (anul I) & plata taxei Sem I",
    titleEn: "Year I study contracts & Semester I tuition payment",
    detailRo: "Plata taxei Sem I: 25.09–16.10 (pentru taxe > 3.250 lei la licență, înainte de semnare).",
    detailEn: "Tuition window 25 Sep–16 Oct (paid prior to contract signing for fees above 3,250 RON)."
  },
  {
    id: "sem1-scholarships-apply",
    startDate: "2026-10-12",
    endDate: "2026-10-23",
    category: "finance",
    semester: 1,
    titleRo: "Depunere dosare burse Sem I (speciale, excelență, ajutor social ocazional)",
    titleEn: "Semester I scholarship applications (special, excellence, occasional social)",
    detailRo: "Speciale & excelență: 12–16.10; sportive: 19–23.10; îmbrăcăminte/încălțăminte: 12–16.10 și 19–23.10.",
    detailEn: "Special & excellence: 12–16 Oct; sports: 19–23 Oct; occasional social: 12–16 & 19–23 Oct.",
    portal: "burse@ase.ro"
  },
  {
    id: "sem1-scholarships-results",
    startDate: "2026-11-12",
    endDate: "2026-11-19",
    category: "finance",
    semester: 1,
    titleRo: "Liste burse sociale și de performanță I & II (Sem I)",
    titleEn: "Social & performance I & II scholarship lists (Sem I)",
    detailRo: "Afișare liste: 12.11 · Contestații: 12–13.11 (ora 13:00) · Liste finale: 19.11.",
    detailEn: "Initial lists: 12 Nov · Appeals: 12–13 Nov (13:00) · Final lists: 19 Nov.",
    portal: "webstudent.ase.ro"
  },
  {
    id: "holiday-st-andrew",
    startDate: "2026-11-30",
    endDate: "2026-11-30",
    category: "breaks",
    semester: 1,
    titleRo: "Sfântul Andrei (zi liberă)",
    titleEn: "St. Andrew's Day (public holiday)"
  },
  {
    id: "holiday-national-day",
    startDate: "2026-12-01",
    endDate: "2026-12-01",
    category: "breaks",
    semester: 1,
    titleRo: "Ziua Națională a României (zi liberă)",
    titleEn: "Romania National Day (public holiday)"
  },
  {
    id: "sem1-eval-teachers",
    startDate: "2026-12-07",
    endDate: "2026-12-20",
    category: "academic",
    semester: 1,
    titleRo: "Evaluarea cadrelor didactice de către studenți (Sem I)",
    titleEn: "Student evaluation of teaching staff (Sem I)",
    detailRo: "Se completează pe pagina personală înainte de vacanța de iarnă.",
    detailEn: "Completed on the student portal before winter break.",
    portal: "webstudent.ase.ro",
    highlight: true
  },
  {
    id: "break-winter",
    startDate: "2026-12-21",
    endDate: "2027-01-10",
    category: "breaks",
    semester: 1,
    titleRo: "Vacanța de iarnă",
    titleEn: "Winter break",
    detailRo: "Reluarea activităților didactice: luni, 11 ianuarie 2027.",
    detailEn: "Classes resume on Monday, 11 January 2027.",
    highlight: true
  },
  {
    id: "sem1-resume",
    startDate: "2027-01-11",
    endDate: "2027-01-11",
    category: "semester",
    semester: 1,
    titleRo: "Prima zi de activități didactice după vacanța de iarnă",
    titleEn: "First day of classes after winter break"
  },
  {
    id: "sem1-verificari",
    startDate: "2027-01-11",
    endDate: "2027-01-22",
    category: "exams",
    semester: 1,
    titleRo: "Finalizarea evaluărilor tip „verificare” și comunicarea rezultatelor",
    titleEn: "Completion of 'verificare' assessments & results",
    detailRo: "Ultimele 2 săptămâni ale Semestrului I (ex. colocvii / probe pe parcurs).",
    detailEn: "Final 2 weeks of Semester I for continuous-assessment subjects.",
    highlight: true
  },
  {
    id: "sem1-exam-session",
    startDate: "2027-01-25",
    endDate: "2027-02-13",
    category: "exams",
    semester: 1,
    titleRo: "Sesiunea de examene — Semestrul I",
    titleEn: "Semester I exam session (Sesiune)",
    detailRo: "Licență IF, IFR, ID și masterat (3 săptămâni).",
    detailEn: "Undergraduate & Master exam session (3 weeks).",
    highlight: true
  },
  {
    id: "erasmus-offer",
    startDate: "2027-01-29",
    endDate: "2027-01-29",
    category: "academic",
    semester: 1,
    titleRo: "Afișarea ofertei de mobilități Erasmus+ 2027–2028",
    titleEn: "Erasmus+ 2027–2028 mobility offer published"
  },
  {
    id: "sem2-social-scholarships-apply",
    startDate: "2027-02-08",
    endDate: "2027-02-12",
    category: "finance",
    semester: 1,
    titleRo: "Dosare burse sociale disponibilizate (până la 13:00)",
    titleEn: "Available social scholarship applications (until 13:00)",
    detailRo: "Transmitere electronică către secretariatul facultății.",
    detailEn: "Submitted electronically to faculty secretariat."
  },
  {
    id: "break-intersem",
    startDate: "2027-02-15",
    endDate: "2027-02-21",
    category: "breaks",
    semester: 1,
    titleRo: "Vacanță intersemestrială (după Semestrul I)",
    titleEn: "Inter-semester break (after Semester I)",
    highlight: true
  },
  {
    id: "sem2-definitive-mobility",
    startDate: "2027-02-15",
    endDate: "2027-02-16",
    category: "academic",
    semester: 1,
    titleRo: "Cereri mobilități definitive / transferuri (depunere 15.02, soluționare 16.02)",
    titleEn: "Definitive mobility / transfer requests (submit 15 Feb, decision 16 Feb)"
  },
  {
    id: "erasmus-apply",
    startDate: "2027-02-15",
    endDate: "2027-02-26",
    category: "academic",
    semester: 1,
    titleRo: "Depunere dosare mobilități Erasmus+ 2027–2028",
    titleEn: "Erasmus+ 2027–2028 application window",
    detailRo: "Interviuri de selecție: 15–19.03 · Rezultate selecție: 26.03 · Rezultate finale: 06.04.",
    detailEn: "Interviews: 15–19 Mar · Results: 26 Mar · Final results: 6 Apr."
  },
  {
    id: "sem2-timetable-published",
    startDate: "2027-02-19",
    endDate: "2027-02-20",
    category: "semester",
    semester: 2,
    titleRo: "Afișarea orarului pentru Semestrul II",
    titleEn: "Semester II timetable published",
    highlight: true
  },

  // ── Semestrul II (Februarie – Iulie 2027) ──────────────────────────────────
  {
    id: "sem2-start",
    startDate: "2027-02-22",
    endDate: "2027-06-05",
    category: "semester",
    semester: 2,
    titleRo: "Activități didactice — Semestrul II (licență IF & IFR)",
    titleEn: "Semester II classes (22 Feb – 5 Jun 2027)",
    detailRo: "Începe luni 22.02.2027 și se finalizează sâmbătă 05.06.2027.",
    detailEn: "Starts Monday 22 Feb 2027 and ends Saturday 5 Jun 2027.",
    highlight: true
  },
  {
    id: "sem2-buget-taxa-yr1",
    startDate: "2027-02-22",
    endDate: "2027-02-22",
    category: "finance",
    semester: 2,
    titleRo: "Afișare statut financiar (buget / taxă) anul I — Semestrul II",
    titleEn: "Year I financial status (budget / tuition) for Semester II",
    detailRo: "Ierarhizarea studenților din anul I licență IF pentru ocuparea locurilor la buget.",
    detailEn: "Mid-year ranking for Year I undergraduate state-funded (buget) seats.",
    portal: "webstudent.ase.ro",
    highlight: true
  },
  {
    id: "sem2-tuition-payment",
    startDate: "2027-02-22",
    endDate: "2027-03-12",
    category: "finance",
    semester: 2,
    titleRo: "Plata taxei de școlarizare — Semestrul II",
    titleEn: "Semester II tuition fee payment window",
    detailRo: "Valabil pentru licență, masterat, doctorat și modul psihopedagogic (DPPD).",
    detailEn: "Applies to undergraduate, master, doctoral, and teaching module fees.",
    highlight: true
  },
  {
    id: "sem2-scholarships-special",
    startDate: "2027-02-22",
    endDate: "2027-02-26",
    category: "finance",
    semester: 2,
    titleRo: "Dosare burse speciale disponibilizate & activități extracurriculare (13:00)",
    titleEn: "Available special & extracurricular scholarship applications (13:00)",
    detailRo: "Rezultate: 04.03 · Finale: 07.03 · Liste finale sociale/performanță disponibilizate: 22.03.",
    detailEn: "Results: 4 Mar · Final: 7 Mar · Final social/performance lists: 22 Mar.",
    portal: "burse@ase.ro"
  },
  {
    id: "sem2-social-occasional",
    startDate: "2027-03-01",
    endDate: "2027-03-12",
    category: "finance",
    semester: 2,
    titleRo: "Dosare bursă ajutor social ocazional (îmbrăcăminte/încălțăminte) — Sem II",
    titleEn: "Semester II occasional social grant (clothing/footwear) applications",
    portal: "burse@ase.ro"
  },
  {
    id: "onef-register",
    startDate: "2027-03-08",
    endDate: "2027-04-01",
    category: "academic",
    semester: 2,
    titleRo: "Sesiunea științifică studențească (ONEF — faza locală)",
    titleEn: "Student Scientific Session (ONEF — local stage)",
    detailRo: "Înscriere lucrări: 08–21.03 · Desfășurare lucrări: 31.03–01.04.",
    detailEn: "Paper registration: 8–21 Mar · Conference dates: 31 Mar–1 Apr."
  },
  {
    id: "dorm-special-requests",
    startDate: "2027-03-30",
    endDate: "2027-04-20",
    category: "academic",
    semester: 2,
    titleRo: "Cereri cazare cazuri speciale (frați/surori, Erasmus Sem I, studenți străini)",
    titleEn: "Special dorm accommodation requests (siblings, Sem I Erasmus, international)",
    portal: "asecommodation.ase.ro"
  },
  {
    id: "electives-2027-2028",
    startDate: "2027-04-05",
    endDate: "2027-05-07",
    category: "academic",
    semester: 2,
    titleRo: "Alegerea disciplinelor opționale și facultative pentru 2027–2028",
    titleEn: "Elective & optional course selection for 2027–2028",
    detailRo: "Exprimarea opțiunilor pe pagina personală pentru anul universitar următor.",
    detailEn: "Submit course preferences for the next academic year on webstudent.",
    portal: "webstudent.ase.ro",
    highlight: true
  },
  {
    id: "ase-day-114",
    startDate: "2027-04-06",
    endDate: "2027-04-06",
    category: "academic",
    semester: 2,
    titleRo: "Ziua ASE — 114 ani",
    titleEn: "ASE Day — 114th anniversary"
  },
  {
    id: "break-easter",
    startDate: "2027-04-26",
    endDate: "2027-05-04",
    category: "breaks",
    semester: 2,
    titleRo: "Vacanța de Paște (include 1 Mai — Ziua Muncii)",
    titleEn: "Easter break (includes 1 May — Labour Day)",
    highlight: true
  },
  {
    id: "sem2-eval-teachers",
    startDate: "2027-05-10",
    endDate: "2027-05-23",
    category: "academic",
    semester: 2,
    titleRo: "Evaluarea calității activităților didactice (Sem II)",
    titleEn: "Student evaluation of teaching quality (Sem II)",
    portal: "webstudent.ase.ro"
  },
  {
    id: "sem2-eval-reps",
    startDate: "2027-05-24",
    endDate: "2027-06-06",
    category: "academic",
    semester: 2,
    titleRo: "Evaluarea studenților reprezentanți",
    titleEn: "Student representatives evaluation"
  },
  {
    id: "sem2-verificari",
    startDate: "2027-05-31",
    endDate: "2027-06-06",
    category: "exams",
    semester: 2,
    titleRo: "Ultimele probe pentru disciplinele cu evaluare tip „verificare” (Sem II)",
    titleEn: "Final assessments for 'verificare' subjects (Sem II)"
  },
  {
    id: "holiday-childrens-day",
    startDate: "2027-06-01",
    endDate: "2027-06-01",
    category: "breaks",
    semester: 2,
    titleRo: "Ziua Internațională a Copilului (zi liberă)",
    titleEn: "International Children's Day (public holiday)"
  },
  {
    id: "sem2-end",
    startDate: "2027-06-05",
    endDate: "2027-06-05",
    category: "semester",
    semester: 2,
    titleRo: "Finalizarea activităților didactice — Semestrul II",
    titleEn: "Last day of Semester II classes"
  },
  {
    id: "sem2-exam-session",
    startDate: "2027-06-07",
    endDate: "2027-06-26",
    category: "exams",
    semester: 2,
    titleRo: "Sesiunea de examene — Semestrul II (anii I & II licență)",
    titleEn: "Semester II exam session (Year I & II undergraduate)",
    detailRo: "Anul terminal licență: 07–19.06 · Anii I și II licență: 07–26.06.",
    detailEn: "Final year: 7–19 Jun · Years I & II undergraduate: 7–26 Jun.",
    highlight: true
  },

  // ── Vară & Pregătire 2027–2028 ─────────────────────────────────────────────
  {
    id: "summer-original-docs-buget",
    startDate: "2027-06-28",
    endDate: "2027-07-30",
    category: "finance",
    semester: "summer",
    titleRo: "Depunere acte studii în original pentru loc la buget",
    titleEn: "Submit original diplomas for state-funded (buget) seats",
    detailRo: "La secretariatul facultății (diploma de bacalaureat + foaia matricolă în original).",
    detailEn: "At faculty secretariat (original high-school diploma & transcript)."
  },
  {
    id: "summer-resits",
    startDate: "2027-07-05",
    endDate: "2027-07-11",
    category: "exams",
    semester: "summer",
    titleRo: "Sesiunea de reprogramare a examenelor / restanțe (anii I & II)",
    titleEn: "Resit / re-examination session (Years I & II)",
    highlight: true
  },
  {
    id: "summer-mobilities-reenroll",
    startDate: "2027-07-19",
    endDate: "2027-07-23",
    category: "academic",
    semester: "summer",
    titleRo: "Cereri mobilități definitive, reînmatriculări, reluare buget & an suplimentar",
    titleEn: "Definitive transfers, re-enrollment, budget return & supplementary year requests",
    detailRo: "Soluționare cereri: 26–29.07. Solicitările după 23 iulie nu se mai aprobă.",
    detailEn: "Decisions: 26–29 Jul. Requests after 23 July are not accepted."
  },
  {
    id: "next-year-social-scholarships",
    startDate: "2027-08-10",
    endDate: "2027-08-22",
    category: "finance",
    semester: "summer",
    titleRo: "Dosare burse sociale pentru 2027–2028 (anii II & III)",
    titleEn: "2027–2028 Sem I social scholarship applications (Years II & III)",
    detailRo: "Transmitere exclusiv online către secretariatul facultății.",
    detailEn: "Online submission to faculty secretariat."
  },
  {
    id: "next-year-timetable",
    startDate: "2027-09-20",
    endDate: "2027-09-20",
    category: "semester",
    semester: "summer",
    titleRo: "Afișarea grupelor de studiu și a orarului 2027–2028 (Sem I)",
    titleEn: "2027–2028 Semester I groups & timetable published"
  }
];
