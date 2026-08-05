import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AccessTokenService {
  constructor(private readonly jwtService: JwtService) {}

  issue(userId: string, email: string): string {
    return this.jwtService.sign({ sub: userId, email });
  }
}
