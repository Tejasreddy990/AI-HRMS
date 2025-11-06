const express = require('express');
const router = express.Router();
const { supabase } = require('../config/db');

/**
 * GET /api/interview/:token
 * Load interview data by token for candidate access
 */
router.get('/:token', async (req, res) => {
  try {
    const { token } = req.params;
    
    console.log('🔍 Loading interview by token:', token);
    
    // Find application by interview token
    const { data: application, error: appError } = await supabase
      .from('applications')
      .select(`
        *,
        jobs (
          id,
          title,
          description,
          department,
          location
        )
      `)
      .eq('interview_token', token)
      .single();
    
    if (appError || !application) {
      console.log('❌ Interview not found for token:', token);
      return res.status(404).json({
        success: false,
        message: 'Interview not found'
      });
    }
    
    console.log('✅ Found interview for application:', application.id);
    
    // Check if interview is already completed
    if (application.interview_status === 'completed') {
      console.log('⚠️ Interview already completed');
      return res.status(400).json({
        success: false,
        message: 'Interview already completed',
        completed: true
      });
    }
    
    // Load interview questions from questions table
    const { data: questions, error: questionsError } = await supabase
      .from('questions')
      .select('*')
      .eq('application_id', application.id)
      .order('created_at', { ascending: true });
    
    if (questionsError) {
      console.error('❌ Error loading questions:', questionsError);
    }
    
    console.log(`📋 Loaded ${questions?.length || 0} questions from questions table`);
    
    // Determine interview type from notes
    const notes = application.interview_notes || '';
    const interviewType = notes.includes('[AI INTERVIEW') || notes.includes('[FACETOFACE') ? 'ai' : 
                         notes.includes('[COMMUNICATION') ? 'communication' :
                         notes.includes('[APTITUDE') ? 'aptitude' :
                         notes.includes('[CODING') ? 'coding' : 'general';
    
    console.log('📝 Interview notes:', notes);
    console.log('🎯 Detected interview type:', interviewType);
    
    // If no questions found in questions table, try type-specific tables
    let allQuestions = questions || [];
    
    if (!allQuestions || allQuestions.length === 0) {
      console.log('📋 No questions in questions table, checking type-specific tables...');
      console.log('📋 Interview type detected:', interviewType);
      
      // Check ai_interview_questions table first (regardless of detected type)
      // This handles cases where interview_notes might not have the correct marker
      const { data: aiQuestions } = await supabase
        .from('ai_interview_questions')
        .select('*')
        .eq('application_id', application.id)
        .order('question_order', { ascending: true });
      
      if (aiQuestions && aiQuestions.length > 0) {
        console.log(`✅ Found ${aiQuestions.length} AI interview questions`);
        allQuestions = aiQuestions;
      }
      
      // Try aptitude_questions table (only if not AI interview or no AI questions found)
      if (allQuestions.length === 0) {
        const { data: aptitudeQuestions } = await supabase
          .from('aptitude_questions')
          .select('*')
          .eq('application_id', application.id)
          .order('question_order', { ascending: true });
        
        if (aptitudeQuestions && aptitudeQuestions.length > 0) {
          console.log(`✅ Found ${aptitudeQuestions.length} aptitude questions`);
          allQuestions = aptitudeQuestions;
        }
      }
      
      // Try communication_questions table
      const { data: commQuestions } = await supabase
        .from('communication_questions')
        .select('*')
        .eq('application_id', application.id)
        .order('question_order', { ascending: true });
      
      if (commQuestions && commQuestions.length > 0) {
        console.log(`✅ Found ${commQuestions.length} communication questions`);
        allQuestions = [...allQuestions, ...commQuestions];
      }
      
      // Try coding_questions table
      const { data: codingQuestions } = await supabase
        .from('coding_questions')
        .select('*')
        .eq('application_id', application.id)
        .order('question_order', { ascending: true });
      
      if (codingQuestions && codingQuestions.length > 0) {
        console.log(`✅ Found ${codingQuestions.length} coding questions`);
        allQuestions = [...allQuestions, ...codingQuestions];
      }
      
      // Fallback to old interview_questions table
      if (allQuestions.length === 0) {
        console.log('📋 Checking old interview_questions table...');
        const { data: oldQuestions } = await supabase
          .from('interview_questions')
          .select('*')
          .eq('application_id', application.id)
          .order('question_order', { ascending: true });
        
        if (oldQuestions && oldQuestions.length > 0) {
          console.log(`✅ Found ${oldQuestions.length} questions in old table`);
          allQuestions = oldQuestions;
        }
      }
    }
    
    console.log(`📊 Total questions to send: ${allQuestions.length}`);
    
    // Normalize question field names for frontend compatibility
    const normalizedQuestions = allQuestions.map(q => ({
      ...q,
      question: q.question || q.question_text || q.text,
      category: q.category || q.question_category || q.topic || 'General',
      difficulty: q.difficulty || 'medium'
    }));
    
    console.log('📝 Sample normalized question:', normalizedQuestions[0]);
    
    // Return interview data in the format expected by RealTimeAIInterview
    res.json({
      success: true,
      data: {
        id: application.id,
        candidate_name: application.candidate_name,
        candidate_email: application.candidate_email,
        job_title: application.jobs?.title || application.job_title,
        job_description: application.jobs?.description || '',
        interview_date: application.interview_date,
        interview_time: application.interview_time,
        interview_location: application.interview_location,
        interview_notes: application.interview_notes,
        interview_type: interviewType,
        grace_period_minutes: application.interview_grace_period_minutes || 10,
        custom_questions: normalizedQuestions,
        token: token
      }
    });
    
  } catch (error) {
    console.error('❌ Error loading interview:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load interview data',
      error: error.message
    });
  }
});

/**
 * POST /api/interview/:token/complete
 * Submit interview results
 */
router.post('/:token/complete', async (req, res) => {
  try {
    const { token } = req.params;
    const { responses, evaluations, overallScore, recommendation, violations } = req.body;
    
    console.log('📝 Submitting interview results for token:', token);
    
    // Find application by token
    const { data: application, error: appError } = await supabase
      .from('applications')
      .select('*')
      .eq('interview_token', token)
      .single();
    
    if (appError || !application) {
      return res.status(404).json({
        success: false,
        message: 'Interview not found'
      });
    }
    
    // Check if already completed
    if (application.interview_status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Interview already completed'
      });
    }
    
    // Prepare results object
    const existingResults = application.interview_results || {};
    const aiInterviewResults = {
      responses: responses || [],
      evaluations: evaluations || [],
      overall_score: overallScore || 0,
      recommendation: recommendation || 'Not Evaluated',
      violations: violations || {},
      completed_at: new Date().toISOString(),
      total_questions: responses?.length || 0
    };
    
    // Merge with existing results (for multi-round support)
    const updatedResults = {
      ...existingResults,
      ai_interview: aiInterviewResults
    };
    
    // Update application with results
    const { data: updatedApp, error: updateError } = await supabase
      .from('applications')
      .update({
        interview_status: 'completed',
        interview_completed_at: new Date().toISOString(),
        interview_results: updatedResults,
        updated_at: new Date()
      })
      .eq('id', application.id)
      .select()
      .single();
    
    if (updateError) {
      console.error('❌ Error updating application:', updateError);
      throw updateError;
    }
    
    console.log('✅ Interview results saved successfully');
    
    res.json({
      success: true,
      message: 'Interview completed successfully',
      results: aiInterviewResults
    });
    
  } catch (error) {
    console.error('❌ Error completing interview:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save interview results',
      error: error.message
    });
  }
});

module.exports = router;
