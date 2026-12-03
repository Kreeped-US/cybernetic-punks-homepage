CREATE TABLE IF NOT EXISTS public.advisor_anon_usage (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at    timestamptz NOT NULL DEFAULT now(),
  day           date        NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  visitor_hash  text        NOT NULL,
  env           text        NOT NULL DEFAULT 'production',
  status        text        NOT NULL DEFAULT 'reserved',
  model         text,
  input_tokens  integer,
  output_tokens integer,
  duration_ms   integer,
  CONSTRAINT advisor_anon_usage_status_check CHECK (status IN ('reserved', 'done', 'failed'))
);

CREATE INDEX IF NOT EXISTS advisor_anon_usage_day_visitor_idx ON public.advisor_anon_usage (day, visitor_hash);

CREATE INDEX IF NOT EXISTS advisor_anon_usage_day_status_idx ON public.advisor_anon_usage (day, status);

ALTER TABLE public.advisor_anon_usage ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.advisor_anon_usage FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.advisor_anon_usage TO service_role;
