-- Phase 1: apply through Lovable (see docs/PHASE-1.md). Safe to run more than once.

-- 1. Durable usage limits, shared by every server instance.
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  count integer NOT NULL DEFAULT 0
);
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rate_limits FROM anon, authenticated;
GRANT ALL ON public.rate_limits TO service_role;

-- Counts one use of p_key; false once more than p_max uses fall in the window.
CREATE OR REPLACE FUNCTION public.take_rate_limit(p_key text, p_window_seconds integer, p_max integer)
RETURNS boolean
LANGUAGE sql
SET search_path = public
AS $$
  INSERT INTO public.rate_limits AS r (key, window_start, count)
  VALUES (p_key, now(), 1)
  ON CONFLICT (key) DO UPDATE SET
    window_start = CASE WHEN r.window_start <= now() - make_interval(secs => p_window_seconds)
                        THEN now() ELSE r.window_start END,
    count = CASE WHEN r.window_start <= now() - make_interval(secs => p_window_seconds)
                 THEN 1 ELSE r.count + 1 END
  RETURNING count <= p_max;
$$;
REVOKE EXECUTE ON FUNCTION public.take_rate_limit(text, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_rate_limit(text, integer, integer) TO service_role;

-- 2. One spelling for Bengaluru in stored rows.
UPDATE public.restaurants SET city = 'Bengaluru' WHERE city = 'Bangalore';
UPDATE public.profiles SET city = 'Bengaluru' WHERE city = 'Bangalore';
