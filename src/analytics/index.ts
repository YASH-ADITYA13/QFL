import type { AnalyticsEvent } from './types';
export type { AnalyticsEvent, GameAnalytics } from './types';
export { ANALYTICS_EVENTS } from './events';

const events: AnalyticsEvent[] = [];

export function trackEvent(event: string, data?: Record<string, unknown>) {
  const entry: AnalyticsEvent = {
    event,
    timestamp: Date.now(),
    data,
  };
  events.push(entry);
  console.log('[QFL Analytics]', event, data ?? '');
}

export function getEvents(): AnalyticsEvent[] {
  return [...events];
}

export function clearEvents() {
  events.length = 0;
}
