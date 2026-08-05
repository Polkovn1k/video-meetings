import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { RegisterCommand } from './commands/register.command';
import { LoginCommand } from './commands/login.command';
import { AuthResponseDto } from './dto/auth-response.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post('register')
  register(@Body() { email, password }: RegisterDto): Promise<AuthResponseDto> {
    return this.commandBus.execute(new RegisterCommand(email, password));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() { email, password }: LoginDto): Promise<AuthResponseDto> {
    return this.commandBus.execute(new LoginCommand(email, password));
  }
}
