-- Simple Calendar Migration - Remove rigid constraint, add basic customization
-- Run this in Supabase SQL Editor

-- Step 1: Drop the old type constraint that's causing the error
ALTER TABLE events DROP CONSTRAINT IF EXISTS events_type_check;

-- Step 2: Add new columns for simple customization
ALTER TABLE events ADD COLUMN IF NOT EXISTS category VARCHAR(100);
ALTER TABLE events ADD COLUMN IF NOT EXISTS color VARCHAR(7) DEFAULT '#3B82F6';
ALTER TABLE events ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium';

-- Step 3: Add new flexible type constraint (allows more types)
ALTER TABLE events ADD CONSTRAINT events_type_check 
    CHECK (type IN ('meeting', 'task', 'event', 'deadline', 'holiday', 'reminder', 'training', 'company_event', 'other'));

-- Step 4: Update existing events with default colors based on type
UPDATE events SET color = CASE
    WHEN type = 'meeting' THEN '#3B82F6'
    WHEN type = 'task' THEN '#8B5CF6'
    WHEN type = 'event' OR type = 'company_event' THEN '#10B981'
    WHEN type = 'deadline' THEN '#EF4444'
    WHEN type = 'holiday' THEN '#F59E0B'
    WHEN type = 'reminder' THEN '#EC4899'
    WHEN type = 'training' THEN '#8B5CF6'
    ELSE '#6B7280'
END
WHERE color IS NULL;

-- Step 5: Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);
CREATE INDEX IF NOT EXISTS idx_events_priority ON events(priority);

-- Done! Your calendar should work now.
