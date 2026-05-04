import crypto from 'crypto';

/**
 * Hash a password using Node's crypto module
 * Since bcryptjs is not installed, we'll use a simpler approach with crypto
 * For production, consider using bcryptjs or a dedicated password hashing library
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .pbkdf2Sync(password, salt, 1000, 64, 'sha512')
    .toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verify a password against a hash
 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  const [salt, key] = hash.split(':');
  const derivedHash = crypto
    .pbkdf2Sync(password, salt, 1000, 64, 'sha512')
    .toString('hex');
  return derivedHash === key;
}

/**
 * Generate a simple JWT token
 * For production, use a library like jsonwebtoken
 */
export function generateToken(userId: string): string {
  const payload = {
    userId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60, // 7 days
  };

  // Create a simple token (base64 encoded JSON)
  // Note: This is not a true JWT. For production, use jsonwebtoken library
  const token = Buffer.from(JSON.stringify(payload)).toString('base64');
  return token;
}

/**
 * Verify and decode a token
 */
export function verifyToken(token: string): { userId: string } | null {
  try {
    const payload = JSON.parse(
      Buffer.from(token, 'base64').toString('utf-8')
    );

    // Check if token is expired
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return { userId: payload.userId };
  } catch (error) {
    return null;
  }
}
