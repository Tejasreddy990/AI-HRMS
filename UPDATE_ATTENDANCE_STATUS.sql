-- Update attendance status to present for demo101user6@gmail.com on October 17, 2025
UPDATE attendance a
SET status = 'present'
FROM users u
WHERE u.email = 'demo101user6@gmail.com'
  AND a.user_id = u.id
  AND a.date = '2025-10-17';