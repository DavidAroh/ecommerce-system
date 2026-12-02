// Fictional UI fixtures only. Replace with seller order API responses when a backend exists.
// step = completed fulfilment stages: 0 placed, 1 accepted, 2 at hub, 3 ready, 4 handed over.
import { faculty } from "./seller-data.js";
import { loadProgress } from "./seller-order-store.js";

export const HUBS = [
  "Central Library Desk B",
  "Faculty Quad Hub Desk 1",
  "SUB Custody Desk",
];
const ATTENDANTS = {
  "Central Library Desk B": "Comrade Ezekiel",
  "Faculty Quad Hub Desk 1": "Miss Beatrice",
  "SUB Custody Desk": "Bro Dennis",
};

export const BOOKS = {
  fluid: {
    course: "ENG 305",
    title: "Applied Fluid Mechanics & Hydraulics",
    edition: "6th Edition",
    condition: "Like New",
    format: "6th Edition Metric (Paperback)",
    isbn: "978-978-8422-11-4",
    department: "Department of Mechanical Engineering",
    level: "300 Level Core Textbook",
    price: 8500,
    cover: "assets/books/catalog-01.jpg",
    badge: "Core",
    annotations: "Clean • No markings",
  },
  thermo: {
    course: "ENG 201",
    title: "Engineering Thermodynamics",
    edition: "4th Edition",
    condition: "Good",
    format: "4th Edition (Paperback)",
    isbn: "978-978-5521-07-3",
    department: "Faculty of Engineering",
    level: "200 Level Core Textbook",
    price: 6000,
    cover: "assets/books/catalog-02.jpg",
    badge: "Core",
    annotations: "Light pencil notes",
  },
  maths: {
    course: "ENG 101",
    title: "Advanced Engineering Mathematics",
    edition: "4th Edition",
    condition: "Like New",
    format: "4th Compendium Edition (Paperback)",
    isbn: "978-978-1994-02-1",
    department: "Faculty-Wide Foundation",
    level: "100 Level Supplementary Monograph",
    price: 9500,
    cover: "assets/books/catalog-04.jpg",
    badge: "Core",
    annotations: "Clean • No markings",
  },
  lab: {
    course: "MCE 304",
    title: "MCE 304 Laboratory Compendium",
    edition: "2024 Edition",
    condition: "Faculty Print (New)",
    chip: "Spiral Bound",
    format: "Spiral Compendium",
    isbn: "N/A (Faculty print)",
    department: "Mechanical Engineering",
    level: "300 Level Practicum Guide",
    price: 3500,
    cover: "assets/books/catalog-03.jpg",
    badge: "Lab",
    annotations: "Unmarked",
  },
  materials: {
    course: "MCE 202",
    title: "Mechanics of Materials",
    edition: "5th Edition",
    condition: "Fair",
    format: "5th Edition (Paperback)",
    isbn: "978-978-3112-90-5",
    department: "Mechanical Engineering",
    level: "200 Level Core Textbook",
    price: 4200,
    cover: "assets/books/catalog-05.jpg",
    badge: "Core",
    annotations: "Highlighting on some pages",
  },
  cad: {
    course: "MECH 401",
    title: "CAD & Solid Modeling Manual",
    edition: "Special Edition",
    condition: "Clean",
    format: "Special Edition (Paperback)",
    isbn: "978-978-6403-15-8",
    department: "Mechanical Engineering",
    level: "400 Level Prescribed Reading",
    price: 4500,
    cover: "assets/books/catalog-06.jpg",
    badge: "Core",
    annotations: "Clean • No markings",
  },
  thermo2: {
    course: "ENG 203",
    title: "Fundamentals of Engineering Thermodynamics",
    edition: "8th Revised Edition",
    condition: "Like New (Verified)",
    format: "8th Revised Edition (Hardcover)",
    isbn: "978-978-4399-28-0",
    department: "Mechanical / Chemical Dept.",
    level: "200 Level Prescribed Reading",
    price: 7200,
    cover: "assets/books/catalog-02.jpg",
    badge: "Prescribed",
    annotations: "Clean • No markings",
  },
};
const BOOK_KEYS = Object.keys(BOOKS);

/* ---------- Time helpers ---------- */
const toMinutes = (time) => {
  const [, h, m, p] = time.match(/(\d+):(\d+) (AM|PM)/);
  return ((Number(h) % 12) + (p === "PM" ? 12 : 0)) * 60 + Number(m);
};
const fromMinutes = (total) => {
  const minutes = total % 1440;
  const h24 = Math.floor(minutes / 60);
  return `${String(h24 % 12 || 12).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")} ${h24 >= 12 ? "PM" : "AM"}`;
};
const buildTimes = (placed, step) => {
  const base = toMinutes(placed);
  const times = {};
  if (step >= 1) times.accept = fromMinutes(base + 40);
  if (step >= 2) times.deposit = fromMinutes(base + 130);
  if (step >= 3) times.ready = fromMinutes(base + 150);
  if (step >= 4) times.handover = fromMinutes(base + 240);
  return times;
};
export const nowTime = () =>
  new Date()
    .toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })
    .toUpperCase();

