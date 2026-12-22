-- =============================================================================
-- YODHA Social Habit Tracker
-- Tables: yodha_challenges, yodha_challenge_participants, yodha_habits,
--         yodha_habit_entries
-- Security: RLS enforced on all tables, participant-scoped access,
--           invite-code-gated joining via SECURITY DEFINER RPCs,
--           server-side point calculation trigger & live leaderboard RPC.
-- =============================================================================

-- Uses built-in gen_random_uuid() for URL-safe cryptographically random invite codes
-- (works cleanly on Supabase regardless of pgcrypto schema).

-- ── 1. Tables ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.yodha_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 500),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  invite_code TEXT NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  allow_peer_progress BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT yodha_challenges_valid_dates CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.yodha_challenge_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.yodha_challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('creator', 'member')),
  display_name TEXT,
  avatar_url TEXT,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.yodha_habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.yodha_challenges(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 300),
  habit_type TEXT NOT NULL CHECK (habit_type IN ('measurable', 'yes_no')),
  unit TEXT CHECK (unit IS NULL OR char_length(unit) <= 30),
  target_value NUMERIC(12, 3) CHECK (target_value IS NULL OR target_value > 0),
  points_mode TEXT NOT NULL DEFAULT 'proportional'
    CHECK (points_mode IN ('proportional', 'per_unit', 'target_bonus', 'binary')),
  points NUMERIC(12, 2) NOT NULL CHECK (points >= 0),
  winning_answer BOOLEAN NOT NULL DEFAULT true,
  allow_over_target BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.yodha_habit_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.yodha_challenges(id) ON DELETE CASCADE,
  habit_id UUID NOT NULL REFERENCES public.yodha_habits(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  numeric_value NUMERIC(12, 3) CHECK (numeric_value IS NULL OR numeric_value >= 0),
  boolean_value BOOLEAN,
  points_earned NUMERIC(12, 2) NOT NULL DEFAULT 0,
  note TEXT CHECK (note IS NULL OR char_length(note) <= 280),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (habit_id, user_id, entry_date)
);

-- Indexes for fast challenge lookups and leaderboard aggregation
CREATE INDEX IF NOT EXISTS idx_yodha_participants_user
  ON public.yodha_challenge_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_yodha_participants_challenge
  ON public.yodha_challenge_participants(challenge_id);
