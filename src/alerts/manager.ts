import axios from 'axios';
import nodemailer from 'nodemailer';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface Alert {
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  secretId?: string;
  metadata?: any;
}

export class AlertManager {
  private emailTransporter: nodemailer.Transporter | null = null;
  
  constructor() {
    this.initializeEmailTransporter();
  }
  
  private initializeEmailTransporter(): void {
    if (config.alerts.email.smtpUser && config.alerts.email.smtpPassword) {
      this.emailTransporter = nodemailer.createTransport({
        host: config.alerts.email.smtpHost,
        port: config.alerts.email.smtpPort,
        secure: false,
        auth: {
          user: config.alerts.email.smtpUser,
          pass: config.alerts.email.smtpPassword,
        },
      });
    }
  }
  
  async sendAlert(alert: Alert): Promise<void> {
    // send to both slack and email
    await Promise.all([
      this.sendSlackAlert(alert),
      this.sendEmailAlert(alert),
    ]);
  }
  
  async sendSlackAlert(alert: Alert): Promise<void> {
    if (!config.alerts.slack.webhookUrl) {
      logger.debug('Slack webhook not configured, skipping');
      return;
    }
    
    try {
      const color = this.getAlertColor(alert.type);
      
      const payload = {
        channel: config.alerts.slack.channel,
        attachments: [
          {
            color,
            title: `Secret Management Alert - ${alert.type.toUpperCase()}`,
            text: alert.message,
            fields: [
              {
                title: 'Secret ID',
                value: alert.secretId || 'N/A',
                short: true,
              },
              {
                title: 'Timestamp',
                value: new Date().toISOString(),
                short: true,
              },
            ],
            footer: 'Secrets Management Automation',
            ts: Math.floor(Date.now() / 1000),
          },
        ],
      };
      
      await axios.post(config.alerts.slack.webhookUrl, payload);
      logger.debug('Slack alert sent successfully');
      
    } catch (error) {
      logger.error('Failed to send Slack alert', error);
    }
  }
  
  async sendEmailAlert(alert: Alert): Promise<void> {
    if (!this.emailTransporter) {
      logger.debug('Email not configured, skipping');
      return;
    }
    
    try {
      const subject = `[${alert.type.toUpperCase()}] Secret Management Alert`;
      
      const html = `
        <h2>Secret Management Alert</h2>
        <p><strong>Type:</strong> ${alert.type}</p>
        <p><strong>Message:</strong> ${alert.message}</p>
        <p><strong>Secret ID:</strong> ${alert.secretId || 'N/A'}</p>
        <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
        ${alert.metadata ? `<p><strong>Metadata:</strong> ${JSON.stringify(alert.metadata, null, 2)}</p>` : ''}
      `;
      
      await this.emailTransporter.sendMail({
        from: config.alerts.email.smtpUser,
        to: config.alerts.email.alertEmail,
        subject,
        html,
      });
      
      logger.debug('Email alert sent successfully');
      
    } catch (error) {
      logger.error('Failed to send email alert', error);
    }
  }
  
  private getAlertColor(type: string): string {
    switch (type) {
      case 'success':
        return 'good';
      case 'error':
        return 'danger';
      case 'warning':
        return 'warning';
      default:
        return '#439FE0';
    }
  }
}
