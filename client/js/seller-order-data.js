// Fictional UI fixtures only. Replace with seller order API responses when a backend exists.
// step = number of completed fulfilment stages: 0 placed, 1 accepted, 2 at hub, 3 ready, 4 handed over.
export const DEMO_TOKEN = "882104";
export const MAX_TOKEN_ATTEMPTS = 5;

const ORDERS = {
  "RSU-ORD-ENG-0419": {
    id: "RSU-ORD-ENG-0419",
    session: "2024/2025 (Harmattan)",
    placed: "Today, 11:20 AM WAT",
    settlementTarget: "Dr. Tamuno Briggs",
    walletId: "FW-ENG-BRIGGS-02",
    amount: 8500,
    step: 3,
    times: { placed: "11:20 AM", accept: "12:05 PM", deposit: "01:15 PM", ready: "01:30 PM" },
    buyer: {
      matric: "DE.2021/4982",
      name: "Tariere A.",
      department: "Mechanical Engineering",
      level: "300 Level",
      channel: "Campus Internal Relay / SMS Alert",
    },
    book: {
      course: "ENG 305",
      department: "Department of Mechanical Engineering",
      level: "300 Level Core Textbook",
      title: "Applied Fluid Mechanics & Hydraulics",
      condition: "Like New",
      format: "6th Edition Metric (Paperback)",
      isbn: "978-978-8422-11-4",
      annotations: "Clean • No markings",
      quantity: 1,
      price: 8500,
      cover: "assets/books/catalog-01.jpg",
      badge: "Core",
    },
    custody: { location: "Central Library Desk B", locker: "Locker #4", attendant: "Comrade Ezekiel", attendantRole: "Faculty Student Liaison" },
  },
  "RSU-ORD-ENG-0420": {
    id: "RSU-ORD-ENG-0420",
    session: "2024/2025 (Harmattan)",
    placed: "Today, 09:42 AM WAT",
    settlementTarget: "Dr. Tamuno Briggs",
    walletId: "FW-ENG-BRIGGS-02",
    amount: 7200,
    step: 1,
    times: { placed: "09:42 AM", accept: "10:10 AM" },
    buyer: {
      matric: "DE.2022/1177",
      name: "Ibinabo K.",
      department: "Chemical Engineering",
      level: "200 Level",
      channel: "Campus Internal Relay / SMS Alert",
    },
    book: {
      course: "ENG 203",
      department: "Mechanical / Chemical Dept.",
      level: "200 Level Prescribed Reading",
      title: "Fundamentals of Engineering Thermodynamics",
      condition: "Like New (Verified)",
      format: "8th Revised Edition (Hardcover)",
      isbn: "978-978-4399-28-0",
      annotations: "Clean • No markings",
      quantity: 1,
      price: 7200,
      cover: "assets/books/catalog-02.jpg",
      badge: "Prescribed",
    },
    custody: { location: "Central Library Desk B", locker: "Locker #2", attendant: "Comrade Ezekiel", attendantRole: "Faculty Student Liaison" },
  },
};

export const getOrder = (id) => (ORDERS[id] ? structuredClone(ORDERS[id]) : null);