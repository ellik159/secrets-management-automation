import cron from 'node-cron';
import { RotationEngine } from './engine';
import { config } from '../config';
import { logger } from '../utils/logger';

export class RotationScheduler {
  private engine: RotationEngine;
  private task: cron.ScheduledTask | null = null;
  
  constructor() {
    this.engine = new RotationEngine();
  }
  
  start(): void {
    // run every hour by default
    const cronExpression = '0 * * * *';
    
    this.task = cron.schedule(cronExpression, async () => {
      logger.info('Running scheduled rotation check...');
      
      try {
        const results = await this.engine.rotateExpiredSecrets();
        
        const successCount = results.filter(r => r.success).length;
        const failureCount = results.filter(r => !r.success).length;
        
        logger.info(
          `Rotation check complete. Success: ${successCount}, Failed: ${failureCount}`
        );
      } catch (error) {
        logger.error('Scheduled rotation check failed', error);
      }
    });
    
    logger.info(`Rotation scheduler started with interval: ${cronExpression}`);
    
    // run immediately on startup
    this.runNow();
  }
  
  stop(): void {
    if (this.task) {
      this.task.stop();
      logger.info('Rotation scheduler stopped');
    }
  }
  
  async runNow(): Promise<void> {
    logger.info('Running immediate rotation check...');
    
    try {
      const results = await this.engine.rotateExpiredSecrets();
      logger.info(`Immediate check complete. Rotated ${results.length} secrets`);
    } catch (error) {
      logger.error('Immediate rotation check failed', error);
    }
  }
}
