/**
 * Script to mark employees present from 01/10/2025 to 28/10/2025
 * Run with: node scripts/markAttendancePresent.js
 */

// Load environment variables
require('dotenv').config();

const { supabase } = require('../config/db');

async function markAttendancePresent() {
  try {
    console.log('🚀 Starting attendance marking script...');
    
    // Get all users who are not admin or candidate
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, name, role, start_date')
      .in('role', ['hr', 'manager', 'employee'])
      .eq('status', 'active');
    
    if (usersError) {
      console.error('❌ Error fetching users:', usersError);
      return;
    }
    
    console.log(`👥 Found ${users.length} users to mark present`);
    
    // Generate dates from 01/10/2025 to 28/10/2025 (excluding weekends)
    const startDate = new Date('2025-10-01');
    const endDate = new Date('2025-10-28');
    const dates = [];
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dayOfWeek = d.getDay();
      // Skip weekends (0 = Sunday, 6 = Saturday)
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        dates.push(new Date(d).toISOString().split('T')[0]);
      }
    }
    
    console.log(`📅 Working days to mark: ${dates.length} days`);
    console.log(`📅 Date range: ${dates[0]} to ${dates[dates.length - 1]}`);
    
    let totalMarked = 0;
    let totalSkipped = 0;
    
    // For each user, mark attendance for each date
    for (const user of users) {
      console.log(`\n👤 Processing: ${user.name} (${user.role})`);
      
      for (const date of dates) {
        // Check if attendance already exists
        const { data: existing, error: checkError } = await supabase
          .from('attendance')
          .select('id, status')
          .eq('user_id', user.id)
          .eq('date', date)
          .single();
        
        if (existing) {
          console.log(`  ⏭️  ${date}: Already exists (${existing.status})`);
          totalSkipped++;
          continue;
        }
        
        // Insert attendance record
        const { error: insertError } = await supabase
          .from('attendance')
          .insert({
            user_id: user.id,
            date: date,
            status: 'present',
            check_in_time: '09:00:00',
            check_out_time: '18:00:00',
            notes: 'Marked present by script'
          });
        
        if (insertError) {
          console.error(`  ❌ ${date}: Error -`, insertError.message);
        } else {
          console.log(`  ✅ ${date}: Marked present`);
          totalMarked++;
        }
      }
    }
    
    console.log('\n📊 Summary:');
    console.log(`  ✅ Total marked present: ${totalMarked}`);
    console.log(`  ⏭️  Total skipped (already exists): ${totalSkipped}`);
    console.log('🎉 Script completed!');
    
  } catch (error) {
    console.error('❌ Script error:', error);
  } finally {
    process.exit(0);
  }
}

// Run the script
markAttendancePresent();
