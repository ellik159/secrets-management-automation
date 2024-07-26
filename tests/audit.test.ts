import { AuditLogger } from '../src/audit/logger';
import fs from 'fs/promises';
import path from 'path';

describe('AuditLogger', () => {
  let auditLogger: AuditLogger;
  const testLogDir = path.join(__dirname, 'test-audit-logs');
  
  beforeAll(async () => {
    // override config for testing
    process.env.AUDIT_LOG_DIR = testLogDir;
    auditLogger = AuditLogger.getInstance();
    await auditLogger.initialize();
  });
  
  afterAll(async () => {
    // cleanup
    try {
      await fs.rm(testLogDir, { recursive: true });
    } catch (err) {
      // ignore
    }
  });
  
  it('should log rotation events', async () => {
    await auditLogger.logRotation({
      secretId: 'test-secret',
      type: 'vault',
      timestamp: new Date(),
      success: true,
    });
    
    const logs = await auditLogger.query({
      secretId: 'test-secret',
    });
    
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].secretId).toBe('test-secret');
  });
  
  it('should query logs by date range', async () => {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    const logs = await auditLogger.query({
      startDate: yesterday.toISOString(),
      endDate: now.toISOString(),
    });
    
    expect(Array.isArray(logs)).toBe(true);
  });
});
