import type { JobsOptions } from 'bullmq';
import type { QueueName } from './queue.constants';

export const DEFAULT_QUEUE_JOB_OPTIONS: Record<QueueName, JobsOptions> = {
  'adcrex-image-generation': {
    attempts: 3,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: { age: 86400, count: 1000 },
    removeOnFail: { age: 604800, count: 5000 },
  },
  'adcrex-video-generation': {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 86400, count: 1000 },
    removeOnFail: { age: 604800, count: 5000 },
  },
  'adcrex-shotstack-render': {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 86400, count: 1000 },
    removeOnFail: { age: 604800, count: 5000 },
  },
  'adcrex-ugc-generation': {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 86400, count: 1000 },
    removeOnFail: { age: 604800, count: 5000 },
  },
  'adcrex-webhooks': {
    attempts: 5,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { age: 86400, count: 2000 },
    removeOnFail: { age: 604800, count: 5000 },
  },
  'adcrex-notifications': {
    attempts: 4,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { age: 43200, count: 1000 },
    removeOnFail: { age: 259200, count: 2000 },
  },
  'adcrex-billing-sync': {
    attempts: 5,
    backoff: { type: 'exponential', delay: 4000 },
    removeOnComplete: { age: 86400, count: 1000 },
    removeOnFail: { age: 604800, count: 5000 },
  },
  'adcrex-dlq': {
    attempts: 1,
    removeOnComplete: { age: 604800, count: 5000 },
    removeOnFail: { age: 1209600, count: 5000 },
  },
};

export function normalizeBullPrefix(rawPrefix: string | undefined): string {
  const cleaned = (rawPrefix || 'adcrex').replace(/:+$/, '');
  return `${cleaned}:bull`;
}

/**
 * BullMQ rejects custom jobIds containing ":". Replace unsafe characters deterministically.
 */
export function buildBullJobId(queueName: string, idempotencyKey: string): string {
  const safeQueue = queueName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeKey = idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return `${safeQueue}__${safeKey}`;
}

export function shouldRouteToDeadLetter(
  attemptsMade: number,
  maxAttempts: number,
  isUnrecoverable = false,
): boolean {
  if (isUnrecoverable) return true;
  return attemptsMade >= Math.max(1, maxAttempts);
}

export function computeNextRetryDate(
  attemptsMade: number,
  baseDelayMs = 3000,
  nowMs = Date.now(),
): Date {
  const exponent = Math.max(0, attemptsMade - 1);
  const delayMs = Math.min(baseDelayMs * Math.pow(2, exponent), 15 * 60_000);
  return new Date(nowMs + delayMs);
}

const SENSITIVE_KEY_PATTERN = /(secret|token|password|api_?key|authorization|signature)/i;

export function redactSensitivePayload(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitivePayload(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitivePayload(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}
