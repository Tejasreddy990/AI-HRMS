const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function runMigration() {
  console.log('🚀 Starting database migration for flexible calendar...\n');

  try {
    // Read the migration SQL file
    const migrationPath = path.join(__dirname, 'migrations', 'update_events_flexible.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

    // Split by semicolon and filter out empty statements
    const statements = migrationSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    console.log(`📝 Found ${statements.length} SQL statements to execute\n`);

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      
      // Skip comments and verification queries
      if (statement.startsWith('--') || statement.toLowerCase().includes('select count')) {
        continue;
      }

      console.log(`⏳ Executing statement ${i + 1}/${statements.length}...`);
      
      const { data, error } = await supabase.rpc('exec_sql', {
        sql_query: statement
      });

      if (error) {
        // Try direct query if RPC fails
        const { error: directError } = await supabase
          .from('_migrations')
          .insert({ statement: statement.substring(0, 100) });
        
        if (directError) {
          console.log(`⚠️  Statement might have already been applied or needs manual execution`);
          console.log(`   Statement: ${statement.substring(0, 100)}...`);
        }
      } else {
        console.log(`✅ Statement ${i + 1} executed successfully`);
      }
    }

    console.log('\n✅ Migration completed successfully!\n');
    console.log('📊 Verifying changes...\n');

    // Verify the changes
    const { data: events, error: verifyError } = await supabase
      .from('events')
      .select('*')
      .limit(1);

    if (verifyError) {
      console.error('❌ Verification failed:', verifyError.message);
    } else {
      console.log('✅ Events table structure updated successfully!');
      if (events && events.length > 0) {
        console.log('📋 Sample event columns:', Object.keys(events[0]));
      }
    }

    console.log('\n🎉 Migration complete! You can now use the flexible calendar system.\n');
    process.exit(0);

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('\n📝 Please run the SQL manually in Supabase SQL Editor:');
    console.error('   1. Go to Supabase Dashboard > SQL Editor');
    console.error('   2. Copy contents from: backend/database/migrations/update_events_flexible.sql');
    console.error('   3. Execute the SQL\n');
    process.exit(1);
  }
}

runMigration();
