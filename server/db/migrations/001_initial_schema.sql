-- FR-01–FR-34, NFR-SEC, NFR-REL: schema foundation, not feature endpoints.
CREATE TABLE public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 150),
  phone text CHECK (char_length(phone) <= 30),
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  street text NOT NULL CHECK (char_length(street) BETWEEN 1 AND 300),
  city text NOT NULL CHECK (char_length(city) BETWEEN 1 AND 100),
  state text NOT NULL CHECK (char_length(state) BETWEEN 1 AND 100),
  country text NOT NULL DEFAULT 'Nigeria' CHECK (char_length(country) BETWEEN 1 AND 100),
  postal_code text CHECK (char_length(postal_code) <= 20),
  is_default boolean NOT NULL DEFAULT false,
  UNIQUE (id, user_id)
);
CREATE UNIQUE INDEX addresses_one_default_idx ON public.addresses(user_id) WHERE is_default;
CREATE INDEX addresses_user_idx ON public.addresses(user_id);

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 100),
  parent_id uuid REFERENCES public.categories(id) ON DELETE RESTRICT,
  CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX categories_parent_idx ON public.categories(parent_id);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 10000),
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  sku text NOT NULL UNIQUE CHECK (char_length(sku) BETWEEN 1 AND 80),
  stock_qty integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  image_url text CHECK (image_url IS NULL OR image_url ~ '^(https://|/assets/)'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_name_idx ON public.products(lower(name));
CREATE INDEX products_search_idx ON public.products USING gin(to_tsvector('english', name || ' ' || description));
CREATE INDEX products_category_idx ON public.products(category_id);
CREATE INDEX products_active_price_idx ON public.products(price) WHERE is_active;
CREATE INDEX products_newest_idx ON public.products(created_at DESC) WHERE is_active;

CREATE TABLE public.carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10000),
  UNIQUE (cart_id, product_id)
);
CREATE INDEX cart_items_product_idx ON public.cart_items(product_id);

CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = upper(code) AND code ~ '^[A-Z0-9_-]{3,40}$'),
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value numeric(10,2) NOT NULL CHECK (discount_value > 0),
  expiry_date timestamptz NOT NULL,
  usage_limit integer NOT NULL CHECK (usage_limit > 0),
  CHECK (discount_type <> 'percent' OR discount_value <= 100)
);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  address_id uuid NOT NULL,
  coupon_id uuid REFERENCES public.coupons(id) ON DELETE RESTRICT,
  subtotal numeric(10,2) NOT NULL CHECK (subtotal >= 0),
  tax numeric(10,2) NOT NULL CHECK (tax >= 0),
  shipping_fee numeric(10,2) NOT NULL CHECK (shipping_fee >= 0),
  discount numeric(10,2) NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= subtotal),
  total numeric(10,2) NOT NULL CHECK (total >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  payment_method text NOT NULL CHECK (payment_method IN ('card', 'transfer', 'pay_on_delivery')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (address_id, user_id) REFERENCES public.addresses(id, user_id) ON DELETE RESTRICT,
  CHECK (total = subtotal + tax + shipping_fee - discount)
);
CREATE INDEX orders_user_idx ON public.orders(user_id, created_at DESC);
CREATE INDEX orders_status_idx ON public.orders(status, created_at DESC);
CREATE INDEX orders_coupon_idx ON public.orders(coupon_id);
CREATE INDEX orders_address_idx ON public.orders(address_id, user_id);
CREATE INDEX orders_created_idx ON public.orders(created_at);

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10000),
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  UNIQUE (order_id, product_id)
);
CREATE INDEX order_items_product_idx ON public.order_items(product_id);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  gateway_ref text UNIQUE CHECK (char_length(gateway_ref) BETWEEN 1 AND 150),
  amount numeric(10,2) NOT NULL CHECK (amount >= 0),
  status text NOT NULL CHECK (status IN ('initiated', 'successful', 'failed', 'refunded')),
  paid_at timestamptz,
  CHECK (status <> 'successful' OR paid_at IS NOT NULL)
);

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 3000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);
CREATE INDEX reviews_product_idx ON public.reviews(product_id, created_at DESC);

CREATE TABLE public.wishlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  UNIQUE (user_id, product_id)
);
CREATE INDEX wishlist_product_idx ON public.wishlist(product_id);

CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 100),
  entity text NOT NULL CHECK (char_length(entity) BETWEEN 1 AND 100),
  entity_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_admin_idx ON public.audit_log(admin_id, created_at DESC);

-- FR-01: never trust user-controlled metadata to assign an admin role.
CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.users(id, full_name, phone)
  VALUES (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Customer'), 150),
    left(new.raw_user_meta_data->>'phone', 30));
  INSERT INTO public.carts(user_id) VALUES (new.id);
  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE FUNCTION public.is_active_customer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.users WHERE id = (SELECT auth.uid()) AND status = 'active');
$$;
CREATE FUNCTION public.is_active_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.users WHERE id = (SELECT auth.uid()) AND role = 'admin' AND status = 'active');
$$;
REVOKE ALL ON FUNCTION public.is_active_customer(), public.is_active_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_customer(), public.is_active_admin() TO anon, authenticated, service_role;

-- NFR-SEC: storefront access is read-only; all mutations go through validated API endpoints.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.users, public.addresses, public.categories, public.products, public.carts,
  public.cart_items, public.coupons, public.orders, public.order_items, public.payments,
  public.reviews, public.wishlist, public.audit_log FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.categories, public.products, public.reviews TO anon, authenticated;
GRANT SELECT ON public.users, public.addresses, public.carts, public.cart_items, public.coupons,
  public.orders, public.order_items, public.payments, public.wishlist, public.audit_log TO authenticated;
GRANT ALL ON public.users, public.addresses, public.categories, public.products, public.carts,
  public.cart_items, public.coupons, public.orders, public.order_items, public.payments,
  public.reviews, public.wishlist, public.audit_log TO service_role;

CREATE POLICY users_read ON public.users FOR SELECT TO authenticated
  USING ((id = (SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
CREATE POLICY addresses_read ON public.addresses FOR SELECT TO authenticated
  USING ((user_id = (SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
CREATE POLICY categories_read ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY products_read ON public.products FOR SELECT TO anon, authenticated
  USING (is_active OR (SELECT public.is_active_admin()));
CREATE POLICY carts_read ON public.carts FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.is_active_customer()));
CREATE POLICY cart_items_read ON public.cart_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid())) AND (SELECT public.is_active_customer()));
CREATE POLICY coupons_read ON public.coupons FOR SELECT TO authenticated USING ((SELECT public.is_active_admin()));
CREATE POLICY orders_read ON public.orders FOR SELECT TO authenticated
  USING ((user_id = (SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
CREATE POLICY order_items_read ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id));
CREATE POLICY payments_read ON public.payments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id));
CREATE POLICY reviews_read ON public.reviews FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.is_active) OR (SELECT public.is_active_admin()));
CREATE POLICY wishlist_read ON public.wishlist FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.is_active_customer()));
CREATE POLICY audit_log_read ON public.audit_log FOR SELECT TO authenticated USING ((SELECT public.is_active_admin()));

-- FR-29–FR-30: storage is public-read for product photos, server-only for uploads.
INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;
