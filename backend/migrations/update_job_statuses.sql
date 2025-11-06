-- Add new columns to jobs table for better status tracking
ALTER TABLE jobs
ADD COLUMN IF NOT EXISTS closed_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS closure_reason TEXT;

-- Update all jobs where last_date_to_apply has passed
UPDATE jobs
SET 
  status = 'closed',
  closed_at = NOW(),
  closure_reason = 'Application deadline passed'
WHERE 
  status = 'open' 
  AND last_date_to_apply < CURRENT_DATE
  AND is_deleted = false;

-- Update all jobs where positions are filled
UPDATE jobs
SET 
  status = 'closed',
  closed_at = NOW(),
  closure_reason = 'All positions filled'
WHERE 
  status = 'open' 
  AND filled_positions >= vacancies
  AND is_deleted = false;

-- Add an index to improve performance
CREATE INDEX IF NOT EXISTS idx_jobs_status_dates ON jobs(status, last_date_to_apply)
WHERE is_deleted = false;

-- Create a view for active jobs
CREATE OR REPLACE VIEW active_jobs AS
SELECT *
FROM jobs
WHERE 
  is_deleted = false
  AND status = 'open'
  AND (last_date_to_apply >= CURRENT_DATE OR last_date_to_apply IS NULL)
  AND filled_positions < vacancies;

-- Verify the changes
SELECT 
  status,
  COUNT(*) as count,
  COUNT(CASE WHEN last_date_to_apply < CURRENT_DATE THEN 1 END) as expired_count,
  COUNT(CASE WHEN filled_positions >= vacancies THEN 1 END) as filled_count
FROM jobs
WHERE is_deleted = false
GROUP BY status;