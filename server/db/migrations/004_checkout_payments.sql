ALTER TABLE public.orders DROP CONSTRAINT orders_payment_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_status_check CHECK (payment_status IN ('not_started','pending','paid','failed','refund_pending','refunded'));
CREATE TABLE public.checkout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.seller_profiles(user_id) ON DELETE RESTRICT,
  fulfilment_option_id uuid NOT NULL,
  fulfilment_snapshot jsonb NOT NULL CHECK (jsonb_typeof(fulfilment_snapshot)='object'),
  items_snapshot jsonb NOT NULL CHECK (jsonb_typeof(items_snapshot)='array' AND jsonb_array_length(items_snapshot) BETWEEN 1 AND 50),
  contact jsonb NOT NULL CHECK (jsonb_typeof(contact)='object'),
  total numeric(10,2) NOT NULL CHECK (total>0),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency='NGN'),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
  reference text NOT NULL UNIQUE CHECK (reference ~ '^RSU-[A-F0-9]{32}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','cancelled','refund_required','refunded')),
  initialization_state text NOT NULL DEFAULT 'not_started' CHECK (initialization_state IN ('not_started','in_progress','ready','unknown')),
  authorization_url text,
  gateway_transaction_id text,
  paid_at timestamptz,
  expires_at timestamptz NOT NULL,
  stock_released boolean NOT NULL DEFAULT false,
  order_id uuid UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,idempotency_key),
  FOREIGN KEY(fulfilment_option_id,seller_id) REFERENCES public.fulfilment_options(id,seller_id) ON DELETE RESTRICT
);
CREATE INDEX checkout_expiration_idx ON public.checkout_sessions(expires_at,id) WHERE status='pending';
CREATE INDEX checkout_seller_idx ON public.checkout_sessions(seller_id);
CREATE TABLE public.refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  checkout_id uuid NOT NULL UNIQUE REFERENCES public.checkout_sessions(id) ON DELETE RESTRICT,
  order_id uuid REFERENCES public.orders(id) ON DELETE RESTRICT,
  requested_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 2000),
  return_received boolean NOT NULL DEFAULT false,
  reference text NOT NULL UNIQUE CHECK (reference ~ '^RSU-REFUND-[A-F0-9]{32}$'),
  gateway_refund_id text UNIQUE,
  status text NOT NULL DEFAULT 'submitting' CHECK (status IN ('submitting','processing','unknown','completed','failed')),
  amount numeric(10,2) NOT NULL CHECK (amount>0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refunds_order_idx ON public.refunds(order_id);
CREATE INDEX refunds_actor_idx ON public.refunds(requested_by);
CREATE INDEX refunds_pending_idx ON public.refunds(status,updated_at);
CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key text NOT NULL UNIQUE CHECK (dedupe_key ~ '^[a-f0-9]{64}$'),
  event_type text NOT NULL CHECK (event_type IN ('charge.success','refund.processed','refund.failed')),
  reference text,
  refund_id text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','done','failed')),
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 8),
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  last_error text CHECK (char_length(last_error)<=300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_events_pending_idx ON public.payment_events(available_at,id) WHERE status='pending';
CREATE INDEX payment_events_leases_idx ON public.payment_events(locked_at) WHERE status='processing';
ALTER TABLE public.checkout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.checkout_sessions,public.refunds,public.payment_events FROM anon,authenticated;
GRANT ALL ON public.checkout_sessions,public.refunds,public.payment_events TO service_role;
-- Checkout and provider references are exposed only through authenticated API projections.
