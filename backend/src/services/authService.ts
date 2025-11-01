import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import database from '../config/database';
import redisClient from '../config/redis';
import { generateToken, generateRefreshToken } from '../middleware/auth';
import { generateCodeVerifier, generateCodeChallenge, generateState } from '../utils/crypto';
import { UnauthorizedError, ValidationError } from '../utils/errors';
import { AppUser, JWTPayload, OAuthState } from '../types';
import logger from '../utils/logger';

const OAUTH_STATE_TTL = 600; // 10 minutes

export class AuthService {
  async register(
    email: string,
    password: string,
    role: string,
    providerOrgId?: string
  ): Promise<{ user: Partial<AppUser>; token: string; refreshToken: string }> {
    const existingUser = await this.findUserByEmail(email);
    if (existingUser) {
      throw new ValidationError('User with this email already exists');
    }

    const passwordHash = await bcrypt.hash(
      password,
      parseInt(process.env.BCRYPT_ROUNDS || '12', 10)
    );

    const userId = uuidv4();
    const query = `
      INSERT INTO app_user (id, email, password_hash, role, provider_org_id)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, email, role, provider_org_id, created_at
    `;

    const result = await database.query(query, [
      userId,
      email,
      passwordHash,
      role,
      providerOrgId || null,
    ]);

    const user = result.rows[0];

    const jwtPayload: JWTPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      providerOrgId: user.provider_org_id,
    };

    const token = generateToken(jwtPayload);
    const refreshToken = generateRefreshToken(jwtPayload);

    logger.info('User registered', { userId: user.id, email: user.email });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        provider_org_id: user.provider_org_id,
        created_at: user.created_at,
      },
      token,
      refreshToken,
    };
  }

  async login(
    email: string,
    password: string
  ): Promise<{ user: Partial<AppUser>; token: string; refreshToken: string }> {
    const user = await this.findUserByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const jwtPayload: JWTPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      providerOrgId: user.provider_org_id,
    };

    const token = generateToken(jwtPayload);
    const refreshToken = generateRefreshToken(jwtPayload);

    logger.info('User logged in', { userId: user.id, email: user.email });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        provider_org_id: user.provider_org_id,
      },
      token,
      refreshToken,
    };
  }

  async initiateOAuthFlow(): Promise<{
    authorizationUrl: string;
    state: string;
  }> {
    const state = generateState();
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);

    const oauthState: OAuthState = {
      state,
      codeVerifier,
      redirectUri: process.env.OAUTH_REDIRECT_URI || 'http://localhost:3000/auth/callback',
      createdAt: new Date(),
    };

    await redisClient.setJson(`oauth:state:${state}`, oauthState, OAUTH_STATE_TTL);

    const authUrl = new URL(
      process.env.OAUTH_AUTHORIZATION_URL || 'https://accounts.google.com/o/oauth2/v2/auth'
    );

    authUrl.searchParams.append('client_id', process.env.OAUTH_CLIENT_ID || '');
    authUrl.searchParams.append('redirect_uri', oauthState.redirectUri);
    authUrl.searchParams.append('response_type', 'code');
    authUrl.searchParams.append('scope', 'openid email profile');
    authUrl.searchParams.append('state', state);
    authUrl.searchParams.append('code_challenge', codeChallenge);
    authUrl.searchParams.append('code_challenge_method', 'S256');

    logger.info('OAuth flow initiated', { state });

    return {
      authorizationUrl: authUrl.toString(),
      state,
    };
  }

  async handleOAuthCallback(
    code: string,
    state: string
  ): Promise<{ user: Partial<AppUser>; token: string; refreshToken: string }> {
    const oauthState = await redisClient.getJson<OAuthState>(`oauth:state:${state}`);

    if (!oauthState) {
      throw new UnauthorizedError('Invalid or expired OAuth state');
    }

    await redisClient.del(`oauth:state:${state}`);

    // Exchange code for tokens (implementation would call OAuth provider's token endpoint)
    // This is a placeholder - actual implementation would use the authorization code
    // and code verifier to get an access token from the OAuth provider
    const userInfo = await this.exchangeCodeForTokens(code, oauthState.codeVerifier);

    let user = await this.findUserByEmail(userInfo.email);

    if (!user) {
      // Auto-create user from OAuth
      const result = await this.register(userInfo.email, generateCodeVerifier(), 'Owner');
      return result;
    }

    const jwtPayload: JWTPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      providerOrgId: user.provider_org_id,
    };

    const token = generateToken(jwtPayload);
    const refreshToken = generateRefreshToken(jwtPayload);

    logger.info('OAuth login successful', { userId: user.id, email: user.email });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        provider_org_id: user.provider_org_id,
      },
      token,
      refreshToken,
    };
  }

  private async exchangeCodeForTokens(
    code: string,
    _codeVerifier: string
  ): Promise<{ email: string; name?: string }> {
    // This is a placeholder for the actual OAuth token exchange
    // In production, this would make an HTTP request to the OAuth provider's token endpoint
    // with the authorization code and code verifier

    // Example implementation would be:
    // const response = await fetch(process.env.OAUTH_TOKEN_URL, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    //   body: new URLSearchParams({
    //     code,
    //     client_id: process.env.OAUTH_CLIENT_ID,
    //     client_secret: process.env.OAUTH_CLIENT_SECRET,
    //     redirect_uri: process.env.OAUTH_REDIRECT_URI,
    //     grant_type: 'authorization_code',
    //     code_verifier: codeVerifier,
    //   }),
    // });

    logger.info('Exchanging OAuth code for tokens', { code: code.substring(0, 10) });

    return {
      email: 'oauth-user@example.com',
      name: 'OAuth User',
    };
  }

  private async findUserByEmail(email: string): Promise<AppUser | null> {
    const query = 'SELECT * FROM app_user WHERE email = $1';
    const result = await database.query(query, [email]);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  async findUserById(userId: string): Promise<AppUser | null> {
    const query = 'SELECT * FROM app_user WHERE id = $1';
    const result = await database.query(query, [userId]);
    return result.rows.length > 0 ? result.rows[0] : null;
  }
}

export default new AuthService();
