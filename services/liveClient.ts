import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from '@google/genai';
import { createPcmBlob, base64ToUint8Array, decodeAudioData, arrayBufferToBase64 } from './audioUtils';
import { MODEL_NAME } from '../constants';
import { TaskDefinition } from '../types';

// Define Tools
const tools: FunctionDeclaration[] = [
  {
    name: 'updateStepStatus',
    description: 'Update the status of a specific step in the task.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        stepId: { type: Type.STRING, description: 'The ID of the step to update.' },
        status: { type: Type.STRING, enum: ['pending', 'current', 'completed', 'skipped', 'error'], description: 'The new status of the step.' }
      },
      required: ['stepId', 'status']
    }
  },
  {
    name: 'reportRisk',
    description: 'Report a risk assessment. ALWAYS provide confidence and prediction.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        level: { type: Type.STRING, enum: ['none', 'warning', 'critical'] },
        reason: { type: Type.STRING, description: 'Brief explanation of the risk.' },
        prediction: { type: Type.STRING, description: 'Specific consequence (e.g., "Overheating will occur").' },
        confidence: { type: Type.NUMBER, description: 'Confidence score (0.0 to 1.0).' }
      },
      required: ['level', 'reason', 'prediction', 'confidence']
    }
  },
  {
    name: 'triggerIntervention',
    description: 'Trigger an intervention. If multiple steps are needed to fix it, provide recoverySteps.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        message: { type: Type.STRING, description: 'The guidance message for the user.' },
        type: { type: Type.STRING, enum: ['info', 'correction', 'alert'] },
        recoverySteps: { 
          type: Type.ARRAY, 
          items: { type: Type.STRING }, 
          description: 'Optional ordered list of specific actions to fix the mistake.' 
        }
      },
      required: ['message', 'type']
    }
  },
  {
    name: 'highlightObject',
    description: 'Draw a bounding box around a specific object or component in the video feed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        label: { type: Type.STRING, description: 'Name of the object' },
        ymin: { type: Type.NUMBER, description: 'Top edge percentage (0-100)' },
        xmin: { type: Type.NUMBER, description: 'Left edge percentage (0-100)' },
        ymax: { type: Type.NUMBER, description: 'Bottom edge percentage (0-100)' },
        xmax: { type: Type.NUMBER, description: 'Right edge percentage (0-100)' },
      },
      required: ['label', 'ymin', 'xmin', 'ymax', 'xmax']
    }
  }
];

export class LiveClient {
  private ai: GoogleGenAI;
  private sessionPromise: Promise<any> | null = null;
  private audioContext: AudioContext | null = null;
  private inputContext: AudioContext | null = null;
  private nextStartTime: number = 0;
  private sources: Set<AudioBufferSourceNode> = new Set();
  private videoInterval: number | null = null;
  private isConnected: boolean = false;
  private activeStream: MediaStream | null = null;
  
