"""
AI Interview Routes
Handles AI-powered interview operations with response evaluation
"""

from flask import Blueprint, request, jsonify
from services.gemini_interview_service import gemini_interview_service
import logging

logger = logging.getLogger(__name__)

ai_interview_bp = Blueprint('ai_interview', __name__)

@ai_interview_bp.route('/interview/generate-questions', methods=['POST'])
def generate_interview_questions():
    """
    Generate role-specific interview questions
    
    Request Body:
    {
        "job_title": "Senior Software Engineer",
        "job_description": "Full job description...",
        "num_questions": 10
    }
    """
    try:
        data = request.get_json()
        
        job_title = data.get('job_title')
        job_description = data.get('job_description', '')
        num_questions = data.get('num_questions', 10)
        
        if not job_title:
            return jsonify({
                'success': False,
                'message': 'Job title is required'
            }), 400
        
        logger.info(f"🎯 Generating {num_questions} interview questions for: {job_title}")
        
        result = gemini_interview_service.generate_interview_questions(
            job_title=job_title,
            job_description=job_description,
            num_questions=num_questions
        )
        
        if result['success']:
            logger.info(f"✅ Generated {len(result['questions'])} questions successfully")
            return jsonify({
                'success': True,
                'data': result
            }), 200
        else:
            logger.error(f"❌ Question generation failed: {result.get('error')}")
            return jsonify({
                'success': False,
                'message': 'Failed to generate questions',
                'error': result.get('error'),
                'data': result  # Include fallback questions
            }), 200  # Still return 200 with fallback
            
    except Exception as e:
        logger.error(f"❌ Error in generate_interview_questions: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Internal server error',
            'error': str(e)
        }), 500


@ai_interview_bp.route('/interview/evaluate-response', methods=['POST'])
def evaluate_response():
    """
    Evaluate candidate's response to an interview question
    
    Request Body:
    {
        "question": {
            "question": "Tell me about yourself",
            "category": "behavioral",
            "difficulty": "easy",
            "expected_points": ["background", "skills", "goals"],
            "evaluation_criteria": ["clarity", "relevance"]
        },
        "response": "Candidate's answer...",
        "job_title": "Software Engineer"
    }
    """
    try:
        data = request.get_json()
        
        question = data.get('question')
        response = data.get('response')
        job_title = data.get('job_title', 'Position')
        
        if not question or not response:
            return jsonify({
                'success': False,
                'message': 'Question and response are required'
            }), 400
        
        logger.info(f"📊 Evaluating response for question: {question.get('question', '')[:50]}...")
        
        result = gemini_interview_service.evaluate_response(
            question=question,
            candidate_response=response,
            job_title=job_title
        )
        
        if result['success']:
            logger.info(f"✅ Response evaluated - Score: {result['evaluation']['score']}/100")
            return jsonify({
                'success': True,
                'evaluation': result['evaluation'],
                'evaluated_at': result['evaluated_at']
            }), 200
        else:
            logger.error(f"❌ Evaluation failed: {result.get('error')}")
            return jsonify({
                'success': False,
                'message': 'Failed to evaluate response',
                'error': result.get('error'),
                'evaluation': result.get('evaluation')  # Include fallback evaluation
            }), 200  # Still return 200 with fallback
            
    except Exception as e:
        logger.error(f"❌ Error in evaluate_response: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Internal server error',
            'error': str(e)
        }), 500


@ai_interview_bp.route('/interview/analyze-performance', methods=['POST'])
def analyze_interview_performance():
    """
    Analyze overall interview performance
    
    Request Body:
    {
        "evaluations": [
            {
                "success": true,
                "evaluation": {
                    "score": 85,
                    "strengths": ["clear communication"],
                    "weaknesses": ["needs more detail"],
                    "communication_quality": 8,
                    "technical_accuracy": 9,
                    "depth_of_knowledge": 7
                }
            }
        ],
        "job_title": "Software Engineer"
    }
    """
    try:
        data = request.get_json()
        
        evaluations = data.get('evaluations', [])
        job_title = data.get('job_title', 'Position')
        
        if not evaluations:
            return jsonify({
                'success': False,
                'message': 'No evaluations provided'
            }), 400
        
        logger.info(f"📈 Analyzing overall performance for {len(evaluations)} questions")
        
        result = gemini_interview_service.analyze_interview_performance(
            evaluations=evaluations,
            job_title=job_title
        )
        
        if result['success']:
            logger.info(f"✅ Performance analyzed - Overall Score: {result['overall_score']}/100")
            logger.info(f"   Recommendation: {result['analysis'].get('recommendation', 'N/A')}")
            return jsonify({
                'success': True,
                'data': result
            }), 200
        else:
            logger.error(f"❌ Performance analysis failed: {result.get('error')}")
            return jsonify({
                'success': False,
                'message': 'Failed to analyze performance',
                'error': result.get('error'),
                'data': result  # Include partial results
            }), 200
            
    except Exception as e:
        logger.error(f"❌ Error in analyze_interview_performance: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Internal server error',
            'error': str(e)
        }), 500


@ai_interview_bp.route('/interview/health', methods=['GET'])
def health_check():
    """Health check endpoint for AI interview service"""
    try:
        # Check if service is initialized
        api_key_count = len(gemini_interview_service.api_keys)
        
        return jsonify({
            'success': True,
            'service': 'AI Interview Service',
            'status': 'healthy',
            'api_keys_available': api_key_count,
            'model': gemini_interview_service.model_name
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'service': 'AI Interview Service',
            'status': 'unhealthy',
            'error': str(e)
        }), 500
