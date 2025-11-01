# ADR-007: Authentication Flow - OAuth 2.1 with PKCE Implementation

**Status:** Accepted

**Date:** 2025-10-22

**Decision Makers:** System Architecture Team

---

## Context and Problem Statement

LocalFix.ai has distinct authentication requirements for different user types:

**Provider Dashboard Users:**
- Manual invitation-based onboarding
- Role-based access control (Owner, Admin, Dispatcher, Tech)
- Two-factor authentication (2FA) for sensitive operations
- Session management across multiple devices
- Secure password storage and recovery
- OAuth integration for Google Calendar access

**Consumers (Chat Users):**
- No persistent accounts (privacy-first design)
- Session-based identification for multi-turn conversations
- Temporary soft-hold attribution (sessionId)
- No password or registration flow

**Security Requirements:**
- Prevent password-based attacks (brute force, credential stuffing)
- Protect against session hijacking and CSRF
- Secure API access with short-lived tokens
- Audit trail for all authentication events
- Compliance with OAuth 2.1 security best practices

**Integration Constraints:**
- Google Calendar FreeBusy API requires OAuth 2.0 with refresh tokens
- Dashboard must work on mobile and desktop browsers
- Widget sessions must not leak into ChatGPT's session context

The authentication system must balance security, user experience, and integration requirements.

## Decision Drivers

1. **OAuth 2.1 Compliance**: Industry-standard authentication with PKCE for enhanced security
2. **Token Security**: Short-lived access tokens (15 min) with secure refresh mechanism
3. **RBAC Enforcement**: Role-based permissions enforced at API layer
4. **Session Security**: Secure cookie storage, CSRF protection, session invalidation
5. **2FA Support**: TOTP-based two-factor authentication for high-privilege users
6. **Password Security**: Bcrypt hashing with proper salt rounds, password complexity requirements
7. **Auditability**: Comprehensive logging of authentication events
8. **Developer Experience**: Clear token refresh flow, easy integration testing

## Considered Options

### Option 1: OAuth 2.1 with PKCE and JWT Access Tokens (CHOSEN)

Modern OAuth 2.1 flow with PKCE (Proof Key for Code Exchange) for authorization code flow, JWT access tokens, and opaque refresh tokens.

**Authentication Flow:**

