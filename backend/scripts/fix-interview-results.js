/**
 * Script to fix double-stringified interview_results in the database
 * Run this once to clean up corrupted data
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fixInterviewResults() {
  console.log('🔧 Starting interview_results cleanup...\n');
  
  try {
    // Fetch all applications with interview_results
    const { data: applications, error } = await supabase
      .from('applications')
      .select('id, interview_results')
      .not('interview_results', 'is', null);
    
    if (error) {
      console.error('❌ Error fetching applications:', error);
      return;
    }
    
    console.log(`📋 Found ${applications.length} applications with interview results\n`);
    
    let fixed = 0;
    let skipped = 0;
    let failed = 0;
    
    for (const app of applications) {
      try {
        let parsed = app.interview_results;
        let parseCount = 0;
        const originalSize = typeof parsed === 'string' ? parsed.length : JSON.stringify(parsed).length;
        
        console.log(`\n📋 Processing application ${app.id}`);
        console.log(`   Original size: ${originalSize} bytes`);
        console.log(`   Original type: ${typeof parsed}`);
        
        // Keep parsing until we get an actual object
        while (typeof parsed === 'string' && parseCount < 10) {
          try {
            parsed = JSON.parse(parsed);
            parseCount++;
            console.log(`   Parse attempt ${parseCount}: Success (now type: ${typeof parsed})`);
          } catch (parseError) {
            console.warn(`   ⚠️ Parse attempt ${parseCount} failed: ${parseError.message}`);
            break;
          }
        }
        
        // Check if it needs fixing (either multiple parses or huge size)
        const needsFix = parseCount > 1 || originalSize > 100000;
        
        if (needsFix) {
          // This was double-stringified or corrupted, fix it
          console.log(`   🔧 FIXING: Was stringified ${parseCount} times, original size: ${originalSize} bytes`);
          
          const { error: updateError } = await supabase
            .from('applications')
            .update({ interview_results: parsed })
            .eq('id', app.id);
          
          if (updateError) {
            console.error(`   ❌ Failed to update: ${updateError.message}`);
            failed++;
          } else {
            const newSize = JSON.stringify(parsed).length;
            console.log(`   ✅ Fixed! New size: ${newSize} bytes (reduced by ${originalSize - newSize} bytes)`);
            fixed++;
          }
        } else {
          console.log(`   ⏭️  Skipped (already correct)`);
          skipped++;
        }
      } catch (err) {
        console.error(`❌ Error processing application ${app.id}:`, err.message);
        failed++;
      }
    }
    
    console.log('\n📊 Summary:');
    console.log(`✅ Fixed: ${fixed}`);
    console.log(`⏭️  Skipped (already correct): ${skipped}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`📋 Total: ${applications.length}`);
    
  } catch (error) {
    console.error('❌ Fatal error:', error);
  }
}

// Run the script
fixInterviewResults()
  .then(() => {
    console.log('\n✅ Cleanup complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Cleanup failed:', error);
    process.exit(1);
  });
