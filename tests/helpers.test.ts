import { generateRandomPassword, isExpired, retryWithBackoff } from '../src/utils/helpers';

describe('Utility Helpers', () => {
  describe('generateRandomPassword', () => {
    it('should generate password of correct length', () => {
      const password = generateRandomPassword(16);
      expect(password.length).toBe(16);
    });
    
    it('should generate different passwords', () => {
      const pwd1 = generateRandomPassword();
      const pwd2 = generateRandomPassword();
      expect(pwd1).not.toBe(pwd2);
    });
  });
  
  describe('isExpired', () => {
    it('should return true for expired dates', () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 100);
      
      expect(isExpired(oldDate, 90)).toBe(true);
    });
    
    it('should return false for recent dates', () => {
      const recentDate = new Date();
      recentDate.setDate(recentDate.getDate() - 10);
      
      expect(isExpired(recentDate, 90)).toBe(false);
    });
  });
  
  describe('retryWithBackoff', () => {
    it('should succeed on first try', async () => {
      const fn = jest.fn().mockResolvedValue('success');
      const result = await retryWithBackoff(fn, 3);
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });
    
    it('should retry on failure', async () => {
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('fail'))
        .mockResolvedValue('success');
      
      const result = await retryWithBackoff(fn, 3, 10);
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });
    
    // TODO: add test for max retries exceeded
  });
});
