import { generateCodeVerifier, generateCodeChallenge, generateState } from '../../src/utils/crypto';
import { generateToken, verifyToken } from '../../src/middleware/auth';
import { JWTPayload, UserRole } from '../../src/types';

describe('Authentication Utils', () => {
  describe('PKCE Flow', () => {
    it('should generate code verifier', () => {
      const verifier = generateCodeVerifier();
      expect(verifier).toBeDefined();
      expect(typeof verifier).toBe('string');
      expect(verifier.length).toBeGreaterThan(0);
    });

    it('should generate code challenge from verifier', () => {
      const verifier = generateCodeVerifier();
      const challenge = generateCodeChallenge(verifier);
      expect(challenge).toBeDefined();
      expect(typeof challenge).toBe('string');
      expect(challenge).not.toBe(verifier);
    });

    it('should generate unique state values', () => {
      const state1 = generateState();
      const state2 = generateState();
      expect(state1).not.toBe(state2);
    });

    it('should generate same challenge for same verifier', () => {
      const verifier = 'test-verifier-123';
      const challenge1 = generateCodeChallenge(verifier);
      const challenge2 = generateCodeChallenge(verifier);
      expect(challenge1).toBe(challenge2);
    });
  });

  describe('JWT Operations', () => {
    const testPayload: JWTPayload = {
      userId: '123e4567-e89b-12d3-a456-426614174000',
      email: 'test@example.com',
      role: UserRole.ADMIN,
    };

    it('should generate valid JWT token', () => {
      const token = generateToken(testPayload);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });

    it('should verify and decode valid token', () => {
      const token = generateToken(testPayload);
      const decoded = verifyToken(token);
      expect(decoded.userId).toBe(testPayload.userId);
      expect(decoded.email).toBe(testPayload.email);
      expect(decoded.role).toBe(testPayload.role);
    });

    it('should reject invalid token', () => {
      const invalidToken = 'invalid.token.here';
      expect(() => verifyToken(invalidToken)).toThrow();
    });

    it('should reject tampered token', () => {
      const token = generateToken(testPayload);
      const parts = token.split('.');
      const tamperedToken = `${parts[0]}.${parts[1]}.tampered`;
      expect(() => verifyToken(tamperedToken)).toThrow();
    });
  });
});

describe('Password Hashing', () => {
  it('should hash passwords securely', async () => {
    const bcrypt = require('bcryptjs');
    const password = 'TestPassword123!';
    const hash = await bcrypt.hash(password, 12);

    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(password.length);
  });

  it('should verify correct password', async () => {
    const bcrypt = require('bcryptjs');
    const password = 'TestPassword123!';
    const hash = await bcrypt.hash(password, 12);
    const isValid = await bcrypt.compare(password, hash);

    expect(isValid).toBe(true);
  });

  it('should reject incorrect password', async () => {
    const bcrypt = require('bcryptjs');
    const password = 'TestPassword123!';
    const wrongPassword = 'WrongPassword456!';
    const hash = await bcrypt.hash(password, 12);
    const isValid = await bcrypt.compare(wrongPassword, hash);

    expect(isValid).toBe(false);
  });
});
