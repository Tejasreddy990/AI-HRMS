/**
 * SIMPLE FIX: Extract only the real interview data, discard corrupted parts
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fixInterviewResults() {
  console.log('🔧 SIMPLE FIX: Extracting real interview data...\n');
  
  try {
    const { data: applications, error } = await supabase
      .from('applications')
      .select('id, interview_results, interview_status')
      .not('interview_results', 'is', null);
    
    if (error) {
      console.error('❌ Error:', error);
      return;
    }
    
    console.log(`📋 Found ${applications.length} applications\n`);
    
    for (const app of applications) {
      try {
        let data = app.interview_results;
        
        // Parse if string
        if (typeof data === 'string') {
          data = JSON.parse(data);
        }
        
        const originalSize = JSON.stringify(data).length;
        console.log(`\n📋 Application: ${app.id}`);
        console.log(`   Original size: ${originalSize} bytes`);
        
        // If it's huge (>100KB), it's corrupted - extract only the real data
        if (originalSize > 100000) {
          console.log('   🔧 CORRUPTED! Extracting real data...');
          
          // Find the actual interview data (usually has ai_interview key)
          let cleanData = {};
          
          if (data.ai_interview) {
            cleanData.ai_interview = data.ai_interview;
          }
          
          // If no ai_interview, try to find it in the mess
          if (!cleanData.ai_interview) {
            // Look for common patterns
            const keys = Object.keys(data);
            for (const key of keys) {
              if (key === 'ai_interview' || key === 'responses' || key === 'evaluations') {
                cleanData[key] = data[key];
              }
            }
          }
          
          // If still nothing, just reset it
          if (Object.keys(cleanData).length === 0) {
            console.log('   ⚠️ Could not extract data, resetting to empty');
            cleanData = { ai_interview: { responses: [], evaluations: [], overall_score: 0 } };
          }
          
          const newSize = JSON.stringify(cleanData).length;
          console.log(`   ✅ Cleaned! New size: ${newSize} bytes (saved ${originalSize - newSize} bytes)`);
          
          // Update database
          const { error: updateError } = await supabase
            .from('applications')
            .update({ interview_results: cleanData })
            .eq('id', app.id);
          
          if (updateError) {
            console.error(`   ❌ Update failed:`, updateError.message);
          } else {
            console.log(`   ✅ Database updated!`);
          }
        } else {
          console.log('   ✅ Already clean');
        }
      } catch (err) {
        console.error(`❌ Error processing ${app.id}:`, err.message);
      }
    }
    
    console.log('\n✅ Done!');
    
  } catch (error) {
    console.error('❌ Fatal error:', error);
  }
}

fixInterviewResults()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
