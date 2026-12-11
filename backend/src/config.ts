import 'dotenv/config';

/** Reads a required environment variable, failing fast at startup if it is missing. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN ?? '1d') as `${number}d`,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  /**
   * Number of proxies in front of the API (1 behind nginx). Needed so req.ip is
   * the real client, taken from the X-Forwarded-For entry our own proxy added.
   * Off by default: without a proxy, trusting that header would let clients
   * pick their own IP and dodge rate limits.
   */
  trustProxy: (process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : false) as number | false,
};
