import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Logger,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { FileInterceptor } from '@nestjs/platform-express';
import contentDisposition from 'content-disposition';
import { createReadStream } from 'fs';
import type { Express, Response } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UploadAvatarCommand } from './avatar/commands/upload-avatar.command';
import { AvatarPayloadTooLargeExceptionFilter } from './avatar/infrastructure/avatar-payload-too-large.filter';
import { GetAvatarFileQuery } from './avatar/queries/get-avatar-file.query';
import { AvatarDownload } from './avatar/read-model/avatar-download';
import { UpdateProfileNameCommand } from './commands/update-profile-name.command';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { GetProfileQuery } from './queries/get-profile.query';
import { UserProfile } from './read-model/user-profile';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get('me')
  getProfile(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.queryBus.execute<GetProfileQuery, UserProfile>(new GetProfileQuery(user.id));
  }

  @Patch('me')
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    return this.commandBus.execute<UpdateProfileNameCommand, UserProfile>(
      new UpdateProfileNameCommand(user.id, dto.name),
    );
  }

  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('avatar'))
  @UseFilters(AvatarPayloadTooLargeExceptionFilter)
  async uploadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<UserProfile> {
    if (!file) {
      throw new BadRequestException('Avatar file is required');
    }

    return this.commandBus.execute<UploadAvatarCommand, UserProfile>(
      new UploadAvatarCommand(user.id, file.path, file.originalname, file.mimetype, file.size),
    );
  }

  @Get('me/avatar')
  async downloadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    const download = await this.queryBus.execute<GetAvatarFileQuery, AvatarDownload>(
      new GetAvatarFileQuery(user.id),
    );
    res.setHeader('Content-Type', download.mimeType);
    res.setHeader(
      'Content-Disposition',
      contentDisposition(download.originalName, { type: 'inline' }),
    );

    const stream = createReadStream(download.absolutePath);
    stream.on('error', (error) => {
      this.logger.warn(`Failed to stream avatar ${download.absolutePath}: ${error.message}`);
      if (res.headersSent) {
        res.destroy();
      } else {
        res.status(404).end();
      }
    });
    stream.pipe(res);
  }
}
