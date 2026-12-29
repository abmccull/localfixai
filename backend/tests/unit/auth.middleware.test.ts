import { generateToken, verifyToken, assertAccountAccess } from '../../src/middleware/auth';
import { UserRole } from '../../src/types';
import { ForbiddenError, UnauthorizedError } from '../../src/utils/errors';

describe('auth middleware helpers', () => {
  const payload = {
    userId: 'user-1',
    email: 'owner@example.com',
    role: UserRole.OWNER,
    providerOrgId: 'org-1',
  };

  it('round-trips a signed access token', () => {
    const token = generateToken(payload);
    expect(verifyToken(token)).toMatchObject(payload);
  });

  it('allows a provider to access their own account', () => {
    expect(() => assertAccountAccess(payload, 'org-1')).not.toThrow();
  });

  it('blocks a provider from accessing another account', () => {
    expect(() => assertAccountAccess(payload, 'org-2')).toThrow(ForbiddenError);
  });

  it('blocks users without a provider org', () => {
    expect(() =>
      assertAccountAccess({ ...payload, providerOrgId: undefined }, 'org-1')
    ).toThrow(ForbiddenError);
  });

  it('allows admins to access any account', () => {
    expect(() =>
      assertAccountAccess({ ...payload, role: UserRole.ADMIN, providerOrgId: undefined }, 'org-9')
    ).not.toThrow();
  });

  it('rejects a missing user', () => {
    expect(() => assertAccountAccess(undefined, 'org-1')).toThrow(UnauthorizedError);
  });
});
