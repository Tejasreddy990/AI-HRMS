/**
 * Script to create ai_interview_questions table
 * Run with: node backend/scripts/create-ai-interview-table.js
 */

require('dotenv').config();
const { supabase } = require('../config/db');

async function createTable() {
  console.log('🚀 Creating ai_interview_questions table...');
  
  const createTableSQL = `
    -- Create AI Interview Questions Table
    CREATE TABLE IF NOT EXISTS ai_interview_questions (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      question_text TEXT NOT NULL,
      question_category VARCHAR(100),
      difficulty VARCHAR(20) DEFAULT 'medium',
      expected_answer TEXT,
      evaluation_criteria JSONB,
      time_limit INTEGER DEFAULT 180,
      question_order INTEGER NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    -- Create indexes
    CREATE INDEX IF NOT EXISTS idx_ai_interview_questions_application 
      ON ai_interview_questions(application_id);

    CREATE INDEX IF NOT EXISTS idx_ai_interview_questions_order 
      ON ai_interview_questions(application_id, question_order);
  `;

  try {
    const { data, error } = await supabase.rpc('exec_sql', { 
      sql: createTableSQL 
    });

    if (error) {
      console.error('❌ Error creating table:', error);
      console.log('\n📋 Please run this SQL manually in Supabase SQL Editor:');
      console.log(createTableSQL);
      process.exit(1);
    }

    console.log('✅ Table created successfully!');
    console.log('📊 ai_interview_questions table is ready');
    
  } catch (error) {
    console.error('❌ Script error:', error.message);
    console.log('\n📋 Please run this SQL manually in Supabase SQL Editor:');
    console.log(createTableSQL);
  }
  
  process.exit(0);
}

createTable();
