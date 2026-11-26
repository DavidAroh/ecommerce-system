-- Preserve the original migration and legacy records; expose only reviewed academic listings.
ALTER TABLE public.users DROP CONSTRAINT users_role_check;
ALTER TABLE public.users ADD CONSTRAINT users_role_check CHECK (role IN ('customer','student','seller','admin','course_rep'));
ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'student';
UPDATE public.users SET role='student' WHERE role='customer';

CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 150),
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z]{2,5} [0-9]{3}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  academic_level smallint NOT NULL CHECK (academic_level IN (100,200,300,400,500,600,700)),
  is_active boolean NOT NULL DEFAULT true
);
CREATE INDEX courses_department_level_idx ON public.courses(department_id,academic_level);
ALTER TABLE public.users ADD COLUMN department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL;
ALTER TABLE public.users ADD COLUMN academic_level smallint CHECK (academic_level IN (100,200,300,400,500,600,700));

CREATE TABLE public.seller_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE RESTRICT,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 150),
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio)<=2000),
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seller_profiles_department_idx ON public.seller_profiles(department_id);
CREATE TABLE public.seller_applications (
  user_id uuid PRIMARY KEY REFERENCES public.seller_profiles(user_id) ON DELETE RESTRICT,
  affiliation text NOT NULL CHECK (char_length(affiliation) BETWEEN 1 AND 300),
  evidence_note text NOT NULL CHECK (char_length(evidence_note) BETWEEN 1 AND 3000),
  review_note text CHECK (char_length(review_note)<=3000),
  reviewed_by uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seller_applications_reviewed_by_idx ON public.seller_applications(reviewed_by);

ALTER TABLE public.products ADD COLUMN seller_id uuid REFERENCES public.seller_profiles(user_id) ON DELETE RESTRICT;
ALTER TABLE public.products ALTER COLUMN category_id DROP NOT NULL;
ALTER TABLE public.products ADD COLUMN department_id uuid REFERENCES public.departments(id) ON DELETE RESTRICT;
ALTER TABLE public.products ADD COLUMN author text CHECK (char_length(author) BETWEEN 1 AND 200);
ALTER TABLE public.products ADD COLUMN edition text CHECK (char_length(edition) BETWEEN 1 AND 100);
ALTER TABLE public.products ADD COLUMN isbn text CHECK (char_length(isbn)<=30);
ALTER TABLE public.products ADD COLUMN academic_level smallint CHECK (academic_level IN (100,200,300,400,500,600,700));
ALTER TABLE public.products ADD COLUMN format text CHECK (format IN ('paperback','hardcover','spiral_bound'));
ALTER TABLE public.products ADD COLUMN condition text CHECK (condition IN ('new','like_new','very_good','good','fair'));
ALTER TABLE public.products ADD COLUMN condition_notes text NOT NULL DEFAULT '' CHECK (char_length(condition_notes)<=2000);
ALTER TABLE public.products ADD COLUMN moderation_status text NOT NULL DEFAULT 'legacy'
  CHECK (moderation_status IN ('legacy','draft','pending_review','published','rejected','paused','archived'));
ALTER TABLE public.products ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.products ADD CONSTRAINT academic_book_metadata CHECK (moderation_status='legacy' OR
  (seller_id IS NOT NULL AND department_id IS NOT NULL AND author IS NOT NULL AND edition IS NOT NULL
    AND format IS NOT NULL AND condition IS NOT NULL AND academic_level IS NOT NULL));
CREATE INDEX products_seller_status_idx ON public.products(seller_id,moderation_status,created_at DESC);
CREATE INDEX products_department_level_idx ON public.products(department_id,academic_level,price) WHERE moderation_status='published';
CREATE INDEX products_academic_search_idx ON public.products USING gin(to_tsvector('english',name || ' ' || coalesce(author,'') || ' ' || description));
CREATE TABLE public.book_courses (
  book_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  PRIMARY KEY(book_id,course_id)
);
CREATE INDEX book_courses_course_idx ON public.book_courses(course_id,book_id);

CREATE TABLE public.fulfilment_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.seller_profiles(user_id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('seller_pickup','campus_pickup')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  location text NOT NULL CHECK (char_length(location) BETWEEN 1 AND 300),
  instructions text NOT NULL CHECK (char_length(instructions) BETWEEN 1 AND 2000),
  is_active boolean NOT NULL DEFAULT false,
  UNIQUE(id,seller_id)
);
CREATE INDEX fulfilment_options_seller_idx ON public.fulfilment_options(seller_id);

ALTER TABLE public.orders ALTER COLUMN address_id DROP NOT NULL;
ALTER TABLE public.orders ALTER COLUMN payment_method DROP NOT NULL;
ALTER TABLE public.orders ADD COLUMN workflow_kind text NOT NULL DEFAULT 'legacy' CHECK (workflow_kind IN ('legacy','book_request'));
ALTER TABLE public.orders ADD COLUMN seller_id uuid REFERENCES public.seller_profiles(user_id) ON DELETE RESTRICT;
ALTER TABLE public.orders ADD COLUMN fulfilment_option_id uuid;
ALTER TABLE public.orders ADD COLUMN fulfilment_snapshot jsonb;
ALTER TABLE public.orders ADD COLUMN fulfilment_status text CHECK (fulfilment_status IN ('requested','accepted','ready','collected','cancelled','rejected'));
ALTER TABLE public.orders ADD COLUMN payment_status text NOT NULL DEFAULT 'not_started' CHECK (payment_status IN ('not_started','pending','paid','failed','refunded'));
ALTER TABLE public.orders ADD COLUMN contact_name text CHECK (char_length(contact_name) BETWEEN 1 AND 150);
ALTER TABLE public.orders ADD COLUMN contact_email text CHECK (char_length(contact_email)<=254);
ALTER TABLE public.orders ADD COLUMN contact_phone text CHECK (char_length(contact_phone) BETWEEN 7 AND 30);
ALTER TABLE public.orders ADD COLUMN idempotency_key uuid;
ALTER TABLE public.orders ADD COLUMN request_hash text;
ALTER TABLE public.orders ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.orders ADD CONSTRAINT orders_fulfilment_seller_fk FOREIGN KEY(fulfilment_option_id,seller_id) REFERENCES public.fulfilment_options(id,seller_id) ON DELETE RESTRICT;
ALTER TABLE public.orders ADD CONSTRAINT order_workflow_fields CHECK (
  (workflow_kind='legacy' AND address_id IS NOT NULL AND payment_method IS NOT NULL) OR
  (workflow_kind='book_request' AND seller_id IS NOT NULL AND fulfilment_option_id IS NOT NULL
    AND fulfilment_status IS NOT NULL AND contact_name IS NOT NULL AND contact_email IS NOT NULL AND contact_phone IS NOT NULL
    AND idempotency_key IS NOT NULL AND request_hash IS NOT NULL AND jsonb_typeof(fulfilment_snapshot)='object'
    AND address_id IS NULL AND payment_method IS NULL AND tax=0 AND shipping_fee=0 AND discount=0 AND payment_status='not_started'));
CREATE UNIQUE INDEX orders_buyer_idempotency_idx ON public.orders(user_id,idempotency_key) WHERE workflow_kind='book_request';
CREATE INDEX orders_seller_fulfilment_idx ON public.orders(seller_id,fulfilment_status,created_at DESC) WHERE workflow_kind='book_request';
ALTER TABLE public.order_items ADD COLUMN book_snapshot jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(book_snapshot)='object');
CREATE TABLE public.order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN ('requested','accepted','ready','collected','cancelled','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order_idx ON public.order_events(order_id,created_at);
CREATE INDEX order_events_actor_idx ON public.order_events(actor_id);
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('seller_review','order_status','listing_review')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_created_idx ON public.notifications(user_id,created_at DESC);
ALTER TABLE public.audit_log ADD COLUMN details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details)='object');

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  INSERT INTO public.users(id,full_name,phone,role)
  VALUES(new.id,left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),'Student'),150),left(new.raw_user_meta_data->>'phone',30),'student');
  INSERT INTO public.carts(user_id) VALUES(new.id);
  RETURN new;
