import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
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

@Controller('meetings')
@UseGuards(JwtAuthGuard)
export class MeetingsController {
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
}
