export interface TaskStep {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'current' | 'completed' | 'skipped' | 'error';
}

export interface TaskDefinition {
  id: string;
  name: string;
  description: string;
  steps: TaskStep[];
}

export interface RiskAssessment {
  level: 'none' | 'warning' | 'critical';
  reason: string;
  prediction: string;
  confidence: number; // 0.0 to 1.0
  timestamp: number;
}

export interface Intervention {
  id: string;
  message: string;
  type: 'info' | 'correction' | 'alert';
  recoverySteps?: string[]; // List of steps to fix the issue
  timestamp: number;
}

export interface HistoryEvent {
  id: string;
  type: 'step' | 'risk' | 'intervention' | 'info';
  title: string;
  details?: string;
  timestamp: number; // Relative time in ms
  metadata?: any;
}

export interface BoundingBox {
  label: string;
  ymin: number; // 0-100
  xmin: number; // 0-100
  ymax: number; // 0-100
  xmax: number; // 0-100
}

export interface AgentState {
  isConnected: boolean;
  isStreaming: boolean;
  currentTask: TaskDefinition | null;
  risk: RiskAssessment;
  history: HistoryEvent[];
}

// Tool Arguments Types
export interface UpdateStepArgs {
  stepId: string;
  status: 'pending' | 'current' | 'completed' | 'skipped' | 'error';
}

export interface ReportRiskArgs {
  level: 'none' | 'warning' | 'critical';
  reason: string;
  prediction: string;
  confidence: number;
}

export interface TriggerInterventionArgs {
  message: string;
  type: 'info' | 'correction' | 'alert';
  recoverySteps?: string[];
}

export interface HighlightObjectArgs {
  label: string;
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}