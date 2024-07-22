import { Router } from 'express';
import { RotationEngine } from './rotation/engine';
import { AuditLogger } from './audit/logger';
import { ComplianceReporter } from './compliance/reporter';
import { logger } from './utils/logger';

export function createApiRoutes(): Router {
  const router = Router();
  const rotationEngine = new RotationEngine();
  const auditLogger = AuditLogger.getInstance();
  const complianceReporter = new ComplianceReporter();

  // list all managed secrets
  router.get('/secrets', async (req, res) => {
    try {
      const secrets = await rotationEngine.listSecrets();
      res.json({ success: true, data: secrets });
    } catch (error) {
      logger.error('Failed to list secrets', error);
      res.status(500).json({ success: false, error: 'Failed to list secrets' });
    }
  });

  // force rotation of specific secret
  router.post('/secrets/:id/rotate', async (req, res) => {
    try {
      const { id } = req.params;
      const result = await rotationEngine.rotateSecret(id);
      
      res.json({ 
        success: true, 
        data: result,
        message: `Secret ${id} rotated successfully` 
      });
    } catch (error) {
      logger.error(`Failed to rotate secret ${req.params.id}`, error);
      res.status(500).json({ 
        success: false, 
        error: 'Rotation failed' 
      });
    }
  });

  // query audit logs
  router.get('/audit', async (req, res) => {
    try {
      const { startDate, endDate, secretId } = req.query;
      
      const logs = await auditLogger.query({
        startDate: startDate as string,
        endDate: endDate as string,
        secretId: secretId as string,
      });
      
      res.json({ success: true, data: logs });
    } catch (error) {
      logger.error('Failed to query audit logs', error);
      res.status(500).json({ success: false, error: 'Query failed' });
    }
  });

  // generate compliance report
  router.get('/compliance/report', async (req, res) => {
    try {
      const format = (req.query.format as string) || 'json';
      
      if (format === 'json') {
        const report = await complianceReporter.generateReport();
        res.json({ success: true, data: report });
      } else if (format === 'pdf') {
        const pdfPath = await complianceReporter.generatePdfReport();
        res.download(pdfPath);
      } else {
        res.status(400).json({ success: false, error: 'Invalid format' });
      }
    } catch (error) {
      logger.error('Failed to generate compliance report', error);
      res.status(500).json({ success: false, error: 'Report generation failed' });
    }
  });

  return router;
}
