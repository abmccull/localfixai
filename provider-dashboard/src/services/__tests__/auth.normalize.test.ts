import { authService } from '../auth.service';

describe('authService stored user', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('reads a stored user from localStorage', () => {
    localStorage.setItem(
      'user',
      JSON.stringify({
        id: '1',
        email: 'owner@example.com',
        role: 'Owner',
        provider_org_id: 'org-1',
      })
    );

    expect(authService.getStoredUser()?.provider_org_id).toBe('org-1');
    expect(authService.isAuthenticated()).toBe(false);
  });
});
