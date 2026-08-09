import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UpdateProfileNameCommand } from './commands/update-profile-name.command';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { GetProfileQuery } from './queries/get-profile.query';
import { UserProfile } from './read-model/user-profile';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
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
}
