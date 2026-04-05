export interface AnalyticsEvent {
  event: string;
  timestamp: number;
  data?: Record<string, unknown>;
}

export interface GameAnalytics {
  sessionId: string;
  events: AnalyticsEvent[];
  finalScore: number;
  accuracy: number;
  totalQuestions: number;
  touchdowns: number;
}
