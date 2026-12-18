import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { RequestContext } from '../context/request-context';
import type { AppConfig } from '../../config/configuration';
import { REQUEST_ID_HEADER, resolveRequestId } from '../middleware/request-id.middleware';
import { LOG_REDACT_PATHS, redactUrlQuery } from '../security/log-redaction.util';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const app = configService.getOrThrow<AppConfig>('app');
        const isDev = app.nodeEnv === 'development';

        return {
          pinoHttp: {
            level: app.logLevel,
            genReqId: (req: IncomingMessage) =>
              resolveRequestId(req.headers[REQUEST_ID_HEADER] as string | string[] | undefined),
            customProps: (req: IncomingMessage) => {
              const ctx = RequestContext.get();
              return {
                requestId: (req as IncomingMessage & { id?: string }).id ?? ctx?.requestId,
                userId: ctx?.userId,
                organizationId: ctx?.organizationId,
              };
            },
            serializers: {
              req: (req: IncomingMessage & { id?: unknown }) => ({
                id: req.id,
                method: req.method,
                url: typeof req.url === 'string' ? redactUrlQuery(req.url) : req.url,
                headers: req.headers,
                remoteAddress: req.socket?.remoteAddress,
                remotePort: req.socket?.remotePort,
              }),
            },
            redact: {
              paths: [...LOG_REDACT_PATHS],
              censor: '[REDACTED]',
            },
            customLogLevel: (_req: IncomingMessage, res: ServerResponse, err?: Error) => {
              if (res.statusCode >= 500 || err) return 'error';
              if (res.statusCode >= 400) return 'warn';
              return 'info';
            },
            transport: isDev
              ? {
                  target: 'pino-pretty',
                  options: {
                    colorize: true,
                    singleLine: true,
                    translateTime: 'SYS:standard',
                  },
                }
              : undefined,
          },
        };
      },
    }),
  ],
  exports: [LoggerModule],
})
export class AppLoggerModule {}