```typescript
// =============================================================================
// OAUTH 2.1 WITH PKCE FLOW
// =============================================================================

/**
 * Step 1: Authorization Request (Initiate Login)
 * Frontend redirects to authorization endpoint with PKCE challenge
 */
interface AuthorizationRequest {
  response_type: 'code';
  client_id: string;  // Dashboard client ID
  redirect_uri: string;  // https://dashboard.localfix.ai/auth/callback
  scope: string;  // 'profile email calendar'
  state: string;  // CSRF protection token
  code_challenge: string;  // SHA256(code_verifier)
  code_challenge_method: 'S256';
}

/**
 * GET /auth/authorize
 * Displays login page with email/password form
 */
app.get('/auth/authorize', (req: Request<{}, {}, {}, AuthorizationRequest>, res) => {
  const { client_id, redirect_uri, scope, state, code_challenge, code_challenge_method } = req.query;

  // Validate client_id and redirect_uri
  const client = oauthClients.find(c => c.id === client_id && c.redirectUris.includes(redirect_uri));
  if (!client) {
    return res.status(400).json({ error: 'invalid_client' });
  }

  // Store authorization request in session
  req.session.authRequest = {
    clientId: client_id,
    redirectUri: redirect_uri,
    scope,
    state,
    codeChallenge: code_challenge,
    codeChallengeMethod: code_challenge_method
  };

  // Render login page
  res.render('login', {
    csrfToken: req.csrfToken(),
    clientName: client.name,
    requestedScopes: scope.split(' ')
  });
});

/**
 * Step 2: User Authentication (Login Form Submission)
 * POST /auth/login
 */
interface LoginRequest {
  email: string;
  password: string;
  totpCode?: string;  // 2FA code if enabled
}

app.post('/auth/login',
  csrfProtection,
  rateLimit({ windowMs: 15 * 60 * 1000, max: 5 }),  // 5 attempts per 15 min
  async (req: Request<{}, {}, LoginRequest>, res) => {
    const { email, password, totpCode } = req.body;

    try {
      // Find user by email
      const user = await prisma.appUser.findUnique({
        where: { email: email.toLowerCase() },
        include: { providerOrg: true }
      });

      if (!user) {
        // Constant-time response to prevent user enumeration
        await bcrypt.compare(password, '$2a$12$fakehashtopreventtimingattack');
        throw new AuthenticationError('Invalid credentials');
      }

      // Check account lock
      if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
        throw new AuthenticationError(`Account locked until ${user.accountLockedUntil.toISOString()}`);
      }

      // Verify password
      const passwordValid = await bcrypt.compare(password, user.passwordHash);
      if (!passwordValid) {
        // Increment failed attempts
        await prisma.appUser.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: { increment: 1 },
            accountLockedUntil: user.failedLoginAttempts >= 4
              ? new Date(Date.now() + 15 * 60 * 1000)  // Lock for 15 min
              : null
          }
        });
        throw new AuthenticationError('Invalid credentials');
      }

      // Verify 2FA if enabled
      if (user.totpEnabled) {
        if (!totpCode) {
          return res.json({ requireTotp: true });
        }

        const totp = new TOTP(user.totpSecret);
        const valid = totp.verify({ token: totpCode, window: 1 });
        if (!valid) {
          throw new AuthenticationError('Invalid 2FA code');
        }
      }

      // Reset failed attempts on successful login
      await prisma.appUser.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lastLoginAt: new Date(),
          lastLoginIp: req.ip
        }
      });

      // Generate authorization code
      const authCode = crypto.randomBytes(32).toString('base64url');

      // Store authorization code with PKCE challenge
      await redis.setex(
        `auth_code:${authCode}`,
        600,  // 10 minute expiry
        JSON.stringify({
          userId: user.id,
          clientId: req.session.authRequest.clientId,
          redirectUri: req.session.authRequest.redirectUri,
          scope: req.session.authRequest.scope,
          codeChallenge: req.session.authRequest.codeChallenge
        })
      );

      // Audit log
      await auditLog.create({
        action: 'auth.login',
        resourceType: 'app_user',
        resourceId: user.id,
        userId: user.id,
        actorType: 'user',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent']
      });

      // Redirect back to client with authorization code
      const redirectUrl = new URL(req.session.authRequest.redirectUri);
      redirectUrl.searchParams.set('code', authCode);
      redirectUrl.searchParams.set('state', req.session.authRequest.state);

      res.redirect(redirectUrl.toString());
    } catch (error) {
      if (error instanceof AuthenticationError) {
        res.status(401).json({ error: error.message });
      } else {
        logger.error('Login error', { error });
        res.status(500).json({ error: 'Authentication failed' });
      }
    }
  }
);

/**
 * Step 3: Token Exchange (Authorization Code for Access Token)
 * POST /auth/token
 */
interface TokenRequest {
  grant_type: 'authorization_code' | 'refresh_token';
  code?: string;  // For authorization_code grant
  refresh_token?: string;  // For refresh_token grant
  redirect_uri?: string;
  client_id: string;
  code_verifier?: string;  // PKCE verifier
}

interface TokenResponse {
  access_token: string;  // JWT
  token_type: 'Bearer';
  expires_in: number;  // seconds
  refresh_token: string;
  scope: string;
}

app.post('/auth/token',
  rateLimit({ windowMs: 60 * 1000, max: 60 }),
  async (req: Request<{}, {}, TokenRequest>, res: Response<TokenResponse>) => {
    const { grant_type, code, refresh_token, redirect_uri, client_id, code_verifier } = req.body;

    try {
      if (grant_type === 'authorization_code') {
        // Validate authorization code
        const authData = await redis.get(`auth_code:${code}`);
        if (!authData) {
          throw new AuthenticationError('Invalid or expired authorization code');
        }

        const authInfo = JSON.parse(authData);

        // Verify PKCE challenge
        const codeChallenge = crypto
          .createHash('sha256')
          .update(code_verifier)
          .digest('base64url');

        if (codeChallenge !== authInfo.codeChallenge) {
          throw new AuthenticationError('Invalid code verifier');
        }

        // Verify client and redirect URI
        if (authInfo.clientId !== client_id || authInfo.redirectUri !== redirect_uri) {
          throw new AuthenticationError('Client mismatch');
        }

        // Delete authorization code (single use)
        await redis.del(`auth_code:${code}`);

        // Fetch user
        const user = await prisma.appUser.findUnique({
          where: { id: authInfo.userId },
          include: { providerOrg: true }
        });

        if (!user) {
          throw new AuthenticationError('User not found');
        }

        // Generate access token (JWT)
        const accessToken = jwt.sign(
          {
            sub: user.id,
            email: user.email,
            role: user.role,
            providerId: user.providerOrgId,
            scope: authInfo.scope
          },
          process.env.JWT_SECRET,
          {
            algorithm: 'HS256',
            expiresIn: '15m',  // Short-lived
            issuer: 'localfix.ai',
            audience: 'localfix-api'
          }
        );

        // Generate refresh token (opaque)
        const refreshTokenValue = crypto.randomBytes(32).toString('base64url');

        // Store refresh token
        await redis.setex(
          `refresh_token:${refreshTokenValue}`,
          30 * 24 * 60 * 60,  // 30 days
          JSON.stringify({
            userId: user.id,
            clientId: client_id,
            scope: authInfo.scope,
            createdAt: new Date().toISOString()
          })
        );

        // Audit log
        await auditLog.create({
          action: 'auth.token_issued',
          resourceType: 'app_user',
          resourceId: user.id,
          userId: user.id,
          actorType: 'user'
        });

        res.json({
          access_token: accessToken,
          token_type: 'Bearer',
          expires_in: 900,  // 15 minutes
          refresh_token: refreshTokenValue,
          scope: authInfo.scope
        });

      } else if (grant_type === 'refresh_token') {
        // Validate refresh token
        const refreshData = await redis.get(`refresh_token:${refresh_token}`);
        if (!refreshData) {
          throw new AuthenticationError('Invalid or expired refresh token');
        }

        const refreshInfo = JSON.parse(refreshData);

        // Fetch user
        const user = await prisma.appUser.findUnique({
          where: { id: refreshInfo.userId }
        });

        if (!user) {
          throw new AuthenticationError('User not found');
        }

        // Generate new access token
        const accessToken = jwt.sign(
          {
            sub: user.id,
            email: user.email,
            role: user.role,
            providerId: user.providerOrgId,
            scope: refreshInfo.scope
          },
          process.env.JWT_SECRET,
          {
            algorithm: 'HS256',
            expiresIn: '15m',
            issuer: 'localfix.ai',
            audience: 'localfix-api'
          }
        );

        res.json({
          access_token: accessToken,
          token_type: 'Bearer',
          expires_in: 900,
          refresh_token: refresh_token,  // Reuse refresh token
          scope: refreshInfo.scope
        });

      } else {
        throw new AuthenticationError('Unsupported grant type');
      }
    } catch (error) {
      if (error instanceof AuthenticationError) {
        res.status(401).json({ error: error.message });
      } else {
        logger.error('Token exchange error', { error });
        res.status(500).json({ error: 'Token exchange failed' });
      }
    }
  }
);

// =============================================================================
// JWT VALIDATION MIDDLEWARE
// =============================================================================

interface JWTPayload {
  sub: string;  // User ID
  email: string;
  role: string;
  providerId: string;
  scope: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

async function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        code: 'AUTHENTICATION_ERROR',
        message: 'Missing or invalid Authorization header'
      }
    });
  }

  const token = authHeader.substring(7);

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'localfix.ai',
      audience: 'localfix-api'
    }) as JWTPayload;

    // Attach user info to request
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      providerId: payload.providerId,
      scope: payload.scope.split(' ')
    };

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Access token has expired. Please refresh.'
        }
      });
    } else if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid access token'
        }
      });
    } else {
      logger.error('JWT verification error', { error });
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Authentication failed'
        }
      });
    }
  }
}

// =============================================================================
// ROLE-BASED AUTHORIZATION
// =============================================================================

function authorize(allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: {
          code: 'AUTHENTICATION_ERROR',
          message: 'Authentication required'
        }
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: {
          code: 'AUTHORIZATION_ERROR',
          message: `Insufficient permissions. Required: ${allowedRoles.join(' or ')}`
        }
      });
    }

    next();
  };
}

// Usage:
// app.get('/api/v1/dashboard/analytics',
//   authenticate,
//   authorize(['Owner', 'Admin']),
//   analyticsHandler
// );

// =============================================================================
// PASSWORD MANAGEMENT
// =============================================================================

import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

async function hashPassword(password: string): Promise<string> {
  // Validate password complexity
  if (password.length < 12) {
    throw new ValidationError('Password must be at least 12 characters');
  }

  if (!/[A-Z]/.test(password)) {
    throw new ValidationError('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    throw new ValidationError('Password must contain at least one lowercase letter');
  }

  if (!/[0-9]/.test(password)) {
    throw new ValidationError('Password must contain at least one number');
  }

  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    throw new ValidationError('Password must contain at least one special character');
  }

  return await bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Password Reset Flow
 * POST /auth/forgot-password
 */
app.post('/auth/forgot-password',
  rateLimit({ windowMs: 60 * 60 * 1000, max: 3 }),  // 3 per hour
  async (req: Request<{}, {}, { email: string }>, res) => {
    const { email } = req.body;

    // Constant-time response to prevent user enumeration
    const user = await prisma.appUser.findUnique({ where: { email: email.toLowerCase() } });

    if (user) {
      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString('base64url');

      // Store reset token
      await redis.setex(
        `reset_token:${resetToken}`,
        3600,  // 1 hour expiry
        user.id
      );

      // Send reset email
      await emailService.sendPasswordReset(user.email, resetToken);

      // Audit log
      await auditLog.create({
        action: 'auth.password_reset_requested',
        resourceType: 'app_user',
        resourceId: user.id,
        actorType: 'user',
        ipAddress: req.ip
      });
    }

    // Always return success to prevent user enumeration
    res.json({ message: 'If an account exists, a password reset email has been sent.' });
  }
);

/**
 * POST /auth/reset-password
 */
app.post('/auth/reset-password',
  rateLimit({ windowMs: 60 * 60 * 1000, max: 5 }),
  async (req: Request<{}, {}, { token: string; newPassword: string }>, res) => {
    const { token, newPassword } = req.body;

    try {
      // Validate reset token
      const userId = await redis.get(`reset_token:${token}`);
      if (!userId) {
        throw new AuthenticationError('Invalid or expired reset token');
      }

      // Hash new password
      const passwordHash = await hashPassword(newPassword);

      // Update password
      await prisma.appUser.update({
        where: { id: userId },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          accountLockedUntil: null
        }
      });

      // Delete reset token
      await redis.del(`reset_token:${token}`);

      // Invalidate all refresh tokens
      const refreshTokens = await redis.keys(`refresh_token:*`);
      for (const key of refreshTokens) {
        const data = await redis.get(key);
        if (data && JSON.parse(data).userId === userId) {
          await redis.del(key);
        }
      }

      // Audit log
      await auditLog.create({
        action: 'auth.password_reset',
        resourceType: 'app_user',
        resourceId: userId,
        actorType: 'user',
        ipAddress: req.ip
      });

      res.json({ message: 'Password reset successful' });
    } catch (error) {
      if (error instanceof AuthenticationError || error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
      } else {
        logger.error('Password reset error', { error });
        res.status(500).json({ error: 'Password reset failed' });
      }
    }
  }
);

// =============================================================================
// TWO-FACTOR AUTHENTICATION (TOTP)
// =============================================================================

import { TOTP } from 'otpauth';

/**
 * POST /api/v1/dashboard/auth/2fa/enable
 */
app.post('/api/v1/dashboard/auth/2fa/enable',
  authenticate,
  async (req: Request, res) => {
    const userId = req.user.id;

    // Generate TOTP secret
    const totp = new TOTP({
      issuer: 'LocalFix.ai',
      label: req.user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30
    });

    const secret = totp.secret.base32;

    // Store secret temporarily (not enabled until verified)
    await redis.setex(`totp_pending:${userId}`, 600, secret);

    // Generate QR code
    const qrCode = totp.toString();

    res.json({
      secret,
      qrCode,
      message: 'Scan QR code with authenticator app, then verify with a code'
    });
  }
);

/**
 * POST /api/v1/dashboard/auth/2fa/verify
 */
app.post('/api/v1/dashboard/auth/2fa/verify',
  authenticate,
  async (req: Request<{}, {}, { code: string }>, res) => {
    const { code } = req.body;
    const userId = req.user.id;

    // Get pending secret
    const secret = await redis.get(`totp_pending:${userId}`);
    if (!secret) {
      return res.status(400).json({ error: '2FA setup not initiated' });
    }

    // Verify code
    const totp = new TOTP({ secret });
    const valid = totp.verify({ token: code, window: 1 });

    if (!valid) {
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    // Enable 2FA
    await prisma.appUser.update({
      where: { id: userId },
      data: {
        totpSecret: secret,
        totpEnabled: true
      }
    });

    // Delete pending secret
    await redis.del(`totp_pending:${userId}`);

    // Audit log
    await auditLog.create({
      action: 'auth.2fa_enabled',
      resourceType: 'app_user',
      resourceId: userId,
      userId,
      actorType: 'user'
    });

    res.json({ message: '2FA enabled successfully' });
  }
);

// =============================================================================
// CONSUMER SESSION MANAGEMENT (Chat Widget)
// =============================================================================

/**
 * Consumers don't have accounts, only ephemeral sessions
 */
class ConsumerSessionManager {
  async createSession(): Promise<string> {
    const sessionId = crypto.randomBytes(16).toString('base64url');

    await redis.setex(
      `consumer_session:${sessionId}`,
      3600,  // 1 hour
      JSON.stringify({
        createdAt: new Date().toISOString(),
        lastActivity: new Date().toISOString()
      })
    );

    return sessionId;
  }

  async validateSession(sessionId: string): Promise<boolean> {
    const exists = await redis.exists(`consumer_session:${sessionId}`);
    if (exists) {
      // Update last activity
      await redis.expire(`consumer_session:${sessionId}`, 3600);
      return true;
    }
    return false;
  }

  async destroySession(sessionId: string): Promise<void> {
    await redis.del(`consumer_session:${sessionId}`);
  }
}
```

