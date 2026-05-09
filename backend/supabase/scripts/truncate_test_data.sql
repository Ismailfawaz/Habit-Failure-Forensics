-- WARNING: This script will delete ALL habit data. 
-- It is designed to prepare the database for production by removing all test habits, logs, and AI analysis data.
-- It will NOT delete user accounts from auth.users.

-- We use TRUNCATE with CASCADE to ensure all related foreign key rows are cleanly wiped.

TRUNCATE TABLE public.redesign_proposals CASCADE;
TRUNCATE TABLE public.failures CASCADE;
TRUNCATE TABLE public.habit_logs CASCADE;
TRUNCATE TABLE public.habits CASCADE;

-- If you also want to delete all users, uncomment the following line:
-- TRUNCATE TABLE auth.users CASCADE;

-- Reset identity sequences (optional, mostly useful if you have serial IDs, but we use UUIDs mostly)
-- However, just in case, TRUNCATE cleans up everything perfectly.
