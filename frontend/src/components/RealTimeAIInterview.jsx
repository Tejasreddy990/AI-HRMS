import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Mic, MicOff, Send, Clock, CheckCircle, AlertTriangle, 
  Video, MessageSquare, TrendingUp, Award, ChevronRight,
  Loader2, Play, Pause, Volume2, VolumeX
} from 'lucide-react';
import VideoProctor from './VideoProctor';
import api from '../services/api';

/**
 * Real-Time AI Interview Component
 * Simulates face-to-face interview environment with AI evaluation
 */
const RealTimeAIInterview = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  
  // Interview state
  const [interviewData, setInterviewData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Response state
  const [isRecording, setIsRecording] = useState(false);
  const [currentResponse, setCurrentResponse] = useState('');
  const [responses, setResponses] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  
  // Speech recognition
  const [recognition, setRecognition] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  
  // Timer
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [questionStartTime, setQuestionStartTime] = useState(null);
  const timerRef = useRef(null);
  
  // Proctoring
  const [violations, setViolations] = useState([]);
  const [proctorStatus, setProctorStatus] = useState({});
  const [isDisqualified, setIsDisqualified] = useState(false);
  const [disqualificationReason, setDisqualificationReason] = useState('');
  
  // Violation thresholds
  const VIOLATION_LIMITS = {
    no_face: 5,           // 5 no-face violations = disqualified
    multiple_faces: 3,    // 3 multiple faces = disqualified
    tab_switch: 3,        // 3 tab switches = disqualified
    camera_denied: 1,     // Immediate disqualification
    total: 8              // Total 8 violations = disqualified
  };
  
  // Interview flow
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [interviewCompleted, setInterviewCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  // Text-to-Speech
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechSynthesisRef = useRef(null);

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      
      recognitionInstance.continuous = true;
      recognitionInstance.interimResults = true;
      recognitionInstance.lang = 'en-US';
      
      recognitionInstance.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
          } else {
            interimTranscript += transcript;
          }
        }
        
        if (finalTranscript) {
          setCurrentResponse(prev => prev + finalTranscript);
          setTranscript('');
        } else {
          setTranscript(interimTranscript);
        }
      };
      
      recognitionInstance.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };
      
      recognitionInstance.onend = () => {
        setIsListening(false);
      };
      
      setRecognition(recognitionInstance);
    }
  }, []);

  // Disqualification handler (defined early to avoid dependency issues)
  const disqualifyCandidate = useCallback((reason) => {
    console.log('🚫 DISQUALIFYING CANDIDATE:', reason);
    setIsDisqualified(true);
    setDisqualificationReason(reason);
    
    // Stop all activities
    if (typeof stopSpeaking === 'function') stopSpeaking();
    if (typeof stopRecording === 'function') stopRecording();
    
    // Submit disqualification
    setTimeout(async () => {
      try {
        await api.post(`/interview/${token}/complete`, {
          responses: responses,
          evaluations: evaluations,
          total_time: timeElapsed,
          violations: violations,
          disqualified: true,
          disqualification_reason: reason
        });
        console.log('✅ Disqualification submitted');
      } catch (error) {
        console.error('Error submitting disqualification:', error);
      }
      
      // Redirect after 5 seconds
      setTimeout(() => {
        navigate('/applications');
      }, 5000);
    }, 1000);
  }, [token, responses, evaluations, timeElapsed, violations, navigate]);

  // Violation handler (defined early to avoid dependency issues)
  const handleViolation = useCallback((violation) => {
    console.log('⚠️ VIOLATION DETECTED:', violation);
    
    setViolations(prev => {
      const newViolations = [...prev, violation];
      console.log('📊 Total violations:', newViolations.length);
      
      // Count violations by type
      const violationCounts = newViolations.reduce((acc, v) => {
        acc[v.type] = (acc[v.type] || 0) + 1;
        return acc;
      }, {});
      
      console.log('📈 Violation counts by type:', violationCounts);
      
      // Check for immediate disqualification
      if (violation.type === 'camera_denied') {
        console.log('🚫 Camera denied - immediate disqualification');
        disqualifyCandidate('Camera access denied. Interview cannot proceed without camera.');
        return newViolations;
      }
      
      // Check type-specific limits
      for (const [type, count] of Object.entries(violationCounts)) {
        if (VIOLATION_LIMITS[type] && count >= VIOLATION_LIMITS[type]) {
          console.log(`🚫 ${type} limit reached: ${count}/${VIOLATION_LIMITS[type]}`);
          disqualifyCandidate(`Too many ${type.replace('_', ' ')} violations (${count}/${VIOLATION_LIMITS[type]})`);
          return newViolations;
        }
      }
      
      // Check total violations
      if (newViolations.length >= VIOLATION_LIMITS.total) {
        console.log(`🚫 Total violations limit reached: ${newViolations.length}/${VIOLATION_LIMITS.total}`);
        disqualifyCandidate(`Total violations exceeded (${newViolations.length}/${VIOLATION_LIMITS.total})`);
      }
      
      return newViolations;
    });
  }, [disqualifyCandidate, VIOLATION_LIMITS]);

  // Detect tab/window switching
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && interviewStarted && !interviewCompleted && !isDisqualified) {
        handleViolation({
          type: 'tab_switch',
          message: 'Switched away from interview tab',
          timestamp: new Date().toISOString(),
          time: new Date().toLocaleTimeString()
        });
      }
    };

    const handleBlur = () => {
      if (interviewStarted && !interviewCompleted && !isDisqualified) {
        handleViolation({
          type: 'tab_switch',
          message: 'Window lost focus',
          timestamp: new Date().toISOString(),
          time: new Date().toLocaleTimeString()
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
    };
  }, [interviewStarted, interviewCompleted, isDisqualified, handleViolation]);

  // Load interview data
  useEffect(() => {
    loadInterviewData();
  }, [token]);

  // Timer effect
  useEffect(() => {
    if (interviewStarted && !interviewCompleted) {
      timerRef.current = setInterval(() => {
        setTimeElapsed(prev => prev + 1);
      }, 1000);
    }
    
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [interviewStarted, interviewCompleted]);

  const loadInterviewData = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/interview/${token}`);
      
      if (response.data.success) {
        const data = response.data.data;
        setInterviewData(data);
        
        // Load questions
        if (data.custom_questions && data.custom_questions.length > 0) {
          setQuestions(data.custom_questions);
        } else {
          setError('No interview questions found');
        }
      } else {
        setError(response.data.message || 'Failed to load interview');
      }
    } catch (err) {
      console.error('Error loading interview:', err);
      setError(err.response?.data?.message || 'Failed to load interview data');
    } finally {
      setLoading(false);
    }
  };

  // Text-to-Speech functions
  const speakQuestion = (questionText) => {
    if ('speechSynthesis' in window) {
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(questionText);
      utterance.rate = 0.9; // Slightly slower for clarity
      utterance.pitch = 1;
      utterance.volume = 1;
      
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      
      speechSynthesisRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    }
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const toggleSpeech = () => {
    if (isSpeaking) {
      stopSpeaking();
    } else {
      const currentQuestion = questions[currentQuestionIndex];
      if (currentQuestion?.question) {
        speakQuestion(currentQuestion.question);
      }
    }
  };

  // Speak question when it changes
  useEffect(() => {
    if (interviewStarted && questions.length > 0) {
      const currentQuestion = questions[currentQuestionIndex];
      if (currentQuestion?.question) {
        // Small delay to ensure UI is ready
        setTimeout(() => {
          speakQuestion(currentQuestion.question);
        }, 500);
      }
    }
    
    // Cleanup: stop speaking when component unmounts or question changes
    return () => {
      stopSpeaking();
    };
  }, [currentQuestionIndex, interviewStarted]);

  const startInterview = () => {
    setInterviewStarted(true);
    setQuestionStartTime(Date.now());
  };

  const startRecording = () => {
    if (recognition && !isListening) {
      try {
        recognition.start();
        setIsListening(true);
        setIsRecording(true);
      } catch (error) {
        console.error('Error starting recognition:', error);
      }
    }
  };

  const stopRecording = () => {
    if (recognition && isListening) {
      recognition.stop();
      setIsListening(false);
      setIsRecording(false);
    }
  };

  const submitResponse = async () => {
    if (!currentResponse.trim()) {
      alert('Please provide a response before submitting');
      return;
    }

    stopRecording();

    const timeSpent = questionStartTime ? Math.floor((Date.now() - questionStartTime) / 1000) : 0;
    const currentQuestion = questions[currentQuestionIndex];

    // Save response
    const responseData = {
      question_index: currentQuestionIndex,
      question: currentQuestion.question,
      response: currentResponse,
      time_spent: timeSpent,
      timestamp: new Date().toISOString()
    };

    setResponses(prev => [...prev, responseData]);

    // Evaluate response with AI
    try {
      console.log('🤖 Calling AI evaluation API...');
      const evalResponse = await api.post('/ai/interview/evaluate-response', {
        question: currentQuestion,
        response: currentResponse,
        job_title: interviewData.job_title
      });

      console.log('✅ AI evaluation response:', evalResponse.data);
      
      if (evalResponse.data.success && evalResponse.data.evaluation) {
        setEvaluations(prev => [...prev, evalResponse.data.evaluation]);
        console.log('✅ Evaluation added, total evaluations:', evaluations.length + 1);
      } else {
        console.warn('⚠️ AI evaluation failed or returned no data:', evalResponse.data);
      }
    } catch (error) {
      console.error('❌ Error evaluating response:', error.response?.data || error.message);
    }

    // Move to next question or complete interview
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setCurrentResponse('');
      setTranscript('');
      setQuestionStartTime(Date.now());
    } else {
      completeInterview();
    }
  };

  const completeInterview = async () => {
    setInterviewCompleted(true);
    setSubmitting(true);

    try {
      // Submit all responses and get final evaluation
      const response = await api.post(`/interview/${token}/complete`, {
        responses: responses,
        evaluations: evaluations,
        total_time: timeElapsed,
        violations: violations
      });

      if (response.data.success) {
        // Show completion message
        setTimeout(() => {
          navigate('/applications');
        }, 3000);
      }
    } catch (error) {
      console.error('Error completing interview:', error);
      alert('Failed to submit interview. Please contact support.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProctorStatus = (status) => {
    setProctorStatus(status);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-700">Loading interview...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-pink-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-md text-center">
          <AlertTriangle className="w-16 h-16 text-red-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Interview Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => navigate('/applications')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors"
          >
            Return to Applications
          </button>
        </div>
      </div>
    );
  }

  if (isDisqualified) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-2xl text-center">
          <AlertTriangle className="w-20 h-20 text-red-600 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Interview Disqualified</h2>
          <p className="text-gray-600 mb-6">
            {disqualificationReason}
          </p>
          
          <div className="bg-red-50 rounded-lg p-6 mb-6">
            <h3 className="font-semibold text-red-900 mb-3">Violations Detected:</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {violations.map((v, i) => (
                <div key={i} className="text-sm text-red-800 text-left bg-white rounded p-2">
                  <span className="font-medium">{v.time}:</span> {v.message}
                </div>
              ))}
            </div>
          </div>

          <p className="text-sm text-gray-500">
            Redirecting to applications page in 5 seconds...
          </p>
        </div>
      </div>
    );
  }

  if (interviewCompleted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-2xl text-center">
          <CheckCircle className="w-20 h-20 text-green-600 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Interview Completed!</h2>
          <p className="text-gray-600 mb-6">
            Thank you for completing the interview. Your responses have been submitted successfully.
          </p>
          
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-blue-50 rounded-lg p-4">
              <MessageSquare className="w-8 h-8 text-blue-600 mx-auto mb-2" />
              <div className="text-2xl font-bold text-blue-900">{responses.length}</div>
              <div className="text-sm text-blue-700">Questions Answered</div>
            </div>
            <div className="bg-purple-50 rounded-lg p-4">
              <Clock className="w-8 h-8 text-purple-600 mx-auto mb-2" />
              <div className="text-2xl font-bold text-purple-900">{formatTime(timeElapsed)}</div>
              <div className="text-sm text-purple-700">Total Time</div>
            </div>
            <div className="bg-green-50 rounded-lg p-4">
              <TrendingUp className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <div className="text-2xl font-bold text-green-900">
                {evaluations.length > 0 
                  ? Math.round(evaluations.reduce((sum, e) => sum + (e?.score || 0), 0) / evaluations.length)
                  : '--'}%
              </div>
              <div className="text-sm text-green-700">Avg Score</div>
            </div>
          </div>

          {submitting ? (
            <div className="flex items-center justify-center gap-2 text-gray-600">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Processing results...</span>
            </div>
          ) : (
            <p className="text-gray-500">Redirecting to applications...</p>
          )}
        </div>
      </div>
    );
  }

  if (!interviewStarted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="max-w-4xl mx-auto py-8">
          <div className="bg-white rounded-lg shadow-xl overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-8">
              <h1 className="text-3xl font-bold mb-2">AI Interview</h1>
              <p className="text-blue-100">
                {interviewData?.job_title || 'Position Interview'}
              </p>
            </div>

            {/* Content */}
            <div className="p-8">
              <div className="mb-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Welcome to Your Interview</h2>
                <p className="text-gray-600 mb-4">
                  This is an AI-powered interview that simulates a real face-to-face environment. 
                  You'll be asked {questions.length} questions about your skills and experience.
                </p>
              </div>

              {/* Interview Info */}
              <div className="grid md:grid-cols-2 gap-6 mb-8">
                <div className="bg-blue-50 rounded-lg p-6">
                  <Video className="w-8 h-8 text-blue-600 mb-3" />
                  <h3 className="font-semibold text-gray-900 mb-2">Video Proctoring</h3>
                  <p className="text-sm text-gray-600">
                    Your camera will monitor you throughout the interview to ensure integrity.
                  </p>
                </div>
                <div className="bg-purple-50 rounded-lg p-6">
                  <Mic className="w-8 h-8 text-purple-600 mb-3" />
                  <h3 className="font-semibold text-gray-900 mb-2">Voice Responses</h3>
                  <p className="text-sm text-gray-600">
                    Speak your answers naturally. AI will transcribe and evaluate your responses.
                  </p>
                </div>
                <div className="bg-green-50 rounded-lg p-6">
                  <TrendingUp className="w-8 h-8 text-green-600 mb-3" />
                  <h3 className="font-semibold text-gray-900 mb-2">Real-Time Evaluation</h3>
                  <p className="text-sm text-gray-600">
                    Each answer is evaluated by AI for technical accuracy and communication skills.
                  </p>
                </div>
                <div className="bg-orange-50 rounded-lg p-6">
                  <Award className="w-8 h-8 text-orange-600 mb-3" />
                  <h3 className="font-semibold text-gray-900 mb-2">Fair Assessment</h3>
                  <p className="text-sm text-gray-600">
                    All candidates receive the same questions for standardized evaluation.
                  </p>
                </div>
              </div>

              {/* Proctoring Rules */}
              <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
                <h3 className="font-semibold text-red-900 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" />
                  Proctoring Rules - Violations Will Lead to Disqualification
                </h3>
                <div className="grid grid-cols-2 gap-4 text-sm text-red-800">
                  <div>
                    <strong>No Face:</strong> Max 5 violations
                  </div>
                  <div>
                    <strong>Multiple Faces:</strong> Max 3 violations
                  </div>
                  <div>
                    <strong>Tab Switching:</strong> Max 3 violations
                  </div>
                  <div>
                    <strong>Total Violations:</strong> Max 8 violations
                  </div>
                </div>
              </div>

              {/* Guidelines */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-8">
                <h3 className="font-semibold text-yellow-900 mb-3">Important Guidelines</h3>
                <ul className="space-y-2 text-sm text-yellow-800">
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span>Ensure your camera and microphone are working properly</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span>Find a quiet, well-lit environment</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span>Keep your face visible in the camera throughout</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span>No other person should be present during the interview</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span>Answer questions honestly and to the best of your ability</span>
                  </li>
                </ul>
              </div>

              {/* Start Button */}
              <div className="text-center">
                <button
                  onClick={startInterview}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-8 py-4 rounded-lg text-lg font-semibold transition-all transform hover:scale-105 shadow-lg inline-flex items-center gap-2"
                >
                  <Play className="w-6 h-6" />
                  Start Interview
                  <ChevronRight className="w-6 h-6" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-4">
      <div className="max-w-7xl mx-auto py-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-md p-4 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">
                Question {currentQuestionIndex + 1} of {questions.length}
              </h1>
              <p className="text-sm text-gray-600">{interviewData?.job_title}</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-gray-700">
                <Clock className="w-5 h-5" />
                <span className="font-mono font-semibold">{formatTime(timeElapsed)}</span>
              </div>
            </div>
          </div>
          
          {/* Progress Bar */}
          <div className="mt-4">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-blue-600 to-indigo-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-4">
          {/* Main Interview Area */}
          <div className="lg:col-span-2 space-y-4">
            {/* Video Proctoring */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Video Monitoring</h2>
              <VideoProctor 
                onViolation={handleViolation}
                onStatusChange={handleProctorStatus}
                isActive={true}
              />
            </div>

            {/* Question */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="bg-blue-100 rounded-full p-3">
                  <MessageSquare className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-semibold text-blue-600 uppercase">
                      {currentQuestion?.category || 'Question'}
                    </span>
                    <span className="text-xs px-2 py-1 bg-gray-100 rounded-full text-gray-600">
                      {currentQuestion?.difficulty || 'Medium'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="text-xl font-semibold text-gray-900 flex-1">
                      {currentQuestion?.question}
                    </h3>
                    <button
                      onClick={toggleSpeech}
                      className={`flex-shrink-0 p-2 rounded-full transition-colors ${
                        isSpeaking 
                          ? 'bg-blue-600 text-white hover:bg-blue-700' 
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                      title={isSpeaking ? 'Stop speaking' : 'Speak question'}
                    >
                      {isSpeaking ? (
                        <VolumeX className="w-5 h-5" />
                      ) : (
                        <Volume2 className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Response Area */}
              <div className="space-y-4">
                <div className="bg-gray-50 rounded-lg p-4 min-h-[200px]">
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-sm font-medium text-gray-700">Your Response</label>
                    <div className="flex items-center gap-2">
                      {isListening && (
                        <span className="flex items-center gap-2 text-sm text-red-600">
                          <span className="animate-pulse">●</span>
                          Listening...
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <textarea
                    value={currentResponse + (transcript ? ' ' + transcript : '')}
                    onChange={(e) => setCurrentResponse(e.target.value)}
                    placeholder="Speak your answer or type here..."
                    className="w-full h-32 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  />
                </div>

                {/* Controls */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all ${
                      isRecording
                        ? 'bg-red-600 hover:bg-red-700 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <MicOff className="w-5 h-5" />
                        Stop Recording
                      </>
                    ) : (
                      <>
                        <Mic className="w-5 h-5" />
                        Start Recording
                      </>
                    )}
                  </button>

                  <button
                    onClick={submitResponse}
                    disabled={!currentResponse.trim()}
                    className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-semibold transition-all"
                  >
                    <Send className="w-5 h-5" />
                    Submit Answer
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Progress */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Interview Progress</h3>
              <div className="space-y-3">
                {questions.map((q, index) => (
                  <div
                    key={index}
                    className={`flex items-center gap-3 p-3 rounded-lg ${
                      index === currentQuestionIndex
                        ? 'bg-blue-50 border-2 border-blue-500'
                        : index < currentQuestionIndex
                        ? 'bg-green-50'
                        : 'bg-gray-50'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${
                      index === currentQuestionIndex
                        ? 'bg-blue-600 text-white'
                        : index < currentQuestionIndex
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-300 text-gray-600'
                    }`}>
                      {index < currentQuestionIndex ? (
                        <CheckCircle className="w-5 h-5" />
                      ) : (
                        index + 1
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {q.category || 'Question'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {q.difficulty || 'Medium'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Violations */}
            {violations.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                  <h4 className="font-semibold text-red-900">Alerts ({violations.length})</h4>
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {violations.slice(-3).reverse().map((v, i) => (
                    <div key={i} className="text-xs text-red-800">
                      {v.time}: {v.message}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RealTimeAIInterview;
