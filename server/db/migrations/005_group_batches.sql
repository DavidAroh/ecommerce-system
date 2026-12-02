CREATE TABLE public.group_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.seller_profiles(user_id) ON DELETE RESTRICT,
  fulfilment_option_id uuid NOT NULL,
  capacity integer NOT NULL CHECK (capacity BETWEEN 2 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  FOREIGN KEY (fulfilment_option_id, seller_id)
    REFERENCES public.fulfilment_options(id, seller_id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX group_batches_one_open_per_book_idx
  ON public.group_batches(book_id) WHERE closed_at IS NULL;
CREATE INDEX group_batches_book_idx ON public.group_batches(book_id);
CREATE INDEX group_batches_seller_idx ON public.group_batches(seller_id, created_at DESC);
CREATE INDEX group_batches_option_idx ON public.group_batches(fulfilment_option_id, seller_id);

CREATE TABLE public.group_batch_members (
  batch_id uuid NOT NULL REFERENCES public.group_batches(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (batch_id, user_id)
);
CREATE INDEX group_batch_members_user_idx ON public.group_batch_members(user_id, batch_id);

ALTER TABLE public.group_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_batch_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.group_batches, public.group_batch_members FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.group_batches, public.group_batch_members TO service_role;
