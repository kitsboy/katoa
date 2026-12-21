-- 20261015140000 shipped before expiry and throttling were added to its
-- replay definition. Preserve existing rows: NULL means no scheduled expiry.
ALTER TABLE public.post_unlocks ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.post_unlocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_unlocks FORCE ROW LEVEL SECURITY;

-- A permissive FOR ALL ... USING (false) cannot override an UPDATE policy.
-- Remove both old update paths; the service role bypasses RLS.
DROP POLICY IF EXISTS "Expired unlocks stay expired" ON public.post_unlocks;
DROP POLICY IF EXISTS "Expired unlocks expire" ON public.post_unlocks;
DROP POLICY IF EXISTS "Fans can only read, never write" ON public.post_unlocks;
DROP POLICY IF EXISTS "Fans read their own unlock (expired)" ON public.post_unlocks;
DROP POLICY IF EXISTS "Fans read their own unlock (refunded)" ON public.post_unlocks;
DROP POLICY IF EXISTS "Fans read their own unlocks" ON public.post_unlocks;
CREATE POLICY "Fans read their own unlocks" ON public.post_unlocks
  FOR SELECT TO authenticated USING (user_id = auth.uid());
REVOKE ALL ON public.post_unlocks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.post_unlocks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_unlocks TO service_role;

CREATE OR REPLACE VIEW public.post_unlocks_for_user WITH (security_invoker = true) AS
  SELECT id, post_key, status, price_sats, invoice_id, created_at, updated_at, expires_at
  FROM public.post_unlocks
  WHERE user_id = auth.uid() AND status IN ('pending', 'active');
REVOKE ALL ON public.post_unlocks_for_user FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.post_unlocks_for_user TO authenticated;

CREATE OR REPLACE FUNCTION public.expire_pending_unlocks() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.post_unlocks SET status = 'expired', updated_at = now()
  WHERE status = 'pending' AND expires_at < now();
END;
$$;
REVOKE ALL ON FUNCTION public.expire_pending_unlocks() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_pending_unlocks() TO service_role;

DROP POLICY IF EXISTS "Users like as themselves" ON public.post_likes;
CREATE POLICY "Users like as themselves" ON public.post_likes
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Users comment as themselves" ON public.post_comments;
CREATE POLICY "Users comment as themselves" ON public.post_comments
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS post_comments_user_created_idx ON public.post_comments (user_id, created_at);
CREATE INDEX IF NOT EXISTS post_likes_user_created_idx ON public.post_likes (user_id, created_at);

CREATE OR REPLACE FUNCTION public.engagement_rate_limit(p_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT FROM public.post_comments WHERE user_id = p_user_id
             AND created_at > now() - interval '1 second') THEN
    RAISE EXCEPTION 'Too many comments right now; wait a moment and try again.';
  END IF;
  IF (SELECT count(*) FROM public.post_comments WHERE user_id = p_user_id
      AND created_at > now() - interval '10 minutes') >= 60 THEN
    RAISE EXCEPTION 'Too many comments lately; wait before posting again.';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.engagement_rate_limit(uuid) FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.engagement_rate_limit(uuid) TO service_role;

-- Serialize each fan's inserts per table and use server time for both windows.
CREATE OR REPLACE FUNCTION public.limit_comment_rate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('post_comments'), hashtext(NEW.user_id::text));
  NEW.created_at := now();
  PERFORM public.engagement_rate_limit(NEW.user_id);
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.limit_like_rate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('post_likes'), hashtext(NEW.user_id::text));
  NEW.created_at := now();
  IF (SELECT count(*) FROM public.post_likes WHERE user_id = NEW.user_id
      AND created_at > now() - interval '10 minutes') >= 60 THEN
    RAISE EXCEPTION 'Too many likes lately; wait before liking again.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.limit_comment_rate(), public.limit_like_rate() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_limit_comment_rate ON public.post_comments;
CREATE TRIGGER trg_limit_comment_rate BEFORE INSERT ON public.post_comments
  FOR EACH ROW EXECUTE FUNCTION public.limit_comment_rate();
DROP TRIGGER IF EXISTS trg_limit_like_rate ON public.post_likes;
CREATE TRIGGER trg_limit_like_rate BEFORE INSERT ON public.post_likes
  FOR EACH ROW EXECUTE FUNCTION public.limit_like_rate();
