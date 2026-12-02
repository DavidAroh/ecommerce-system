// Fictional UI fixtures only. Replace with seller API responses when a backend exists.
export const faculty = {
  name: "Dr. Whyte",
  role: "Verified Lecturer",
  initials: "DW",
  department: "Dept. of Computer Science & Engineering",
  session: "2024/2025",
};

export const HUBS = ["Central Library Desk B", "Faculty Quad Delivery", "SUB Custody Desk"];
export const FORMATS = ["Paperback", "Hardcover", "Spiral Compendium"];
export const CONDITIONS = ["New (Sealed)", "New (Verified)", "Like New (Verified)", "Faculty Print", "Fair / Marked"];

export const STATUS_META = {
  active: { label: "Active / Listed", className: "seller-status--active", short: "active" },
  draft: { label: "Draft", className: "seller-status--draft", short: "draft" },
  pending: { label: "Pending Review", className: "seller-status--pending", short: "pending review" },
  archived: { label: "Archived", className: "seller-status--archived", short: "archived" },
};

export const stockLevel = (copies) => (copies <= 0 ? "out" : copies <= 3 ? "low" : "in");

export const stats = {
  hubBalance: 52,
  hubDetail: "Central Library Annex Desk B (78%)",
  realization: 368400,
  realizationNote: "Mock settlement total (simulated escrow)",
  acquisitionRate: "94.2%",
  acquisitionTrend: "+6.4% this session",
  acquisitionNote: "High turnover on 200L Foundation texts",
};

const cover = (n) => `assets/books/catalog-0${n}.jpg`;