/* ---------- Hand-written orders (from the Figma) ---------- */
const BUYERS = {
  tariere: {
    name: "Tariere A.",
    matric: "DE.2021/4982",
    level: 300,
    dept: "Mechanical Engineering",
  },
  godspower: {
    name: "Godspower N.",
    matric: "DE.2022/1109",
    level: 200,
    dept: "Mechanical Engineering",
  },
  kome: {
    name: "Kome E.",
    matric: "DE.2023/8491",
    level: 100,
    dept: "General Engineering",
  },
  victor: {
    name: "Victor I.",
    matric: "DE.2021/3044",
    level: 300,
    dept: "Mechanical Engineering",
  },
  praise: {
    name: "Praise B.",
    matric: "DE.2022/9941",
    level: 200,
    dept: "Mechanical Engineering",
  },
  chidinma: {
    name: "Chidinma O.",
    matric: "DE.2020/5512",
    level: 400,
    dept: "Mechanical Engineering",
  },
  ibinabo: {
    name: "Ibinabo K.",
    matric: "DE.2022/1177",
    level: 200,
    dept: "Chemical Engineering",
  },
};

const HAND_WRITTEN = [
  {
    id: "RSU-ORD-ENG-0419",
    dateLabel: "Today",
    time: "11:20 AM",
    book: "fluid",
    buyer: BUYERS.tariere,
    hub: HUBS[0],
    locker: "Locker #4",
    attendant: "Comrade Ezekiel",
    step: 3,
    payment: "confirmed",
    times: { accept: "12:05 PM", deposit: "01:15 PM", ready: "01:30 PM" },
  },
  {
    id: "RSU-ORD-ENG-0422",
    dateLabel: "Today",
    time: "09:45 AM",
    book: "thermo",
    buyer: BUYERS.godspower,
    hub: HUBS[0],
    locker: null,
    attendant: null,
    step: 0,
    payment: "confirmed",
  },
  {
    id: "RSU-ORD-ENG-0421",
    dateLabel: "Yesterday",
    time: "04:15 PM",
    book: "maths",
    buyer: BUYERS.kome,
    hub: HUBS[1],
    locker: "Locker #12",
    attendant: "Miss Beatrice",
    step: 1,
    payment: "confirmed",
  },
  {
    id: "RSU-ORD-ENG-0418",
    dateLabel: "24 Oct",
    time: "02:10 PM",
    book: "lab",
    buyer: BUYERS.victor,
    hub: HUBS[2],
    locker: "Locker #08",
    attendant: "Bro Dennis",
    step: 3,
    payment: "confirmed",
  },
  {
    id: "RSU-ORD-ENG-0415",
    dateLabel: "23 Oct",
    time: "10:14 AM",
    book: "materials",
    buyer: BUYERS.praise,
    hub: HUBS[0],
    locker: null,
    attendant: null,
    step: 0,
    payment: "pending",
  },
  {
    id: "RSU-ORD-ENG-0398",
    dateLabel: "20 Oct",
    time: "03:40 PM",
    book: "cad",
    buyer: BUYERS.chidinma,
    hub: HUBS[0],
    locker: "Locker #02",
    attendant: "Comrade Ezekiel",
    step: 4,
    payment: "confirmed",
    token: "824-913",
  },
  {
    id: "RSU-ORD-ENG-0420",
    dateLabel: "19 Oct",
    time: "09:42 AM",
    book: "thermo2",
    buyer: BUYERS.ibinabo,
    hub: HUBS[0],
    locker: "Locker #2",
    attendant: "Comrade Ezekiel",
    step: 1,
    payment: "confirmed",
  },
];

/* ---------- Generated filler orders (deterministic) ---------- */
const NAMES = [
  "Ebiere T.",
  "Dagogo M.",
  "Ngozi U.",
  "Tamuno P.",
  "Beleudanyo S.",
  "Ifeoma C.",
  "Emeka J.",
  "Soibi W.",
  "Ada N.",
  "Pere K.",
];
const DEPTS = [
  "Mechanical Engineering",
  "Chemical Engineering",
  "General Engineering",
];
const CLOCK = [
  "08:35 AM",
  "10:20 AM",
  "11:05 AM",
  "12:40 PM",
  "01:55 PM",
  "03:10 PM",
  "04:25 PM",
  "09:15 AM",
];

