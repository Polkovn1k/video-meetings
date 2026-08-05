import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UsersService } from '../../../users/users.service';
import { AccessTokenService } from '../../access-token.service';
import { AuthResponseDto } from '../../dto/auth-response.dto';
import { RegisterCommand } from '../register.command';

@CommandHandler(RegisterCommand)
export class RegisterHandler implements ICommandHandler<RegisterCommand, AuthResponseDto> {
  constructor(
    private readonly usersService: UsersService,
    private readonly accessTokenService: AccessTokenService,
  ) {}

  async execute({ email, password }: RegisterCommand): Promise<AuthResponseDto> {
    const user = await this.usersService.register(email, password);
    return new AuthResponseDto(this.accessTokenService.issue(user.id, user.email));
  }
}
