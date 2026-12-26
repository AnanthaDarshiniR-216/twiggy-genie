DROP POLICY IF EXISTS "Signed-in users browse restaurants" ON public.restaurants;
REVOKE ALL ON public.restaurants FROM anon, authenticated;
GRANT ALL ON public.restaurants TO service_role;