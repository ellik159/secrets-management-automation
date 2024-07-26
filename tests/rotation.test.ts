import { RotationEngine } from '../src/rotation/engine';
import { VaultClient } from '../src/vault/client';
import { AWSSecretsClient } from '../src/aws/client';
import { AuditLogger } from '../src/audit/logger';
import { AlertManager } from '../src/alerts/manager';

// mock the clients
jest.mock('../src/vault/client');
jest.mock('../src/aws/client');
jest.mock('../src/audit/logger');
jest.mock('../src/alerts/manager');

describe('RotationEngine', () => {
  let engine: RotationEngine;
  
  beforeEach(() => {
    // setup mocks
    (VaultClient as jest.MockedClass<typeof VaultClient>).mockImplementation(() => ({
      listSecrets: jest.fn().mockResolvedValue([]),
      rotateSecret: jest.fn().mockResolvedValue({ success: true }),
    } as any));
    
    (AWSSecretsClient as jest.MockedClass<typeof AWSSecretsClient>).mockImplementation(() => ({
      listSecrets: jest.fn().mockResolvedValue([]),
      rotateSecret: jest.fn().mockResolvedValue({ success: true }),
    } as any));
    
    (AuditLogger.getInstance as jest.Mock) = jest.fn().mockReturnValue({
      logRotation: jest.fn().mockResolvedValue(undefined),
    });
    
    (AlertManager as jest.MockedClass<typeof AlertManager>).mockImplementation(() => ({
      sendAlert: jest.fn().mockResolvedValue(undefined),
    } as any));
    
    engine = new RotationEngine();
  });
  
  it('should list secrets from both providers', async () => {
    const secrets = await engine.listSecrets();
    expect(Array.isArray(secrets)).toBe(true);
  });
  
  // basic test - not comprehensive
  it('should handle rotation failures gracefully', async () => {
    const result = await engine.rotateSecret('non-existent-secret');
    
    // should not throw, should return result with success flag
    expect(result).toHaveProperty('success');
    expect(result).toHaveProperty('secretId');
  });
});
