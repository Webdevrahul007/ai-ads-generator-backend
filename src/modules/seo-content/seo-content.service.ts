import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { Repository } from 'typeorm';
import { safeFetch } from '../../common/security/ssrf.util';
import type { ProvidersEnvConfig } from '../../config/configuration';
import { BrandKitEntity } from '../../database/entities/brand-commerce.entities';
import {
  GenerationJobEntity,
  SeoBlogPostEntity,
  type SeoPostStatus,
} from '../../database/entities/media-generation.entities';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import { ProviderRegistryService } from '../providers/provider-registry.service';
import { normalizeBaseUrl } from '../providers/adapters/adapter-http.util';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import type { GenerateSeoPostDto, UpdateSeoPostDto } from './dto/seo-content.dto';

export const SEO_BLOG_CREDIT_COST = 3;
const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

export function slugifyTitle(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned ? cleaned.slice(0, 220) : 'seo-article';
}

export function countMarkdownWords(markdown: string | null | undefined): number {
  if (!markdown) return 0;
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`[\]()-]/g, ' ')
    .trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function buildStructuredSeoDraft(params: {
  targetKeyword: string;
  title?: string;
  tone: string;
  language: string;
  brandName?: string;
  outline?: string[];
  targetWordCount?: number;
}): {
  title: string;
  outline: string[];
  contentMarkdown: string;
  metaDescription: string;
  wordCount: number;
} {
  const keyword = params.targetKeyword.trim();
  const brandLabel = params.brandName?.trim() || 'your brand';
  const title = (
    params.title?.trim() ||
    `${keyword.charAt(0).toUpperCase() + keyword.slice(1)}: High-Converting Playbook for ${brandLabel}`
  ).slice(0, 255);

  const outline =
    params.outline && params.outline.length > 0
      ? params.outline.map((h) => h.trim()).filter(Boolean)
      : [
          `Why ${keyword} Matters Right Now`,
          `Core Framework & Creative Angles for ${brandLabel}`,
          `Step-by-Step Execution Checklist`,
          `Measuring Performance & Scaling Winners`,
          `Frequently Asked Questions`,
        ];

  const intro = `# ${title}\n\n*Tone: ${params.tone} | Language: ${params.language} | Focus Keyword: ${keyword}*\n\nTeams evaluating **${keyword}** need repeatable creative systems that pair sharp positioning with verifiable product proof. Below is a structured editorial guide crafted for ${brandLabel}.\n`;

  const bodySections = outline
    .map(
      (heading, idx) =>
        `## ${idx + 1}. ${heading}\n\nWhen applying **${keyword}** inside ${heading.toLowerCase()}, start with a concrete customer pain point, back it with measurable outcomes, and close with a frictionless next step. Consistent iteration across hooks, visual pacing, and landing page message-match lifts conversion efficiency without inflating acquisition costs.\n`,
    )
    .join('\n');

  const faq = `## Quick Summary\n\n- **Primary Topic:** ${keyword}\n- **Target Audience Fit:** Performance and growth teams scaling ${brandLabel}\n- **Next Step:** Pair this editorial hub with high-clarity social creative variants for full-funnel lift.\n`;

  const contentMarkdown = `${intro}\n${bodySections}\n${faq}`.trim();
  const metaDescription = `Discover how ${brandLabel} uses ${keyword} to drive scalable performance, stronger creative hooks, and measurable conversion lift.`.slice(
    0,
    320,
  );

  return {
    title,
    outline,
    contentMarkdown,
    metaDescription,
    wordCount: countMarkdownWords(contentMarkdown),
  };
}

interface GeminiTextResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

@Injectable()
export class SeoContentService {
  private readonly providersEnv: ProvidersEnvConfig;

  constructor(
    @InjectRepository(SeoBlogPostEntity)
    private readonly seoRepo: Repository<SeoBlogPostEntity>,
    @InjectRepository(BrandKitEntity)
    private readonly brandKitRepo: Repository<BrandKitEntity>,
    @InjectRepository(GenerationJobEntity)
    private readonly jobRepo: Repository<GenerationJobEntity>,
    private readonly quotaService: GenerationQuotaService,
    private readonly providerRegistry: ProviderRegistryService,
    private readonly realtimeBus: RealtimeBusService,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(SeoContentService.name);
    this.providersEnv = configService.getOrThrow<ProvidersEnvConfig>('providers');
  }

