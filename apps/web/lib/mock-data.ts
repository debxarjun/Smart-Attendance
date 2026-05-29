export const stats = [
  { label: "Registered users", value: "1,248", delta: "+42 this month", tone: "teal" },
  { label: "Today's attendance", value: "1,087", delta: "87.1% checked in", tone: "indigo" },
  { label: "Late arrivals", value: "38", delta: "-12% vs yesterday", tone: "amber" },
  { label: "Absent users", value: "161", delta: "Auto-flagged", tone: "rose" }
];

export const attendanceTrend = [
  { label: "May 15", present: 920, late: 48, absent: 91 },
  { label: "May 16", present: 974, late: 41, absent: 78 },
  { label: "May 17", present: 1002, late: 35, absent: 69 },
  { label: "May 18", present: 1054, late: 30, absent: 64 },
  { label: "May 19", present: 1087, late: 38, absent: 61 },
  { label: "May 20", present: 1022, late: 43, absent: 88 },
  { label: "May 21", present: 1094, late: 27, absent: 54 }
];

export const departmentMix = [
  { name: "Engineering", value: 468, color: "#14b8a6" },
  { name: "Design", value: 172, color: "#6366f1" },
  { name: "Operations", value: 254, color: "#f59e0b" },
  { name: "Sales", value: 193, color: "#ef4444" }
];

export const heatmap = [
  { day: "Mon", morning: 94, noon: 91, evening: 86 },
  { day: "Tue", morning: 96, noon: 92, evening: 88 },
  { day: "Wed", morning: 92, noon: 89, evening: 84 },
  { day: "Thu", morning: 95, noon: 93, evening: 90 },
  { day: "Fri", morning: 90, noon: 87, evening: 82 }
];

export const records = [
  {
    name: "Aarav Mehta",
    id: "ENG-1024",
    department: "Engineering",
    date: "2026-05-29",
    time: "08:54",
    status: "Present",
    confidence: 0.94
  },
  {
    name: "Mira Kapoor",
    id: "DES-441",
    department: "Design",
    date: "2026-05-29",
    time: "09:02",
    status: "Present",
    confidence: 0.91
  },
  {
    name: "Rohan Iyer",
    id: "OPS-090",
    department: "Operations",
    date: "2026-05-29",
    time: "09:24",
    status: "Late",
    confidence: 0.88
  },
  {
    name: "Sana Roy",
    id: "SAL-778",
    department: "Sales",
    date: "2026-05-29",
    time: "09:04",
    status: "Present",
    confidence: 0.96
  },
  {
    name: "Kabir Sen",
    id: "ENG-991",
    department: "Engineering",
    date: "2026-05-28",
    time: "08:49",
    status: "Present",
    confidence: 0.93
  },
  {
    name: "Leah Thomas",
    id: "OPS-151",
    department: "Operations",
    date: "2026-05-28",
    time: "09:31",
    status: "Late",
    confidence: 0.84
  }
];

export const activity = [
  { name: "Aarav Mehta", action: "Face match recorded", meta: "ENG-1024 at Gate A", time: "2 min ago" },
  { name: "Mira Kapoor", action: "Liveness verified", meta: "Blink check passed", time: "6 min ago" },
  { name: "Rohan Iyer", action: "Late arrival flagged", meta: "09:24, Ops floor", time: "12 min ago" },
  { name: "Sana Roy", action: "QR backup generated", meta: "Valid for 10 minutes", time: "18 min ago" }
];

export const userCalendar = Array.from({ length: 31 }, (_, index) => {
  const day = index + 1;
  const status = day % 11 === 0 ? "late" : day % 7 === 0 ? "absent" : "present";
  return { day, status };
});
