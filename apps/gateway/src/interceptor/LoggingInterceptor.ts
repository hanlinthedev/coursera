import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { catchError, map, Observable, tap, throwError } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private logger = new Logger('Req Res Interceptor');
  intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Observable<any> | Promise<Observable<any>> {
    const requestTime = Date.now();
    const httpContext = context.switchToHttp();
    const response = httpContext.getResponse<Response>();
    const request = httpContext.getRequest<Request>();
    const traceId = request.headers['x-trace-id'] || uuidv4();
    const serviceName = request.url.split('/')[2];
    const originalUrl = request.originalUrl;
    const user = request?.user;
    const userEmail = user?.email || 'unknown';
    const payload: unknown = request.body ?? [];
    const method = request.method;
    const responseStatus = response.statusCode;

    return next.handle().pipe(
      tap(() => {}),
      map((data: unknown) => {
        const responseTime = Date.now() - requestTime;
        this.logger.log({
          traceId,
          requestTime,
          serviceName,
          userEmail,
          originalUrl,
          payload,
          method,
          responseStatus,
          data,
          responseTime,
        });
        return {
          refId: traceId,
          code: responseStatus,
          data: data,
        };
      }),
      catchError((error: unknown) => {
        const responseTime = Date.now() - requestTime;
        if (error instanceof HttpException) {
          this.logger.warn({
            traceId,
            requestTime,
            serviceName,
            userEmail,
            originalUrl,
            payload,
            method,
            responseStatus,
            data: error instanceof Error ? error.stack : JSON.stringify(error),
            responseTime,
          });
        } else {
          this.logger.error({
            traceId,
            requestTime,
            serviceName,
            userEmail,
            originalUrl,
            payload,
            method,
            responseStatus,
            data: error instanceof Error ? error.stack : JSON.stringify(error),
            responseTime,
          });
        }

        return throwError(() => error);
      }),
    );
  }
}
