import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4, validate as isUuid } from 'uuid';
import { RequestContext } from '../context/request-context';

export const REQUEST_ID_HEADER = 'x-request-id';

export interface RequestWithId extends Request {
  id: string;
}

export function resolveRequestId(incomingHeader: string | string[] | undefined): string {
  const candidate = Array.isArray(incomingHeader) ? incomingHeader[0] : incomingHeader;
  const trimmed = candidate?.trim();
  if (trimmed && trimmed.length <= 128 && (isUuid(trimmed) || /^[a-zA-Z0-9._:-]+$/.test(trimmed))) {
    return trimmed;
  }
  return uuidv4();
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: RequestWithId, res: Response, next: NextFunction): void {
    const requestId = resolveRequestId(req.headers[REQUEST_ID_HEADER]);
    req.id = requestId;
    req.headers[REQUEST_ID_HEADER] = requestId;
    res.setHeader(REQUEST_ID_HEADER, requestId);

    RequestContext.run({ requestId }, () => {
      next();
    });
  }
}
