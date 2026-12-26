ALTER TABLE public.profiles ALTER COLUMN city SET DEFAULT 'Bengaluru';
ALTER TABLE public.restaurants ALTER COLUMN city SET DEFAULT 'Bengaluru';
CREATE UNIQUE INDEX IF NOT EXISTS dishes_external_id_idx ON public.dishes (external_id) WHERE external_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_diet text := COALESCE(meta->>'dietary_preference', 'nonveg');
  v_budget numeric := 500;
  v_allergens text[] := '{}';
  v_city text := left(COALESCE(NULLIF(meta->>'city', ''), 'Bengaluru'), 100);
BEGIN
  IF v_diet NOT IN ('veg', 'nonveg', 'jain', 'eggetarian') THEN
    v_diet := 'nonveg';
  END IF;
  IF v_city = 'Bangalore' THEN
    v_city := 'Bengaluru';
  END IF;
  BEGIN
    v_budget := GREATEST(COALESCE((meta->>'default_budget')::numeric, 500), 0);
  EXCEPTION WHEN others THEN
    v_budget := 500;
  END;
  IF jsonb_typeof(meta->'allergens') = 'array' THEN
    SELECT COALESCE(array_agg(lower(trim(a))), '{}') INTO v_allergens
    FROM jsonb_array_elements_text(meta->'allergens') AS a
    WHERE trim(a) <> '';
  END IF;
  INSERT INTO public.profiles (id, name, email, dietary_preference, allergens, default_budget, city)
  VALUES (NEW.id, left(COALESCE(meta->>'name', ''), 100), COALESCE(NEW.email, ''), v_diet, v_allergens, v_budget, v_city)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;