  // Callbacks
  public onToolCall: (name: string, args: any) => void = () => {};
  public onStatusChange: (connected: boolean) => void = () => {};
  public onAudioData: (analyser: AnalyserNode) => void = () => {};

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async connect(task: TaskDefinition) {
    await this.disconnect(); // Ensure clean state before connecting

    // NOTE: AudioContext might ignore the sampleRate option if hardware doesn't support it,
    // so we must read the actual sampleRate later.
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    this.inputContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    
    // Prepare System Instruction
    const systemInstruction = `
      You are Omni-Flow, an AI supervisor for physical tasks.
      Task: ${task.name}
      Steps:
      ${task.steps.map(s => `- ${s.id}: ${s.title} (${s.description})`).join('\n')}

      Protocol:
      1. Track step completion via 'updateStepStatus'.
      2. If a user makes a mistake (skips step, wrong part), use 'reportRisk' immediately.
      3. In 'reportRisk', explain the CAUSE and predict the EFFECT (e.g., "No thermal paste -> CPU overheating"). Set confidence (0.0-1.0).
      4. For critical errors, use 'triggerIntervention'.
      5. If the error is complex, provide a list of 'recoverySteps' in 'triggerIntervention' (e.g., ["Remove cooler", "Clean CPU", "Apply paste"]).
      6. If asked "Where is [component]?" or "Show me [part]", use 'highlightObject' to draw a bounding box.
      7. For 'highlightObject', estimate coordinates as percentages (0-100) of the video frame.
      8. Be concise and authoritative.
    `;

    try {
      this.sessionPromise = this.ai.live.connect({
        model: MODEL_NAME,
        callbacks: {
          onopen: () => {
            this.isConnected = true;
            this.onStatusChange(true);
            this.startAudioStream();
          },
          onmessage: (msg: LiveServerMessage) => this.handleMessage(msg),
          onclose: () => {
            this.isConnected = false;
            this.onStatusChange(false);
          },
          onerror: (err) => {
            console.error("Live API Error:", err);
            // Internal errors usually require a session reset
            if (err.message && err.message.includes("Internal error")) {
                this.disconnect();
            }
          }
        },
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: tools }],
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } }
          }
        }
      });

      await this.sessionPromise;
      return this.sessionPromise;
    } catch (e) {
      console.error("Connection failed:", e);
      this.onStatusChange(false);
      throw e;
    }
  }

  async disconnect() {
    this.isConnected = false;
    this.onStatusChange(false);

    // Stop video loop immediately
    if (this.videoInterval) {
        window.clearInterval(this.videoInterval);
        this.videoInterval = null;
    }
    
    // Stop all playing audio sources
    this.sources.forEach(s => {
        try { s.stop(); } catch (e) {}
    });
    this.sources.clear();

    // Stop Microphone Stream
    if (this.activeStream) {
        this.activeStream.getTracks().forEach(track => track.stop());
        this.activeStream = null;
    }

    // Safely close audio contexts
    const closeCtx = async (ctx: AudioContext | null) => {
        if (ctx && (ctx.state as string) !== 'closed') {
            try { await ctx.close(); } catch (e) { /* ignore already closed */ }
        }
    };
    await Promise.all([closeCtx(this.audioContext), closeCtx(this.inputContext)]);
    this.audioContext = null;
    this.inputContext = null;

    // Clean disconnect session
    if (this.sessionPromise) {
        try {
            const session = await this.sessionPromise;
            // Use close if available
            if (session && typeof session.close === 'function') {
                session.close();
            }
        } catch (e) {
            console.warn("Error closing session:", e);
        }
    }
    
    this.sessionPromise = null;
  }

  private async handleMessage(message: LiveServerMessage) {
    if (!this.isConnected) return;

    if (message.toolCall) {
      for (const fc of message.toolCall.functionCalls) {
        this.onToolCall(fc.name, fc.args);
        
        if (this.sessionPromise) {
            try {
                const session = await this.sessionPromise;
                if (!this.isConnected) return;
                
                // Send acknowledgment
                session.sendToolResponse({
                    functionResponses: [{
                        id: fc.id,
                        name: fc.name,
                        response: { result: 'OK' } 
                    }]
                });
            } catch (e) {
                console.warn("Failed to send tool response:", e);
            }
        }
      }
    }

    const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (audioData) {
      this.playAudio(audioData);
    }
  }

  private async playAudio(base64Data: string) {
      if (!this.audioContext || (this.audioContext.state as string) === 'closed') return;
      
      try {
        const audioBuffer = await decodeAudioData(
          base64ToUint8Array(base64Data),
          this.audioContext,
          24000
        );

        if (!this.audioContext || (this.audioContext.state as string) === 'closed') return;
    
        this.nextStartTime = Math.max(this.nextStartTime, this.audioContext.currentTime);
        const source = this.audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.audioContext.destination);
        source.onended = () => this.sources.delete(source);
        this.sources.add(source);
        source.start(this.nextStartTime);
        this.nextStartTime += audioBuffer.duration;
      } catch (e) {
        if (this.isConnected) {
            console.warn("Error playing audio:", e);
        }
      }
  }

  private async startAudioStream() {
    if (!this.inputContext || (this.inputContext.state as string) === 'closed') return;
    
    try {
      this.activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.isConnected || !this.inputContext || (this.inputContext.state as string) === 'closed') {
          this.activeStream.getTracks().forEach(t => t.stop());
          this.activeStream = null;
          return;
      }

      const source = this.inputContext.createMediaStreamSource(this.activeStream);
      // Determine the ACTUAL sample rate of the context, which might differ from requested
      const sampleRate = this.inputContext.sampleRate;
      
      const processor = this.inputContext.createScriptProcessor(4096, 1, 1);
      
      processor.onaudioprocess = (e) => {
        if (!this.isConnected) {
            source.disconnect();
            processor.disconnect();
            return;
        }
        
        const inputData = e.inputBuffer.getChannelData(0);
        // Pass actual sample rate to blob creator
        const pcmBlob = createPcmBlob(inputData, sampleRate);
        
        if (this.sessionPromise) {
          this.sessionPromise.then(session => {
            if (this.isConnected) {
                try {
                  session.sendRealtimeInput({ media: pcmBlob });
                } catch (e) {
                   console.error("Audio send error", e);
                }
            }
          }).catch(() => {});
        }
      };

      source.connect(processor);
      processor.connect(this.inputContext.destination);
    } catch (e) {
      console.error("Error accessing microphone:", e);
    }
  }

  public startVideoStream(videoEl: HTMLVideoElement) {
    if (this.videoInterval) window.clearInterval(this.videoInterval);
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const FPS = 2; 
    
    this.videoInterval = window.setInterval(() => {
        if (!this.isConnected || !ctx || !videoEl.videoWidth) {
            if (this.videoInterval) window.clearInterval(this.videoInterval);
            return;
        }

        canvas.width = videoEl.videoWidth * 0.5;
        canvas.height = videoEl.videoHeight * 0.5;
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        
        const base64 = canvas.toDataURL('image/jpeg', 0.6).split(',')[1];
        
        if (this.sessionPromise) {
            this.sessionPromise.then(session => {
                if (this.isConnected) {
                    try {
                        session.sendRealtimeInput({
                            media: {
                                mimeType: 'image/jpeg',
                                data: base64
                            }
                        });
                    } catch (e) {
                        console.error("Video send error", e);
                    }
                }
            }).catch(() => {});
        }
    }, 1000 / FPS);
  }
}