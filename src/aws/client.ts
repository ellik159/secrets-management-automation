import AWS from 'aws-sdk';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface AWSSecret {
  id: string;
  name: string;
  arn: string;
  lastRotated?: Date;
  rotationEnabled: boolean;
}

export class AWSSecretsClient {
  private client: AWS.SecretsManager;
  
  constructor() {
    AWS.config.update({
      region: config.aws.region,
      accessKeyId: config.aws.accessKeyId,
      secretAccessKey: config.aws.secretAccessKey,
    });
    
    this.client = new AWS.SecretsManager();
  }
  
  async listSecrets(): Promise<AWSSecret[]> {
    try {
      const response = await this.client.listSecrets().promise();
      
      return (response.SecretList || []).map(secret => ({
        id: secret.Name || '',
        name: secret.Name || '',
        arn: secret.ARN || '',
        lastRotated: secret.LastRotatedDate,
        rotationEnabled: secret.RotationEnabled || false,
      }));
    } catch (error) {
      logger.error('Failed to list AWS secrets', error);
      return [];
    }
  }
  
  async getSecretValue(secretId: string): Promise<any> {
    try {
      const response = await this.client.getSecretValue({ 
        SecretId: secretId 
      }).promise();
      
      if (response.SecretString) {
        return JSON.parse(response.SecretString);
      }
      
      return null;
    } catch (error) {
      logger.error(`Failed to get secret value for ${secretId}`, error);
      throw error;
    }
  }
  
  async updateSecret(secretId: string, secretValue: any): Promise<void> {
    try {
      await this.client.updateSecret({
        SecretId: secretId,
        SecretString: JSON.stringify(secretValue),
      }).promise();
      
      logger.info(`Secret ${secretId} updated successfully`);
    } catch (error) {
      logger.error(`Failed to update secret ${secretId}`, error);
      throw error;
    }
  }
  
  async rotateSecret(secretId: string): Promise<void> {
    try {
      // get current value
      const currentValue = await this.getSecretValue(secretId);
      
      // generate new credentials
      const newValue = {
        ...currentValue,
        password: this.generatePassword(),
        rotated_at: new Date().toISOString(),
      };
      
      // update secret
      await this.updateSecret(secretId, newValue);
      
      logger.info(`Successfully rotated AWS secret ${secretId}`);
    } catch (error) {
      logger.error(`Failed to rotate AWS secret ${secretId}`, error);
      throw error;
    }
  }
  
  async enableAutomaticRotation(
    secretId: string, 
    rotationLambdaArn: string,
    rotationDays: number = 90
  ): Promise<void> {
    try {
      await this.client.rotateSecret({
        SecretId: secretId,
        RotationLambdaARN: rotationLambdaArn,
        RotationRules: {
          AutomaticallyAfterDays: rotationDays,
        },
      }).promise();
      
      logger.info(`Automatic rotation enabled for ${secretId}`);
    } catch (error) {
      logger.error(`Failed to enable automatic rotation for ${secretId}`, error);
      throw error;
    }
  }
  
  private generatePassword(length: number = 32): string {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+-=';
    let password = '';
    
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    
    return password;
  }
}
