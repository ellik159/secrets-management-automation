import fs from 'fs/promises';
import path from 'path';
import PDFDocument from 'pdfkit';
import { AuditLogger } from '../audit/logger';
import { RotationEngine } from '../rotation/engine';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface ComplianceReport {
  generatedAt: Date;
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    totalSecrets: number;
    rotatedSecrets: number;
    failedRotations: number;
    complianceRate: number;
  };
  details: Array<{
    secretId: string;
    lastRotated?: Date;
    status: 'compliant' | 'non-compliant' | 'unknown';
    daysSinceRotation?: number;
  }>;
  auditSummary: {
    totalEvents: number;
    successfulRotations: number;
    failedRotations: number;
  };
}

export class ComplianceReporter {
  private auditLogger: AuditLogger;
  private rotationEngine: RotationEngine;
  private reportDir: string;
  
  constructor() {
    this.auditLogger = AuditLogger.getInstance();
    this.rotationEngine = new RotationEngine();
    this.reportDir = config.compliance.reportDir;
  }
  
  async generateReport(
    startDate?: Date,
    endDate?: Date
  ): Promise<ComplianceReport> {
    const end = endDate || new Date();
    const start = startDate || new Date(end.getTime() - 90 * 24 * 60 * 60 * 1000);
    
    // get all secrets
    const secrets = await this.rotationEngine.listSecrets();
    
    // get audit logs
    const auditLogs = await this.auditLogger.query({
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    });
    
    // calculate metrics
    const rotationEvents = auditLogs.filter(e => e.action === 'rotation');
    const successfulRotations = rotationEvents.filter(e => e.success).length;
    const failedRotations = rotationEvents.filter(e => !e.success).length;
    
    const details = secrets.map(secret => {
      const daysSinceRotation = secret.lastRotated
        ? Math.floor((Date.now() - secret.lastRotated.getTime()) / (1000 * 60 * 60 * 24))
        : undefined;
      
      let status: 'compliant' | 'non-compliant' | 'unknown' = 'unknown';
      
      if (daysSinceRotation !== undefined) {
        status = daysSinceRotation <= secret.rotationDays ? 'compliant' : 'non-compliant';
      }
      
      return {
        secretId: secret.id,
        lastRotated: secret.lastRotated,
        status,
        daysSinceRotation,
      };
    });
    
    const compliantSecrets = details.filter(d => d.status === 'compliant').length;
    const complianceRate = secrets.length > 0 
      ? (compliantSecrets / secrets.length) * 100 
      : 0;
    
    const report: ComplianceReport = {
      generatedAt: new Date(),
      period: { start, end },
      summary: {
        totalSecrets: secrets.length,
        rotatedSecrets: successfulRotations,
        failedRotations,
        complianceRate: Math.round(complianceRate * 100) / 100,
      },
      details,
      auditSummary: {
        totalEvents: auditLogs.length,
        successfulRotations,
        failedRotations,
      },
    };
    
    return report;
  }
  
  async generatePdfReport(): Promise<string> {
    try {
      await fs.mkdir(this.reportDir, { recursive: true });
      
      const report = await this.generateReport();
      const filename = `compliance-report-${Date.now()}.pdf`;
      const filepath = path.join(this.reportDir, filename);
      
      return new Promise((resolve, reject) => {
        const doc = new PDFDocument();
        const stream = require('fs').createWriteStream(filepath);
        
        doc.pipe(stream);
        
        // header
        doc.fontSize(20).text('Compliance Report', { align: 'center' });
        doc.moveDown();
        
        // summary
        doc.fontSize(14).text('Summary');
        doc.fontSize(10);
        doc.text(`Generated: ${report.generatedAt.toISOString()}`);
        doc.text(`Period: ${report.period.start.toISOString()} to ${report.period.end.toISOString()}`);
        doc.text(`Total Secrets: ${report.summary.totalSecrets}`);
        doc.text(`Compliance Rate: ${report.summary.complianceRate}%`);
        doc.moveDown();
        
        // details
        doc.fontSize(14).text('Secret Details');
        doc.fontSize(10);
        
        report.details.forEach(detail => {
          doc.text(
            `${detail.secretId}: ${detail.status} (${detail.daysSinceRotation || 'N/A'} days)`
          );
        });
        
        doc.end();
        
        stream.on('finish', () => resolve(filepath));
        stream.on('error', reject);
      });
      
    } catch (error) {
      logger.error('Failed to generate PDF report', error);
      throw error;
    }
  }
}
