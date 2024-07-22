#!/usr/bin/env node

import { Command } from 'commander';
import { RotationEngine } from './rotation/engine';
import { ComplianceReporter } from './compliance/reporter';
import { AuditLogger } from './audit/logger';
import { logger } from './utils/logger';
import fs from 'fs/promises';

const program = new Command();

program
  .name('secrets-cli')
  .description('CLI tool for secrets management automation')
  .version('1.2.0');

// list secrets
program
  .command('list')
  .description('List all managed secrets')
  .action(async () => {
    try {
      const engine = new RotationEngine();
      const secrets = await engine.listSecrets();
      
      console.log('\nManaged Secrets:\n');
      console.table(secrets.map(s => ({
        ID: s.id,
        Type: s.type,
        'Last Rotated': s.lastRotated ? s.lastRotated.toISOString() : 'Never',
        'Rotation Days': s.rotationDays,
      })));
      
    } catch (error) {
      console.error('Failed to list secrets:', error);
      process.exit(1);
    }
  });

// rotate secret
program
  .command('rotate')
  .description('Rotate a specific secret')
  .option('--id <secretId>', 'Secret ID to rotate')
  .action(async (options) => {
    if (!options.id) {
      console.error('Error: --id is required');
      process.exit(1);
    }
    
    try {
      const engine = new RotationEngine();
      console.log(`Rotating secret: ${options.id}...`);
      
      const result = await engine.rotateSecret(options.id);
      
      if (result.success) {
        console.log('✓ Secret rotated successfully');
      } else {
        console.error('✗ Rotation failed:', result.error);
        process.exit(1);
      }
      
    } catch (error) {
      console.error('Failed to rotate secret:', error);
      process.exit(1);
    }
  });

// check status
program
  .command('status')
  .description('Check rotation status of all secrets')
  .action(async () => {
    try {
      const engine = new RotationEngine();
      const secrets = await engine.listSecrets();
      
      console.log('\nRotation Status:\n');
      
      secrets.forEach(secret => {
        const daysSince = secret.lastRotated
          ? Math.floor((Date.now() - secret.lastRotated.getTime()) / (1000 * 60 * 60 * 24))
          : null;
        
        const status = daysSince === null
          ? '⚠ Never rotated'
          : daysSince >= secret.rotationDays
          ? '✗ Expired'
          : '✓ Current';
        
        console.log(`${status} ${secret.id} (${daysSince || 'N/A'} days)`);
      });
      
    } catch (error) {
      console.error('Failed to check status:', error);
      process.exit(1);
    }
  });

// generate report
program
  .command('report')
  .description('Generate compliance report')
  .option('--format <format>', 'Report format (json|pdf)', 'json')
  .option('--output <file>', 'Output file path')
  .action(async (options) => {
    try {
      const reporter = new ComplianceReporter();
      
      if (options.format === 'json') {
        const report = await reporter.generateReport();
        
        if (options.output) {
          await fs.writeFile(
            options.output,
            JSON.stringify(report, null, 2)
          );
          console.log(`Report saved to: ${options.output}`);
        } else {
          console.log(JSON.stringify(report, null, 2));
        }
        
      } else if (options.format === 'pdf') {
        const filepath = await reporter.generatePdfReport();
        console.log(`PDF report generated: ${filepath}`);
        
      } else {
        console.error('Invalid format. Use json or pdf');
        process.exit(1);
      }
      
    } catch (error) {
      console.error('Failed to generate report:', error);
      process.exit(1);
    }
  });

// query audit logs
program
  .command('audit')
  .description('Query audit logs')
  .option('--secret <secretId>', 'Filter by secret ID')
  .option('--start <date>', 'Start date (ISO format)')
  .option('--end <date>', 'End date (ISO format)')
  .action(async (options) => {
    try {
      const auditLogger = AuditLogger.getInstance();
      await auditLogger.initialize();
      
      const logs = await auditLogger.query({
        secretId: options.secret,
        startDate: options.start,
        endDate: options.end,
      });
      
      console.log(`\nFound ${logs.length} audit entries:\n`);
      console.table(logs.map(log => ({
        Timestamp: log.timestamp,
        Secret: log.secretId,
        Action: log.action,
        Success: log.success ? '✓' : '✗',
      })));
      
    } catch (error) {
      console.error('Failed to query audit logs:', error);
      process.exit(1);
    }
  });

program.parse();
