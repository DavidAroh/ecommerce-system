// FR-06–FR-10: development fixtures. Names/prices derived from the supplied Stitch export where present.
export const categoryNames = [
  "Outerwear",
  "Living & Home",
  "Ceramics & Craft",
  "Leather Goods",
  "Fine Fragrance",
  "Footwear",
];
export const categoryId = (index) =>
  `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
export const productId = (index) =>
  `20000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
const catalog = [
  [
    ["Structured Wool Trench Coat", 145000],
    ["Oversized Wool Trench", 158000],
    ["Linen Studio Jacket", 85000],
    ["Double-faced Wool Coat", 175000],
    ["Cotton Atelier Overshirt", 68000],
  ],
  [
    ["Handwoven Cashmere Throw", 84500],
    ["Architectural Wool Felt Cushion", 32500],
    ["Washed Sand Flax Throw", 62000],
    ["Carved Walnut Low Bowl", 38000],
    ["Osun Iroko Pedestal Table", 485000],
  ],
  [
    ["Sculptural Stoneware Carafe", 54000],
    ["Aura Glazed Ceramic Pitcher", 48500],
    ["Speckled Pour-Over Set", 51000],
    ["Celadon Pinched Cups (Pair)", 22000],
    ["Chalk Speckled Ceramic Vase", 36000],
  ],
  [
    ["Pebbled Calfskin Folio Case", 78000],
    ["Vegetable Tanned Leather Tote", 115000],
    ["Kano Leather Catchall Tray", 38000],
    ["Hand-stitched Leather Wallet", 42000],
    ["Leather Card Sleeve", 19500],
  ],
  [
    ["Smoked Vetiver Botanical Perfume", 62000],
    ["Botanical Resin Perfume", 72000],
    ["Sandalwood Studio Candle", 28500],
    ["Fig Leaf Fragrance", 58000],
    ["Vetiver Ritual Oil", 32000],
  ],
  [
    ["Nubuck Slip-on Loafers", 92500],
    ["Saddle Leather Sandals", 55000],
    ["Suede Studio Mules", 62000],
    ["Minimal Leather Derby", 98000],
    ["Soft Leather Slippers", 46000],
  ],
];
export const categories = categoryNames.map((name, index) => ({
  id: categoryId(index),
  name,
}));
export const products = catalog.flatMap((items, category) =>
  items.map(([name, price], item) => ({
    id: productId(category * 5 + item),
    category_id: categoryId(category),
    name,
    price,
    sku: `AT-${String(category + 1).padStart(2, "0")}-${String(item + 1).padStart(3, "0")}`,
    description: `Development fixture: ${name}. Replace sample merchandising details before launch.`,
    stock_qty: item === 0 ? 3 : 20 + item,
    image_url: "/assets/images/placeholder.svg",
    is_active: true,
  })),
);

export const seedPeople = [
  {
    email: "admin@atelier.example.test",
    full_name: "Atelier Demo Admin",
    role: "admin",
  },
  {
    email: "customer.one@atelier.example.test",
    full_name: "Demo Customer One",
    role: "customer",
  },
  {
    email: "customer.two@atelier.example.test",
    full_name: "Demo Customer Two",
    role: "customer",
  },
];

// NFR-REL: fixtures are repeatable; stock is deducted only for newly inserted orders.
export async function seedCatalogAndOrders(client, people) {
  for (const person of people) {
    await client.query(
      "UPDATE public.users SET full_name = $2, role = $3 WHERE id = $1",
      [person.id, person.full_name, person.role],
    );
    await client.query(
      "INSERT INTO public.carts(user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING",
      [person.id],
    );
  }
  for (const category of categories)
    await client.query(
      "INSERT INTO public.categories(id, name) VALUES ($1,$2) ON CONFLICT (id) DO NOTHING",
      [category.id, category.name],
    );
  for (const product of products)
    await client.query(
      `INSERT INTO public.products
    (id,category_id,name,description,price,sku,stock_qty,image_url,is_active)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING`,
      [
        product.id,
        product.category_id,
        product.name,
        product.description,
        product.price,
        product.sku,
        product.stock_qty,
        product.image_url,
        product.is_active,
      ],
    );
  const customers = people.filter((person) => person.role === "customer");
  const addressIds = [
    "30000000-0000-4000-8000-000000000001",
    "30000000-0000-4000-8000-000000000002",
  ];
  for (const [index, customer] of customers.entries()) {
    await client.query(
      `INSERT INTO public.addresses(id,user_id,street,city,state,is_default)
      VALUES ($1,$2,'1 Example Street','Lagos','Lagos',true) ON CONFLICT (id) DO NOTHING`,
      [addressIds[index], customer.id],
    );
  }
  for (let index = 0; index < 3; index++) {
    const customerIndex = index % 2;
    const product = products[10 + index];
    const subtotal = product.price;
    const tax = Math.round(subtotal * 100 * 0.075) / 100;
    const total = subtotal + tax + 2500;
    const orderId = `40000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
    const paid = index < 2;
    const inserted = await client.query(
      `INSERT INTO public.orders
      (id,user_id,address_id,subtotal,tax,shipping_fee,discount,total,status,payment_method,created_at)
      VALUES ($1,$2,$3,$4,$5,2500,0,$6,$7,$8,now() - ($9::integer * interval '1 day'))
      ON CONFLICT (id) DO NOTHING RETURNING id`,
      [
        orderId,
        customers[customerIndex].id,
        addressIds[customerIndex],
        subtotal,
        tax,
        total,
        index === 0 ? "delivered" : index === 1 ? "paid" : "pending",
        paid ? "card" : "pay_on_delivery",
        index + 1,
      ],
    );
    if (!inserted.rows.length) continue;
    await client.query(
      "INSERT INTO public.order_items(order_id,product_id,quantity,unit_price) VALUES ($1,$2,1,$3)",
      [orderId, product.id, product.price],
    );
    await client.query(
      `INSERT INTO public.payments(order_id,gateway_ref,amount,status,paid_at)
      VALUES ($1,$2,$3,$4,$5)`,
      [
        orderId,
        paid ? `fixture-only-${index + 1}` : null,
        total,
        paid ? "successful" : "initiated",
        paid ? new Date().toISOString() : null,
      ],
    );
    const stock = await client.query(
      "UPDATE public.products SET stock_qty = stock_qty - 1 WHERE id = $1 AND stock_qty >= 1 RETURNING id",
      [product.id],
    );
    if (!stock.rows.length)
      throw new Error("Seed stock is exhausted; transaction rolled back.");
  }
  await client.query(`INSERT INTO public.coupons(id,code,discount_type,discount_value,expiry_date,usage_limit)
    VALUES ('50000000-0000-4000-8000-000000000001','ATELIER10','percent',10,now() + interval '1 year',100)
    ON CONFLICT (id) DO NOTHING`);
}
