import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express, Response } from 'express';
import contentDisposition from 'content-disposition';
import { createReadStream } from 'fs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateMeetingCommand } from './commands/create-meeting.command';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { ListMeetingsDto } from './dto/list-meetings.dto';
import { Meeting } from './domain/meeting.entity';
import { MeetingResponse, toMeetingResponse } from './meeting-response';
import { MeetingProjection } from './read-model/meeting-projection';
import { GetMeetingQuery } from './queries/get-meeting.query';
import { ListMeetingsQuery } from './queries/list-meetings.query';
import { UploadMeetingFileCommand } from './files/commands/upload-meeting-file.command';
import { DeleteMeetingFileCommand } from './files/commands/delete-meeting-file.command';
import { ListMeetingFilesQuery } from './files/queries/list-meeting-files.query';
import { GetMeetingFileQuery } from './files/queries/get-meeting-file.query';
import { MeetingFileProjection } from './files/read-model/meeting-file-projection';
import { MeetingFileDownload } from './files/read-model/meeting-file-download';
import { MeetingFileResponse, toMeetingFileResponse } from './files/meeting-file-response';
import { PayloadTooLargeExceptionFilter } from './files/infrastructure/payload-too-large.filter';

@Controller('meetings')
@UseGuards(JwtAuthGuard)
export class MeetingsController {
  private readonly logger = new Logger(MeetingsController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateMeetingDto,
  ): Promise<MeetingResponse> {
    const meeting = await this.commandBus.execute<CreateMeetingCommand, Meeting>(
      new CreateMeetingCommand(dto.title, new Date(dto.date), dto.participants, user.id),
    );
    return toMeetingResponse(meeting);
  }

  @Get()
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListMeetingsDto,
  ): Promise<MeetingResponse[]> {
    const meetings = await this.queryBus.execute<ListMeetingsQuery, MeetingProjection[]>(
      new ListMeetingsQuery(user.id, query.limit),
    );
    return meetings.map(toMeetingResponse);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<MeetingResponse> {
    const meeting = await this.queryBus.execute<GetMeetingQuery, MeetingProjection>(
      new GetMeetingQuery(id, user.id),
    );
    return toMeetingResponse(meeting);
  }

  @Post(':id/files')
  @UseInterceptors(FileInterceptor('file'))
  @UseFilters(PayloadTooLargeExceptionFilter)
  async uploadFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<MeetingFileResponse> {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const uploaded = await this.commandBus.execute<UploadMeetingFileCommand, MeetingFileProjection>(
      new UploadMeetingFileCommand(
        id,
        user.id,
        file.path,
        file.originalname,
        file.mimetype,
        file.size,
      ),
    );
    return toMeetingFileResponse(uploaded);
  }

  @Get(':id/files')
  async listFiles(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<MeetingFileResponse[]> {
    const files = await this.queryBus.execute<ListMeetingFilesQuery, MeetingFileProjection[]>(
      new ListMeetingFilesQuery(id, user.id),
    );
    return files.map(toMeetingFileResponse);
  }

  @Get(':id/files/:fileId')
  async downloadFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @Res() res: Response,
  ): Promise<void> {
    const download = await this.queryBus.execute<GetMeetingFileQuery, MeetingFileDownload>(
      new GetMeetingFileQuery(id, fileId, user.id),
    );
    res.setHeader('Content-Type', download.mimeType);
    res.setHeader('Content-Disposition', contentDisposition(download.originalName));

    const stream = createReadStream(download.absolutePath);
    stream.on('error', (error) => {
      this.logger.warn(`Failed to stream file ${download.absolutePath}: ${error.message}`);
      if (res.headersSent) {
        res.destroy();
      } else {
        res.status(404).end();
      }
    });
    stream.pipe(res);
  }

  @Delete(':id/files/:fileId')
  @HttpCode(204)
  async deleteFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
  ): Promise<void> {
    await this.commandBus.execute<DeleteMeetingFileCommand, void>(
      new DeleteMeetingFileCommand(id, fileId, user.id),
    );
  }
}
