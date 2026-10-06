export interface ExpirationEvent {
  reservationId: number;
  spotId: number;
  spotCode: string;
  userId: number;
  expiresAt: Date;
  processedAt: Date;
}

export interface ExpirationBatchResult {
  expiredCount: number;
  events: ExpirationEvent[];
  durationMs: number;
}

export interface ExpirationWorkerConfig {
  intervalMs?: number;
  autoStart?: boolean;
}

