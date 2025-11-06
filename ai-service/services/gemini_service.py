"""
Gemini AI Service - Fast, free, and professional email generation
Get your free API key: https://makersuite.google.com/app/apikey
"""

import os
import logging
import google.generativeai as genai
from typing import Dict, Any

logger = logging.getLogger(__name__)

class GeminiService:
    def __init__(self, purpose='general'):
        """
        Initialize Gemini service with specific API key based on purpose
        purpose: 'general', 'resume', 'email', 'aptitude'
        Supports multiple API keys for aptitude (key rotation for higher RPM)
        """
        self.purpose = purpose
        self.api_keys = []  # List of API keys for rotation
        self.current_key_index = 0
        
        # Rate limiting tracking (per key)
        from collections import deque
        from datetime import datetime, timedelta
        self.request_timestamps = {}  # {key_index: deque of timestamps}
        self.rate_limit_per_minute = 15  # Gemini free tier limit
        
        # Select API key(s) based on purpose
        if purpose == 'resume':
            self.api_keys.append(os.getenv('GEMINI_RESUME_API_KEY', os.getenv('GEMINI_API_KEY', '')))
        elif purpose == 'email':
            self.api_keys.append(os.getenv('GEMINI_EMAIL_API_KEY', os.getenv('GEMINI_API_KEY', '')))
        elif purpose == 'aptitude':
            # Load multiple aptitude keys for higher capacity (60 RPM)
            key1 = os.getenv('GEMINI_APTITUDE_API_KEY')
            key2 = os.getenv('GEMINI_APTITUDE_API_KEY_2')
            key3 = os.getenv('GEMINI_APTITUDE_API_KEY_3')
            key4 = os.getenv('GEMINI_APTITUDE_API_KEY_4')
            
            if key1:
                self.api_keys.append(key1)
            if key2:
                self.api_keys.append(key2)
            if key3:
                self.api_keys.append(key3)
            if key4:
                self.api_keys.append(key4)
            
            # Fallback to general key if no aptitude keys
            if not self.api_keys:
                general_key = os.getenv('GEMINI_API_KEY', '')
                if general_key:
                    self.api_keys.append(general_key)
        else:
            self.api_keys.append(os.getenv('GEMINI_API_KEY', ''))
        
        # Remove empty keys
        self.api_keys = [key for key in self.api_keys if key]
        
        self.api_key = self.api_keys[0] if self.api_keys else ''
        self.model = None
        
        if self.api_key:
            try:
                genai.configure(api_key=self.api_key)
                # Use Gemini models - current available models (2025)
                model_names = [
                    'gemini-2.0-flash',           # Fast, stable, FREE
                    'gemini-2.5-flash',           # Latest stable flash
                    'gemini-flash-latest',        # Always points to latest flash
                ]
                
                self.model = None
                for model_name in model_names:
                    try:
                        self.model = genai.GenerativeModel(model_name)
                        # Don't test to save API quota - just create the model
                        if len(self.api_keys) > 1:
                            logger.info(f"✅ Gemini AI ({purpose}) initialized with {len(self.api_keys)} API keys ({model_name})")
                            logger.info(f"🚀 Combined capacity: {len(self.api_keys) * 15} requests/minute, {len(self.api_keys) * 1500} requests/day")
                        else:
                            logger.info(f"✅ Gemini AI ({purpose}) initialized successfully ({model_name})")
                        break
                    except Exception as e:
                        logger.warning(f"Model {model_name} not available: {e}")
                        continue
                
                if not self.model:
                    logger.error(f"❌ No Gemini models are available for {purpose}")
                    
            except Exception as e:
                logger.error(f"❌ Gemini ({purpose}) initialization error: {e}")
                self.model = None
        else:
            logger.warning(f"⚠️ GEMINI_API_KEY not found for {purpose}. AI features will use fallback.")
    
    def is_available(self) -> bool:
        """Check if Gemini is available"""
        return self.model is not None
    
    def rotate_api_key(self):
        """Rotate to the next API key (for rate limit management)"""
        if len(self.api_keys) <= 1:
            return False
        
        old_index = self.current_key_index
        self.current_key_index = (self.current_key_index + 1) % len(self.api_keys)
        self.api_key = self.api_keys[self.current_key_index]
        
        # Reconfigure with new key
        try:
            genai.configure(api_key=self.api_key)
            logger.info(f"🔄 Rotated Gemini API key from index {old_index} to {self.current_key_index}")
            return True
        except Exception as e:
            logger.error(f"❌ Error rotating API key: {e}")
            return False
    
    def get_current_key_info(self):
        """Get information about current API key"""
        return {
            'total_keys': len(self.api_keys),
            'current_index': self.current_key_index,
            'current_key': self.api_key[:20] + '...' if self.api_key else None,
            'capacity_rpm': len(self.api_keys) * 15,
            'capacity_rpd': len(self.api_keys) * 1500
        }
    
    def _clean_old_timestamps(self, key_index):
        """Remove timestamps older than 1 minute"""
        from datetime import datetime, timedelta
        from collections import deque
        
        if key_index not in self.request_timestamps:
            self.request_timestamps[key_index] = deque()
        
        now = datetime.now()
        one_minute_ago = now - timedelta(minutes=1)
        
        # Remove old timestamps
        while self.request_timestamps[key_index] and self.request_timestamps[key_index][0] < one_minute_ago:
            self.request_timestamps[key_index].popleft()
    
    def _is_key_available(self, key_index):
        """Check if a specific key is under rate limit"""
        self._clean_old_timestamps(key_index)
        return len(self.request_timestamps[key_index]) < self.rate_limit_per_minute
    
    def _record_request(self, key_index):
        """Record a request for rate limiting"""
        from datetime import datetime
        from collections import deque
        
        if key_index not in self.request_timestamps:
            self.request_timestamps[key_index] = deque()
        
        self.request_timestamps[key_index].append(datetime.now())
    
    def _find_available_key(self):
        """Find an available key that's under rate limit"""
        # Check current key first
        if self._is_key_available(self.current_key_index):
            return self.current_key_index
        
        # Check all other keys
        for i in range(len(self.api_keys)):
            if i != self.current_key_index and self._is_key_available(i):
                return i
        
        return None  # All keys are at rate limit
    
    def _get_wait_time(self):
        """Get seconds to wait until a key becomes available"""
        from datetime import datetime, timedelta
        
        min_wait = float('inf')
        
        for key_index in range(len(self.api_keys)):
            self._clean_old_timestamps(key_index)
            if self.request_timestamps.get(key_index):
                # Get oldest timestamp
                oldest = self.request_timestamps[key_index][0]
                wait_until = oldest + timedelta(minutes=1)
                wait_seconds = (wait_until - datetime.now()).total_seconds()
                min_wait = min(min_wait, max(0, wait_seconds))
        
        return int(min_wait) + 1 if min_wait != float('inf') else 0
    
    def generate(self, prompt: str, max_tokens: int = 1000, temperature: float = 0.7) -> str:
        """Generate text using Gemini with intelligent rate limiting"""
        if not self.model:
            logger.error("Gemini model not initialized")
            return ""
        
        # Check if we need to switch keys due to rate limiting
        if len(self.api_keys) > 1:
            available_key = self._find_available_key()
            
            if available_key is None:
                # All keys are at rate limit
                wait_time = self._get_wait_time()
                logger.warning(f"⏳ All {len(self.api_keys)} API keys at rate limit. Next available in {wait_time}s")
                raise Exception(f"RATE_LIMIT_ALL_KEYS:{wait_time}")
            
            if available_key != self.current_key_index:
                # Switch to available key
                old_index = self.current_key_index
                self.current_key_index = available_key
                self.api_key = self.api_keys[available_key]
                genai.configure(api_key=self.api_key)
                logger.info(f"🔄 Switched from key {old_index + 1} to key {available_key + 1} (rate limit management)")
        
        try:
            # Record this request for rate limiting
            self._record_request(self.current_key_index)
            # Configure generation parameters with safety settings
            generation_config = genai.types.GenerationConfig(
                temperature=temperature,
                max_output_tokens=max_tokens,
                top_p=0.95,
            )
            
            # Disable safety filters for job descriptions
            safety_settings = {
                'HARM_CATEGORY_HARASSMENT': 'BLOCK_NONE',
                'HARM_CATEGORY_HATE_SPEECH': 'BLOCK_NONE',
                'HARM_CATEGORY_SEXUALLY_EXPLICIT': 'BLOCK_NONE',
                'HARM_CATEGORY_DANGEROUS_CONTENT': 'BLOCK_NONE',
            }
            
            logger.info(f"Generating with Gemini model: {self.model._model_name if hasattr(self.model, '_model_name') else 'unknown'}")
            
            response = self.model.generate_content(
                prompt,
                generation_config=generation_config,
                safety_settings=safety_settings
            )
            
            # Check if response has text
            if response and hasattr(response, 'text') and response.text:
                logger.info(f"Gemini generated {len(response.text)} characters")
                return response.text.strip()
            
            # Check if response was blocked
            if response and hasattr(response, 'prompt_feedback'):
                logger.error(f"Gemini response blocked: {response.prompt_feedback}")
                return ""
            
            # Check candidates
            if response and hasattr(response, 'candidates'):
                logger.error(f"Gemini candidates: {response.candidates}")
            
            logger.error(f"Gemini returned empty response. Full response: {response}")
            return ""
            
        except Exception as e:
            error_str = str(e)
            
            # Check if it's a rate limit error
            if '429' in error_str or 'rate limit' in error_str.lower() or 'quota' in error_str.lower():
                logger.warning(f"⚠️ Rate limit hit on key {self.current_key_index + 1}/{len(self.api_keys)}")
                
                # Try rotating to next key if available
                if len(self.api_keys) > 1:
                    logger.info("🔄 Attempting to rotate to next API key...")
                    if self.rotate_api_key():
                        logger.info("✅ Retrying with new API key...")
                        # Retry with new key (recursive call, but only once)
                        try:
                            return self.generate(prompt, max_tokens, temperature)
                        except:
                            pass
            
            logger.error(f"Error generating with Gemini: {e}")
            import traceback
            logger.error(traceback.format_exc())
            return ""
    
    def generate_interview_email(self, candidate_name: str, context: Dict[str, Any]) -> Dict[str, str]:
        """Generate professional interview invitation email"""
        position = context.get('position', 'the position')
        company = context.get('company', 'Our Company')
        interview_date = context.get('interview_date', 'TBD')
        interview_location = context.get('interview_location', 'Our office')
        interview_type = context.get('interview_type', 'HR Interview')
        additional_notes = context.get('additional_notes', '')
        interview_link = context.get('interview_link', '')
        
        prompt = f"""You are a professional HR manager. Generate a professional, engaging HTML-formatted interview invitation email.

**Candidate Details:**
- Name: {candidate_name}
- Position: {position}
- Company: {company}

**Interview Details:**
- Type: {interview_type}
- Date & Time: {interview_date}
- Location: {interview_location}
- Notes: {additional_notes}
- Interview Link: {interview_link}

**Requirements:**
1. Write in HTML format with proper tags
2. Use a warm, professional tone
3. Start with "Dear {candidate_name},"
4. Congratulate them on being selected
5. Clearly present all interview details
6. Add 2-3 preparation tips specific to {interview_type}
7. IMPORTANT: Include a prominent button/link with text "Join Interview" that links to: {interview_link}
8. Mention that they should click the link at the scheduled time
9. If they arrive early, they'll see a waiting page
10. Request confirmation
11. Include contact information
12. End with "Best regards, {company} Recruitment Team"

**Format:**
Subject: [Create engaging subject line]

[HTML email body with <p>, <strong>, <ul>, <li> tags and a prominent call-to-action button linking to the interview]

Generate ONLY the subject and body, nothing else."""

        response = self.generate(prompt, max_tokens=1000, temperature=0.7)
        
        # Parse response
        subject, body = self._parse_email(response)
        
        if not subject:
            subject = f"Interview Invitation - {position} at {company}"
        
        if not body:
            # Fallback template
            body = self._generate_fallback_email(candidate_name, context)
        
        return {
            'subject': subject,
            'body': body
        }
    
    def _parse_email(self, text: str) -> tuple:
        """Parse email into subject and body"""
        lines = text.strip().split('\n')
        
        subject = ""
        body_lines = []
        found_subject = False
        
        for line in lines:
            clean_line = line.strip()
            if clean_line.lower().startswith('subject:'):
                subject = clean_line.replace('Subject:', '').replace('subject:', '').strip()
                found_subject = True
            elif found_subject and clean_line:
                body_lines.append(line)
        
        body = '\n'.join(body_lines).strip()
        
        return subject, body
    
    def _generate_fallback_email(self, name: str, context: Dict) -> str:
        """Generate fallback HTML email if parsing fails"""
        position = context.get('position', 'the position')
        company = context.get('company', 'Our Company')
        interview_date = context.get('interview_date', 'TBD')
        interview_location = context.get('interview_location', 'Our office')
        interview_type = context.get('interview_type', 'HR Interview')
        additional_notes = context.get('additional_notes', '')
        interview_link = context.get('interview_link', '')
        
        # Preparation tips based on interview type
        tips = {
            'hr': [
                'Review your resume and be ready to discuss your experience',
                'Prepare questions about company culture and the role',
                'Research our company values and recent achievements'
            ],
            'ai': [
                'Ensure you have a stable internet connection and quiet environment',
                'Test your camera and microphone beforehand',
                'Prepare to demonstrate problem-solving skills'
            ],
            'technical': [
                'Review fundamental concepts related to the role',
                'Be prepared for coding challenges or technical questions',
                'Have examples of past projects ready to discuss'
            ],
            'final': [
                'Prepare thoughtful questions for leadership team',
                'Review all previous interview discussions',
                'Be ready to discuss salary expectations and start date'
            ]
        }
        
        interview_type_lower = interview_type.lower()
        prep_tips = tips.get(interview_type_lower, tips['hr'])
        tips_html = '\n'.join([f'<li>{tip}</li>' for tip in prep_tips])
        
        body = f"""<p>Dear {name},</p>

<p>Congratulations! We are delighted to inform you that your application for the <strong>{position}</strong> position at {company} has been shortlisted.</p>

<p>We would like to invite you for a <strong>{interview_type}</strong> to discuss your qualifications and learn more about how you can contribute to our team.</p>

<div class="highlight-box" style="background: #f8f9ff; border-left: 4px solid #667eea; padding: 20px; margin: 20px 0; border-radius: 4px;">
<p style="margin: 5px 0;"><strong>📅 Interview Details:</strong></p>
<p style="margin: 5px 0;"><strong>Date & Time:</strong> {interview_date}</p>
<p style="margin: 5px 0;"><strong>Location:</strong> {interview_location}</p>
<p style="margin: 5px 0;"><strong>Interview Type:</strong> {interview_type}</p>
</div>

{f'<p><strong>⚠️ Important Notes:</strong><br>{additional_notes}</p>' if additional_notes else ''}

<p><strong>To help you prepare:</strong></p>
<ul>
{tips_html}
</ul>

{f'''
<div style="text-align: center; margin: 30px 0;">
<a href="{interview_link}" style="display: inline-block; background: #667eea; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 16px;">🎯 Join Interview</a>
<p style="margin-top: 10px; font-size: 14px; color: #666;"><em>Click this link at the scheduled time to start your interview</em></p>
<p style="font-size: 12px; color: #999;">If you arrive early, you'll see a waiting page with countdown</p>
</div>
''' if interview_link else '<p><em>The meeting link will be shared with you 30 minutes before the scheduled time.</em></p>'}

<p><strong>Next Steps:</strong></p>
<p>Please confirm your availability by replying to this email at your earliest convenience. If you need to reschedule, let us know and we'll find an alternative time.</p>

<p>Should you have any questions or require additional information, please don't hesitate to contact us.</p>

<p>We look forward to meeting you and discussing this exciting opportunity!</p>

<p>Best regards,<br>
<strong>{company} Recruitment Team</strong></p>"""
        
        return body
