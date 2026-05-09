-- Up Migration

-- Add enum types for the new statuses if they don't exist
DO $$ BEGIN
    CREATE TYPE risk_status AS ENUM ('healthy', 'at-risk', 'pre-failure', 'failed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE forensics_status AS ENUM ('idle', 'pending', 'analyzed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE trigger_type AS ENUM ('consecutive_misses', 'streak_drop', 'pattern_detected', 'hard_rule');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Alter habits table to track advanced heuristics and flags
ALTER TABLE public.habits 
    ADD COLUMN IF NOT EXISTS current_streak INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS peak_streak INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS risk_status risk_status DEFAULT 'healthy',
    ADD COLUMN IF NOT EXISTS forensics_status forensics_status DEFAULT 'idle';

-- Alter failures table to capture the immutable snapshot and trigger origin
ALTER TABLE public.failures
    ADD COLUMN IF NOT EXISTS trigger_type trigger_type,
    ADD COLUMN IF NOT EXISTS snapshot JSONB;
