import { IsBoolean, IsOptional, IsUrl, MaxLength } from 'class-validator';

export class AnalyzeCompetitorAdDto {
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  mediaUrl?: string;

  @IsOptional()
  @IsBoolean()
  applyToAd?: boolean;

  @IsOptional()
  @IsBoolean()
  overwriteHook?: boolean;
}
