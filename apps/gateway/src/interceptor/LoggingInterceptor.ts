import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { catchError, map, Observable, tap, throwError } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedUser {
  email: string;
}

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
    const payload = request.body || [];
    const method = request.method;
    const responseStatus = response.statusCode;

    return next.handle().pipe(
      tap(() => {}),
      map((data) => {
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
      catchError((error) => {
        const responseTime = Date.now() - requestTime;
        const status =
          error instanceof HttpException
            ? error.getStatus()
            : HttpStatus.INTERNAL_SERVER_ERROR;

        this.logger.error(
          `[EXEC][${traceId}] Failed request to service: ${serviceName}  from user: ${userEmail} - ${method} ${originalUrl} - ${responseTime}ms - Status: ${status}`,
          error.stack,
        );

        // You can also log the error message or any specific error details.
        this.logger.error(
          `[ERROR DETAILS][${traceId}] for ${request.originalUrl}: ${JSON.stringify(error)}`,
        );

        // It's crucial to re-throw the error so it can be caught by NestJS's exception filters
        // and sent back to the client as a proper HTTP error response.
        return throwError(() => error);
      }),
    );
  }
}
