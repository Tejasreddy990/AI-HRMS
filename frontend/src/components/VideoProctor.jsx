import React, { useRef, useEffect, useState } from 'react';
import { Camera, CameraOff, AlertTriangle, CheckCircle, Eye, EyeOff } from 'lucide-react';

/**
 * VideoProctor Component
 * Real-time video proctoring with face detection and malpractice monitoring
 */
const VideoProctor = ({ onViolation, onStatusChange, isActive = true }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const detectionIntervalRef = useRef(null);
  
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [violations, setViolations] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [faceDetectionModel, setFaceDetectionModel] = useState(null);
  const [stats, setStats] = useState({
    noFaceCount: 0,
    multipleFacesCount: 0,
    lookingAwayCount: 0,
    totalFramesAnalyzed: 0
  });

  // Load MediaPipe Face Detection
  useEffect(() => {
    const loadFaceDetection = async () => {
      try {
        // Load MediaPipe Face Detection script
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_detection';
        script.async = true;
        document.body.appendChild(script);
        
        script.onload = () => {
          console.log('✅ MediaPipe Face Detection loaded');
        };
      } catch (error) {
        console.error('❌ Error loading face detection:', error);
      }
    };

    loadFaceDetection();
  }, []);

  // Start camera
  const startCamera = async () => {
    try {
      setIsLoading(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        },
        audio: false
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setCameraEnabled(true);
        
        // Wait for video to be ready
        videoRef.current.onloadedmetadata = () => {
          console.log('📹 Video metadata loaded, starting playback...');
          videoRef.current.play().then(() => {
            console.log('▶️ Video playing successfully, initializing face detection...');
            // Wait a bit for video to stabilize
            setTimeout(() => {
              console.log('🎬 Starting face detection now...');
              startFaceDetection();
            }, 1000);
          }).catch(err => {
            console.error('❌ Error playing video:', err);
          });
        };
        
        // Also listen for playing event as backup
        videoRef.current.onplaying = () => {
          console.log('🎥 Video playing event fired');
          if (!detectionIntervalRef.current) {
            console.log('🔄 Detection not started yet, starting now...');
            startFaceDetection();
          }
        };
      }

      console.log('✅ Camera stream obtained successfully');
      onStatusChange?.({ cameraEnabled: true, message: 'Camera started successfully' });
    } catch (error) {
      console.error('❌ Error starting camera:', error);
      onStatusChange?.({ cameraEnabled: false, error: 'Camera access denied' });
      addViolation('camera_denied', 'Camera access was denied');
    } finally {
      setIsLoading(false);
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
    }
    setCameraEnabled(false);
    setFaceDetected(false);
    onStatusChange?.({ cameraEnabled: false, message: 'Camera stopped' });
  };

  // Face detection using canvas-based analysis
  const startFaceDetection = () => {
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
    }

    console.log('🎬 Starting face detection interval...');
    
    // Run detection every 2 seconds
    detectionIntervalRef.current = setInterval(() => {
      detectFace().catch(error => {
        console.error('❌ Face detection error:', error);
      });
    }, 2000);
  };

  const detectFace = async () => {
    try {
      if (!videoRef.current) {
        console.warn('⚠️ Detection skipped: videoRef not available');
        return;
      }
      
      if (!canvasRef.current) {
        console.warn('⚠️ Detection skipped: canvasRef not available');
        return;
      }
      
      if (!cameraEnabled) {
        console.warn('⚠️ Detection skipped: camera not enabled');
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      // Check if video is actually playing
      if (video.readyState < 2) {
        console.warn('⚠️ Video not ready yet, readyState:', video.readyState);
        return;
      }
      
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        console.warn('⚠️ Video dimensions not available yet', { width: video.videoWidth, height: video.videoHeight });
        return;
      }

      const context = canvas.getContext('2d');

      // Set canvas size to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Draw current video frame to canvas
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      console.log('🎥 Analyzing frame...', { width: canvas.width, height: canvas.height });

      // Use face detection
      const faceCount = await detectFacesInFrame(canvas);
    
    setStats(prev => ({
      ...prev,
      totalFramesAnalyzed: prev.totalFramesAnalyzed + 1
    }));

    // Check face count
    if (faceCount === 0) {
      // No face detected
      setFaceDetected(false);
      setStats(prev => {
        const newNoFaceCount = prev.noFaceCount + 1;
        console.log(`❌ No face detected. Count: ${newNoFaceCount}/3`);
        
        // Alert after 3 consecutive frames without face (6 seconds)
        if (newNoFaceCount === 3) {
          console.log('🚨 Triggering no_face violation (3 consecutive frames)');
          addViolation('no_face', 'Face not detected for 6 seconds');
        }
        
        return { ...prev, noFaceCount: newNoFaceCount };
      });
    } else if (faceCount === 1) {
      // Exactly one face - good!
      setFaceDetected(true);
      if (stats.noFaceCount > 0) {
        console.log('✅ Face detected again, resetting no-face count from', stats.noFaceCount);
        setStats(prev => ({ ...prev, noFaceCount: 0 }));
      }
      if (stats.multipleFacesCount > 0) {
        setStats(prev => ({ ...prev, multipleFacesCount: 0 }));
      }
    } else {
      // Multiple faces detected
      setFaceDetected(true); // Face is present, but multiple
      setStats(prev => {
        const newMultipleFacesCount = prev.multipleFacesCount + 1;
        console.log(`👥 Multiple faces detected (${faceCount}). Count: ${newMultipleFacesCount}/3`);
        
        // Alert after 3 consecutive frames with multiple faces
        if (newMultipleFacesCount === 3) {
          console.log('🚨 Triggering multiple_faces violation');
          addViolation('multiple_faces', `Multiple people detected (${faceCount} faces)`);
        }
        
        return { ...prev, multipleFacesCount: newMultipleFacesCount };
      });
    }
    } catch (error) {
      console.error('❌ Error in detectFace:', error);
    }
  };

  // Advanced face detection using browser's Shape Detection API or fallback
  const detectFacesInFrame = async (canvas) => {
    try {
      // Try using browser's native Face Detection API (Chrome/Edge)
      if ('FaceDetector' in window) {
        const faceDetector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 10 });
        const faces = await faceDetector.detect(canvas);
        console.log(`🔍 Detected ${faces.length} face(s) using native API`);
        return faces.length;
      }
    } catch (error) {
      console.warn('Native Face Detection not available, using fallback');
    }

    // Fallback: Use skin color detection (more reliable than brightness)
    return detectFacesBySkinColor(canvas);
  };

  // Skin color detection fallback
  const detectFacesBySkinColor = (canvas) => {
    try {
      const context = canvas.getContext('2d');
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      let skinPixels = 0;
      let totalPixels = 0;
      let brightPixels = 0;
      
      // Sample pixels and detect skin tones
      for (let i = 0; i < data.length; i += 40) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        
        totalPixels++;
        
        // Track brightness for debugging
        const brightness = (r + g + b) / 3;
        if (brightness > 50) brightPixels++;
        
        // Skin color detection (improved algorithm)
        // Human skin tones typically have: R > G > B, and R > 95
        if (r > 95 && g > 40 && b > 20 &&
            r > g && r > b &&
            Math.abs(r - g) > 15 &&
            r - b > 15) {
          skinPixels++;
        }
      }
      
      const skinPercentage = (skinPixels / totalPixels) * 100;
      const brightPercentage = (brightPixels / totalPixels) * 100;
      
      console.log(`👤 Skin: ${skinPercentage.toFixed(1)}% | Brightness: ${brightPercentage.toFixed(1)}% | Total pixels: ${totalPixels}`);
      
      // Estimate face count based on skin percentage
      let faceCount;
      if (skinPercentage < 3) {
        faceCount = 0; // No face
      } else if (skinPercentage < 20) {
        faceCount = 1; // One face
      } else {
        faceCount = 2; // Multiple faces (or very close to camera)
      }
      
      console.log(`🎯 Estimated face count: ${faceCount}`);
      return faceCount;
    } catch (error) {
      console.error('❌ Error in skin detection:', error);
      return 0; // Assume no face on error
    }
  };

  const addViolation = (type, message) => {
    const violation = {
      type,
      message,
      timestamp: new Date().toISOString(),
      time: new Date().toLocaleTimeString()
    };
    
    console.log('🚨 VideoProctor: Adding violation:', violation);
    setViolations(prev => [...prev, violation]);
    
    if (onViolation) {
      console.log('📞 VideoProctor: Calling onViolation callback');
      onViolation(violation);
    } else {
      console.warn('⚠️ VideoProctor: onViolation callback is not defined!');
    }
  };

  // Auto-start camera when component mounts and is active
  useEffect(() => {
    if (isActive && !cameraEnabled) {
      startCamera();
    }
    
    return () => {
      stopCamera();
    };
  }, [isActive]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
      stopCamera();
    };
  }, []);

  return (
    <div className="relative w-full">
      {/* Video Feed */}
      <div className="relative bg-gray-900 rounded-lg overflow-hidden shadow-xl">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-auto transform scale-x-[-1]"
          style={{ maxHeight: '400px' }}
        />
        
        {/* Hidden canvas for face detection */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Status Overlay */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
          {/* Camera Status */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg backdrop-blur-sm ${
            cameraEnabled 
              ? 'bg-green-500/80 text-white' 
              : 'bg-red-500/80 text-white'
          }`}>
            {cameraEnabled ? (
              <>
                <Camera className="w-4 h-4" />
                <span className="text-sm font-medium">Camera Active</span>
              </>
            ) : (
              <>
                <CameraOff className="w-4 h-4" />
                <span className="text-sm font-medium">Camera Off</span>
              </>
            )}
          </div>

          {/* Face Detection Status */}
          {cameraEnabled && (
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg backdrop-blur-sm ${
              faceDetected 
                ? 'bg-blue-500/80 text-white' 
                : 'bg-orange-500/80 text-white'
            }`}>
              {faceDetected ? (
                <>
                  <Eye className="w-4 h-4" />
                  <span className="text-sm font-medium">Face Detected</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-4 h-4" />
                  <span className="text-sm font-medium">No Face</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <div className="text-white text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-2"></div>
              <p>Starting camera...</p>
            </div>
          </div>
        )}

        {/* No Camera Overlay */}
        {!cameraEnabled && !isLoading && (
          <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
            <div className="text-center text-white p-6">
              <CameraOff className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <h3 className="text-xl font-semibold mb-2">Camera Required</h3>
              <p className="text-gray-300 mb-4">
                Video monitoring is required for this interview
              </p>
              <button
                onClick={startCamera}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Enable Camera
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Violations Panel */}
      {violations.length > 0 && (
        <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h4 className="font-semibold text-red-900">
              Proctoring Alerts ({violations.length})
            </h4>
          </div>
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {violations.slice(-5).reverse().map((violation, index) => (
              <div key={index} className="text-sm text-red-800 flex items-start gap-2">
                <span className="text-red-600">•</span>
                <div className="flex-1">
                  <span className="font-medium">{violation.time}:</span> {violation.message}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Proctoring Guidelines */}
      <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">Interview Guidelines</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li className="flex items-start gap-2">
            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>Keep your face visible in the camera at all times</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>Ensure good lighting so your face is clearly visible</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>Stay in frame and avoid moving away from camera</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>No other person should be visible during the interview</span>
          </li>
        </ul>
      </div>

      {/* Debug Stats (only in development) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-4 bg-gray-100 border border-gray-300 rounded-lg p-3">
          <h4 className="font-semibold text-gray-700 text-sm mb-2">Debug Stats</h4>
          <div className="text-xs text-gray-600 space-y-1">
            <div>Frames Analyzed: {stats.totalFramesAnalyzed}</div>
            <div>No Face Count: {stats.noFaceCount}</div>
            <div>Face Detected: {faceDetected ? 'Yes' : 'No'}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoProctor;
