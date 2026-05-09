-- Users table extended if needed (Auth handles basic user object but we might want a public profile)
CREATE TABLE public.habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    goal TEXT,
    cue TEXT,
    schedule JSONB,
    environment_context TEXT,
    identity_statement TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    active BOOLEAN DEFAULT true
);

CREATE TYPE checkin_status AS ENUM ('completed', 'missed', 'skipped');

CREATE TABLE public.habit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    status checkin_status NOT NULL,
    note TEXT,
    UNIQUE(habit_id, date)
);

CREATE TABLE public.failures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
    detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    risk_score INTEGER,
    failure_mode TEXT,
    archetype TEXT,
    confidence FLOAT,
    explanation TEXT,
    why_this_diagnosis TEXT
);

CREATE TYPE redesign_status AS ENUM ('pending', 'accepted', 'rejected');

CREATE TABLE public.redesign_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    failure_id UUID NOT NULL REFERENCES public.failures(id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
    new_cue TEXT,
    micro_habit TEXT,
    reward TEXT,
    status redesign_status DEFAULT 'pending',
    user_rating BOOLEAN
);

-- Turn on Row Level Security
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.failures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redesign_proposals ENABLE ROW LEVEL SECURITY;

-- Allow users to manage their own data
CREATE POLICY "Users can manage their own habits" 
  ON public.habits FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their habit logs" 
  ON public.habit_logs FOR ALL USING (
    habit_id IN (SELECT id FROM public.habits WHERE user_id = auth.uid())
);

CREATE POLICY "Users can manage their habit failures" 
  ON public.failures FOR ALL USING (
    habit_id IN (SELECT id FROM public.habits WHERE user_id = auth.uid())
);

CREATE POLICY "Users can manage their redesign proposals" 
  ON public.redesign_proposals FOR ALL USING (
    habit_id IN (SELECT id FROM public.habits WHERE user_id = auth.uid())
);
