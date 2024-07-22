// Types for secret rotation

export type SecretType = 'database' | 'api-key' | 'oauth-token' | 'ssh-key' | 'certificate';

export interface RotationPolicy {
  id: string;
  secretId: string;
  rotationDays: number;
  strategy: 'time-based' | 'event-based' | 'immediate';
  enabled: boolean;
  notifyBefore?: number; // days before rotation to send notification
}

export interface SecretMetadata {
  createdAt: Date;
  createdBy: string;
  lastModified: Date;
  tags?: Record<string, string>;
  description?: string;
}
