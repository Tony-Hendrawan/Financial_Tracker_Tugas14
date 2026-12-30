import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { RateLimit } from '../common/rate-limit.guard.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AiService } from './ai.service.js';
import { ParseTransactionDto } from './dto/parse-transaction.dto.js';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('parse-transaction')
  @RateLimit(10, 60000)
  parseTransaction(@Body() dto: ParseTransactionDto) {
    return this.aiService.parseTransaction(dto.text);
  }
}
