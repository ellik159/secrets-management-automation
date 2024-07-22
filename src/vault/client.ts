import vault from 'node-vault';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface VaultSecret {
  id: string;
  path: string;
  type: string;
  lastRotated?: Date;
  metadata?: any;
}

export class VaultClient {
  private client: any;
  
  constructor() {
    this.client = vault({
      apiVersion: 'v1',
      endpoint: config.vault.address,
      token: config.vault.token,
    });
  }
  
  async listSecrets(mountPath: string = 'secret'): Promise<VaultSecret[]> {
    try {
      const response = await this.client.list(`${mountPath}/metadata`);
      const keys = response.data.keys || [];
      
      return keys.map((key: string) => ({
        id: key,
        path: `${mountPath}/${key}`,
        type: 'vault',
        // TODO: fetch actual metadata
      }));
    } catch (error) {
      logger.error('Failed to list Vault secrets', error);
      return [];
    }
  }
  
  async readSecret(path: string): Promise<any> {
    try {
      const response = await this.client.read(path);
      return response.data;
    } catch (error) {
      logger.error(`Failed to read secret from ${path}`, error);
      throw error;
    }
  }
  
  async writeSecret(path: string, data: any): Promise<void> {
    try {
      await this.client.write(path, { data });
      logger.info(`Secret written to ${path}`);
    } catch (error) {
      logger.error(`Failed to write secret to ${path}`, error);
      throw error;
    }
  }
  
  async rotateSecret(path: string, newValue: any): Promise<void> {
    try {
      // read current secret
      const current = await this.readSecret(path);
      
      // write new version
      await this.writeSecret(path, {
        ...current.data,
        ...newValue,
        rotated_at: new Date().toISOString(),
      });
      
      logger.info(`Successfully rotated secret at ${path}`);
    } catch (error) {
      logger.error(`Failed to rotate secret at ${path}`, error);
      throw error;
    }
  }
  
  // database credential rotation
  async rotateDatabaseCredentials(path: string): Promise<{ username: string; password: string }> {
    const username = `user_${Date.now()}`;
    const password = this.generatePassword();
    
    await this.rotateSecret(path, {
      username,
      password,
    });
    
    return { username, password };
  }
  
  private generatePassword(length: number = 32): string {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}
