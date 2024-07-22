import fs from 'fs/promises';
import path from 'path';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface AuditEntry {
  id: string;
  secretId: string;
  type: string;
  action: 'rotation' | 'access' | 'creation' | 'deletion';
  timestamp: Date;
  success: boolean;
  error?: string;
  metadata?: any;
}

export class AuditLogger {
  private static instance: AuditLogger;
  private logDir: string;
  
  private constructor() {
    this.logDir = config.audit.logDir;
  }
  
  static getInstance(): AuditLogger {
    if (!AuditLogger.instance) {
      AuditLogger.instance = new AuditLogger();
    }
    return AuditLogger.instance;
  }
  
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.logDir, { recursive: true });
      logger.info(`Audit log directory initialized: ${this.logDir}`);
    } catch (error) {
      logger.error('Failed to initialize audit log directory', error);
      throw error;
    }
  }
  
  async logRotation(data: {
    secretId: string;
    type: string;
    timestamp: Date;
    success: boolean;
    error?: string;
  }): Promise<void> {
    const entry: AuditEntry = {
      id: this.generateId(),
      secretId: data.secretId,
      type: data.type,
      action: 'rotation',
      timestamp: data.timestamp,
      success: data.success,
      error: data.error,
    };
    
    await this.writeEntry(entry);
  }
  
  async logAccess(secretId: string, metadata?: any): Promise<void> {
    const entry: AuditEntry = {
      id: this.generateId(),
      secretId,
      type: 'access',
      action: 'access',
      timestamp: new Date(),
      success: true,
      metadata,
    };
    
    await this.writeEntry(entry);
  }
  
  private async writeEntry(entry: AuditEntry): Promise<void> {
    try {
      const date = entry.timestamp.toISOString().split('T')[0];
      const logFile = path.join(this.logDir, `audit-${date}.json`);
      
      // read existing logs
      let logs: AuditEntry[] = [];
      try {
        const content = await fs.readFile(logFile, 'utf-8');
        logs = JSON.parse(content);
      } catch {
        // file doesn't exist yet
      }
      
      // append new entry
      logs.push(entry);
      
      // write back
      await fs.writeFile(logFile, JSON.stringify(logs, null, 2));
      
    } catch (error) {
      logger.error('Failed to write audit entry', error);
    }
  }
  
  async query(filters: {
    startDate?: string;
    endDate?: string;
    secretId?: string;
  }): Promise<AuditEntry[]> {
    try {
      const files = await fs.readdir(this.logDir);
      const auditFiles = files.filter(f => f.startsWith('audit-'));
      
      let allEntries: AuditEntry[] = [];
      
      for (const file of auditFiles) {
        const content = await fs.readFile(
          path.join(this.logDir, file),
          'utf-8'
        );
        const entries = JSON.parse(content);
        allEntries = allEntries.concat(entries);
      }
      
      // apply filters
      let filtered = allEntries;
      
      if (filters.secretId) {
        filtered = filtered.filter(e => e.secretId === filters.secretId);
      }
      
      if (filters.startDate) {
        const start = new Date(filters.startDate);
        filtered = filtered.filter(e => new Date(e.timestamp) >= start);
      }
      
      if (filters.endDate) {
        const end = new Date(filters.endDate);
        filtered = filtered.filter(e => new Date(e.timestamp) <= end);
      }
      
      return filtered;
      
    } catch (error) {
      logger.error('Failed to query audit logs', error);
      return [];
    }
  }
  
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}
