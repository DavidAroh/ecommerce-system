-- Academic marketplace workflows. Earlier migrations remain immutable.
GRANT SELECT ON public.schema_migrations TO service_role;
ALTER TABLE public.products ADD COLUMN image_path text;
ALTER TABLE public.products ADD COLUMN moderation_note text CHECK (char_length(moderation_note)<=2000);
ALTER TABLE public.products ADD COLUMN published_at timestamptz;
ALTER TABLE public.products ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0);
UPDATE public.products SET published_at=created_at WHERE moderation_status='published';
CREATE FUNCTION public.bump_book_revision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  NEW.revision=OLD.revision+1;
  NEW.updated_at=now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bump_book_revision() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bump_book_revision() TO service_role;
CREATE TRIGGER products_revision BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.bump_book_revision();
ALTER TABLE public.orders ADD COLUMN stock_restored boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders DROP CONSTRAINT orders_workflow_kind_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_workflow_kind_check CHECK (workflow_kind IN ('legacy','book_request','academic_order'));
ALTER TABLE public.orders DROP CONSTRAINT orders_payment_method_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_method_check CHECK (payment_method IN ('card','transfer','pay_on_delivery','paystack','pay_on_collection'));
ALTER TABLE public.orders DROP CONSTRAINT order_workflow_fields;
ALTER TABLE public.orders ADD CONSTRAINT order_workflow_fields CHECK (
  (workflow_kind='legacy' AND address_id IS NOT NULL AND payment_method IS NOT NULL) OR
  (workflow_kind IN ('book_request','academic_order') AND seller_id IS NOT NULL AND fulfilment_option_id IS NOT NULL
    AND fulfilment_status IS NOT NULL AND contact_name IS NOT NULL AND contact_email IS NOT NULL AND contact_phone IS NOT NULL
    AND idempotency_key IS NOT NULL AND request_hash IS NOT NULL AND fulfilment_snapshot IS NOT NULL AND jsonb_typeof(fulfilment_snapshot)='object'
    AND address_id IS NULL AND tax=0 AND shipping_fee=0 AND discount=0
    AND ((workflow_kind='book_request' AND payment_method IS NULL AND payment_status='not_started') OR
      (workflow_kind='academic_order' AND payment_method IN ('paystack','pay_on_collection')))));
CREATE UNIQUE INDEX academic_orders_buyer_key_idx ON public.orders(user_id,idempotency_key) WHERE workflow_kind='academic_order';
CREATE INDEX academic_orders_seller_idx ON public.orders(seller_id,created_at DESC) WHERE workflow_kind='academic_order';

CREATE TABLE public.token_revocations (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  session_id uuid,
  expires_at timestamptz NOT NULL
);
CREATE INDEX token_revocations_expiry_idx ON public.token_revocations(expires_at);
CREATE INDEX token_revocations_user_idx ON public.token_revocations(user_id);
CREATE INDEX token_revocations_session_idx ON public.token_revocations(session_id) WHERE session_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.is_approved_seller(seller uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT EXISTS(SELECT 1 FROM public.seller_profiles s JOIN public.users u ON u.id=s.user_id
    JOIN public.departments d ON d.id=s.department_id WHERE s.user_id=seller AND s.verification_status='approved'
    AND u.status='active' AND u.role='seller' AND d.is_active);
$$;
CREATE TABLE public.storage_cleanup (
  path text PRIMARY KEY CHECK (path ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/[a-f0-9-]{36}\.(jpg|png|webp)$'),
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 8),
  available_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.order_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (reason IN ('wrong_book','damaged','missing_pages','collection','other')),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 3000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','closed')),
  resolution text CHECK (char_length(resolution)<=3000),
  resolved_by uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_issues_order_idx ON public.order_issues(order_id,created_at DESC);
CREATE INDEX order_issues_user_idx ON public.order_issues(user_id);
CREATE INDEX order_issues_status_idx ON public.order_issues(status,created_at);
CREATE INDEX order_issues_resolver_idx ON public.order_issues(resolved_by);
CREATE TABLE public.email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  topic text NOT NULL CHECK (topic IN ('order_created','order_status','seller_review','payment_status','issue_status','listing_review')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
  dedupe_key text NOT NULL UNIQUE CHECK (char_length(dedupe_key) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed')),
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 8),
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  last_error text CHECK (char_length(last_error)<=300),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
CREATE INDEX email_outbox_pending_idx ON public.email_outbox(available_at,id) WHERE status='pending';
CREATE INDEX email_outbox_leases_idx ON public.email_outbox(locked_at) WHERE status='processing';
CREATE INDEX email_outbox_user_idx ON public.email_outbox(user_id);
ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN ('seller_review','order_status','listing_review','order_created','payment_status','issue_status'));
ALTER TABLE public.reviews ADD COLUMN moderation_status text NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('published','hidden'));
ALTER TABLE public.reviews ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.reviews ADD COLUMN moderation_note text CHECK (char_length(moderation_note)<=2000);

ALTER TABLE public.token_revocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_cleanup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.token_revocations,public.order_issues,public.email_outbox FROM anon,authenticated;
GRANT ALL ON public.token_revocations,public.order_issues,public.email_outbox TO service_role;
REVOKE ALL ON public.storage_cleanup FROM anon,authenticated;
GRANT ALL ON public.storage_cleanup TO service_role;
GRANT SELECT ON public.order_issues TO authenticated;
CREATE POLICY order_issues_read ON public.order_issues FOR SELECT TO authenticated USING
  ((user_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));

-- Order snapshots contain contact details. Sellers use the API's minimal projection, never direct table reads.
DROP POLICY orders_read ON public.orders;
CREATE POLICY orders_read ON public.orders FOR SELECT TO authenticated USING
  ((user_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));
DROP POLICY reviews_read ON public.reviews;
CREATE POLICY reviews_read ON public.reviews FOR SELECT TO anon,authenticated USING
  ((moderation_status='published' AND EXISTS(SELECT 1 FROM public.products p WHERE p.id=product_id
    AND p.is_active AND p.moderation_status='published' AND public.is_approved_seller(p.seller_id))) OR (SELECT public.is_active_admin()));
DROP POLICY products_read ON public.products;
CREATE POLICY products_read ON public.products FOR SELECT TO anon,authenticated USING
  ((is_active AND moderation_status='published' AND public.is_approved_seller(seller_id)
    AND EXISTS(SELECT 1 FROM public.departments d WHERE d.id=department_id AND d.is_active)) OR
    (seller_id=(SELECT auth.uid()) AND (SELECT public.is_active_customer())) OR (SELECT public.is_active_admin()));

-- Public Data API access must not expose moderation notes or internal storage paths.
REVOKE SELECT ON public.products FROM anon,authenticated;
GRANT SELECT(id,category_id,seller_id,department_id,name,description,price,stock_qty,image_url,is_active,
  author,edition,isbn,academic_level,format,condition,condition_notes,moderation_status,created_at,updated_at)
  ON public.products TO anon,authenticated;
REVOKE SELECT ON public.reviews FROM anon,authenticated;
GRANT SELECT(id,product_id,rating,comment,created_at,updated_at,moderation_status) ON public.reviews TO anon,authenticated;
REVOKE SELECT ON public.fulfilment_options FROM anon,authenticated;
