import { ArgumentsHost, Catch, ExceptionFilter, PayloadTooLargeException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';

@Catch(PayloadTooLargeException)
export class PayloadTooLargeExceptionFilter implements ExceptionFilter {
  constructor(private readonly configService: ConfigService) {}

  catch(exception: PayloadTooLargeException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status = exception.getStatus();
    const maxFileSizeBytes = this.configService.get<number>('MAX_FILE_SIZE_BYTES');

    response.status(status).json({
      statusCode: status,
      message: `File exceeds the maximum allowed size of ${maxFileSizeBytes} bytes`,
    });
  }
}
