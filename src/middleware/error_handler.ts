import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

export class ApiError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

interface FastifyLikeError {
  code?: string;
  statusCode?: number;
  message?: string;
}

export function registerErrorHandler(app: FastifyInstance) {
  app.setNotFoundHandler((_request: FastifyRequest, reply: FastifyReply) => {
    sendError(reply, 404, 'not_found', 'Not Found');
  });

  app.setErrorHandler((error: unknown, _request, reply) => {
    if (error instanceof ApiError) {
      sendError(reply, error.statusCode, error.code, error.message);
      return;
    }

    const normalizedError = error as FastifyLikeError;

    if (error instanceof ZodError) {
      sendError(reply, 400, 'bad_request', 'Bad Request');
      return;
    }

    if (normalizedError.code === 'FST_REQ_FILE_TOO_LARGE') {
      sendError(reply, 413, 'file_too_large', 'File is too large');
      return;
    }

    const statusCode =
      normalizedError.statusCode && normalizedError.statusCode >= 400
      ? normalizedError.statusCode
      : 500;

    sendError(
      reply,
      statusCode,
      statusCode === 500 ? 'internal_error' : 'bad_request',
      statusCode === 500
        ? 'Internal Server Error'
        : normalizedError.message ?? 'Bad Request',
    );
  });
}

function sendError(
  reply: FastifyReply,
  statusCode: number,
  code: string,
  message: string,
) {
  reply.removeHeader('content-disposition');
  reply.removeHeader('content-length');
  reply.type('application/json; charset=utf-8').status(statusCode).send({
    error: {
      code,
      message,
    },
  });
}
