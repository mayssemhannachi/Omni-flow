import React, { useEffect, useRef } from 'react';
import { RiskAssessment, Intervention, HistoryEvent } from '../types';

interface AnalysisPanelProps {
  risk: RiskAssessment;
  history: HistoryEvent[];
  interventions: Intervention[];
  sessionStartTime: number;
}

const formatTime = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ risk, history, interventions, sessionStartTime }) => {
  const historyEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const getConfidenceColor = (score: number) => {
    if (score > 0.8) return 'bg-red-500';
    if (score > 0.5) return 'bg-orange-500';
    return 'bg-gray-500';
  };

  const activeIntervention = interventions[interventions.length - 1];

  return (
    <div className="flex flex-col h-full bg-gray-900 border-t border-gray-800 md:border-t-0 md:border-l relative">
      
      {/* Risk & Prediction Section */}
      <div className="p-4 border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm z-10">
        <div className="flex justify-between items-center mb-2">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Live Analysis</h2>
            {risk.level !== 'none' && (
                <div className="flex items-center gap-2">
                   <span className="text-[10px] text-gray-400">CONFIDENCE</span>
                   <div className="w-16 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                       <div 
                         className={`h-full transition-all duration-500 ${getConfidenceColor(risk.confidence)}`} 
                         style={{ width: `${risk.confidence * 100}%` }}
                       />
                   </div>
                   <span className="text-[10px] text-gray-300 font-mono">{(risk.confidence * 100).toFixed(0)}%</span>
                </div>
            )}
        </div>

        <div className={`p-3 rounded-lg border transition-colors duration-300 ${risk.level === 'none' ? 'border-gray-800 bg-gray-800/20' : risk.level === 'warning' ? 'border-orange-500/50 bg-orange-500/10' : 'border-red-600 bg-red-900/20'}`}>
           {risk.level === 'none' ? (
               <div className="flex items-center gap-2 text-gray-500">
                   <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                   <span className="text-sm">Monitoring procedure. No anomalies.</span>
               </div>
           ) : (
               <div className="space-y-2">
                   <div className="flex items-start gap-2">
                       <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${risk.level === 'critical' ? 'bg-red-500 animate-ping' : 'bg-orange-400'}`}></div>
                       <div>
                           <span className="block text-sm font-bold text-white uppercase">{risk.level} DETECTED</span>
                           <span className="text-sm text-gray-300">{risk.reason}</span>
                       </div>
                   </div>
                   {risk.prediction && (
                       <div className="pl-4 border-l-2 border-cyan-500/30 ml-1">
                           <p className="text-xs text-cyan-400 font-mono mb-0.5">PREDICTIVE MODEL:</p>
                           <p className="text-sm text-cyan-100 italic">"{risk.prediction}"</p>
                       </div>
                   )}
               </div>
           )}
        </div>
      </div>

      {/* Active Intervention Recovery Plan */}
      {activeIntervention && activeIntervention.recoverySteps && activeIntervention.recoverySteps.length > 0 && (
         <div className="p-4 bg-red-900/20 border-b border-red-500/30">
            <h3 className="text-xs font-bold text-red-400 uppercase tracking-widest mb-2">Correction Protocol</h3>
            <div className="space-y-1">
                {activeIntervention.recoverySteps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-sm text-white">
                        <span className="font-mono text-red-500/70">{idx + 1}.</span>
                        <span>{step}</span>
                    </div>
                ))}
            </div>
         </div>
      )}

      {/* Mission Timeline */}
      <div className="flex-1 overflow-y-auto p-4">
        <h2 className="text-xs font-bold text-gray-600 uppercase tracking-widest mb-4 sticky top-0 bg-gray-900 py-2">Mission Timeline</h2>
        <div className="relative pl-4 border-l border-gray-800 space-y-6">
            {history.map((event) => {
                let dotColor = 'bg-gray-600';
                let textColor = 'text-gray-400';
                
                if (event.type === 'step') {
                    dotColor = 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]';
                    textColor = 'text-green-300';
                } else if (event.type === 'risk') {
                    dotColor = 'bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.5)]';
                    textColor = 'text-orange-300';
                } else if (event.type === 'intervention') {
                    dotColor = 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]';
                    textColor = 'text-red-300';
                }

                return (
                    <div key={event.id} className="relative group">
                        <div className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ${dotColor} transition-transform group-hover:scale-125`}></div>
                        <div className="flex flex-col">
                            <div className="flex items-baseline justify-between">
                                <span className={`text-sm font-medium ${textColor}`}>{event.title}</span>
                                <span className="text-[10px] font-mono text-gray-600">
                                    {sessionStartTime > 0 ? formatTime(event.timestamp) : '--:--'}
                                </span>
                            </div>
                            {event.details && (
                                <p className="text-xs text-gray-500 mt-1">{event.details}</p>
                            )}
                            {/* Show metadata if relevant (e.g. step status) */}
                            {event.metadata?.status && (
                                <span className="inline-block mt-1 text-[10px] uppercase px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 w-fit">
                                    Status: {event.metadata.status}
                                </span>
                            )}
                        </div>
                    </div>
                );
            })}
            <div ref={historyEndRef} />
        </div>
      </div>
    </div>
  );
};