  async generatePost(
    organizationId: string,
    userId: string,
    dto: GenerateSeoPostDto,
  ): Promise<{ job: GenerationJobEntity; post: SeoBlogPostEntity; deduplicated: boolean }> {
    const brandKit = dto.brandKitId
      ? await this.brandKitRepo.findOne({ where: { id: dto.brandKitId, organizationId } })
      : null;

    if (dto.brandKitId && !brandKit) {
      throw new NotFoundException('Brand kit not found in this workspace.');
    }

    const reserved = await this.quotaService.reserveAndCreateJob({
      organizationId,
      userId,
      brandKitId: dto.brandKitId,
      jobType: 'seo_blog',
      capability: 'llm',
      featureFlagKey: 'studio.seo_writer',
      preferredProviderSlug: 'gemini',
      idempotencyKey: dto.idempotencyKey,
      promptOrScript: dto.targetKeyword.trim(),
      inputPayloadJson: {
        title: dto.title ?? null,
        targetKeyword: dto.targetKeyword.trim(),
        language: dto.language ?? 'en-US',
        tone: dto.tone ?? brandKit?.voiceTone ?? 'Editorial',
        outline: dto.outline ?? null,
        targetWordCount: dto.targetWordCount ?? 1000,
      },
      creditsRequired: SEO_BLOG_CREDIT_COST,
    });

    if (reserved.deduplicated) {
      const baseSlug = slugifyTitle(dto.title ?? dto.targetKeyword);
      const existingPost = await this.seoRepo
        .createQueryBuilder('post')
        .where('post.organization_id = :orgId', { orgId: organizationId })
        .andWhere('post.target_keyword = :kw', { kw: dto.targetKeyword.trim() })
        .andWhere('(post.slug = :slug OR post.slug LIKE :slugPrefix)', {
          slug: baseSlug,
          slugPrefix: `${baseSlug}-%`,
        })
        .orderBy('post.created_at', 'DESC')
        .getOne();

      if (existingPost) {
        return { job: reserved.job, post: existingPost, deduplicated: true };
      }
    }

    const language = (dto.language || 'en-US').trim();
    const tone = (dto.tone || brandKit?.voiceTone || 'Editorial').trim();

    reserved.job.status = 'processing';
    reserved.job.progressPct = 25;
    reserved.job.currentStage = 'drafting_seo_article';
    reserved.job.startedAt = new Date();
    await this.jobRepo.save(reserved.job);

    await this.realtimeBus.publish({
      event: 'job.progress',
      organizationId,
      generationJobId: reserved.job.id,
      status: 'processing',
      progressPct: 25,
      currentStage: 'drafting_seo_article',
      providerSlug: reserved.resolvedProviderSlug,
    });

    let generated = buildStructuredSeoDraft({
      targetKeyword: dto.targetKeyword,
      title: dto.title,
      tone,
      language,
      brandName: brandKit?.name,
      outline: dto.outline,
      targetWordCount: dto.targetWordCount,
    });

    try {
      const llmResult = await this.tryGenerateWithGemini({
        targetKeyword: dto.targetKeyword.trim(),
        title: dto.title,
        tone,
        language,
        brandName: brandKit?.name,
        outline: dto.outline,
        targetWordCount: dto.targetWordCount ?? 1000,
      });
      if (llmResult) {
        generated = llmResult;
      }
    } catch (err) {
      this.logger.warn(
        { err, organizationId, generationJobId: reserved.job.id },
        'Gemini SEO call failed; using structured fallback draft',
      );
    }

    const latestJob = await this.jobRepo.findOne({
      where: { id: reserved.job.id, organizationId },
    });
    if (
      !latestJob ||
      latestJob.status === 'cancelled' ||
      (latestJob.creditsReserved > 0 && latestJob.creditsCharged === 0)
    ) {
      throw new BadRequestException('SEO generation job was cancelled before completion.');
    }

    const uniqueSlug = await this.resolveUniqueSlug(organizationId, slugifyTitle(generated.title));
    const finalStatus: SeoPostStatus = dto.publishImmediately ? 'published' : 'draft';

    const post = await this.seoRepo.save(
      this.seoRepo.create({
        organizationId,
        brandKitId: dto.brandKitId ?? null,
        userId,
        title: generated.title.slice(0, 255),
        slug: uniqueSlug,
        targetKeyword: dto.targetKeyword.trim().slice(0, 160),
        language: language.slice(0, 20),
        tone: tone.slice(0, 80),
        outlineJson: generated.outline,
        contentMarkdown: generated.contentMarkdown,
        metaDescription: generated.metaDescription.slice(0, 320),
        status: finalStatus,
        wordCount: generated.wordCount,
        publishedAt: finalStatus === 'published' ? new Date() : null,
        createdBy: userId,
        updatedBy: userId,
      }),
    );

    reserved.job.status = 'completed';
    reserved.job.progressPct = 100;
    reserved.job.currentStage = 'completed';
    reserved.job.completedAt = new Date();
    reserved.job.outputSummaryJson = {
      seoPostId: post.id,
      slug: post.slug,
      wordCount: post.wordCount,
      status: post.status,
    };
    await this.jobRepo.save(reserved.job);

    await this.realtimeBus.publish({
      event: 'job.progress',
      organizationId,
      generationJobId: reserved.job.id,
      status: 'completed',
      progressPct: 100,
      currentStage: 'completed',
      providerSlug: reserved.resolvedProviderSlug,
      outputSummaryJson: reserved.job.outputSummaryJson,
    });

    return { job: reserved.job, post, deduplicated: false };
  }

