#!/usr/bin/env node
/**
 * Idempotent seed & sync script for CSIE Anul I · Informatică Economică (Seria D, E, F — Grupele 1012–1025)
 * plus official ASE 2026–2027 semesters, exam sessions, and breaks (Hotărârea CA nr. 751/21.09.2026).
 *
 * Safe to re-run:
 * - Preserves existing group IDs, memberships, attendance logs, exams, and custom notes (e.g. CSIE-F-1025, CSIE-D-1016).
 * - Updates Sem I & Sem II dates/exam windows and fills missing official breaks without duplicating existing rows.
 * - Populates rooms, subjects, components, and slots for any group that does not yet have them,
 *   using deterministic series_sync_key UUIDs so Șef de serie broadcasts sync across every group in a series.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env file not found in workspace root.");
  }
  const raw = fs.readFileSync(envPath, "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return env;
}

/** Deterministic UUIDv5-style generator (RFC 4122 v5 SHA-1 namespace) for stable series_sync_key values. */
function stableUuid(key) {
  const hash = crypto.createHash("sha1").update(`condica-ase:sync:${key}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

// ============================================================================
// Official ASE 2026–2027 Semester & Break Definitions (Hotărârea 751/21.09.2026)
// ============================================================================

const SEM1 = {
  defaultName: "semestrul I · 2026–2027",
  start_date: "2026-09-28",
  end_date: "2027-01-23", // Includes Saturday 23.01 (week 14 Saturday classes)
  exam_session_start: "2027-01-25",
  exam_session_end: "2027-02-13",
  first_week_parity: "odd",
  is_active: true,
  breaks: [
    { label: "sfântul andrei (zi liberă)", start_date: "2026-11-30", end_date: "2026-11-30" },
    { label: "ziua națională a româniei (zi liberă)", start_date: "2026-12-01", end_date: "2026-12-01" },
    { label: "vacanța de iarnă", start_date: "2026-12-21", end_date: "2027-01-10" },
    { label: "vacanță după semestrul I", start_date: "2027-02-15", end_date: "2027-02-21" }
  ]
};

const SEM2 = {
  defaultName: "semestrul II · 2026–2027",
  start_date: "2027-02-22",
  end_date: "2027-06-05", // Official end of Sem II didactic activities (05.06.2027)
  exam_session_start: "2027-06-07",
  exam_session_end: "2027-06-26", // Licență Anul I & II exam session
  first_week_parity: "odd",
  is_active: false,
  breaks: [
    { label: "vacanța de paște", start_date: "2027-04-26", end_date: "2027-05-04" },
    { label: "ziua internațională a copilului (zi liberă)", start_date: "2027-06-01", end_date: "2027-06-01" }
  ]
};

// ============================================================================
// ASE Bucharest Room Metadata Directory
// ============================================================================

const ROOM_METADATA = {
  "0319": { building: "Ion N. Angelescu", floor: "3", address: "Piața Romană nr. 6", notes: null },
  "0601": { building: "Ion N. Angelescu", floor: "6", address: "Piața Romană nr. 6", notes: null },
  "0S01A": { building: "Ion N. Angelescu", floor: "Subsol", address: "Piața Romană nr. 6", notes: "Sală de sport" },
  "0S01B": { building: "Ion N. Angelescu", floor: "Subsol", address: "Piața Romană nr. 6", notes: "Sală de sport" },
  "0S02A": { building: "Ion N. Angelescu", floor: "Subsol", address: "Piața Romană nr. 6", notes: "Sală de sport" },
  "0S02B": { building: "Ion N. Angelescu", floor: "Subsol", address: "Piața Romană nr. 6", notes: "Sală de sport" },
  "0S02C": { building: "Ion N. Angelescu", floor: "Subsol", address: "Piața Romană nr. 6", notes: "Sală de sport" },
  "1203": { building: "Mihai Eminescu", floor: "2", address: "Bd. Dacia nr. 41", notes: null },
  "2001A": { building: "Virgil Madgearu", floor: "0", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2012": { building: "Virgil Madgearu", floor: "0", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2013A": { building: "Virgil Madgearu", floor: "0", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2013B": { building: "Virgil Madgearu", floor: "0", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2016": { building: "Virgil Madgearu", floor: "0", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2102": { building: "Virgil Madgearu", floor: "1", address: "Calea Dorobanților nr. 15-17", notes: "Amfiteatru" },
  "2104": { building: "Virgil Madgearu", floor: "1", address: "Calea Dorobanților nr. 15-17", notes: "Amfiteatru" },
  "2201": { building: "Virgil Madgearu", floor: "2", address: "Calea Dorobanților nr. 15-17", notes: "Amfiteatru" },
  "2202": { building: "Virgil Madgearu", floor: "2", address: "Calea Dorobanților nr. 15-17", notes: "Amfiteatru" },
  "2209": { building: "Virgil Madgearu", floor: "2", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2211": { building: "Virgil Madgearu", floor: "2", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2212": { building: "Virgil Madgearu", floor: "2", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2214": { building: "Virgil Madgearu", floor: "2", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2215": { building: "Virgil Madgearu", floor: "2", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2302": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2303": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2304": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2305": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2316": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2317": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2319": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2320": { building: "Virgil Madgearu", floor: "3", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2415": { building: "Virgil Madgearu", floor: "4", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2604": { building: "Virgil Madgearu", floor: "6", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2608": { building: "Virgil Madgearu", floor: "6", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2710": { building: "Virgil Madgearu", floor: "7", address: "Calea Dorobanților nr. 15-17", notes: null },
  "2717": { building: "Virgil Madgearu", floor: "7", address: "Calea Dorobanților nr. 15-17", notes: "Amfiteatru" },
  "3 M VII": { building: "Mihail Moxa", floor: "4", address: "Str. Mihail Moxa nr. 5-7", notes: "Amfiteatru Moxa" },
  "6001C": { building: "Constantin Bărbulescu", floor: "0", address: "Str. Stanislav Cihoschi nr. 9", notes: "Sală de sport" },
  "6201": { building: "Constantin Bărbulescu", floor: "2", address: "Str. Stanislav Cihoschi nr. 9", notes: "Sală de sport" },
  "6201C": { building: "Constantin Bărbulescu", floor: "2", address: "Str. Stanislav Cihoschi nr. 9", notes: "Sală de sport" },
  "B203": { building: "Piața Romană 7 (Corp B)", floor: "2", address: "Piața Romană nr. 7", notes: null }
};

// ============================================================================
// Subject Catalog (CSIE · Anul I · Informatică Economică · Semestrul I)
// ============================================================================

const SUBJECT_META = {
  algebra: { name: "algebră", short_name: "algebră", ects_credits: 4, color: "#7f6ea6" },
  bco: { name: "bazele cercetărilor operaționale", short_name: "bco", ects_credits: 5, color: "#6e8ca6" },
  bpc: { name: "bazele programării calculatoarelor", short_name: "bpc", ects_credits: 4, color: "#7fa890" },
  bti: { name: "bazele tehnologiei informației", short_name: "bti", ects_credits: 4, color: "#8f7fa8" },
  economie: { name: "economie", short_name: "economie", ects_credits: 3, color: "#c9a86a" },
  sport: { name: "educație fizică și sport", short_name: "sport", ects_credits: 1, color: "#7f9ab8" },
  conta: { name: "introducere în contabilitate", short_name: "conta", ects_credits: 3, color: "#b8826b" },
  engleza: { name: "limba engleză", short_name: "engleză", ects_credits: 2, color: "#6b9eb8" },
  statistica: { name: "statistică", short_name: "statistică", ects_credits: 5, color: "#b86b7a" }
};

// Preserve existing series_sync_key values already set on CSIE-F-1025
const SYNC_KEY_OVERRIDES = {
  "Seria F:subject:algebra": "2f9f073c-92f0-4ec2-95f7-1e5531671b6a",
  "Seria F:lecture:algebra": "c2036e83-f604-4a13-97d4-fad2c697542f"
};

function syncKeyFor(series, scope, subjectKey) {
  const k = `${series}:${scope}:${subjectKey}`;
  return SYNC_KEY_OVERRIDES[k] ?? stableUuid(k);
}

const SLOTS_TIME = {
  1: ["07:30", "09:00"],
  2: ["09:10", "10:40"],
  3: ["10:50", "12:20"],
  4: ["12:30", "14:00"],
  5: ["14:10", "15:40"],
  6: ["15:50", "17:20"],
  7: ["17:30", "19:00"]
};

// Helper to construct a slot tuple: [subjectKey, dayOfWeek, slotIndex, parity, roomCode, professor]
// ============================================================================
// Complete Official Timetables (Seria D, Seria E, Seria F)
// ============================================================================

const SERIES_DATA = [
  {
    faculty: "CSIE",
    series: "Seria D",
    lectures: {
      bti: { day: 1, slot: 6, room: "2102", prof: "Gheorghe Mihai" },
      conta: { day: 2, slot: 1, room: "2102", prof: "Pitulice Ileana Cosmina" },
      bpc: { day: 2, slot: 4, room: "2201", prof: "Stoica Marian" },
      statistica: { day: 3, slot: 4, room: "2102", prof: "Mihai Mihaela" },
      algebra: { day: 4, slot: 2, room: "2104", prof: "Ureche (Tudorache) Ana Daniela" },
      bco: { day: 5, slot: 6, room: "2102", prof: "Băncescu Mioara" },
      economie: { day: 6, slot: 5, room: "2104", prof: "Molanescu Anca Gabriela" }
    },
    groups: {
      "1012": [
        ["sport", 1, 4, "all", "6001C", "Zamfir"],
        ["statistica", 1, 5, "all", "2604", "Vasile"],
        ["economie", 2, 2, "odd", "2710", "Molanescu"],
        ["bti", 2, 2, "even", "2016", "Constantinescu"],
        ["engleza", 2, 3, "all", "2303", "Bourbonnais"],
        ["conta", 3, 3, "odd", "2710", "Levanti"],
        ["algebra", 3, 3, "even", "2604", "Tudorache"],
        ["bpc", 4, 1, "all", "2319", "Sîrghi"],
        ["bco", 5, 5, "all", "2211", "Băncescu"]
      ],
      "1013": [
        ["conta", 1, 5, "even", "2317", "Tănase"],
        ["bti", 2, 2, "odd", "2016", "Constantinescu"],
        ["algebra", 2, 2, "even", "2415", "Tudorache"],
        ["engleza", 3, 2, "all", "2415", "Bourbonnais"],
        ["statistica", 3, 3, "all", "2303", "Vasile"],
        ["sport", 3, 5, "all", "6001C", "Zamfir"],
        ["bpc", 4, 1, "all", "2317", "Șurubariu"],
        ["bco", 4, 3, "all", "2710", "Georgescu"],
        ["economie", 6, 4, "odd", "2012", "Molanescu"]
      ],
      "1014": [
        ["engleza", 1, 5, "all", "2415", "Bourbonnais"],
        ["bpc", 2, 2, "all", "2317", "Lupescu"],
        ["algebra", 2, 3, "odd", "2415", "Tudorache"],
        ["bti", 2, 3, "even", "2016", "Constantinescu"],
        ["bco", 3, 3, "all", "2001A", "Băncescu"],
        ["statistica", 3, 5, "all", "2303", "Vasile"],
        ["conta", 4, 1, "odd", "2302", "Levanti"],
        ["sport", 5, 3, "all", "0S02C", "Chiru"],
        ["economie", 6, 4, "even", "2012", "Molanescu"]
      ],
      "1015": [
        ["bpc", 1, 5, "all", "2319", "Lupescu"],
        ["statistica", 2, 2, "all", "2320", "Vasile"],
        ["bti", 2, 3, "odd", "2016", "Constantinescu"],
        ["algebra", 2, 3, "even", "2415", "Tudorache"],
        ["bco", 3, 2, "all", "2317", "Băncescu"],
        ["engleza", 3, 3, "all", "2304", "Bourbonnais"],
        ["sport", 5, 4, "all", "0S02B", "Chiru"],
        ["conta", 5, 5, "odd", "2303", "Tănase"],
        ["economie", 6, 6, "odd", "2012", "Molanescu"]
      ],
      "1016": [
        ["conta", 1, 5, "odd", "2317", "Tănase"],
        ["bti", 1, 5, "even", "2013A", "Gheorghe"],
        ["algebra", 2, 2, "odd", "2415", "Tudorache"],
        ["engleza", 2, 3, "all", "1203", "Condruz-Băcescu"],
        ["bpc", 3, 5, "all", "2320", "Stoica"],
        ["sport", 4, 3, "all", "6201", "Chiru"],
        ["bco", 5, 4, "all", "2319", "Băncescu"],
        ["statistica", 5, 5, "all", "2215", "Vasile"],
        ["economie", 6, 6, "even", "2012", "Molanescu"]
      ]
    }
  },
  {
    faculty: "CSIE",
    series: "Seria E",
    lectures: {
      algebra: { day: 1, slot: 1, room: "2201", prof: "Vegheș Ovidiu" },
      bti: { day: 1, slot: 3, room: "2201", prof: "Timofte Carmen-Manuela" },
      bpc: { day: 2, slot: 3, room: "2201", prof: "Mircea Marinela" },
      conta: { day: 3, slot: 3, room: "2102", prof: "Manea Cristina-Lidia" },
      economie: { day: 4, slot: 1, room: "2102", prof: "Molanescu Anca Gabriela" },
      bco: { day: 5, slot: 5, room: "2102", prof: "Delcea Camelia" },
      statistica: { day: 6, slot: 6, room: "2104", prof: "Sacală Mihail-Dumitru" }
    },
    groups: {
      "1017": [
        ["bpc", 1, 4, "all", "2319", "Lupescu"],
        ["sport", 2, 2, "all", "0S02C", "Zamfir"],
        ["bti", 2, 4, "odd", "2016", "Constantinescu"],
        ["algebra", 2, 4, "even", "2415", "Vegheș"],
        ["engleza", 3, 4, "all", "2214", "Bourbonnais"],
        ["economie", 4, 2, "odd", "2214", "Molanescu"],
        ["conta", 4, 2, "even", "2302", "Neacșu"],
        ["bco", 5, 4, "all", "2212", "Delcea"],
        ["statistica", 6, 4, "all", "2608", "Alexander"]
      ],
      "1018": [
        ["engleza", 1, 4, "all", "2415", "Bourbonnais"],
        ["sport", 2, 1, "all", "0S02A", "Zamfir"],
        ["algebra", 2, 4, "odd", "2415", "Vegheș"],
        ["bti", 2, 4, "even", "2016", "Constantinescu"],
        ["conta", 3, 4, "odd", "2302", "Manea"],
        ["economie", 4, 2, "even", "2214", "Molanescu"],
        ["bco", 5, 3, "all", "2209", "Delcea"],
        ["bpc", 5, 4, "all", "2316", "Muraru"],
        ["statistica", 6, 5, "all", "2608", "Alexander"]
      ],
      "1019": [
        ["engleza", 2, 1, "all", "2302", "Bourbonnais"],
        ["economie", 2, 2, "even", "2710", "Molanescu"],
        ["sport", 2, 4, "all", "0S01B", "Chiru"],
        ["conta", 3, 4, "even", "2302", "Manea"],
        ["algebra", 4, 2, "odd", "2012", "Vegheș"],
        ["bti", 4, 2, "even", "2317", "Vasiliu"],
        ["bco", 5, 4, "all", "2211", "Durnoi"],
        ["bpc", 5, 6, "all", "2013A", "Mogoș"],
        ["statistica", 6, 7, "all", "2608", "Alexander"]
      ],
      "1020": [
        ["algebra", 1, 2, "odd", "1203", "Vegheș"],
        ["bti", 1, 2, "even", "2305", "Vasiliu"],
        ["engleza", 1, 4, "all", "2604", "Condruz-Băcescu"],
        ["bpc", 2, 4, "all", "1203", "Muraru"],
        ["sport", 2, 5, "all", "6201C", "Iacobini"],
        ["economie", 3, 4, "odd", "2305", "Molanescu"],
        ["conta", 4, 2, "odd", "2302", "Neacșu"],
        ["bco", 5, 3, "all", "2013A", "Durnoi"],
        ["statistica", 5, 4, "all", "B203", "Sacală"]
      ],
      "1021": [
        ["bti", 1, 2, "odd", "2305", "Vasiliu"],
        ["algebra", 1, 2, "even", "1203", "Vegheș"],
        ["engleza", 2, 4, "all", "2302", "Bourbonnais"],
        ["bpc", 2, 5, "all", "2320", "Mircea"],
        ["conta", 3, 4, "odd", "2303", "Stoica"],
        ["economie", 3, 4, "even", "2305", "Molanescu"],
        ["bco", 4, 2, "all", "2211", "Durnoi"],
        ["sport", 5, 4, "all", "0S01A", "Iacobini"],
        ["statistica", 5, 6, "all", "2415", "Sacală"]
      ]
    }
  },
  {
    faculty: "CSIE",
    series: "Seria F",
    lectures: {
      bco: { day: 2, slot: 6, room: "0601", prof: "Păun Ramona Mihaela" },
      conta: { day: 2, slot: 7, room: "3 M VII", prof: "Ștefănescu Aurelia" },
      bpc: { day: 3, slot: 6, room: "2201", prof: "Stoica Marian" },
      algebra: { day: 4, slot: 1, room: "2717", prof: "Dedu Silvia Cristina" },
      bti: { day: 5, slot: 4, room: "2717", prof: "Zota Răzvan" },
      economie: { day: 5, slot: 6, room: "2202", prof: "Papuc Chiva Marilena" },
      statistica: { day: 6, slot: 4, room: "0319", prof: "Sacală Mihail-Dumitru" }
    },
    groups: {
      "1022": [
        ["engleza", 1, 1, "all", "2302", "Bourbonnais"],
        ["bpc", 1, 2, "all", "2317", "Stoica"],
        ["bco", 2, 5, "all", "2212", "Păun"],
        ["conta", 3, 5, "odd", "2304", "Stoica"],
        ["algebra", 4, 3, "odd", "2304", "Tudorache"],
        ["economie", 4, 3, "even", "2211", "Papuc"],
        ["sport", 5, 3, "all", "0S02B", "Iacobini"],
        ["bti", 5, 5, "odd", "1203", "Zota"],
        ["statistica", 6, 5, "all", "2604", "Sacală"]
      ],
      "1023": [
        // Note: Official Seria F sheet omits Educație fizică și sport for Grupa 1023
        ["bpc", 1, 1, "all", "2317", "Stoica"],
        ["engleza", 2, 5, "all", "2415", "Bourbonnais"],
        ["bco", 3, 5, "all", "2212", "Păun"],
        ["economie", 4, 2, "even", "2304", "Papuc"],
        ["conta", 4, 3, "odd", "2302", "Neacșu"],
        ["algebra", 4, 3, "even", "2304", "Tudorache"],
        ["bti", 5, 5, "even", "1203", "Zota"],
        ["statistica", 6, 3, "all", "2604", "Sacală"]
      ],
      "1024": [
        ["bti", 1, 1, "odd", "2320", "Vasiliu"],
        ["engleza", 1, 2, "all", "2302", "Bourbonnais"],
        ["sport", 1, 3, "all", "6001C", "Zamfir"],
        ["bpc", 2, 5, "all", "2305", "Muraru"],
        ["algebra", 3, 5, "odd", "2302", "Tudorache"],
        ["conta", 3, 5, "even", "2304", "Manea"],
        ["bco", 4, 2, "all", "2319", "Păun"],
        ["economie", 4, 3, "odd", "2211", "Papuc"],
        ["statistica", 5, 5, "all", "B203", "Sacală"]
      ],
      "1025": [
        ["conta", 1, 1, "odd", "2212", "Stoica"],
        ["bti", 1, 1, "even", "2320", "Vasiliu"],
        ["sport", 3, 4, "all", "6201C", "Zamfir"],
        ["engleza", 3, 5, "all", "2211", "Bourbonnais"],
        ["economie", 4, 2, "odd", "2304", "Papuc"],
        ["algebra", 4, 2, "even", "2012", "Vegheș"],
        ["bco", 4, 3, "all", "2319", "Păun"],
        ["bpc", 5, 5, "all", "2013B", "Muraru"],
        ["statistica", 6, 3, "all", "2608", "Alexander"]
      ]
    }
  }
];

function normalizeKey(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchSubjectKeyByName(name) {
  const norm = normalizeKey(name);
  if (norm.includes("algebra")) return "algebra";
  if (norm.includes("cercetarilor operationale")) return "bco";
  if (norm.includes("programarii calculatoarelor")) return "bpc";
  if (norm.includes("tehnologiei informatiei")) return "bti";
  if (norm.includes("contabilitate")) return "conta";
  if (norm.includes("educatie fizica") || norm.includes("sport")) return "sport";
  if (norm.includes("engleza")) return "engleza";
  if (norm.includes("statistica")) return "statistica";
  if (norm.includes("economie")) return "economie";
  return null;
}

async function ensureBreaks(sb, semesterId, expectedBreaks) {
  const { data: existing, error } = await sb
    .from("semester_breaks")
    .select("*")
    .eq("semester_id", semesterId);
  if (error) throw error;

  let added = 0;
  for (const brk of expectedBreaks) {
    const found = (existing ?? []).some(
      (row) => row.start_date === brk.start_date && row.end_date === brk.end_date
    );
    if (!found) {
      const { error: insertErr } = await sb.from("semester_breaks").insert({
        semester_id: semesterId,
        label: brk.label,
        start_date: brk.start_date,
        end_date: brk.end_date
      });
      if (insertErr) throw insertErr;
      added++;
    }
  }
  return added;
}

async function ensureRooms(sb, groupId, roomCodes) {
  const { data: existing, error } = await sb.from("rooms").select("*").eq("group_id", groupId);
  if (error) throw error;

  const byCode = new Map((existing ?? []).map((r) => [r.code.trim().toUpperCase(), r]));
  let created = 0;
  let enriched = 0;

  for (const rawCode of roomCodes) {
    const code = rawCode.trim().toUpperCase();
    const meta = ROOM_METADATA[code] ?? ROOM_METADATA[rawCode] ?? {
      building: null,
      floor: null,
      address: null,
      notes: null
    };
    const existingRoom = byCode.get(code);
    if (existingRoom) {
      // Only fill missing address without overwriting custom notes/building/floor
      if (!existingRoom.address && meta.address) {
        const { error: updErr } = await sb
          .from("rooms")
          .update({ address: meta.address })
          .eq("id", existingRoom.id);
        if (updErr) throw updErr;
        enriched++;
      }
      continue;
    }

    const { data: inserted, error: insErr } = await sb
      .from("rooms")
      .insert({
        group_id: groupId,
        code,
        building: meta.building,
        floor: meta.floor,
        address: meta.address,
        notes: meta.notes
      })
      .select("*")
      .single();
    if (insErr) throw insErr;
    byCode.set(code, inserted);
    created++;
  }

  return { byCode, created, enriched };
}

async function main() {
  const env = loadEnv();
  const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const startedAt = new Date().toISOString();
  const seededNewGroupIds = [];
  const summary = {
    groupsCreated: 0,
    semestersCreated: 0,
    semestersUpdated: 0,
    breaksAdded: 0,
    roomsCreated: 0,
    roomsEnriched: 0,
    subjectsCreated: 0,
    componentsCreated: 0,
    slotsCreated: 0,
    slotsLinked: 0
  };

  for (const seriesBlock of SERIES_DATA) {
    const { faculty, series, lectures, groups } = seriesBlock;
    const seriesLetter = series.replace(/^Seria\s+/i, "").trim().toUpperCase();

    for (const [groupCode, seminars] of Object.entries(groups)) {
      const slug = `${faculty}-${seriesLetter}-${groupCode}`;

      // 1. Ensure group exists
      const { data: existingGroups, error: grpErr } = await sb
        .from("groups")
        .select("*")
        .ilike("faculty", faculty)
        .ilike("series", series)
        .ilike("group_code", groupCode)
        .limit(1);
      if (grpErr) throw grpErr;

      let group = existingGroups?.[0] ?? null;
      let isNewGroup = false;
      if (!group) {
        const { data: created, error: createGrpErr } = await sb
          .from("groups")
          .insert({ faculty, series, group_code: groupCode, code: slug })
          .select("*")
          .single();
        if (createGrpErr) throw createGrpErr;
        group = created;
        isNewGroup = true;
        summary.groupsCreated++;
        console.log(`[+] Created group ${slug}`);
      } else {
        console.log(`[=] Existing group ${slug} (${group.id})`);
      }

      // 2. Ensure Sem I and Sem II exist with official 2026-2027 dates & exam sessions
      const { data: existingSems, error: semErr } = await sb
        .from("semesters")
        .select("*")
        .eq("group_id", group.id);
      if (semErr) throw semErr;

      let sem1 = (existingSems ?? []).find((s) => s.start_date.startsWith("2026-09")) ?? null;
      if (!sem1) {
        const { data: created, error: insSem1Err } = await sb
          .from("semesters")
          .insert({
            group_id: group.id,
            name: SEM1.defaultName,
            start_date: SEM1.start_date,
            end_date: SEM1.end_date,
            exam_session_start: SEM1.exam_session_start,
            exam_session_end: SEM1.exam_session_end,
            first_week_parity: SEM1.first_week_parity,
            is_active: true
          })
          .select("*")
          .single();
        if (insSem1Err) throw insSem1Err;
        sem1 = created;
        summary.semestersCreated++;
      } else {
        const needsUpdate =
          sem1.end_date !== SEM1.end_date ||
          sem1.exam_session_start !== SEM1.exam_session_start ||
          sem1.exam_session_end !== SEM1.exam_session_end;
        if (needsUpdate) {
          const { data: updated, error: updErr } = await sb
            .from("semesters")
            .update({
              end_date: SEM1.end_date,
              exam_session_start: SEM1.exam_session_start,
              exam_session_end: SEM1.exam_session_end
            })
            .eq("id", sem1.id)
            .select("*")
            .single();
          if (updErr) throw updErr;
          sem1 = updated;
          summary.semestersUpdated++;
        }
      }

      let sem2 = (existingSems ?? []).find((s) => s.start_date.startsWith("2027-02")) ?? null;
      if (!sem2) {
        const { data: created, error: insSem2Err } = await sb
          .from("semesters")
          .insert({
            group_id: group.id,
            name: SEM2.defaultName,
            start_date: SEM2.start_date,
            end_date: SEM2.end_date,
            exam_session_start: SEM2.exam_session_start,
            exam_session_end: SEM2.exam_session_end,
            first_week_parity: SEM2.first_week_parity,
            is_active: false
          })
          .select("*")
          .single();
        if (insSem2Err) throw insSem2Err;
        sem2 = created;
        summary.semestersCreated++;
      } else {
        const needsUpdate =
          sem2.end_date !== SEM2.end_date ||
          sem2.exam_session_start !== SEM2.exam_session_start ||
          sem2.exam_session_end !== SEM2.exam_session_end;
        if (needsUpdate) {
          const { data: updated, error: updErr } = await sb
            .from("semesters")
            .update({
              end_date: SEM2.end_date,
              exam_session_start: SEM2.exam_session_start,
              exam_session_end: SEM2.exam_session_end
            })
            .eq("id", sem2.id)
            .select("*")
            .single();
          if (updErr) throw updErr;
          sem2 = updated;
          summary.semestersUpdated++;
        }
      }

      // 3. Ensure official breaks on both Sem I and Sem II
      summary.breaksAdded += await ensureBreaks(sb, sem1.id, SEM1.breaks);
      summary.breaksAdded += await ensureBreaks(sb, sem2.id, SEM2.breaks);

      // 4. Collect all rooms needed by this group and ensure they exist in rooms table
      const roomCodeSet = new Set();
      for (const lec of Object.values(lectures)) roomCodeSet.add(lec.room);
      for (const sem of seminars) roomCodeSet.add(sem[4]);
      const { byCode: roomsByCode, created: rc, enriched: re } = await ensureRooms(sb, group.id, roomCodeSet);
      summary.roomsCreated += rc;
      summary.roomsEnriched += re;

      // 5. Check existing subjects for Sem I
      const { data: existingSubjects, error: subErr } = await sb
        .from("subjects")
        .select("*")
        .eq("semester_id", sem1.id)
        .eq("is_personal", false)
        .is("deleted_at", null);
      if (subErr) throw subErr;

      // If group already has subjects (like CSIE-F-1025), preserve them untouched and only link sync keys & missing room_ids
      if ((existingSubjects ?? []).length > 0) {
        const subjectIds = existingSubjects.map((s) => s.id);
        const { data: existingComps, error: cErr } = await sb
          .from("subject_components")
          .select("*")
          .in("subject_id", subjectIds)
          .is("deleted_at", null);
        if (cErr) throw cErr;

        const compIds = (existingComps ?? []).map((c) => c.id);
        const { data: existingSlots, error: slErr } = await sb
          .from("schedule_slots")
          .select("*")
          .in("component_id", compIds)
          .is("deleted_at", null);
        if (slErr) throw slErr;

        for (const subj of existingSubjects) {
          const skey = matchSubjectKeyByName(subj.name);
          if (!skey) continue;
          const expectedSubSync = syncKeyFor(series, "subject", skey);
          if (!subj.series_sync_key) {
            await sb.from("subjects").update({ series_sync_key: expectedSubSync }).eq("id", subj.id);
          }

          const comps = (existingComps ?? []).filter((c) => c.subject_id === subj.id);
          for (const comp of comps) {
            if (comp.kind === "lecture" && !comp.series_sync_key) {
              await sb
                .from("subject_components")
                .update({ series_sync_key: syncKeyFor(series, "lecture", skey) })
                .eq("id", comp.id);
            }
            const cSlots = (existingSlots ?? []).filter((sl) => sl.component_id === comp.id);
            for (const sl of cSlots) {
              const patch = {};
              if (comp.kind === "lecture" && !sl.series_sync_key) {
                patch.series_sync_key = syncKeyFor(series, "lecture-slot", skey);
              }
              if (!sl.room_id) {
                const fallbackCode = sl.room_label_fallback?.trim().toUpperCase();
                const matchedRoom = fallbackCode ? roomsByCode.get(fallbackCode) : null;
                if (matchedRoom) {
                  patch.room_id = matchedRoom.id;
                  patch.room_label_fallback = null;
                } else if (comp.default_room_id) {
                  patch.room_id = comp.default_room_id;
                }
              }
              if (Object.keys(patch).length > 0) {
                await sb.from("schedule_slots").update(patch).eq("id", sl.id);
                if (patch.room_id) summary.slotsLinked++;
              }
            }
          }
        }
        console.log(`    Preserved existing ${existingSubjects.length} subjects for ${slug} (synced keys & rooms).`);
        continue;
      }

      // 6. Seed subjects, components, and slots for this group
      if (isNewGroup || groupCode === "1016") {
        seededNewGroupIds.push(group.id);
      }

      // Build list of subject keys active for this group
      const seminarBySubject = new Map();
      for (const entry of seminars) {
        seminarBySubject.set(entry[0], entry);
      }
      const subjectKeys = Object.keys(SUBJECT_META).filter(
        (key) => Boolean(lectures[key]) || seminarBySubject.has(key)
      );

      for (const skey of subjectKeys) {
        const meta = SUBJECT_META[skey];
        const lec = lectures[skey] ?? null;
        const semEntry = seminarBySubject.get(skey) ?? null;

        const subjectProfRaw = lec ? lec.prof : semEntry ? semEntry[5] : null;
        const subjectProf = subjectProfRaw ? subjectProfRaw.toLowerCase() : null;
        const defaultRoomCode = lec ? lec.room : semEntry ? semEntry[4] : null;
        const defaultRoomId = defaultRoomCode ? roomsByCode.get(defaultRoomCode.toUpperCase())?.id ?? null : null;

        const { data: createdSubj, error: insSubErr } = await sb
          .from("subjects")
          .insert({
            semester_id: sem1.id,
            owner_id: null,
            is_personal: false,
            name: meta.name,
            short_name: meta.short_name,
            professor_name: subjectProf,
            ects_credits: meta.ects_credits,
            color: meta.color,
            default_room_id: defaultRoomId,
            series_sync_key: syncKeyFor(series, "subject", skey)
          })
          .select("*")
          .single();
        if (insSubErr) throw insSubErr;
        summary.subjectsCreated++;

        // Lecture component + slot
        if (lec) {
          const lecRoomId = roomsByCode.get(lec.room.toUpperCase())?.id ?? null;
          const [startTime, endTime] = SLOTS_TIME[lec.slot];

          const { data: lecComp, error: insLecCompErr } = await sb
            .from("subject_components")
            .insert({
              subject_id: createdSubj.id,
              kind: "lecture",
              label: null,
              required_count: 4,
              total_possible: 14,
              default_room_id: lecRoomId,
              series_sync_key: syncKeyFor(series, "lecture", skey)
            })
            .select("*")
            .single();
          if (insLecCompErr) throw insLecCompErr;
          summary.componentsCreated++;

          const { error: insLecSlotErr } = await sb.from("schedule_slots").insert({
            component_id: lecComp.id,
            day_of_week: lec.day,
            start_time: startTime,
            end_time: endTime,
            room_id: lecRoomId,
            parity: "all",
            series_sync_key: syncKeyFor(series, "lecture-slot", skey)
          });
          if (insLecSlotErr) throw insLecSlotErr;
          summary.slotsCreated++;
        }

        // Seminar or Sport component + slot
        if (semEntry) {
          const [, day, slotIdx, parity, roomCode, prof] = semEntry;
          const semRoomId = roomsByCode.get(roomCode.toUpperCase())?.id ?? null;
          const [startTime, endTime] = SLOTS_TIME[slotIdx];
          const isSport = skey === "sport";

          const { data: semComp, error: insSemCompErr } = await sb
            .from("subject_components")
            .insert({
              subject_id: createdSubj.id,
              kind: isSport ? "sport" : "seminar",
              label: null,
              required_count: isSport ? 10 : 0,
              total_possible: parity === "all" ? 14 : 7,
              default_room_id: semRoomId
            })
            .select("*")
            .single();
          if (insSemCompErr) throw insSemCompErr;
          summary.componentsCreated++;

          const { error: insSemSlotErr } = await sb.from("schedule_slots").insert({
            component_id: semComp.id,
            day_of_week: day,
            start_time: startTime,
            end_time: endTime,
            room_id: semRoomId,
            parity
          });
          if (insSemSlotErr) throw insSemSlotErr;
          summary.slotsCreated++;
        }
      }
      console.log(`    Seeded ${subjectKeys.length} subjects for ${slug}.`);
    }
  }

  // Clean up bulk-seed change_log noise (actor_id is null, created during this script run)
  const { error: cleanLogErr } = await sb
    .from("change_log")
    .delete()
    .is("actor_id", null)
    .gte("created_at", startedAt);
  if (cleanLogErr) {
    console.warn("Warning cleaning seed change_log:", cleanLogErr.message);
  }

  console.log("\n=== SEED COMPLETE ===");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
