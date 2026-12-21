import { Global, Module } from '@nestjs/common';
import { GeminiIntelligenceService } from './gemini-intelligence.service';

@Global()
@Module({
  providers: [GeminiIntelligenceService],
  exports: [GeminiIntelligenceService],
})
export class AiIntelligenceModule {}