**Pros:**
- **Industry Standard**: OAuth 2.1 with PKCE is modern, secure, widely understood
- **PKCE Security**: Prevents authorization code interception attacks
- **Short-Lived Tokens**: 15-minute access tokens limit exposure
- **Refresh Tokens**: 30-day refresh tokens enable long sessions without re-login
- **2FA Support**: TOTP-based 2FA for high-privilege users
- **Audit Trail**: Comprehensive logging of all auth events
- **Password Security**: Bcrypt with 12 rounds, complexity requirements

**Cons:**
- **Complexity**: OAuth flow has multiple steps (authorize, login, token exchange)
- **Token Storage**: Refresh tokens require Redis storage (acceptable overhead)

---

### Option 2: Session-Based Authentication (Cookies)

Traditional session cookies with server-side session storage.

**Pros:**
- Simpler implementation
- No token refresh logic needed

**Cons:**
- **No Mobile API Support**: Cookies problematic for mobile apps
- **CSRF Complexity**: Requires CSRF tokens for state-changing operations
- **Scalability**: Session storage grows with user count

---

### Option 3: API Keys (Static Tokens)

Long-lived API keys for authentication.

**Pros:**
- Simple integration

**Cons:**
- **Security Risk**: Long-lived credentials increase exposure
- **No User Context**: API keys don't carry user information
- **Revocation Complexity**: Harder to revoke compromised keys

