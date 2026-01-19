import React from 'react';
import { TaskStep } from '../types';

interface TaskTrackerProps {
  steps: TaskStep[];
}

export const TaskTracker: React.FC<TaskTrackerProps> = ({ steps }) => {
  return (
    <div className="flex flex-col h-full bg-gray-900 border-l border-gray-800">
      <div className="p-4 border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Protocol Steps</h2>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {steps.map((step, index) => {
          let statusColor = "border-gray-700 bg-gray-800/50";
          let icon = <span className="text-gray-500 text-xs font-mono">{index + 1}</span>;
          let textColor = "text-gray-400";

          if (step.status === 'completed') {
            statusColor = "border-green-500/50 bg-green-500/10";
            icon = <svg className="w-3 h-3 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>;
            textColor = "text-green-100";
          } else if (step.status === 'current') {
            statusColor = "border-cyan-500 bg-cyan-500/10 shadow-[0_0_15px_rgba(6,182,212,0.2)]";
            icon = <div className="w-2 h-2 bg-cyan-400 rounded-full animate-ping"></div>;
            textColor = "text-white font-semibold";
          } else if (step.status === 'skipped') {
            statusColor = "border-orange-500 bg-orange-500/10";
            icon = <span className="text-orange-400 font-bold">!</span>;
            textColor = "text-orange-200";
          } else if (step.status === 'error') {
            statusColor = "border-red-600 bg-red-600/10";
            icon = <span className="text-red-500 font-bold">X</span>;
            textColor = "text-red-200";
          }

          return (
            <div key={step.id} className={`relative flex items-start gap-3 p-3 rounded border transition-all duration-300 ${statusColor}`}>
              <div className="mt-1 flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full border border-white/10 bg-black/20">
                {icon}
              </div>
              <div>
                <h3 className={`text-sm ${textColor}`}>{step.title}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{step.description}</p>
              </div>
              {step.status === 'current' && (
                 <div className="absolute -right-1 -top-1 w-2 h-2 bg-cyan-500 rounded-full animate-pulse"></div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};