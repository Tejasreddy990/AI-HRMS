"""
Gemini AI Interview Service
Handles AI-powered interviews with multiple API key rotation for concurrent interviews
"""

import os
import time
import json
import random
from typing import Dict, List, Optional, Any
import google.generativeai as genai
from datetime import datetime

class GeminiInterviewService:
    def __init__(self):
        """Initialize Gemini Interview Service with multiple API keys for rotation"""
        self.api_keys = [
            os.getenv('GEMINI_API_KEY_INTERVIEW1'),
            os.getenv('GEMINI_API_KEY_INTERVIEW2'),
            os.getenv('GEMINI_API_KEY_INTERVIEW3'),
            os.getenv('GEMINI_API_KEY_INTERVIEW4'),
            os.getenv('GEMINI_API_KEY_INTERVIEW5'),
            os.getenv('GEMINI_API_KEY_INTERVIEW6')
        ]
        
        # Filter out None values
        self.api_keys = [key for key in self.api_keys if key]
        
        if not self.api_keys:
            raise ValueError("No Gemini Interview API keys found in environment variables")
        
        self.current_key_index = 0
        self.model_name = "gemini-2.0-flash-exp"  # Latest Gemini model for interviews
        
        print(f"✅ Gemini Interview Service initialized with {len(self.api_keys)} API keys")
    
    def _get_next_api_key(self) -> str:
        """Rotate through API keys to distribute load"""
        api_key = self.api_keys[self.current_key_index]
        self.current_key_index = (self.current_key_index + 1) % len(self.api_keys)
        return api_key
    
    def _configure_genai(self, api_key: str):
        """Configure Gemini with specific API key"""
        genai.configure(api_key=api_key)
    
    def generate_interview_questions(self, job_title: str, job_description: str, 
                                     num_questions: int = 10) -> Dict[str, Any]:
        """
        Generate role-specific interview questions
        
        Args:
            job_title: Position title
            job_description: Job requirements and description
            num_questions: Number of questions to generate
            
        Returns:
            Dictionary with questions categorized by type
        """
        api_key = self._get_next_api_key()
        self._configure_genai(api_key)
        
        prompt = f"""You are an expert technical interviewer. Generate {num_questions} interview questions for the following position:

Job Title: {job_title}
Job Description: {job_description}

Generate questions in the following categories:
1. Technical Skills (40% of questions) - Role-specific technical knowledge
2. Problem Solving (30% of questions) - Scenario-based problem-solving
3. Behavioral (20% of questions) - Teamwork, leadership, communication
4. Experience (10% of questions) - Past projects and achievements

For each question, provide:
- question: The question text
- category: technical/problem_solving/behavioral/experience
- difficulty: easy/medium/hard
- expected_points: Key points expected in a good answer
- evaluation_criteria: How to evaluate the response

Return ONLY a valid JSON object with this structure:
{{
    "questions": [
        {{
            "question": "question text",
            "category": "category",
            "difficulty": "difficulty",
            "expected_points": ["point1", "point2", "point3"],
            "evaluation_criteria": ["criteria1", "criteria2"]
        }}
    ]
}}"""

        try:
            model = genai.GenerativeModel(self.model_name)
            response = model.generate_content(prompt)
            
            # Parse JSON response
            response_text = response.text.strip()
            
            # Remove markdown code blocks if present
            if response_text.startswith('```json'):
                response_text = response_text[7:]
            if response_text.startswith('```'):
                response_text = response_text[3:]
            if response_text.endswith('```'):
                response_text = response_text[:-3]
            
            questions_data = json.loads(response_text.strip())
            
            print(f"✅ Generated {len(questions_data['questions'])} questions for {job_title}")
            return {
                'success': True,
                'questions': questions_data['questions'],
                'job_title': job_title,
                'generated_at': datetime.now().isoformat()
            }
            
        except Exception as e:
            print(f"❌ Error generating questions: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'questions': self._get_fallback_questions(job_title)
            }
    
    def evaluate_response(self, question: Dict[str, Any], candidate_response: str, 
                         job_title: str) -> Dict[str, Any]:
        """
        Evaluate candidate's response using AI
        
        Args:
            question: Question dictionary with expected_points and evaluation_criteria
            candidate_response: Candidate's answer
            job_title: Position being interviewed for
            
        Returns:
            Evaluation results with score and feedback
        """
        api_key = self._get_next_api_key()
        self._configure_genai(api_key)
        
        prompt = f"""You are an expert interviewer evaluating a candidate for {job_title}.

Question: {question['question']}
Category: {question['category']}
Difficulty: {question['difficulty']}

Expected Key Points:
{chr(10).join(f"- {point}" for point in question['expected_points'])}

Evaluation Criteria:
{chr(10).join(f"- {criteria}" for criteria in question['evaluation_criteria'])}

Candidate's Response:
{candidate_response}

Evaluate the response and provide:
1. Score (0-100): Overall quality of the answer
2. Strengths: What the candidate did well
3. Weaknesses: Areas for improvement
4. Key_points_covered: Which expected points were mentioned
5. Communication_quality: Clarity, structure, confidence (0-10)
6. Technical_accuracy: Correctness of information (0-10)
7. Depth_of_knowledge: How deep their understanding is (0-10)
8. Feedback: Constructive feedback for the candidate

Return ONLY a valid JSON object:
{{
    "score": 85,
    "strengths": ["strength1", "strength2"],
    "weaknesses": ["weakness1"],
    "key_points_covered": ["point1", "point2"],
    "communication_quality": 8,
    "technical_accuracy": 9,
    "depth_of_knowledge": 7,
    "feedback": "detailed feedback"
}}"""

        try:
            model = genai.GenerativeModel(self.model_name)
            response = model.generate_content(prompt)
            
            response_text = response.text.strip()
            
            # Remove markdown code blocks
            if response_text.startswith('```json'):
                response_text = response_text[7:]
            if response_text.startswith('```'):
                response_text = response_text[3:]
            if response_text.endswith('```'):
                response_text = response_text[:-3]
            
            evaluation = json.loads(response_text.strip())
            
            return {
                'success': True,
                'evaluation': evaluation,
                'evaluated_at': datetime.now().isoformat()
            }
            
        except Exception as e:
            print(f"❌ Error evaluating response: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'evaluation': {
                    'score': 50,
                    'strengths': ['Response provided'],
                    'weaknesses': ['Could not be evaluated'],
                    'key_points_covered': [],
                    'communication_quality': 5,
                    'technical_accuracy': 5,
                    'depth_of_knowledge': 5,
                    'feedback': 'Evaluation failed, manual review required'
                }
            }
    
    def analyze_interview_performance(self, evaluations: List[Dict[str, Any]], 
                                     job_title: str) -> Dict[str, Any]:
        """
        Analyze overall interview performance
        
        Args:
            evaluations: List of all question evaluations
            job_title: Position interviewed for
            
        Returns:
            Overall performance analysis and recommendation
        """
        api_key = self._get_next_api_key()
        self._configure_genai(api_key)
        
        # Calculate aggregate scores
        total_score = sum(e['evaluation']['score'] for e in evaluations if e['success'])
        avg_score = total_score / len(evaluations) if evaluations else 0
        
        avg_communication = sum(e['evaluation']['communication_quality'] for e in evaluations if e['success']) / len(evaluations)
        avg_technical = sum(e['evaluation']['technical_accuracy'] for e in evaluations if e['success']) / len(evaluations)
        avg_depth = sum(e['evaluation']['depth_of_knowledge'] for e in evaluations if e['success']) / len(evaluations)
        
        # Collect all strengths and weaknesses
        all_strengths = []
        all_weaknesses = []
        for e in evaluations:
            if e['success']:
                all_strengths.extend(e['evaluation']['strengths'])
                all_weaknesses.extend(e['evaluation']['weaknesses'])
        
        prompt = f"""You are a senior hiring manager reviewing an interview for {job_title}.

Interview Statistics:
- Total Questions: {len(evaluations)}
- Average Score: {avg_score:.1f}/100
- Communication Quality: {avg_communication:.1f}/10
- Technical Accuracy: {avg_technical:.1f}/10
- Depth of Knowledge: {avg_depth:.1f}/10

Strengths Observed:
{chr(10).join(f"- {s}" for s in all_strengths[:10])}

Weaknesses Observed:
{chr(10).join(f"- {w}" for w in all_weaknesses[:10])}

Provide a comprehensive interview assessment:
1. Overall_rating: Excellent/Good/Average/Below Average/Poor
2. Recommendation: Strong Hire/Hire/Maybe/No Hire
3. Key_strengths: Top 3-5 strengths
4. Areas_for_improvement: Top 3-5 areas to improve
5. Technical_competency: Assessment of technical skills
6. Cultural_fit: Assessment of behavioral responses
7. Final_comments: Overall impression and recommendation

Return ONLY a valid JSON object:
{{
    "overall_rating": "rating",
    "recommendation": "recommendation",
    "key_strengths": ["strength1", "strength2", "strength3"],
    "areas_for_improvement": ["area1", "area2"],
    "technical_competency": "assessment",
    "cultural_fit": "assessment",
    "final_comments": "detailed comments"
}}"""

        try:
            model = genai.GenerativeModel(self.model_name)
            response = model.generate_content(prompt)
            
            response_text = response.text.strip()
            
            if response_text.startswith('```json'):
                response_text = response_text[7:]
            if response_text.startswith('```'):
                response_text = response_text[3:]
            if response_text.endswith('```'):
                response_text = response_text[:-3]
            
            analysis = json.loads(response_text.strip())
            
            return {
                'success': True,
                'overall_score': round(avg_score, 1),
                'communication_score': round(avg_communication * 10, 1),
                'technical_score': round(avg_technical * 10, 1),
                'depth_score': round(avg_depth * 10, 1),
                'analysis': analysis,
                'total_questions': len(evaluations),
                'analyzed_at': datetime.now().isoformat()
            }
            
        except Exception as e:
            print(f"❌ Error analyzing performance: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'overall_score': round(avg_score, 1),
                'communication_score': round(avg_communication * 10, 1),
                'technical_score': round(avg_technical * 10, 1),
                'depth_score': round(avg_depth * 10, 1)
            }
    
    def _get_fallback_questions(self, job_title: str) -> List[Dict[str, Any]]:
        """Fallback questions if AI generation fails"""
        return [
            {
                "question": f"Can you tell me about your experience relevant to the {job_title} position?",
                "category": "experience",
                "difficulty": "easy",
                "expected_points": ["Relevant experience", "Key achievements", "Skills demonstrated"],
                "evaluation_criteria": ["Relevance to role", "Clarity of explanation"]
            },
            {
                "question": f"What technical skills do you have that make you suitable for this {job_title} role?",
                "category": "technical",
                "difficulty": "medium",
                "expected_points": ["Technical skills", "Tools and technologies", "Proficiency level"],
                "evaluation_criteria": ["Technical knowledge", "Practical experience"]
            },
            {
                "question": "Describe a challenging project you worked on and how you overcame obstacles.",
                "category": "problem_solving",
                "difficulty": "medium",
                "expected_points": ["Problem description", "Solution approach", "Results achieved"],
                "evaluation_criteria": ["Problem-solving ability", "Critical thinking"]
            },
            {
                "question": "How do you handle working in a team environment?",
                "category": "behavioral",
                "difficulty": "easy",
                "expected_points": ["Teamwork skills", "Communication", "Collaboration examples"],
                "evaluation_criteria": ["Team player attitude", "Communication skills"]
            },
            {
                "question": f"Where do you see yourself growing in the {job_title} role?",
                "category": "behavioral",
                "difficulty": "easy",
                "expected_points": ["Career goals", "Learning interests", "Long-term vision"],
                "evaluation_criteria": ["Ambition", "Alignment with role"]
            }
        ]

# Global instance
gemini_interview_service = GeminiInterviewService()
