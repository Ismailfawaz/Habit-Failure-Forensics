-- Add 'manual_trigger' to the trigger_type enum so the "Analyze with AI" button works
ALTER TYPE trigger_type ADD VALUE IF NOT EXISTS 'manual_trigger';
