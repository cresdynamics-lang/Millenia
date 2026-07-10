export const config = {
  port: parseInt(process.env.PORT ?? '3001', 10),
  databaseUrl: process.env.DATABASE_URL ?? '',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-in-production',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  gracePeriodDays: parseInt(process.env.ISP_GRACE_PERIOD_DAYS ?? '3', 10),
  suspendAfterGraceDays: parseInt(process.env.ISP_SUSPEND_AFTER_GRACE_DAYS ?? '7', 10),
  // OPEN QUESTION: confirm thresholds with Nelson — defaults below
  network: {
    latencyWarningMs: parseInt(process.env.NET_LATENCY_WARNING_MS ?? '200', 10),
    latencyMajorMs: parseInt(process.env.NET_LATENCY_MAJOR_MS ?? '500', 10),
    packetLossWarningPct: parseFloat(process.env.NET_PACKET_LOSS_WARNING ?? '5'),
    packetLossMajorPct: parseFloat(process.env.NET_PACKET_LOSS_MAJOR ?? '15'),
    consecutiveDownForAlert: parseInt(process.env.NET_CONSECUTIVE_DOWN ?? '2', 10),
  },
}
