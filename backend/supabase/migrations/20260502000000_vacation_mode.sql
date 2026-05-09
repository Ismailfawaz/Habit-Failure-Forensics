-- Add is_paused column to habits table
ALTER TABLE public.habits 
    ADD COLUMN IF NOT EXISTS is_paused BOOLEAN DEFAULT false;

-- Add a comment for clarity
COMMENT ON COLUMN public.habits.is_paused IS 'Whether the habit is currently on hold (vacation mode or individual pause)';
