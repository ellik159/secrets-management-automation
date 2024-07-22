// utility functions - some from stackoverflow, some written from scratch

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// TODO: maybe use crypto.randomBytes for better randomness?
export function generateRandomPassword(length: number = 32): string {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * charset.length);
    password += charset[randomIndex];
  }
  
  return password;
}

// check if secret needs rotation
export function isExpired(lastRotationDate: Date, rotationDays: number): boolean {
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - lastRotationDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays >= rotationDays;
}

export function formatDate(date: Date): string {
  return date.toISOString();
}

// old version, keeping for reference
// export function oldFormatDate(date: Date): string {
//   return date.toLocaleString();
// }

// retry logic with exponential backoff - based on AWS SDK pattern
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      if (i < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, i);
        await sleep(delay);
      }
    }
  }
  
  throw lastError!;
}

// unused function from earlier version
// export function calculateNextRotation(lastRotated: Date, rotationDays: number): Date {
//   const next = new Date(lastRotated);
//   next.setDate(next.getDate() + rotationDays);
//   return next;
// }