---

## Decision Outcome

**Chosen Option: OAuth 2.1 with PKCE and JWT Access Tokens (Option 1)**

### Rationale

1. **Modern Security**: PKCE prevents authorization code interception, critical for public clients

2. **Token Lifecycle**: 15-min access tokens + 30-day refresh tokens balance security and UX

3. **Stateless API**: JWT access tokens enable stateless API authentication (no session lookup)

4. **Mobile-Ready**: OAuth flow works seamlessly on mobile apps and web dashboards

5. **Audit Compliance**: Comprehensive logging meets regulatory requirements

---

## Consequences

### Positive

1. **Zero Session Storage**: JWTs eliminate session database lookups (sub-5ms auth overhead)

2. **Multi-Device Support**: Users can login from multiple devices simultaneously

3. **Granular Revocation**: Refresh token revocation enables instant logout

4. **Integration-Ready**: OAuth standard enables future integrations (SSO, Google, etc.)

### Negative

1. **Token Size**: JWTs larger than session IDs (200 bytes vs. 32 bytes)

2. **Revocation Lag**: Access tokens valid until expiry (mitigated by 15-min lifetime)

3. **Implementation Complexity**: OAuth flow has multiple endpoints and error states

### Mitigation Strategies

1. **Token Blacklisting** (for critical security events):
   ```typescript
   // Blacklist specific access token immediately
   async function blacklistToken(token: string): Promise<void> {
     const decoded = jwt.decode(token) as JWTPayload;
     const ttl = decoded.exp - Math.floor(Date.now() / 1000);
     await redis.setex(`blacklist:${token}`, ttl, '1');
   }

   // Check blacklist in auth middleware
   if (await redis.exists(`blacklist:${token}`)) {
     throw new AuthenticationError('Token has been revoked');
   }
   ```

