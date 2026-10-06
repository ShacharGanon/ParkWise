import { expireOverdueReservations } from './expiration.service.js';
import { ExpirationBatchResult, ExpirationWorkerConfig } from './types.js';

export class ExpirationWorker {
  private timer: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;
  private isProcessing: boolean = false;
  private intervalMs: number;
  private lastRunAt: Date | null = null;
  private lastResult: ExpirationBatchResult | null = null;

  constructor(config: ExpirationWorkerConfig | number = {}) {
    if (typeof config === 'number') {
      this.intervalMs = config;
    } else {
      this.intervalMs = config.intervalMs || 30000;
      if (config.autoStart) {
        this.start();
      }
    }
  }

  /**
   * Starts the background expiration worker
   */
  public start(): void {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    console.log(`[ExpirationWorker] Started in background (Interval: ${this.intervalMs}ms)`);

    // Run first cycle immediately
    this.runCycle().catch((err) => {
      console.error('[ExpirationWorker] Initial cycle error:', err);
    });

    // Schedule periodic recurring checks
    this.timer = setInterval(() => {
      this.runCycle().catch((err) => {
        console.error('[ExpirationWorker] Interval cycle error:', err);
      });
    }, this.intervalMs);

    // Unref timer so it doesn't hold open Node event loop if process is exiting
    this.timer.unref();
  }

  /**
   * Performs a single execution cycle safely in the background
   */
  public async runCycle(): Promise<ExpirationBatchResult | null> {
    if (this.isProcessing) {
      console.warn('[ExpirationWorker] Previous expiration cycle still in progress. Skipping tick.');
      return null;
    }

    this.isProcessing = true;
    this.lastRunAt = new Date();

    try {
      const result = await expireOverdueReservations();
      this.lastResult = result;

      if (result.expiredCount > 0) {
        console.log(
          `[ExpirationWorker] Released ${result.expiredCount} expired reservation(s) in ${result.durationMs}ms.`
        );
      }

      return result;
    } catch (error) {
      console.error('[ExpirationWorker] Error executing background expiration cycle:', error);
      return null;
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Stops the background worker cleanly (Graceful Shutdown)
   */
  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
    console.log('[ExpirationWorker] Stopped gracefully.');
  }

  /**
   * Returns current health and runtime status of the worker
   */
  public getStatus() {
    return {
      isRunning: this.isRunning,
      isProcessing: this.isProcessing,
      intervalMs: this.intervalMs,
      lastRunAt: this.lastRunAt,
      lastResult: this.lastResult,
    };
  }
}