const stepPlan = [0, 1, 2, ...Array(4).fill(3), ...Array(27).fill(4)]; // 1 new, 2 processing, 4 ready, 27 completed
const GEN_STEPS = stepPlan.map((_, i) => stepPlan[(i * 13) % stepPlan.length]);
const GEN_NUMBERS = [];
for (let n = 414; GEN_NUMBERS.length < stepPlan.length; n--)
  if (n !== 398) GEN_NUMBERS.push(n);

const generated = GEN_NUMBERS.map((n, i) => {
  const step = GEN_STEPS[i];
  const hub = HUBS[i % 3];
  const assigned = step >= 1;
  return {
    id: `RSU-ORD-ENG-${String(n).padStart(4, "0")}`,
    dateLabel: new Date(2024, 9, 18 - Math.floor(i / 2)).toLocaleDateString(
      "en-GB",
      { day: "numeric", month: "short" },
    ),
    time: CLOCK[i % CLOCK.length],
    book: BOOK_KEYS[i % BOOK_KEYS.length],
    buyer: {
      name: NAMES[i % NAMES.length],
      matric: `DE.${2020 + (i % 4)}/${String(1300 + ((i * 937) % 8600)).padStart(4, "0")}`,
      level: ((i % 4) + 1) * 100,
      dept: DEPTS[i % 3],
    },
    hub,
    locker: assigned
      ? `Locker #${String(((i * 3) % 20) + 1).padStart(2, "0")}`
      : null,
    attendant: assigned ? ATTENDANTS[hub] : null,
    step,
    payment: "confirmed",
    token:
      step === 4
        ? `${100 + ((i * 37) % 900)}-${100 + ((i * 91) % 900)}`
        : undefined,
  };
});

const BASE_ORDERS = [...HAND_WRITTEN, ...generated].map((order) => ({
  ...order,
  qty: 1,
  amount: BOOKS[order.book].price,
  session: "harmattan",
  times: {
    placed: order.time,
    ...buildTimes(order.time, order.step),
    ...(order.times || {}),
  },
}));

/* ---------- Public helpers ---------- */
// Returns fresh copies with any simulated progress from this browser session applied.
export function loadOrders() {
  return BASE_ORDERS.flatMap((order) => {
    const saved = loadProgress(order.id);
    if (saved?.declined) return [];
    return [
      {
        ...order,
        step: saved?.step ?? order.step,
        locker: saved?.locker ?? order.locker,
        attendant: saved?.attendant ?? order.attendant,
        token: saved?.token ?? order.token,
        times: { ...order.times, ...(saved?.times || {}) },
      },
    ];
  });
}

export const findOrder = (id) =>
  loadOrders().find((order) => order.id === id) ?? null;
export const stageOf = (order) =>
  order.step === 0
    ? "new"
    : order.step < 3
      ? "processing"
      : order.step === 3
        ? "ready"
        : "completed";
export const formatToken = (token) => `${token.slice(0, 3)}-${token.slice(3)}`;
export const custodyFor = (id, hub) => ({
  locker: `Locker #${String((Number(id.slice(-4)) % 20) + 1).padStart(2, "0")}`,
  attendant: ATTENDANTS[hub] ?? "Hub clerk",
});

/* ---------- Order manifest view model (shared by the list and detail pages) ---------- */
const WALLET_ID = "FW-ENG-BRIGGS-02";

export function getOrder(id) {
  const order = findOrder(id);
  if (!order) return null;
  const book = BOOKS[order.book];
  return {
    id: order.id,
    session: "2024/2025 (Harmattan)",
    placed: `${order.dateLabel}, ${order.time} WAT`,
    settlementTarget: faculty.name,
    walletId: WALLET_ID,
    amount: order.amount,
    step: order.step,
    payment: order.payment,
    token: order.token,
    times: { ...order.times },
    buyer: {
      matric: order.buyer.matric,
      name: order.buyer.name,
      department: order.buyer.dept,
      level: `${order.buyer.level} Level`,
      channel: "Campus Internal Relay / SMS Alert",
    },
    book: {
      course: book.course,
      department: book.department,
      level: book.level,
      title: book.title,
      condition: book.condition,
      format: book.format,
      isbn: book.isbn,
      annotations: book.annotations,
      quantity: order.qty,
      price: book.price,
      cover: book.cover,
      badge: book.badge,
    },
    custody: {
      location: order.hub,
      locker: order.locker || "Unassigned locker",
      attendant: order.attendant || "Pending assignment",
      attendantRole: "Faculty Student Liaison",
      assigned: Boolean(order.locker),
    },
  };
}
