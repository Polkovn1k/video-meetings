import { ArgumentsHost, Catch, ExceptionFilter, PayloadTooLargeException } from '@nestjs/common';
import { Response } from 'express';
import { MAX_AVATAR_SIZE_BYTES } from './allowed-avatar-types';

@Catch(PayloadTooLargeException)
export class AvatarPayloadTooLargeExceptionFilter implements ExceptionFilter {
  catch(exception: PayloadTooLargeException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status = exception.getStatus();

    response.status(status).json({
      statusCode: status,
      message: `File exceeds the maximum allowed size of ${MAX_AVATAR_SIZE_BYTES} bytes`,
    });
  }
}
