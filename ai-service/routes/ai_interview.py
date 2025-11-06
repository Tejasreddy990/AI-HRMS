"""AI Interview routes for handling interview sessions"""

from flask import Blueprint, request, jsonify
from services.ai_interviewer import AIInterviewer
import logging
import cv2
import numpy as np
import base64

logger = logging.getLogger(__name__)
ai_interview = Blueprint('ai_interview', __name__)
interviewer = AIInterviewer()

@ai_interview.route('/start', methods=['POST'])
def start_interview():
    """Start a new AI interview session"""
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No data provided'}), 400
            
        candidate_name = data.get('candidate_name')
        job_title = data.get('job_title')
        
        if not candidate_name or not job_title:
            return jsonify({'error': 'Missing required fields'}), 400
        
        # Initialize interview session
        result = interviewer.conduct_interview(candidate_name, job_title)
        
        return jsonify({
            'success': True,
            'data': result
        })
        
    except Exception as e:
        logger.error(f"Failed to start interview: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@ai_interview.route('/evaluate', methods=['POST'])
def evaluate_response():
    """Evaluate a single interview response"""
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No data provided'}), 400
            
        question = data.get('question')
        answer = data.get('answer')
        
        if not question or not answer:
            return jsonify({'error': 'Missing question or answer'}), 400
        
        # Evaluate response
        result = interviewer.evaluate_response(question, answer)
        
        return jsonify({
            'success': True,
            'data': result
        })
        
    except Exception as e:
        logger.error(f"Failed to evaluate response: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@ai_interview.route('/check-malpractice', methods=['POST'])
def check_malpractice():
    """Check for malpractice in video frame"""
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No data provided'}), 400
            
        # Get base64 image from request
        image_data = data.get('frame')
        if not image_data:
            return jsonify({'error': 'No frame data provided'}), 400
            
        # Convert base64 to OpenCV format
        encoded_data = image_data.split(',')[1]
        nparr = np.frombuffer(base64.b64decode(encoded_data), np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        # Check for malpractice
        result = interviewer.check_malpractice(frame)
        
        return jsonify({
            'success': True,
            'data': result
        })
        
    except Exception as e:
        logger.error(f"Failed to check malpractice: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500