CREATE INDEX IF NOT EXISTS idx_yodha_habits_challenge
  ON public.yodha_habits(challenge_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_yodha_entries_challenge_date
  ON public.yodha_habit_entries(challenge_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_yodha_entries_user_date
  ON public.yodha_habit_entries(user_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_yodha_challenges_invite_code
  ON public.yodha_challenges(invite_code);

-- ── 2. Helper Functions ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_yodha_participant(_challenge_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.yodha_challenge_participants p
    WHERE p.challenge_id = _challenge_id
      AND p.user_id = _user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_yodha_creator(_challenge_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.yodha_challenges c
    WHERE c.id = _challenge_id
      AND c.creator_id = _user_id
  );
$$;

-- Resolve display name safely from profiles or auth.users metadata/email
CREATE OR REPLACE FUNCTION public.resolve_yodha_display_name(_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    NULLIF(TRIM((SELECT p.display_name FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1)), ''),
    NULLIF(TRIM((SELECT u.raw_user_meta_data->>'full_name' FROM auth.users u WHERE u.id = _user_id LIMIT 1)), ''),
    NULLIF(TRIM((SELECT u.raw_user_meta_data->>'name' FROM auth.users u WHERE u.id = _user_id LIMIT 1)), ''),
    NULLIF(split_part((SELECT u.email FROM auth.users u WHERE u.id = _user_id LIMIT 1), '@', 1), ''),
    'Yodha'
  );
$$;

-- Authoritative points calculation helper
CREATE OR REPLACE FUNCTION public.compute_yodha_points(
  _habit_type TEXT,
  _points_mode TEXT,
  _points NUMERIC,
  _target_value NUMERIC,
  _winning_answer BOOLEAN,
  _allow_over_target BOOLEAN,
  _numeric_value NUMERIC,
  _boolean_value BOOLEAN
)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_ratio NUMERIC;
  v_val NUMERIC;
BEGIN
  IF _habit_type = 'yes_no' THEN
    IF _boolean_value IS NOT NULL AND _boolean_value = COALESCE(_winning_answer, true) THEN
      RETURN ROUND(GREATEST(COALESCE(_points, 0), 0), 2);
    END IF;
    RETURN 0;
  END IF;

  -- Measurable habit
  v_val := GREATEST(COALESCE(_numeric_value, 0), 0);

  IF _points_mode = 'per_unit' THEN
    RETURN ROUND(v_val * GREATEST(COALESCE(_points, 0), 0), 2);
  ELSIF _points_mode = 'target_bonus' THEN
    IF _target_value IS NOT NULL AND _target_value > 0 AND v_val >= _target_value THEN
      RETURN ROUND(GREATEST(COALESCE(_points, 0), 0), 2);
    END IF;
    RETURN 0;
  ELSE
    -- proportional (default)
    IF _target_value IS NOT NULL AND _target_value > 0 THEN
      v_ratio := v_val / _target_value;
      IF NOT COALESCE(_allow_over_target, false) THEN
        v_ratio := LEAST(v_ratio, 1);
      END IF;
      RETURN ROUND(v_ratio * GREATEST(COALESCE(_points, 0), 0), 2);
    END IF;
    RETURN ROUND(v_val * GREATEST(COALESCE(_points, 0), 0), 2);
  END IF;
END;
$$;

-- ── 3. Triggers ──────────────────────────────────────────────────────────────

-- updated_at triggers (reuses existing update_updated_at_column function)
DROP TRIGGER IF EXISTS update_yodha_challenges_updated_at ON public.yodha_challenges;
CREATE TRIGGER update_yodha_challenges_updated_at
  BEFORE UPDATE ON public.yodha_challenges
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_yodha_habits_updated_at ON public.yodha_habits;
CREATE TRIGGER update_yodha_habits_updated_at
  BEFORE UPDATE ON public.yodha_habits
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_yodha_habit_entries_updated_at ON public.yodha_habit_entries;
CREATE TRIGGER update_yodha_habit_entries_updated_at
  BEFORE UPDATE ON public.yodha_habit_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Compute points automatically & validate habit belongs to challenge
CREATE OR REPLACE FUNCTION public.handle_yodha_entry_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  h RECORD;
BEGIN
  SELECT id, challenge_id, habit_type, points_mode, points, target_value, winning_answer, allow_over_target
  INTO h
  FROM public.yodha_habits
  WHERE id = NEW.habit_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Habit not found';
  END IF;

  IF NEW.challenge_id IS DISTINCT FROM h.challenge_id THEN
    NEW.challenge_id := h.challenge_id;
  END IF;

  NEW.points_earned := public.compute_yodha_points(
    h.habit_type,
    h.points_mode,
    h.points,
    h.target_value,
    h.winning_answer,
    h.allow_over_target,
    NEW.numeric_value,
    NEW.boolean_value
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_yodha_entry_points ON public.yodha_habit_entries;
CREATE TRIGGER trg_yodha_entry_points
  BEFORE INSERT OR UPDATE ON public.yodha_habit_entries
  FOR EACH ROW EXECUTE FUNCTION public.handle_yodha_entry_before_write();

-- Recalculate entry points if a habit's scoring rules are updated
CREATE OR REPLACE FUNCTION public.handle_yodha_habit_after_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.habit_type IS DISTINCT FROM OLD.habit_type
     OR NEW.points_mode IS DISTINCT FROM OLD.points_mode
     OR NEW.points IS DISTINCT FROM OLD.points
     OR NEW.target_value IS DISTINCT FROM OLD.target_value
     OR NEW.winning_answer IS DISTINCT FROM OLD.winning_answer
     OR NEW.allow_over_target IS DISTINCT FROM OLD.allow_over_target THEN
    UPDATE public.yodha_habit_entries
    SET points_earned = public.compute_yodha_points(
      NEW.habit_type,
      NEW.points_mode,
      NEW.points,
      NEW.target_value,
      NEW.winning_answer,
      NEW.allow_over_target,
      numeric_value,
      boolean_value
    ),
    updated_at = now()
    WHERE habit_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_yodha_habit_recalc_points ON public.yodha_habits;
CREATE TRIGGER trg_yodha_habit_recalc_points
  AFTER UPDATE ON public.yodha_habits
  FOR EACH ROW EXECUTE FUNCTION public.handle_yodha_habit_after_update();

-- ── 4. Row Level Security ────────────────────────────────────────────────────

ALTER TABLE public.yodha_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yodha_challenge_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yodha_habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yodha_habit_entries ENABLE ROW LEVEL SECURITY;

-- yodha_challenges
DROP POLICY IF EXISTS "Participants can view challenges" ON public.yodha_challenges;
CREATE POLICY "Participants can view challenges"
  ON public.yodha_challenges FOR SELECT
  USING (creator_id = auth.uid() OR public.is_yodha_participant(id, auth.uid()));

DROP POLICY IF EXISTS "Creators can insert challenges" ON public.yodha_challenges;
CREATE POLICY "Creators can insert challenges"
  ON public.yodha_challenges FOR INSERT
  WITH CHECK (creator_id = auth.uid());

DROP POLICY IF EXISTS "Creators can update challenges" ON public.yodha_challenges;
CREATE POLICY "Creators can update challenges"
  ON public.yodha_challenges FOR UPDATE
  USING (creator_id = auth.uid());

DROP POLICY IF EXISTS "Creators can delete challenges" ON public.yodha_challenges;
CREATE POLICY "Creators can delete challenges"
  ON public.yodha_challenges FOR DELETE
  USING (creator_id = auth.uid());

-- yodha_challenge_participants
DROP POLICY IF EXISTS "Participants can view co-participants" ON public.yodha_challenge_participants;
CREATE POLICY "Participants can view co-participants"
  ON public.yodha_challenge_participants FOR SELECT
  USING (public.is_yodha_participant(challenge_id, auth.uid()));

DROP POLICY IF EXISTS "Users can leave or creator can remove" ON public.yodha_challenge_participants;
CREATE POLICY "Users can leave or creator can remove"
  ON public.yodha_challenge_participants FOR DELETE
  USING (user_id = auth.uid() OR public.is_yodha_creator(challenge_id, auth.uid()));

-- yodha_habits
DROP POLICY IF EXISTS "Participants can view habits" ON public.yodha_habits;
CREATE POLICY "Participants can view habits"
  ON public.yodha_habits FOR SELECT
  USING (public.is_yodha_participant(challenge_id, auth.uid()));

DROP POLICY IF EXISTS "Creators can insert habits" ON public.yodha_habits;
CREATE POLICY "Creators can insert habits"
  ON public.yodha_habits FOR INSERT
  WITH CHECK (public.is_yodha_creator(challenge_id, auth.uid()));

DROP POLICY IF EXISTS "Creators can update habits" ON public.yodha_habits;
CREATE POLICY "Creators can update habits"
  ON public.yodha_habits FOR UPDATE
  USING (public.is_yodha_creator(challenge_id, auth.uid()));

DROP POLICY IF EXISTS "Creators can delete habits" ON public.yodha_habits;
CREATE POLICY "Creators can delete habits"
  ON public.yodha_habits FOR DELETE
  USING (public.is_yodha_creator(challenge_id, auth.uid()));

-- yodha_habit_entries
DROP POLICY IF EXISTS "View own or permitted peer entries" ON public.yodha_habit_entries;
CREATE POLICY "View own or permitted peer entries"
  ON public.yodha_habit_entries FOR SELECT
  USING (
    public.is_yodha_participant(challenge_id, auth.uid())
    AND (
      user_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.yodha_challenges c
        WHERE c.id = challenge_id AND c.allow_peer_progress = true
      )
    )
  );

DROP POLICY IF EXISTS "Participants can insert own entries" ON public.yodha_habit_entries;
CREATE POLICY "Participants can insert own entries"
  ON public.yodha_habit_entries FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_yodha_participant(challenge_id, auth.uid())
  );

DROP POLICY IF EXISTS "Participants can update own entries" ON public.yodha_habit_entries;
CREATE POLICY "Participants can update own entries"
  ON public.yodha_habit_entries FOR UPDATE
  USING (
    user_id = auth.uid()
    AND public.is_yodha_participant(challenge_id, auth.uid())
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_yodha_participant(challenge_id, auth.uid())
  );

DROP POLICY IF EXISTS "Participants can delete own entries" ON public.yodha_habit_entries;
CREATE POLICY "Participants can delete own entries"
  ON public.yodha_habit_entries FOR DELETE
  USING (
    user_id = auth.uid()
    AND public.is_yodha_participant(challenge_id, auth.uid())
  );

-- ── 5. Secure RPC Functions ──────────────────────────────────────────────────

-- Create challenge & auto-enroll creator as participant
CREATE OR REPLACE FUNCTION public.create_yodha_challenge(
  _name TEXT,
  _description TEXT,
  _start_date DATE,
  _end_date DATE,
  _timezone TEXT DEFAULT 'Asia/Kolkata',
  _allow_peer_progress BOOLEAN DEFAULT true
)
RETURNS public.yodha_challenges
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_challenge public.yodha_challenges;
  v_display_name TEXT;
  v_avatar_url TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF _end_date < _start_date THEN
    RAISE EXCEPTION 'End date cannot be before start date';
  END IF;

  INSERT INTO public.yodha_challenges (
    creator_id, name, description, start_date, end_date, timezone, allow_peer_progress
  ) VALUES (
    v_uid,
    trim(_name),
    NULLIF(trim(COALESCE(_description, '')), ''),
    _start_date,
    _end_date,
    COALESCE(NULLIF(trim(_timezone), ''), 'Asia/Kolkata'),
    COALESCE(_allow_peer_progress, true)
  )
  RETURNING * INTO v_challenge;

  v_display_name := public.resolve_yodha_display_name(v_uid);
  SELECT NULLIF(TRIM(u.raw_user_meta_data->>'avatar_url'), '') INTO v_avatar_url
  FROM auth.users u WHERE u.id = v_uid;

  INSERT INTO public.yodha_challenge_participants (
    challenge_id, user_id, role, display_name, avatar_url
  ) VALUES (
    v_challenge.id, v_uid, 'creator', v_display_name, v_avatar_url
  );

  RETURN v_challenge;
END;
$$;

-- Safe public preview for invite link page (NO private data exposed)
CREATE OR REPLACE FUNCTION public.get_yodha_invite_preview(_invite_code TEXT)
RETURNS TABLE (
  challenge_id UUID,
  name TEXT,
  description TEXT,
  start_date DATE,
  end_date DATE,
  timezone TEXT,
  creator_name TEXT,
  participant_count BIGINT,
  habit_count BIGINT,
  is_member BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.name,
    c.description,
    c.start_date,
    c.end_date,
    c.timezone,
    public.resolve_yodha_display_name(c.creator_id),
    (SELECT COUNT(*) FROM public.yodha_challenge_participants p WHERE p.challenge_id = c.id),
    (SELECT COUNT(*) FROM public.yodha_habits h WHERE h.challenge_id = c.id),
    CASE
      WHEN auth.uid() IS NULL THEN false
      ELSE public.is_yodha_participant(c.id, auth.uid())
    END
  FROM public.yodha_challenges c
  WHERE c.invite_code = trim(_invite_code)
  LIMIT 1;
$$;

-- Join a challenge securely using a valid invite code
CREATE OR REPLACE FUNCTION public.join_yodha_challenge(_invite_code TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_challenge_id UUID;
  v_display_name TEXT;
  v_avatar_url TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to join this challenge';
  END IF;

  SELECT c.id INTO v_challenge_id
  FROM public.yodha_challenges c
  WHERE c.invite_code = trim(_invite_code)
  LIMIT 1;

  IF v_challenge_id IS NULL THEN
    RAISE EXCEPTION 'Invalid or expired invite link';
  END IF;

  v_display_name := public.resolve_yodha_display_name(v_uid);
  SELECT NULLIF(TRIM(u.raw_user_meta_data->>'avatar_url'), '') INTO v_avatar_url
  FROM auth.users u WHERE u.id = v_uid;

  INSERT INTO public.yodha_challenge_participants (
    challenge_id, user_id, role, display_name, avatar_url
  ) VALUES (
    v_challenge_id, v_uid, 'member', v_display_name, v_avatar_url
  )
  ON CONFLICT (challenge_id, user_id)
  DO UPDATE SET
    display_name = EXCLUDED.display_name,
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.yodha_challenge_participants.avatar_url);

  RETURN v_challenge_id;
END;
$$;

-- Regenerate invite code (creator only)
CREATE OR REPLACE FUNCTION public.regenerate_yodha_invite_code(_challenge_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_code TEXT;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_yodha_creator(_challenge_id, auth.uid()) THEN
    RAISE EXCEPTION 'Only the challenge creator can regenerate the invite link';
  END IF;

  v_new_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);

  UPDATE public.yodha_challenges
  SET invite_code = v_new_code, updated_at = now()
  WHERE id = _challenge_id;

  RETURN v_new_code;
END;
$$;

-- Live Leaderboard RPC (fair tie ranking with RANK(), point gaps, fresh names)
CREATE OR REPLACE FUNCTION public.get_yodha_leaderboard(
  _challenge_id UUID,
  _start_date DATE,
  _end_date DATE
)
RETURNS TABLE (
  user_id UUID,
  display_name TEXT,
  avatar_url TEXT,
  role TEXT,
  joined_at TIMESTAMPTZ,
  total_points NUMERIC,
  entries_count BIGINT,
  rank BIGINT,
  gap_from_leader NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_yodha_participant(_challenge_id, auth.uid()) THEN
    RAISE EXCEPTION 'You are not authorized to view this challenge leaderboard';
  END IF;

  RETURN QUERY
  WITH scores AS (
    SELECT
      p.user_id,
      COALESCE(public.resolve_yodha_display_name(p.user_id), p.display_name, 'Yodha') AS d_name,
      p.avatar_url,
      p.role,
      p.joined_at,
      COALESCE(SUM(e.points_earned), 0)::NUMERIC AS pts,
      COUNT(e.id) AS e_count
    FROM public.yodha_challenge_participants p
    LEFT JOIN public.yodha_habit_entries e
      ON e.challenge_id = p.challenge_id
     AND e.user_id = p.user_id
     AND e.entry_date BETWEEN _start_date AND _end_date
    WHERE p.challenge_id = _challenge_id
    GROUP BY p.user_id, p.display_name, p.avatar_url, p.role, p.joined_at
  )
  SELECT
    s.user_id,
    s.d_name,
    s.avatar_url,
    s.role,
    s.joined_at,
    ROUND(s.pts, 2),
    s.e_count,
    RANK() OVER (ORDER BY s.pts DESC),
    ROUND(MAX(s.pts) OVER () - s.pts, 2)
  FROM scores s
  ORDER BY s.pts DESC, s.joined_at ASC;
END;
$$;

-- Grants
GRANT EXECUTE ON FUNCTION public.create_yodha_challenge(TEXT, TEXT, DATE, DATE, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_yodha_invite_preview(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_yodha_challenge(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_yodha_invite_code(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_yodha_leaderboard(UUID, DATE, DATE) TO authenticated;

-- Enable realtime for live leaderboard updates
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.yodha_habit_entries;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.yodha_challenge_participants;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.yodha_habits;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