END;
$$;
CREATE FUNCTION public.is_approved_seller(seller uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT EXISTS(SELECT 1 FROM public.seller_profiles s JOIN public.users u ON u.id=s.user_id
    WHERE s.user_id=seller AND s.verification_status='approved' AND u.status='active' AND u.role='seller');
$$;
REVOKE ALL ON FUNCTION public.is_approved_seller(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved_seller(uuid) TO anon,authenticated,service_role;

DROP POLICY products_read ON public.products;
DROP POLICY categories_read ON public.categories;
CREATE POLICY categories_read ON public.categories FOR SELECT TO anon,authenticated USING ((SELECT public.is_active_admin()));
CREATE POLICY products_read ON public.products FOR SELECT TO anon,authenticated USING (
  (is_active AND moderation_status='published' AND public.is_approved_seller(seller_id)) OR
  (seller_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
DROP POLICY orders_read ON public.orders;
CREATE POLICY orders_read ON public.orders FOR SELECT TO authenticated USING (
  ((user_id=(SELECT auth.uid()) OR (seller_id=(SELECT auth.uid()) AND public.is_approved_seller(seller_id)))
    AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fulfilment_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.departments,public.courses,public.seller_profiles,public.seller_applications,public.book_courses,public.fulfilment_options,public.order_events,public.notifications FROM anon,authenticated;
GRANT SELECT ON public.departments,public.courses,public.seller_profiles,public.book_courses,public.fulfilment_options TO anon,authenticated;
GRANT SELECT ON public.seller_applications,public.order_events,public.notifications TO authenticated;
GRANT ALL ON public.departments,public.courses,public.seller_profiles,public.seller_applications,public.book_courses,public.fulfilment_options,public.order_events,public.notifications TO service_role;
CREATE POLICY departments_read ON public.departments FOR SELECT TO anon,authenticated USING (is_active OR (SELECT public.is_active_admin()));
CREATE POLICY courses_read ON public.courses FOR SELECT TO anon,authenticated USING ((is_active AND EXISTS(SELECT 1 FROM public.departments d WHERE d.id=department_id AND d.is_active)) OR (SELECT public.is_active_admin()));
CREATE POLICY seller_profiles_read ON public.seller_profiles FOR SELECT TO anon,authenticated USING (public.is_approved_seller(user_id) OR (user_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
CREATE POLICY seller_applications_read ON public.seller_applications FOR SELECT TO authenticated USING ((user_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
CREATE POLICY book_courses_read ON public.book_courses FOR SELECT TO anon,authenticated USING (EXISTS(SELECT 1 FROM public.products p WHERE p.id=book_id));
CREATE POLICY fulfilment_options_read ON public.fulfilment_options FOR SELECT TO anon,authenticated USING ((is_active AND public.is_approved_seller(seller_id)) OR (seller_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
CREATE POLICY order_events_read ON public.order_events FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_id));
CREATE POLICY notifications_read ON public.notifications FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer()));
