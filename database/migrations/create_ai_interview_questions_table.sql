-- Create AI Interview Questions Table
-- This table stores questions specifically for AI-powered video interviews
-- Separate from aptitude/communication/coding questions

CREATE TABLE IF NOT EXISTS ai_interview_questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_category VARCHAR(100), -- technical, behavioral, problem_solving, experience
  difficulty VARCHAR(20) DEFAULT 'medium', -- easy, medium, hard
  expected_answer TEXT, -- Optional guidance for what a good answer should cover
  evaluation_criteria JSONB, -- Criteria for AI evaluation
  time_limit INTEGER DEFAULT 180, -- Time limit in seconds (default 3 minutes)
  question_order INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_ai_interview_questions_application 
  ON ai_interview_questions(application_id);

CREATE INDEX IF NOT EXISTS idx_ai_interview_questions_order 
  ON ai_interview_questions(application_id, question_order);

-- Add comments for documentation
COMMENT ON TABLE ai_interview_questions IS 'Stores AI-powered video interview questions';
COMMENT ON COLUMN ai_interview_questions.question_text IS 'The interview question text';
COMMENT ON COLUMN ai_interview_questions.question_category IS 'Category: technical, behavioral, problem_solving, experience';
COMMENT ON COLUMN ai_interview_questions.evaluation_criteria IS 'JSON object with evaluation criteria for AI scoring';
COMMENT ON COLUMN ai_interview_questions.time_limit IS 'Time limit for answering in seconds';
