/**
 * Fix corrupted interview_results for a specific application
 * Run with: node backend/scripts/fix-corrupted-results.js <application_id>
 */

// Load environment variables
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const { supabase } = require('../config/db');

async function fixCorruptedResults(applicationId) {
  console.log('🔧 Fixing corrupted interview_results for application:', applicationId);
  
  try {
    // Get the application
    const { data: application, error } = await supabase
      .from('applications')
      .select('*')
      .eq('id', applicationId)
      .single();
    
    if (error || !application) {
      console.error('❌ Application not found:', error?.message);
      return;
    }
    
    console.log('📋 Current interview_results type:', typeof application.interview_results);
    console.log('📋 Current interview_results length:', 
      typeof application.interview_results === 'string' 
        ? application.interview_results.length 
        : 'N/A'
    );
    
    // Reset to empty object
    const { error: updateError } = await supabase
      .from('applications')
      .update({
        interview_results: '{}',
        interview_status: 'pending',
        interview_completed_at: null
      })
      .eq('id', applicationId);
    
    if (updateError) {
      console.error('❌ Update error:', updateError.message);
      return;
    }
    
    console.log('✅ Successfully reset interview_results to empty object');
    console.log('✅ Reset interview_status to pending');
    console.log('✅ Cleared interview_completed_at');
    console.log('');
    console.log('🎯 Candidate can now retake the assessment');
    
  } catch (error) {
    console.error('❌ Script error:', error.message);
  }
}

// Get application ID from command line
const applicationId = process.argv[2];

if (!applicationId) {
  console.error('❌ Please provide an application ID');
  console.log('Usage: node backend/scripts/fix-corrupted-results.js <application_id>');
  process.exit(1);
}

fixCorruptedResults(applicationId).then(() => {
  console.log('✅ Script completed');
  process.exit(0);
});
