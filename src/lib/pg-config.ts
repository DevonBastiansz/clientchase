import type { ClientConfig, PoolConfig } from "pg";

export function postgresConfig(connectionString: string): PoolConfig & ClientConfig {
  const needsSsl =
    /sslmode=(require|verify-ca|verify-full)/i.test(connectionString) || /neon\.tech/i.test(connectionString);
  return {
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: true } : undefined,
  };
}
