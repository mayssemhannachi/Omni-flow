import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SAMPLE_TASKS } from './constants';
import { TaskDefinition, RiskAssessment, Intervention, HistoryEvent, BoundingBox } from './types';
import { LiveClient } from './services/liveClient';
import { VideoFeed } from './components/VideoFeed';
import { TaskTracker } from './components/TaskTracker';
import { AnalysisPanel } from './components/AnalysisPanel';

// Get API Key from environment variable
const API_KEY = process.env.API_KEY || '';

const App: React.FC = () => {
  // Application State
  const [selectedTask, setSelectedTask] = useState<TaskDefinition>(SAMPLE_TASKS[0]);
  const [isConnected, setIsConnected] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<number>(0);
  
  const [risk, setRisk] = useState<RiskAssessment>({ 
    level: 'none', 
    reason: '', 
    prediction: '', 
    confidence: 0, 
    timestamp: Date.now() 
  });
  
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [history, setHistory] = useState<HistoryEvent[]>([]);
  const [boundingBox, setBoundingBox] = useState<BoundingBox | null>(null);
  
  // Refs
  const liveClientRef = useRef<LiveClient | null>(null);
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  // Use number for browser-based setTimeout return type
  const boxTimeoutRef = useRef<number | null>(null);

  // Helper to add history items (stable reference not strictly needed but good for clarity)
  const addToHistory = (type: HistoryEvent['type'], title: string, details: string = '', metadata: any = null, timestamp: number = 0) => {
      // If timestamp 0, calculate from current session start. 
      // If sessionStartTime is 0 (not started), it defaults to 0 offset.
      const now = Date.now();
      const start = sessionStartTime || now;
      const ts = timestamp === 0 ? (now - start) : timestamp;
      
      setHistory(prev => [...prev, {
          id: Math.random().toString(36).substring(7),
          type,
          title,
          details,
          timestamp: Math.max(0, ts),
          metadata
      }]);
  };

  // 1. Initialize Client (Run once on mount)
  useEffect(() => {
    if (!API_KEY) {
      alert("API_KEY is missing from environment variables.");
      return;
    }
    
    liveClientRef.current = new LiveClient(API_KEY);

    return () => {
      liveClientRef.current?.disconnect();
    };
  }, []);

  // 2. Bind Callbacks (Run whenever dependencies change to keep closures fresh)
  useEffect(() => {
    if (!liveClientRef.current) return;

    // Status Change Handler
    liveClientRef.current.onStatusChange = (connected) => {
      setIsConnected(connected);
      if (connected) {
        const now = Date.now();
        setSessionStartTime(now);
        // We manually add the history item here to ensure it uses the 'now' timestamp effectively
        setHistory(prev => [...prev, {
            id: 'init',
            type: 'info',
            title: 'Session Initialized',
            details: 'Omni-Flow supervisor active.',
            timestamp: 0,
            metadata: null
        }]);
      } else {
        addToHistory('info', 'Session Ended', 'Supervisor disconnected.');
      }
    };

    // Tool Call Handler
    liveClientRef.current.onToolCall = (name, args) => {
      const timeOffset = sessionStartTime ? Date.now() - sessionStartTime : 0;

      if (name === 'updateStepStatus') {
        setSelectedTask(prev => ({
          ...prev,
          steps: prev.steps.map(s => 
            s.id === args.stepId ? { ...s, status: args.status } : s
          )
        }));
        
        // Find step in the CURRENT selectedTask state (closure captures current render scope)
        const step = selectedTask.steps.find(s => s.id === args.stepId);
        addToHistory('step', `Step ${step ? step.id : args.stepId} Update`, `Status changed to: ${args.status}`, { status: args.status }, timeOffset);

      } else if (name === 'reportRisk') {
        setRisk({
          level: args.level,
          reason: args.reason,
          prediction: args.prediction,
          confidence: args.confidence || 0,
          timestamp: Date.now()
        });

        if (args.level !== 'none') {
           addToHistory('risk', `Risk Detected: ${args.level}`, args.reason, { prediction: args.prediction }, timeOffset);
        }

      } else if (name === 'triggerIntervention') {
        const newInt: Intervention = {
          id: Math.random().toString(36).substring(7),
          message: args.message,
          type: args.type,
          recoverySteps: args.recoverySteps,
          timestamp: Date.now()
        };
        setInterventions(prev => [...prev, newInt]);
        
        addToHistory('intervention', `Intervention: ${args.type}`, args.message, null, timeOffset);

        // Auto-clear intervention after 10 seconds
        setTimeout(() => {
            setInterventions(current => current.filter(i => i.id !== newInt.id));
        }, 10000);
      } else if (name === 'highlightObject') {
        setBoundingBox({
          label: args.label,
          ymin: args.ymin,
          xmin: args.xmin,
          ymax: args.ymax,
          xmax: args.xmax
        });

        if (boxTimeoutRef.current) clearTimeout(boxTimeoutRef.current);
        boxTimeoutRef.current = window.setTimeout(() => {
          setBoundingBox(null);
        }, 5000); // Clear after 5 seconds
      }
    };

  }, [selectedTask, sessionStartTime]); // Re-bind when these change

  const handleStart = async () => {
    if (liveClientRef.current && selectedTask) {
       setHistory([]);
       setInterventions([]);
       setRisk({ level: 'none', reason: '', prediction: '', confidence: 0, timestamp: Date.now() });
       try {
           await liveClientRef.current.connect(selectedTask);
           if (videoElementRef.current) {
             liveClientRef.current.startVideoStream(videoElementRef.current);
           }
       } catch (e) {
           alert("Failed to connect to Omni-Flow. Check console for details.");
       }
    }
  };

  const handleStop = () => {
    if (liveClientRef.current) {
      liveClientRef.current.disconnect();
    }
  };

  const handleVideoReady = (video: HTMLVideoElement) => {
    videoElementRef.current = video;
    if (isConnected && liveClientRef.current) {
        liveClientRef.current.startVideoStream(video);
    }
  };

  const resetTask = () => {
      setSelectedTask(prev => ({
          ...prev,
          steps: prev.steps.map(s => ({...s, status: 'pending'}))
      }));
      setRisk({ level: 'none', reason: '', prediction: '', confidence: 0, timestamp: Date.now() });
      setInterventions([]);
      setHistory([]);
      setSessionStartTime(0);
      setBoundingBox(null);
  };

  const handleRefresh = () => {
    if (confirm("Are you sure you want to reset the session? All progress will be lost.")) {
      handleStop();
      resetTask();
    }
  };

  const currentIntervention = interventions.length > 0 ? interventions[interventions.length - 1] : null;

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-white font-sans overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b border-gray-800 bg-gray-900 flex items-center justify-between px-6 shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">OMNI-FLOW</h1>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">Autonomous Task Supervisor</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
           {/* Task Selector */}
           <select 
             className="bg-gray-800 text-xs text-gray-300 border border-gray-700 rounded px-2 py-1.5 focus:outline-none focus:border-cyan-500"
             value={selectedTask.id}
             onChange={(e) => {
                 const t = SAMPLE_TASKS.find(t => t.id === e.target.value);
                 if (t) {
                     setSelectedTask(t);
                     resetTask();
                     handleStop(); 
                 }
             }}
             disabled={isConnected}
           >
             {SAMPLE_TASKS.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
           </select>

           {/* Refresh Button */}
           <button
             onClick={handleRefresh}
             className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white rounded border border-gray-700 transition-colors"
             title="Reset Session"
           >
             <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
             </svg>
           </button>

           {/* Controls */}
           {!isConnected ? (
             <button 
               onClick={handleStart}
               className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold px-4 py-1.5 rounded transition-all shadow-lg shadow-cyan-900/50"
             >
               <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
               Initialize Supervisor
             </button>
           ) : (
             <button 
               onClick={handleStop}
               className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold px-4 py-1.5 rounded transition-all shadow-lg shadow-red-900/50"
             >
               <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
               Terminate Session
             </button>
           )}
        </div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
        {/* Left: Video & Main Visuals (8 cols) */}
        <div className="md:col-span-8 p-4 flex flex-col gap-4 relative">
          <div className="flex-1 relative min-h-0">
             <VideoFeed isActive={isConnected} onVideoReady={handleVideoReady} boundingBox={boundingBox} />
             
             {/* Overlay Alerts */}
             {currentIntervention && (
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-3/4 max-w-lg z-50">
                   <div className="bg-black/90 backdrop-blur-md border-2 border-red-500 text-white p-6 rounded-lg shadow-[0_0_50px_rgba(239,68,68,0.5)] text-center relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-600 via-white to-red-600 animate-pulse"></div>
                      <div className="text-red-500 font-bold uppercase tracking-widest text-lg mb-4 animate-pulse">
                         Intervention Required
                      </div>
                      <p className="text-xl font-medium mb-4">{currentIntervention.message}</p>
                      
                      {currentIntervention.recoverySteps && currentIntervention.recoverySteps.length > 0 && (
                          <div className="text-left bg-red-900/30 p-4 rounded border border-red-500/20">
                              <p className="text-xs text-red-400 uppercase font-bold mb-2">Immediate Action Required:</p>
                              <ol className="list-decimal pl-4 space-y-1 text-sm text-gray-200">
                                  {currentIntervention.recoverySteps.map((step, i) => (
                                      <li key={i}>{step}</li>
                                  ))}
                              </ol>
                          </div>
                      )}
                   </div>
                </div>
             )}
          </div>
        </div>

        {/* Right: Sidebar Info (4 cols) */}
        <div className="md:col-span-4 flex flex-col h-full overflow-hidden bg-gray-900/50">
           <div className="h-1/2 flex flex-col border-b border-gray-800">
             <TaskTracker steps={selectedTask.steps} />
           </div>
           <div className="h-1/2 flex flex-col">
             <AnalysisPanel 
                risk={risk} 
                history={history} 
                interventions={interventions} 
                sessionStartTime={sessionStartTime}
             />
           </div>
        </div>
      </main>
    </div>
  );
};

export default App;