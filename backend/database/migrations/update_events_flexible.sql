-- Migration: Update events table for flexible calendar system
-- Date: 2025-10-30
-- Description: Remove rigid type constraint, add new fields for customization

-- Step 1: Drop the old type constraint
ALTER TABLE events DROP CONSTRAINT IF EXISTS events_type_check;

-- Step 2: Add new columns for flexible calendar
ALTER TABLE events ADD COLUMN IF NOT EXISTS category VARCHAR(100);
ALTER TABLE events ADD COLUMN IF NOT EXISTS color VARCHAR(7) DEFAULT '#3B82F6';
ALTER TABLE events ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium';
ALTER TABLE events ADD COLUMN IF NOT EXISTS attendees TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS reminder INTEGER DEFAULT 30;
ALTER TABLE events ADD COLUMN IF NOT EXISTS recurring BOOLEAN DEFAULT false;

-- Step 3: Add new flexible type constraint (allows more types)
ALTER TABLE events ADD CONSTRAINT events_type_check 
    CHECK (type IN ('meeting', 'task', 'event', 'deadline', 'holiday', 'reminder', 'training', 'company_event', 'other'));

-- Step 4: Create indexes for new fields
CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);
CREATE INDEX IF NOT EXISTS idx_events_priority ON events(priority);

-- Step 5: Update existing events to have default color based on type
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

-- Verification query
SELECT 
    COUNT(*) as total_events,
    COUNT(DISTINCT type) as unique_types,
    COUNT(CASE WHEN category IS NOT NULL THEN 1 END) as events_with_category,
    COUNT(CASE WHEN color IS NOT NULL THEN 1 END) as events_with_color
FROM events;