  async listPosts(
    organizationId: string,
    filters?: { status?: SeoPostStatus; keyword?: string },
  ): Promise<SeoBlogPostEntity[]> {
    const qb = this.seoRepo
      .createQueryBuilder('post')
      .where('post.organization_id = :orgId', { orgId: organizationId })
      .andWhere('post.deleted_at IS NULL');

    if (filters?.status) {
      qb.andWhere('post.status = :status', { status: filters.status });
    }
    if (filters?.keyword?.trim()) {
      qb.andWhere('(post.target_keyword LIKE :kw OR post.title LIKE :kw)', {
        kw: `%${filters.keyword.trim()}%`,
      });
    }

    return qb.orderBy('post.created_at', 'DESC').take(100).getMany();
  }

  async getPost(organizationId: string, postId: string): Promise<SeoBlogPostEntity> {
    const post = await this.seoRepo.findOne({ where: { id: postId, organizationId } });
    if (!post) {
      throw new NotFoundException('SEO post not found.');
    }
    return post;
  }

  async updatePost(
    organizationId: string,
    postId: string,
    userId: string,
    dto: UpdateSeoPostDto,
  ): Promise<SeoBlogPostEntity> {
    const post = await this.getPost(organizationId, postId);

    if (dto.title !== undefined) post.title = dto.title.trim().slice(0, 255);
    if (dto.targetKeyword !== undefined) {
      post.targetKeyword = dto.targetKeyword.trim().slice(0, 160);
    }
    if (dto.language !== undefined) post.language = dto.language.trim().slice(0, 20);
    if (dto.tone !== undefined) post.tone = dto.tone.trim().slice(0, 80);
    if (dto.outlineJson !== undefined) post.outlineJson = dto.outlineJson;
    if (dto.metaDescription !== undefined) {
      post.metaDescription = dto.metaDescription.trim().slice(0, 320);
    }

    if (dto.slug !== undefined) {
      const normalized = slugifyTitle(dto.slug);
      if (normalized !== post.slug) {
        const conflict = await this.seoRepo.findOne({
          where: { organizationId, slug: normalized },
        });
        if (conflict && conflict.id !== post.id) {
          throw new ConflictException(`Slug "${normalized}" is already in use.`);
        }
        post.slug = normalized;
      }
    }

    if (dto.contentMarkdown !== undefined) {
      post.contentMarkdown = dto.contentMarkdown;
      post.wordCount = countMarkdownWords(dto.contentMarkdown);
    }

    if (dto.status !== undefined) {
      post.status = dto.status;
      if (dto.status === 'published' && !post.publishedAt) {
        post.publishedAt = new Date();
      }
    }

    post.updatedBy = userId;
    return this.seoRepo.save(post);
  }