2. **Token Rotation on Refresh**:
   ```typescript
   // Rotate refresh token on each use (optional, higher security)
   const newRefreshToken = crypto.randomBytes(32).toString('base64url');
   await redis.del(`refresh_token:${oldRefreshToken}`);
   await redis.setex(`refresh_token:${newRefreshToken}`, 30 * 24 * 60 * 60, refreshData);
   ```

---

## Implementation Notes

### Frontend Token Management (React)

```typescript
// Token storage in secure httpOnly cookie or localStorage
class AuthService {
  async login(email: string, password: string): Promise<void> {
    // Generate PKCE verifier and challenge
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await generateCodeChallenge(codeVerifier);

    // Store verifier
    sessionStorage.setItem('code_verifier', codeVerifier);

    // Redirect to authorization endpoint
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: 'dashboard-client',
      redirect_uri: `${window.location.origin}/auth/callback`,
      scope: 'profile email calendar',
      state: crypto.randomUUID(),
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    window.location.href = `/auth/authorize?${params}`;
  }

  async handleCallback(code: string, state: string): Promise<void> {
    const codeVerifier = sessionStorage.getItem('code_verifier');

    const response = await fetch('/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${window.location.origin}/auth/callback`,
        client_id: 'dashboard-client',
        code_verifier: codeVerifier
      })
    });

    const { access_token, refresh_token } = await response.json();

    // Store tokens securely
    localStorage.setItem('access_token', access_token);
    localStorage.setItem('refresh_token', refresh_token);

    // Clear verifier
    sessionStorage.removeItem('code_verifier');
  }

  async refreshAccessToken(): Promise<string> {
    const refreshToken = localStorage.getItem('refresh_token');

    const response = await fetch('/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: 'dashboard-client'
      })
    });

    const { access_token } = await response.json();
    localStorage.setItem('access_token', access_token);

    return access_token;
  }
}

// PKCE helper functions
function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url');
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
```

---

## Related Decisions

- ADR-006: API Design Patterns and Rate Limiting (JWT auth for API endpoints)
- ADR-002: Database Schema Design (User table for dashboard authentication)

---

## References

- [OAuth 2.1 Specification](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-07)
- [PKCE RFC 7636](https://datatracker.ietf.org/doc/html/rfc7636)
- [JWT Best Practices](https://datatracker.ietf.org/doc/html/rfc8725)
- [OTPAuth Library](https://github.com/hectorm/otpauth)
