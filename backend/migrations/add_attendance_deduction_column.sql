-- Migration: Add attendance_deduction column to payroll table
-- Date: 2025-10-29
-- Description: Store attendance-based deductions separately for display in edit form and PDF

-- Add attendance_deduction column
ALTER TABLE payroll 
ADD COLUMN IF NOT EXISTS attendance_deduction DECIMAL(10, 2) DEFAULT 0;

-- Add comment to explain the column
COMMENT ON COLUMN payroll.attendance_deduction IS 'Auto-calculated deduction based on absent/late days';

-- Update existing records to have 0 attendance deduction
UPDATE payroll 
SET attendance_deduction = 0 
WHERE attendance_deduction IS NULL;
