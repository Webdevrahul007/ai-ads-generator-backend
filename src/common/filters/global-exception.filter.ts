import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { RequestContext } from '../context/request-context';
import type { RequestWithId } from '../middleware/request-id.middleware';
import { redactTextSecrets, redactUrlQuery } from '../security/log-redaction.util';

export interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  code?: string;
  requestId: string;
  timestamp: string;
  path: string;
}

function sanitizeMessageValue(message: string | string[]): string | string[] {
  if (Array.isArray(message)) {
    return message.map((item) => redactTextSecrets(String(item)));
  }
  return redactTextSecrets(message);
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(GlobalExceptionFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const requestId = request.id ?? RequestContext.getRequestId() ?? 'unknown';
    const sanitizedPath = redactUrlQuery(request.url ?? '/');
    const isHttp = exception instanceof HttpException;
    const statusCode = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';
    let code: string | undefined;

    if (isHttp) {
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'string') {
        message = sanitizeMessageValue(exceptionResponse);
        error = exception.name;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const resObj = exceptionResponse as Record<string, unknown>;
        const rawMsg = (resObj.message as string | string[]) ?? exception.message;
        message = sanitizeMessageValue(rawMsg);
        error = (resObj.error as string) ?? exception.name;
        code = typeof resObj.code === 'string' ? resObj.code : undefined;
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        {
          err: {
            name: exception.name,
            message: redactTextSecrets(exception.message),
            stack: process.env.NODE_ENV === 'production' ? undefined : exception.stack,
          },
          requestId,
          path: sanitizedPath,
          method: request.method,
        },
        'Unhandled exception',
      );
    } else {
      this.logger.error(
        { requestId, path: sanitizedPath, method: request.method },
        'Unknown non-Error exception',
      );
    }

    if (statusCode >= 400 && statusCode < 500) {
      this.logger.warn(
        { requestId, statusCode, path: sanitizedPath, method: request.method, message },
        'Client request error',
      );
    }

    const body: ErrorResponseBody = {
      statusCode,
      error,
      message,
      ...(code ? { code } : {}),
      requestId,
      timestamp: new Date().toISOString(),
      path: sanitizedPath,
    };

    response.status(statusCode).json(body);
  }
}
