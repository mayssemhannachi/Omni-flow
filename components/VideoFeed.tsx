import React, { useEffect, useRef } from 'react';
import { BoundingBox } from '../types';

interface VideoFeedProps {
  isActive: boolean;
  onVideoReady: (video: HTMLVideoElement) => void;
  boundingBox?: BoundingBox | null;
}

export const VideoFeed: React.FC<VideoFeedProps> = ({ isActive, onVideoReady, boundingBox }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;

    const startWebcam = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'environment'
          } 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
            if (videoRef.current) onVideoReady(videoRef.current);
          };
        }
      } catch (err) {
        console.error("Error accessing webcam:", err);
      }
    };

    if (isActive) {
      startWebcam();
    } else {
      if (videoRef.current && videoRef.current.srcObject) {
         const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
         tracks.forEach(t => t.stop());
         videoRef.current.srcObject = null;
      }
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isActive, onVideoReady]);

  return (
    <div className="relative w-full h-full bg-black rounded-lg overflow-hidden border border-gray-700 shadow-2xl">
      <video
        ref={videoRef}
        className="w-full h-full object-cover opacity-90"
        muted
        playsInline
      />
      {/* Overlay UI elements can go here */}
      <div className="absolute top-4 left-4 flex gap-2 z-30">
        <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md ${isActive ? 'bg-red-500/20 text-red-500 border border-red-500/50' : 'bg-gray-800 text-gray-400'}`}>
          <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`}></div>
          {isActive ? 'Live Feed' : 'Offline'}
        </div>
      </div>
      
      {/* Bounding Box Overlay */}
      {boundingBox && (
        <div
          className="absolute border-2 border-yellow-400 bg-yellow-400/10 z-20 shadow-[0_0_15px_rgba(250,204,21,0.3)] transition-all duration-300 ease-out"
          style={{
            top: `${boundingBox.ymin}%`,
            left: `${boundingBox.xmin}%`,
            height: `${boundingBox.ymax - boundingBox.ymin}%`,
            width: `${boundingBox.xmax - boundingBox.xmin}%`
          }}
        >
          <div className="absolute -top-7 left-0 bg-yellow-400/90 text-black text-xs font-bold px-2 py-1 rounded-sm uppercase tracking-wider shadow-sm">
            {boundingBox.label}
          </div>
          {/* Corner accents for tech feel */}
          <div className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-yellow-200"></div>
          <div className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-yellow-200"></div>
          <div className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-yellow-200"></div>
          <div className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-yellow-200"></div>
        </div>
      )}

      {/* Grid overlay for "Technical/Sci-Fi" feel */}
      <div className="absolute inset-0 pointer-events-none opacity-20 z-10" 
           style={{
             backgroundImage: 'linear-gradient(to right, #374151 1px, transparent 1px), linear-gradient(to bottom, #374151 1px, transparent 1px)',
             backgroundSize: '80px 80px'
           }}>
      </div>
      
      {/* Target Reticle Center */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40 z-10">
         <div className="w-64 h-64 border border-cyan-500/30 rounded-full flex items-center justify-center">
            <div className="w-2 h-2 bg-cyan-500 rounded-full"></div>
         </div>
         <div className="absolute w-72 h-0.5 bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent"></div>
         <div className="absolute h-72 w-0.5 bg-gradient-to-b from-transparent via-cyan-500/50 to-transparent"></div>
      </div>
    </div>
  );
};