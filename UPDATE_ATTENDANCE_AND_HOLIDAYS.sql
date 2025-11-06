-- ============================================================================
-- Update Working Days Calendar and Mark Attendance as Present
-- ============================================================================

-- First, let's populate the working_days_calendar with dates and Indian holidays
DO $$ 
BEGIN
  -- Create a function to check if a date is a weekend
  CREATE OR REPLACE FUNCTION is_weekend(check_date DATE) 
  RETURNS BOOLEAN AS $$
  BEGIN
    RETURN EXTRACT(DOW FROM check_date) IN (0, 6);
  END;
  $$ LANGUAGE plpgsql;

  -- Insert dates from system start till Oct 29, 2025
  INSERT INTO working_days_calendar (date, is_working_day, is_holiday, holiday_name, year, month, week_number, day_of_week)
  SELECT
    d::DATE,
    NOT (is_weekend(d::DATE) OR d::DATE IN (
      -- 2025 Indian Holidays
      '2025-01-01', -- New Year's Day
      '2025-01-15', -- Makar Sankranti
      '2025-01-26', -- Republic Day
      '2025-03-14', -- Maha Shivaratri
      '2025-03-25', -- Holi
      '2025-04-11', -- Good Friday
      '2025-04-14', -- Dr. Ambedkar Jayanti
      '2025-04-21', -- Ramzan / Eid-ul-Fitr
      '2025-05-01', -- Labor Day
      '2025-06-29', -- Eid al-Adha
      '2025-08-15', -- Independence Day
      '2025-09-02', -- Janmashtami
      '2025-10-02', -- Gandhi Jayanti
      '2025-10-23', -- Dussehra
      '2025-10-24', -- Dussehra Holiday
      '2025-11-12', -- Diwali
      '2025-11-13', -- Diwali Holiday
      '2025-12-25'  -- Christmas
    )) as is_working_day,
    d::DATE IN (
      '2025-01-01', '2025-01-15', '2025-01-26', '2025-03-14', '2025-03-25',
      '2025-04-11', '2025-04-14', '2025-04-21', '2025-05-01', '2025-06-29',
      '2025-08-15', '2025-09-02', '2025-10-02', '2025-10-23', '2025-10-24',
      '2025-11-12', '2025-11-13', '2025-12-25'
    ) as is_holiday,
    CASE 
      WHEN d::DATE = '2025-01-01' THEN 'New Year''s Day'
      WHEN d::DATE = '2025-01-15' THEN 'Makar Sankranti'
      WHEN d::DATE = '2025-01-26' THEN 'Republic Day'
      WHEN d::DATE = '2025-03-14' THEN 'Maha Shivaratri'
      WHEN d::DATE = '2025-03-25' THEN 'Holi'
      WHEN d::DATE = '2025-04-11' THEN 'Good Friday'
      WHEN d::DATE = '2025-04-14' THEN 'Dr. Ambedkar Jayanti'
      WHEN d::DATE = '2025-04-21' THEN 'Ramzan / Eid-ul-Fitr'
      WHEN d::DATE = '2025-05-01' THEN 'Labor Day'
      WHEN d::DATE = '2025-06-29' THEN 'Eid al-Adha'
      WHEN d::DATE = '2025-08-15' THEN 'Independence Day'
      WHEN d::DATE = '2025-09-02' THEN 'Janmashtami'
      WHEN d::DATE = '2025-10-02' THEN 'Gandhi Jayanti'
      WHEN d::DATE = '2025-10-23' THEN 'Dussehra'
      WHEN d::DATE = '2025-10-24' THEN 'Dussehra Holiday'
      WHEN d::DATE = '2025-11-12' THEN 'Diwali'
      WHEN d::DATE = '2025-11-13' THEN 'Diwali Holiday'
      WHEN d::DATE = '2025-12-25' THEN 'Christmas'
      ELSE NULL
    END as holiday_name,
    EXTRACT(YEAR FROM d::DATE)::INTEGER as year,
    EXTRACT(MONTH FROM d::DATE)::INTEGER as month,
    EXTRACT(WEEK FROM d::DATE)::INTEGER as week_number,
    CASE EXTRACT(DOW FROM d::DATE)::INTEGER
      WHEN 0 THEN 'Sunday'
      WHEN 1 THEN 'Monday'
      WHEN 2 THEN 'Tuesday'
      WHEN 3 THEN 'Wednesday'
      WHEN 4 THEN 'Thursday'
      WHEN 5 THEN 'Friday'
      WHEN 6 THEN 'Saturday'
    END as day_of_week
  FROM generate_series(
    (SELECT COALESCE(MIN(date_of_joining), '2025-01-01'::DATE) FROM users),
    '2025-10-29'::DATE,
    '1 day'::INTERVAL
  ) d
  ON CONFLICT (date) DO UPDATE 
  SET 
    is_working_day = EXCLUDED.is_working_day,
    is_holiday = EXCLUDED.is_holiday,
    holiday_name = EXCLUDED.holiday_name;

  -- Now mark attendance for all employees on working days
  -- First, get all employee IDs and their join dates
  WITH employee_dates AS (
    SELECT 
      id as user_id,
      GREATEST(date_of_joining, 
        (SELECT MIN(date) FROM working_days_calendar)
      ) as start_date,
      '2025-10-29'::DATE as end_date
    FROM users
    WHERE role IN ('employee', 'hr', 'manager')
      AND status = 'active'
  )
  -- Insert attendance records for each working day
  INSERT INTO attendance (user_id, date, status, check_in, check_out)
  SELECT 
    e.user_id,
    d.date,
    'present' as status,
    '09:00:00'::TIME as check_in,
    '18:00:00'::TIME as check_out
  FROM employee_dates e
  CROSS JOIN LATERAL (
    SELECT date 
    FROM working_days_calendar w
    WHERE w.date BETWEEN e.start_date AND e.end_date
      AND w.is_working_day = true
  ) d
  ON CONFLICT (user_id, date) DO NOTHING;

END $$;

-- Verify the results
SELECT 
  u.name as employee_name,
  COUNT(a.id) as total_present_days,
  COUNT(DISTINCT h.date) as total_holidays,
  COUNT(DISTINCT w.date) as total_weekends
FROM users u
LEFT JOIN attendance a ON u.id = a.user_id AND a.status = 'present'
LEFT JOIN working_days_calendar h ON h.is_holiday = true 
  AND h.date BETWEEN u.date_of_joining AND '2025-10-29'
LEFT JOIN working_days_calendar w ON w.day_of_week IN ('Saturday', 'Sunday')
  AND w.date BETWEEN u.date_of_joining AND '2025-10-29'
WHERE u.role IN ('employee', 'hr', 'manager')
  AND u.status = 'active'
GROUP BY u.id, u.name
ORDER BY u.name;

-- Output success message
SELECT '✅ Successfully updated working days calendar and marked attendance!' as message;