-- Add columns to user_shifts table to track assignments better
DO $$ 
BEGIN
  -- Add columns if they don't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_shifts' AND column_name = 'status') THEN
    ALTER TABLE user_shifts ADD COLUMN status text DEFAULT 'active';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_shifts' AND column_name = 'assigned_by') THEN
    ALTER TABLE user_shifts ADD COLUMN assigned_by uuid REFERENCES users(id);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_shifts' AND column_name = 'assigned_at') THEN
    ALTER TABLE user_shifts ADD COLUMN assigned_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP;
  END IF;
END $$;

-- Add shift timing columns to attendance table
DO $$ 
BEGIN
  -- Add columns if they don't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendance' AND column_name = 'expected_check_in') THEN
    ALTER TABLE attendance ADD COLUMN expected_check_in time;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendance' AND column_name = 'expected_check_out') THEN
    ALTER TABLE attendance ADD COLUMN expected_check_out time;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendance' AND column_name = 'shift_id') THEN
    ALTER TABLE attendance ADD COLUMN shift_id uuid REFERENCES shifts(id);
  END IF;
END $$;

-- Create view for active shift assignments
CREATE OR REPLACE VIEW active_shift_assignments AS
SELECT 
    us.id as assignment_id,
    us.user_id,
    u.name as user_name,
    u.email as user_email,
    s.id as shift_id,
    s.name as shift_name,
    s.start_time,
    s.end_time,
    s.late_threshold_minutes,
    us.effective_from,
    us.effective_to,
    us.status,
    ua.name as assigned_by_name,
    us.assigned_at
FROM user_shifts us
JOIN users u ON us.user_id = u.id
JOIN shifts s ON us.shift_id = s.id
LEFT JOIN users ua ON us.assigned_by = ua.id
WHERE us.status = 'active'
    AND (us.effective_to IS NULL OR us.effective_to >= CURRENT_DATE)
ORDER BY u.name;

-- Function to set expected check-in/out times based on shift
CREATE OR REPLACE FUNCTION update_attendance_shift_times()
RETURNS TRIGGER AS $$
BEGIN
    -- Get the user's active shift for the attendance date
    WITH user_shift AS (
        SELECT s.id, s.start_time, s.end_time
        FROM user_shifts us
        JOIN shifts s ON us.shift_id = s.id
        WHERE us.user_id = NEW.user_id
        AND us.status = 'active'
        AND NEW.date BETWEEN us.effective_from 
        AND COALESCE(us.effective_to, NEW.date)
        ORDER BY us.effective_from DESC
        LIMIT 1
    )
    UPDATE attendance
    SET 
        expected_check_in = user_shift.start_time,
        expected_check_out = user_shift.end_time,
        shift_id = user_shift.id
    FROM user_shift
    WHERE attendance.id = NEW.id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS set_attendance_shift_times ON attendance;

-- Create trigger to automatically set shift times on attendance creation
CREATE TRIGGER set_attendance_shift_times
    AFTER INSERT ON attendance
    FOR EACH ROW
    EXECUTE FUNCTION update_attendance_shift_times();