export const books = [
  { id: "bk-01", course: "ENG 201", department: "Faculty of Engineering", title: "Applied Fluid Mechanics & Hydraulics", author: "Prof. K. A. Briggs, PhD", edition: "6th SI Metric Edition", isbn: "978-978-8422-11-4", tag: "Prescribed Core Text", level: 200, format: "Paperback", condition: "New (Sealed)", price: 8500, priceNote: "Standard Syllabus Price", copies: 12, hub: "Central Library Desk B", status: "active", cover: cover(1) },
  { id: "bk-02", course: "ENG 203", department: "Mechanical / Chemical Dept.", title: "Fundamentals of Engineering Thermodynamics", author: "Dr. O. M. Danagogo", edition: "8th Revised Edition", isbn: "978-978-4399-28-0", tag: "Prescribed Reading", level: 200, format: "Hardcover", condition: "Like New (Verified)", price: 7200, priceNote: "Recommended MSRP", copies: 8, hub: "Central Library Desk B", status: "active", cover: cover(2) },
  { id: "bk-03", course: "MCE 304", department: "Departmental Prescribed Compendium", title: "MCE 304 Laboratory Compendium", author: "Faculty Lab Committee (Authored)", edition: "2024 Session Edition", isbn: "", courseRef: "RSU/ENG/MCE/LAB-04", tag: "Mandatory Practicum Guide", level: 300, format: "Spiral Compendium", condition: "Faculty Print", price: 3500, priceNote: "Subsidized Printing", copies: 25, hub: "Faculty Quad Delivery", status: "active", cover: cover(3) },
  { id: "bk-04", course: "ENG 101", department: "Faculty-Wide Foundation", title: "Advanced Engineering Mathematics", author: "Prof. E. C. Nte", edition: "4th Compendium Edition", isbn: "978-978-1994-02-1", tag: "Supplementary Syllabus Monograph", level: 100, format: "Paperback", condition: "New (Verified)", price: 9500, priceNote: "Includes Formula Chart", copies: 5, hub: "SUB Custody Desk", status: "active", cover: cover(4) },
  { id: "bk-05", course: "MCE 202", department: "Mechanical Engineering", title: "Mechanics of Materials", author: "Dr. Tamuno Briggs", edition: "9th Imperial/SI Edition", isbn: "978-978-3112-90-5", tag: "Prescribed Core Text", level: 200, format: "Paperback", condition: "Fair / Marked", price: 4200, priceNote: "Peer Exchange Value", copies: 2, hub: "Central Library Desk B", status: "active", cover: cover(5) },
  { id: "bk-06", course: "ENG 301", department: "Faculty of Engineering", title: "Heat & Mass Transfer Principles", author: "Prof. I. N. Wokoma", edition: "5th Edition", isbn: "978-978-5521-07-3", tag: "Prescribed Core Text", level: 300, format: "Hardcover", condition: "New (Verified)", price: 11000, priceNote: "Standard Syllabus Price", copies: 9, hub: "Central Library Desk B", status: "active", cover: cover(6) },
  { id: "bk-07", course: "MCE 306", department: "Mechanical Engineering", title: "Machine Design Handbook", author: "Dr. S. T. Amadi", edition: "3rd Edition", isbn: "978-978-6403-15-8", tag: "Prescribed Reading", level: 300, format: "Paperback", condition: "Like New (Verified)", price: 6800, priceNote: "Recommended MSRP", copies: 6, hub: "SUB Custody Desk", status: "active", cover: cover(1) },
  { id: "bk-08", course: "ENG 205", department: "Faculty of Engineering", title: "Engineering Drawing & Graphics", author: "Faculty Drawing Committee", edition: "2024 Session Edition", isbn: "", courseRef: "RSU/ENG/DRG-05", tag: "Mandatory Practicum Guide", level: 200, format: "Spiral Compendium", condition: "Faculty Print", price: 3000, priceNote: "Subsidized Printing", copies: 18, hub: "Faculty Quad Delivery", status: "active", cover: cover(3) },

  { id: "bk-09", course: "MCE 401", department: "Mechanical Engineering", title: "Control Systems Engineering", author: "Dr. Tamuno Briggs", edition: "2nd Edition (Draft)", isbn: "", courseRef: "RSU/ENG/MCE/CTL-01", tag: "Prescribed Core Text", level: 400, format: "Paperback", condition: "New (Sealed)", price: 9000, priceNote: "Draft price", copies: 0, hub: "", status: "draft", cover: cover(2) },
  { id: "bk-10", course: "ENG 303", department: "Faculty of Engineering", title: "Numerical Methods for Engineers", author: "Dr. Tamuno Briggs", edition: "1st Edition (Draft)", isbn: "", courseRef: "RSU/ENG/NUM-03", tag: "Supplementary Syllabus Monograph", level: 300, format: "Spiral Compendium", condition: "Faculty Print", price: 3800, priceNote: "Draft price", copies: 0, hub: "", status: "draft", cover: cover(4) },

  { id: "bk-11", course: "MCE 308", department: "Mechanical Engineering", title: "Manufacturing Processes & Metrology", author: "Prof. K. A. Briggs, PhD", edition: "4th Edition", isbn: "978-978-7710-33-9", tag: "Prescribed Reading", level: 300, format: "Hardcover", condition: "New (Verified)", price: 10500, priceNote: "Awaiting departmental approval", copies: 10, hub: "Central Library Desk B", status: "pending", cover: cover(5) },

  { id: "bk-12", course: "ENG 102", department: "Faculty-Wide Foundation", title: "Introduction to Engineering Practice", author: "Prof. E. C. Nte", edition: "3rd Edition", isbn: "978-978-2288-14-6", tag: "Prescribed Reading", level: 100, format: "Paperback", condition: "Fair / Marked", price: 2800, priceNote: "Archived price", copies: 0, hub: "", status: "archived", cover: cover(6) },
  { id: "bk-13", course: "ENG 202", department: "Faculty of Engineering", title: "Engineering Statics (Previous Edition)", author: "Dr. O. M. Danagogo", edition: "7th Edition", isbn: "978-978-3050-61-2", tag: "Superseded Text", level: 200, format: "Paperback", condition: "Fair / Marked", price: 3200, priceNote: "Archived price", copies: 0, hub: "", status: "archived", cover: cover(1) },
  { id: "bk-14", course: "MCE 201", department: "Mechanical Engineering", title: "Workshop Technology Manual", author: "Faculty Lab Committee (Authored)", edition: "2022 Session Edition", isbn: "", courseRef: "RSU/ENG/MCE/WKS-02", tag: "Superseded Text", level: 200, format: "Spiral Compendium", condition: "Faculty Print", price: 2500, priceNote: "Archived price", copies: 0, hub: "", status: "archived", cover: cover(3) },
];