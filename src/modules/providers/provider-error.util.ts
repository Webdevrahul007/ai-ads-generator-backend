export class ProviderExecutionError extends Error {
  constructor(
    public readonly providerSlug: string,
    public readonly code: string,
    message: string,
    public readonly options: {
      retryable: boolean;
      shouldTripCircuit: boolean;
      statusCode?: number;
      cause?: unknown;
    },
  ) {
    super(message);
    this.name = 'ProviderExecutionError';
  }
}

export interface ClassifiedProviderError {
  code: string;
  message: string;
  retryable: boolean;
  shouldTripCircuit: boolean;
  statusCode?: number;
}

export function classifyHttpStatus(status: number): {
  code: string;
  retryable: boolean;
  shouldTripCircuit: boolean;
} {
  if (status === 401 || status === 403) {
    return { code: 'PROVIDER_AUTH_ERROR', retryable: false, shouldTripCircuit: true };
  }
  if (status === 429) {
    return { code: 'PROVIDER_RATE_LIMITED', retryable: true, shouldTripCircuit: true };
  }
  if (status === 408 || status === 425) {
    return { code: 'PROVIDER_TIMEOUT', retryable: true, shouldTripCircuit: true };
  }
  if (status >= 500) {
    return { code: 'PROVIDER_UPSTREAM_5XX', retryable: true, shouldTripCircuit: true };
  }
  if (status >= 400) {
    return { code: 'PROVIDER_BAD_REQUEST', retryable: false, shouldTripCircuit: false };
  }
  return { code: 'PROVIDER_UNKNOWN_ERROR', retryable: true, shouldTripCircuit: true };
}

export function classifyProviderError(err: unknown): ClassifiedProviderError {
  if (err instanceof ProviderExecutionError) {
    return {
      code: err.code,
      message: err.message,
      retryable: err.options.retryable,
      shouldTripCircuit: err.options.shouldTripCircuit,
      statusCode: err.options.statusCode,
    };
  }

  if (err instanceof Error) {
    const isAbort =
      err.name === 'AbortError' ||
      err.name === 'TimeoutError' ||
      /timeout|timed out|ECONNRESET|ECONNREFUSED|ENOTFOUND|fetch failed/i.test(err.message);
    return {
      code: isAbort ? 'PROVIDER_NETWORK_OR_TIMEOUT' : 'PROVIDER_EXECUTION_ERROR',
      message: err.message,
      retryable: true,
      shouldTripCircuit: true,
    };
  }

  return {
    code: 'PROVIDER_UNKNOWN_ERROR',
    message: 'Unknown provider error',
    retryable: true,
    shouldTripCircuit: true,
  };
}

export async function parseProviderJsonResponse<T>(
  response: Response,
  providerSlug: string,
): Promise<T> {
  const rawText = await response.text();
  if (!response.ok) {
    const classified = classifyHttpStatus(response.status);
    let upstreamDetail = rawText.slice(0, 300);
    try {
      const parsed = JSON.parse(rawText) as { error?: { message?: string }; message?: string; detail?: string };
      upstreamDetail =
        parsed.error?.message ?? parsed.message ?? parsed.detail ?? upstreamDetail;
    } catch {
      // keep raw snippet
    }
    throw new ProviderExecutionError(
      providerSlug,
      classified.code,
      `${providerSlug} responded HTTP ${response.status}: ${upstreamDetail}`,
      {
        retryable: classified.retryable,
        shouldTripCircuit: classified.shouldTripCircuit,
        statusCode: response.status,
      },
    );
  }

  try {
    return (rawText ? JSON.parse(rawText) : {}) as T;
  } catch (err) {
    throw new ProviderExecutionError(
      providerSlug,
      'PROVIDER_INVALID_JSON',
      `${providerSlug} returned malformed JSON response.`,
      { retryable: true, shouldTripCircuit: true, cause: err },
    );
  }
}
