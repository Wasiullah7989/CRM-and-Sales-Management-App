import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

type ExceptionPayload = {
  message?: string | string[];
  error?: string;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const statusCode =
      exception instanceof HttpException ? exception.getStatus() : 500;
    const details =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const payload =
      typeof details === 'object' && details !== null
        ? (details as ExceptionPayload)
        : undefined;
    const message =
      typeof details === 'string'
        ? details
        : (payload?.message ?? 'Internal server error.');
    const error =
      payload?.error ??
      (exception instanceof HttpException
        ? exception.name
        : 'Internal Server Error');

    if (statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.url} failed`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(statusCode).json({ statusCode, message, error });
  }
}
