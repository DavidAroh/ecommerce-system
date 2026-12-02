// Fictional UI fixtures only. Replace this module with catalogue API responses when connected.
export const departments = [
  {
    id: "engineering",
    name: "Faculty of Engineering",
    icon: "engineering",
    description: "Mechanical, Civil, Electrical, Marine & Petrochemical texts.",
    codes: ["ENG 201", "ENG 203", "MCE 202"],
  },
  {
    id: "law",
    name: "Faculty of Law",
    icon: "law",
    description:
      "Constitutional, Commercial, Criminal & Nigerian Land Law texts.",
    codes: ["LAW 101", "LAW 211", "LAW 405"],
  },
  {
    id: "medicine",
    name: "Faculty of Medical Sciences",
    icon: "medical",
    description: "Anatomy, Pharmacology, Pathology & Clinical practice.",
    codes: ["ANA 201", "PHM 312", "PAT 401"],
  },
  {
    id: "science",
    name: "Faculty of Science",
    icon: "science",
    description: "Chemistry, Physics, Mathematics, Microbiology & Computing.",
    codes: ["CHM 111", "CSC 201", "MTH 110"],
  },
  {
    id: "management",
    name: "Faculty of Management Sciences",
    icon: "chart",
    description: "Accounting, Banking, Business Administration & Marketing.",
    codes: ["ACC 101", "BFN 204", "MKT 311"],
  },
  {
    id: "environment",
    name: "Faculty of Environmental Sciences",
    icon: "building",
    description: "Architecture, Surveying, Urban Planning & Estate Management.",
    codes: ["ARC 201", "SVG 102", "URP 310"],
  },
];
const base = {
  department: "engineering",
  level: 200,
  format: "Paperback",
  condition: "Like New",
  stock: 4,
  seller: "Dr. T. Sample",
  sellerType: "Lecturer · sample profile",
  isbn: "Not provided in sample",
  description:
    "A physical academic book listing showing the edition, condition, course references, and seller details. Course associations are illustrative; confirm the prescribed text and edition with your lecturer before ordering.",
};
export const books = [
  {
    id: "thermodynamics",
    title: "Thermodynamics: An Engineering Approach",
    author: "Yunus Çengel & Michael Boles",
    edition: "8th SI Edition",
    course: "ENG 201",
    price: 7200,
    image: "catalog-01.jpg",
    stock: 8,
  },
  {
    id: "electric-circuits",
    title: "Fundamentals of Electric Circuits",
    author: "C. Alexander & M. Sadiku",
    edition: "6th Edition",
    course: "EEE 205",
    price: 5500,
    image: "catalog-02.jpg",
    condition: "Good",
    format: "Hardcover",
    seller: "Student Book Exchange",
    sellerType: "Peer seller · sample profile",
    stock: 2,
  },
  {
    id: "fluid-fundamentals",
    title: "Fluid Mechanics: Fundamentals & Applications",
    author: "Yunus Çengel & John Cimbala",
    edition: "4th Edition",
    course: "MCE 202",
    price: 8900,
    image: "catalog-03.jpg",
    condition: "New",
  },
  {
    id: "advanced-mathematics",
    title: "Advanced Engineering Mathematics",
    author: "Erwin Kreyszig",
    edition: "10th Global Edition",
    course: "ENG 203",
    price: 9500,
    image: "catalog-04.jpg",
    format: "Hardcover",
    seller: "Student Book Exchange",
    sellerType: "Peer seller · sample profile",
    stock: 3,
  },
  {
    id: "mechanics-materials",
    title: "Mechanics of Materials & Structural Analysis",
    author: "R. C. Hibbeler",
    edition: "9th SI Edition",
    course: "CVE 204",
    price: 4200,
    image: "catalog-05.jpg",
    condition: "Good",
    format: "Spiral Bound",
    stock: 2,
  },
  {
    id: "reservoir-properties",
    title: "Petroleum Reservoir Rock & Fluid Properties",
    author: "Abhijit Y. Dandekar",
    edition: "2nd Edition",
    course: "PET 201",
    price: 11800,
    image: "catalog-06.jpg",
    condition: "New",
    level: 300,
  },
  {
    id: "engineering-mathematics",
    title: "Introduction to Engineering Mathematics",
    author: "Dr. E. B. Sample",
    edition: "4th Edition (2023)",
    course: "ENG 201 / 202",
    price: 6500,
    image: "featured-01.jpg",
    featured: true,
    stock: 3,
  },
  {
    id: "constitutional-law",
    title: "Nigerian Constitutional Law: Principles & Cases",
    author: "Prof. T. Sample",
    edition: "Revised 2nd Edition",
    course: "LAW 211 / 212",
    price: 12000,
    image: "featured-02.jpg",
    department: "law",
    format: "Hardcover",
    condition: "New",
    featured: true,
    seller: "Dr. O. Sample",
    stock: 8,
  },
  {
    id: "organic-chemistry",
    title: "Fundamentals of Organic Chemistry",
    author: "Dr. M. Sample",
    edition: "5th Edition",
    course: "CHM 111 / 112",
    price: 4800,
    image: "featured-03.jpg",
    department: "science",
    level: 100,
    condition: "Good",
    featured: true,
    stock: 1,
    seller: "Student Book Exchange",
    sellerType: "Peer seller · sample profile",
  },
  {
    id: "crop-production",
    title: "Principles of Crop Production & Agronomy",
    author: "Dr. S. Sample",
    edition: "1st Edition",
    course: "AGR 201 / 203",
    price: 3500,
    image: "featured-04.jpg",
    department: "science",
    format: "Spiral Bound",
    condition: "New",
    featured: true,
    stock: 15,
  },
  {
    id: "applied-fluid-mechanics",
    title: "Applied Fluid Mechanics & Hydraulics",
    author: "Prof. K. A. Sample",
    edition: "6th SI Metric (2022)",
    course: "ENG 204",
    price: 8500,
    image: "detail-01.jpg",
    level: 300,
    condition: "Very Good",
    gallery: [
      "detail-01.jpg",
      "detail-02.jpg",
      "detail-03.jpg",
      "detail-04.jpg",
    ],
    modules: [
      [
        "Fluid Statics & Pressure",
        "Manometry, buoyancy, stability and centre of pressure calculations.",
      ],
      [
        "Continuity & Momentum",
        "Conservation laws, Reynolds transport theorem and Bernoulli applications.",
      ],
      [
        "Incompressible Flow",
        "Pipe networks, friction factors and minor head losses.",
      ],
      [
        "Dimensional Analysis",
        "Similarity, scale models and hydraulic pump curves.",
      ],
    ],
  },
].map((book) => Object.freeze({ ...base, ...book }));

export const findBook = (id) => books.find((book) => book.id === id);
export function filterBooks({
  search = "",
  department = "",
  level = "",
  format = "",
  condition = [],
  maxPrice = 25000,
  sort = "relevance",
} = {}) {
  const term = search.trim().toLocaleLowerCase().replace(/\s+/g, "");
  const result = books.filter(
    (book) =>
      (!term ||
        [
          book.title,
          book.author,
          book.course,
          book.seller,
          book.isbn,
          departments.find((d) => d.id === book.department)?.name,
        ]
          .join(" ")
          .toLocaleLowerCase()
          .replace(/\s+/g, "")
          .includes(term)) &&
      (!department || book.department === department) &&
      (!level || book.level === Number(level)) &&
      (!format || book.format === format) &&
      (!condition.length || condition.includes(book.condition)) &&
      book.price <= Number(maxPrice),
  );
  if (sort === "price-asc") result.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") result.sort((a, b) => b.price - a.price);
  if (sort === "title") result.sort((a, b) => a.title.localeCompare(b.title));
  return result;
}