  async deletePost(organizationId: string, postId: string): Promise<{ success: true }> {
    const post = await this.getPost(organizationId, postId);
    await this.seoRepo.softRemove(post);
    return { success: true };
  }

  private async resolveUniqueSlug(organizationId: string, baseSlug: string): Promise<string> {
    let candidate = baseSlug;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const existing = await this.seoRepo.findOne({
        where: { organizationId, slug: candidate },
        withDeleted: true,
      });
      if (!existing) {
        return candidate;
      }
      candidate = `${baseSlug.slice(0, 200)}-${attempt + 2}`;
    }
    return `${baseSlug.slice(0, 200)}-${Date.now()}`;
  }

  private async tryGenerateWithGemini(params: {
    targetKeyword: string;
    title?: string;
    tone: string;
    language: string;
    brandName?: string;
    outline?: string[];
    targetWordCount: number;
  }): Promise<ReturnType<typeof buildStructuredSeoDraft> | null> {
    const entries = await this.providerRegistry.getEnabledProviders('llm').catch(() => []);
    const geminiEntry = entries.find((e) => e.provider.slug === 'gemini') ?? entries[0];

    let apiKey = this.providersEnv.geminiApiKey;
    let baseUrl = DEFAULT_GEMINI_BASE_URL;
    let model = 'gemini-2.5-flash';

    let isLocalSandbox = false;
    if (geminiEntry) {
      const ctx = await this.providerRegistry
        .resolveExecutionContext(geminiEntry)
        .catch(() => null);
      if (ctx) {
        apiKey = ctx.apiKey || apiKey;
        baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_GEMINI_BASE_URL);
        isLocalSandbox =
          process.env.NODE_ENV === 'test' && ctx.settings['__e2e_local_sandbox'] === true;
        const defaultModel = ctx.settings['default_model'] as { model?: string } | undefined;
        if (defaultModel?.model) {
          model = defaultModel.model;
        }
      }
    }

    if (!apiKey) {
      return null;
    }

    const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
    const prompt = [
      `Write a concise, SEO-optimized marketing blog article as strict JSON.`,
      `Return ONLY valid JSON with keys: title (string), outline (string[]), metaDescription (string, <=160 chars), contentMarkdown (string, ~${params.targetWordCount} words).`,
      `Target keyword: "${params.targetKeyword}".`,
      params.title ? `Preferred title: "${params.title}".` : '',
      params.brandName ? `Brand: "${params.brandName}".` : '',
      `Tone: "${params.tone}". Language: "${params.language}".`,
      params.outline?.length ? `Required H2 outline: ${params.outline.join(' | ')}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const requestBody = JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });
    const requestHeaders = {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    };

    try {
      let response: Response;
      if (isLocalSandbox) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20_000);
        try {
          response = await fetch(endpoint, {
            method: 'POST',
            headers: requestHeaders,
            body: requestBody,
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      } else {
        response = await safeFetch(endpoint, {
          httpsOnly: true,
          timeoutMs: 20_000,
          method: 'POST',
          headers: requestHeaders,
          body: requestBody,
        });
      }

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as GeminiTextResponse;
      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!rawText) {
        return null;
      }

      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned) as {
        title?: string;
        outline?: string[];
        metaDescription?: string;
        contentMarkdown?: string;
      };

      if (!parsed.contentMarkdown || parsed.contentMarkdown.trim().length < 20) {
        return null;
      }

      const fallback = buildStructuredSeoDraft(params);
      return {
        title: (parsed.title || fallback.title).slice(0, 255),
        outline:
          Array.isArray(parsed.outline) && parsed.outline.length > 0
            ? parsed.outline.map(String)
            : fallback.outline,
        contentMarkdown: parsed.contentMarkdown.trim(),
        metaDescription: (parsed.metaDescription || fallback.metaDescription).slice(0, 320),
        wordCount: countMarkdownWords(parsed.contentMarkdown),
      };
    } catch {
      return null;
    }
  }
}
