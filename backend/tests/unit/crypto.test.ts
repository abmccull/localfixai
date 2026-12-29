import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateSalt,
  hashPassword,
  verifyPassword,
} from '../../src/utils/crypto';

describe('crypto helpers', () => {
  it('creates a PKCE challenge that is stable for the same verifier', () => {
    const verifier = generateCodeVerifier();
    expect(generateCodeChallenge(verifier)).toBe(generateCodeChallenge(verifier));
  });

  it('hashes and verifies passwords with a salt', () => {
    const salt = generateSalt();
    const hash = hashPassword('CorrectHorseBattery1!', salt);
    expect(verifyPassword('CorrectHorseBattery1!', hash, salt)).toBe(true);
    expect(verifyPassword('wrong-password', hash, salt)).toBe(false);
  });
});
