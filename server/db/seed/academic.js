import { books, departments } from "../../../client/js/catalog-data.js";

// Explicit development fixtures. These identities and approvals do not represent actual RSU staff.
export const academicPeople = [
  {
    email: "admin@rsu.example.test",
    full_name: "Sample Marketplace Administrator",
    role: "admin",
  },
  {
    email: "seller.one@rsu.example.test",
    full_name: "Sample Lecturer Seller",
    role: "seller",
  },
  {
    email: "seller.two@rsu.example.test",
    full_name: "Sample Book Exchange Seller",
    role: "seller",
  },
  {
    email: "student.one@rsu.example.test",
    full_name: "Sample Student One",
    role: "student",
  },
  {
    email: "student.two@rsu.example.test",
    full_name: "Sample Student Two",
    role: "student",
  },
];
const uuid = (prefix, index) =>
  `${prefix}0000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
export async function seedAcademic(client, people) {
  const departmentIds = new Map(
    departments.map((department, index) => [department.id, uuid(4, index + 1)]),
  );
  for (const person of people)
    await client.query(
      "UPDATE public.users SET full_name=$2,role=$3 WHERE id=$1",
      [person.id, person.full_name, person.role],
    );
  for (const department of departments)
    await client.query(
      `INSERT INTO public.departments(id,slug,name) VALUES($1,$2,$3)
    ON CONFLICT(id) DO UPDATE SET slug=excluded.slug,name=excluded.name`,
      [departmentIds.get(department.id), department.id, department.name],
    );
  for (const [index, seller] of people
    .filter((person) => person.role === "seller")
    .entries()) {
    await client.query(
      `INSERT INTO public.seller_profiles(user_id,display_name,bio,department_id,verification_status)
      VALUES($1,$2,'Development fixture only. Not an actual verified university affiliation.',$3,'approved') ON CONFLICT(user_id) DO NOTHING`,
      [seller.id, seller.full_name, departmentIds.get("engineering")],
    );
    await client.query(
      `INSERT INTO public.seller_applications(user_id,affiliation,evidence_note,review_note,reviewed_by,reviewed_at)
      VALUES($1,'Fictional development affiliation','Not real verification evidence','Approved only as an explicit development fixture.',$2,now()) ON CONFLICT(user_id) DO NOTHING`,
      [seller.id, people[0].id],
    );
    await client.query(
      `INSERT INTO public.fulfilment_options(id,seller_id,kind,title,location,instructions,is_active)
      VALUES($1,$2,'seller_pickup','Sample seller collection','Fictional development meeting point','Development arrangement only; not an official campus hub.',true) ON CONFLICT(id) DO NOTHING`,
      [uuid(7, index + 1), seller.id],
    );
  }
  const courseIds = new Map();
  let counter = 1;
  for (const [index, book] of books.entries()) {
    const departmentId = departmentIds.get(book.department),
      base = book.course.match(/^([A-Z]+)\s*(\d{3})/),
      codes = [...book.course.matchAll(/\d{3}/g)].map(
        (match) => `${base[1]} ${match[0]}`,
      );
    for (const code of codes)
      if (!courseIds.has(code)) {
        const id = uuid(6, counter++);
        courseIds.set(code, id);
        await client.query(
          `INSERT INTO public.courses(id,department_id,code,title,academic_level) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(id) DO NOTHING`,
          [
            id,
            departmentId,
            code,
            `Sample course reference ${code}`,
            book.level,
          ],
        );
      }
    const seller = people[book.sellerType.startsWith("Peer") ? 2 : 1],
      id = uuid(5, index + 1);
    await client.query(
      `INSERT INTO public.products(id,seller_id,department_id,name,description,price,sku,stock_qty,image_url,
      author,edition,academic_level,format,condition,moderation_status,published_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'published',now()) ON CONFLICT(id) DO NOTHING`,
      [
        id,
        seller.id,
        departmentId,
        `${book.title} (Sample)`,
        "Fictional academic development fixture. Course references and images do not establish an actual prescribed edition or inventory.",
        book.price,
        `RSU-DEMO-${index + 1}`,
        book.stock,
        `/assets/books/${book.image}`,
        book.author,
        book.edition,
        book.level,
        book.format.toLowerCase().replaceAll(" ", "_"),
        book.condition.toLowerCase().replaceAll(" ", "_"),
      ],
    );
    for (const code of codes)
      await client.query(
        "INSERT INTO public.book_courses(book_id,course_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
        [id, courseIds.get(code)],
      );
  }
}
