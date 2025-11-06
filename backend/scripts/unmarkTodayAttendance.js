/**
 * Script to unmark (delete) attendance for tejas on 29/10/2025
 * Run with: node scripts/unmarkTodayAttendance.js
 */

// Load environment variables
require('dotenv').config();

const { supabase } = require('../config/db');

async function unmarkTodayAttendance() {
  try {
    console.log('🚀 Starting attendance unmarking script...');
    
    const targetDate = '2025-10-29';
    
    // Find Ajith user
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, name, email')
      .ilike('name', '%ajith%')
      .limit(1);
    
    if (usersError) {
      console.error('❌ Error fetching user:', usersError);
      return;
    }
    
    if (!users || users.length === 0) {
      console.error('❌ User "Ajith" not found');
      return;
    }
    
    const user = users[0];
    console.log(`👤 Found user: ${user.name} (${user.email})`);
    
    // Check if attendance exists for today
    const { data: attendance, error: checkError } = await supabase
      .from('attendance')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', targetDate)
      .single();
    
    if (checkError && checkError.code !== 'PGRST116') {
      console.error('❌ Error checking attendance:', checkError);
      return;
    }
    
    if (!attendance) {
      console.log(`⚠️  No attendance record found for ${targetDate}`);
      return;
    }
    
    console.log(`📋 Current attendance: ${attendance.status} at ${targetDate}`);
    
    // Delete the attendance record
    const { error: deleteError } = await supabase
      .from('attendance')
      .delete()
      .eq('user_id', user.id)
      .eq('date', targetDate);
    
    if (deleteError) {
      console.error('❌ Error deleting attendance:', deleteError);
      return;
    }
    
    console.log(`✅ Successfully unmarked attendance for ${user.name} on ${targetDate}`);
    console.log('🎉 Script completed!');
    
  } catch (error) {
    console.error('❌ Script error:', error);
  } finally {
    process.exit(0);
  }
}

// Run the script
unmarkTodayAttendance();
