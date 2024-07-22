import { VaultClient } from '../vault/client';
import { AWSSecretsClient } from '../aws/client';
import { AuditLogger } from '../audit/logger';
import { AlertManager } from '../alerts/manager';
import { logger } from '../utils/logger';
import { retryWithBackoff } from '../utils/helpers';

export interface Secret {
  id: string;
  type: 'vault' | 'aws';
  path: string;
  lastRotated?: Date;
  rotationDays: number;
}

export interface RotationResult {
  secretId: string;
  success: boolean;
  timestamp: Date;
  error?: string;
}

export class RotationEngine {
  private vaultClient: VaultClient;
  private awsClient: AWSSecretsClient;
  private auditLogger: AuditLogger;
  private alertManager: AlertManager;
  
  constructor() {
    this.vaultClient = new VaultClient();
    this.awsClient = new AWSSecretsClient();
    this.auditLogger = AuditLogger.getInstance();
    this.alertManager = new AlertManager();
  }
  
  async listSecrets(): Promise<Secret[]> {
    const vaultSecrets = await this.vaultClient.listSecrets();
    const awsSecrets = await this.awsClient.listSecrets();
    
    const allSecrets: Secret[] = [
      ...vaultSecrets.map(s => ({
        id: s.id,
        type: 'vault' as const,
        path: s.path,
        lastRotated: s.lastRotated,
        rotationDays: 90,  // default
      })),
      ...awsSecrets.map(s => ({
        id: s.id,
        type: 'aws' as const,
        path: s.arn,
        lastRotated: s.lastRotated,
        rotationDays: 90,
      })),
    ];
    
    return allSecrets;
  }
  
  async rotateSecret(secretId: string): Promise<RotationResult> {
    const startTime = new Date();
    
    try {
      logger.info(`Starting rotation for secret: ${secretId}`);
      
      // hack: try to guess secret type based on ID pattern
      // TODO: store metadata somewhere instead of guessing
      const result = await retryWithBackoff(async () => {
        // try vault first (most of our secrets are in vault)
        try {
          await this.vaultClient.rotateSecret(`secret/${secretId}`, {});
          return { type: 'vault' };
        } catch {
          // fallback to AWS
          await this.awsClient.rotateSecret(secretId);
          return { type: 'aws' };
        }
      });
      
      // log to audit
      await this.auditLogger.logRotation({
        secretId,
        type: result.type,
        timestamp: new Date(),
        success: true,
      });
      
      // send success alert
      await this.alertManager.sendAlert({
        type: 'success',
        message: `Secret ${secretId} rotated successfully`,
        secretId,
      });
      
      logger.info(`Successfully rotated secret: ${secretId}`);
      
      return {
        secretId,
        success: true,
        timestamp: new Date(),
      };
      
    } catch (error) {
      logger.error(`Failed to rotate secret ${secretId}`, error);
      
      // log failure
      await this.auditLogger.logRotation({
        secretId,
        type: 'unknown',
        timestamp: new Date(),
        success: false,
        error: (error as Error).message,
      });
      
      // send failure alert
      await this.alertManager.sendAlert({
        type: 'error',
        message: `Failed to rotate secret ${secretId}: ${(error as Error).message}`,
        secretId,
      });
      
      return {
        secretId,
        success: false,
        timestamp: new Date(),
        error: (error as Error).message,
      };
    }
  }
  
  async rotateExpiredSecrets(): Promise<RotationResult[]> {
    const secrets = await this.listSecrets();
    const expiredSecrets = secrets.filter(s => {
      if (!s.lastRotated) return true;
      
      const daysSinceRotation = Math.floor(
        (Date.now() - s.lastRotated.getTime()) / (1000 * 60 * 60 * 24)
      );
      
      return daysSinceRotation >= s.rotationDays;
    });
    
    logger.info(`Found ${expiredSecrets.length} expired secrets`);
    
    const results: RotationResult[] = [];
    
    for (const secret of expiredSecrets) {
      const result = await this.rotateSecret(secret.id);
      results.push(result);
      
      // small delay between rotations to avoid rate limits
      // TODO: make this configurable
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    return results;
  }
  
  // old method, keeping for reference
  // async rotateAllSecrets(): Promise<RotationResult[]> {
  //   const secrets = await this.listSecrets();
  //   const results: RotationResult[] = [];
  //   
  //   for (const secret of secrets) {
  //     const result = await this.rotateSecret(secret.id);
  //     results.push(result);
  //   }
  //   
  //   return results;
  // }
}
