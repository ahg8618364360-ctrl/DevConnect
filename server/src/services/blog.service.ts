import { randomBytes } from 'node:crypto';
import type { BlogPostDto } from '@devconnect/shared';
import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';
import { requireDatabase } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';
import type {
  ValidatedCreateBlogInput,
  ValidatedUpdateBlogInput,
} from '../validators/blog.validator.js';

const AUTHOR_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
} as const;

const uuidSchema = z.string().uuid();

function mapBlogPost(row: {
  id: string;
  userId: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
  user: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
  };
}): BlogPostDto {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    slug: row.slug,
    content: row.content,
    excerpt: row.excerpt,
    published: row.published,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    author: row.user,
  };
}

function toBaseSlug(title: string): string {
  const cleaned = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');

  return cleaned || 'article';
}

function isUniqueSlugError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function resolveUniqueSlug(baseSlug: string): Promise<string> {
  const prisma = requireDatabase();
  const existing = await prisma.blogPost.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });

  if (!existing) {
    return baseSlug;
  }

  const suffix = randomBytes(3).toString('hex');
  return `${baseSlug}-${suffix}`;
}

function buildLookupWhere(idOrSlug: string): Prisma.BlogPostWhereInput {
  const isUuid = uuidSchema.safeParse(idOrSlug).success;
  if (isUuid) {
    return { OR: [{ id: idOrSlug }, { slug: idOrSlug }] };
  }
  return { slug: idOrSlug };
}

export async function createBlogPost(
  userId: string,
  input: ValidatedCreateBlogInput,
): Promise<BlogPostDto> {
  const prisma = requireDatabase();
  const baseSlug = toBaseSlug(input.title);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const slug =
      attempt === 0
        ? await resolveUniqueSlug(baseSlug)
        : `${baseSlug}-${randomBytes(4).toString('hex')}`;

    try {
      const created = await prisma.blogPost.create({
        data: {
          userId,
          title: input.title,
          slug,
          content: input.content,
          excerpt: input.excerpt ?? null,
          published: input.published ?? false,
        },
        include: { user: { select: AUTHOR_SELECT } },
      });
      return mapBlogPost(created);
    } catch (error) {
      if (isUniqueSlugError(error) && attempt < 3) {
        continue;
      }
      throw error;
    }
  }

  throw new AppError(500, 'SLUG_GENERATION_FAILED', 'Unable to allocate unique article slug');
}

export async function getPublishedBlogPosts(search?: string): Promise<BlogPostDto[]> {
  const prisma = requireDatabase();
  const trimmedSearch = search?.trim();

  const rows = await prisma.blogPost.findMany({
    where: {
      published: true,
      ...(trimmedSearch
        ? {
            OR: [
              { title: { contains: trimmedSearch, mode: 'insensitive' } },
              { excerpt: { contains: trimmedSearch, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: { user: { select: AUTHOR_SELECT } },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map(mapBlogPost);
}

export async function getMyBlogPosts(userId: string): Promise<BlogPostDto[]> {
  const prisma = requireDatabase();

  const rows = await prisma.blogPost.findMany({
    where: { userId },
    include: { user: { select: AUTHOR_SELECT } },
    orderBy: { updatedAt: 'desc' },
  });

  return rows.map(mapBlogPost);
}

export async function getBlogPostByIdOrSlug(
  idOrSlug: string,
  viewerUserId?: string,
): Promise<BlogPostDto> {
  const prisma = requireDatabase();

  const post = await prisma.blogPost.findFirst({
    where: buildLookupWhere(idOrSlug),
    include: { user: { select: AUTHOR_SELECT } },
  });

  if (!post || (!post.published && post.userId !== viewerUserId)) {
    throw new AppError(404, 'BLOG_NOT_FOUND', 'Blog post not found');
  }

  return mapBlogPost(post);
}

export async function getBlogPostsByAuthor(
  username: string,
  viewerUserId?: string,
): Promise<BlogPostDto[]> {
  const prisma = requireDatabase();

  const developer = await prisma.user.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
    select: { id: true },
  });

  if (!developer) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', `Developer "${username}" not found`);
  }

  const isAuthor = developer.id === viewerUserId;
  const rows = await prisma.blogPost.findMany({
    where: {
      userId: developer.id,
      ...(isAuthor ? {} : { published: true }),
    },
    include: { user: { select: AUTHOR_SELECT } },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map(mapBlogPost);
}

export async function updateBlogPost(
  userId: string,
  idOrSlug: string,
  input: ValidatedUpdateBlogInput,
): Promise<BlogPostDto> {
  const prisma = requireDatabase();

  const existing = await prisma.blogPost.findFirst({
    where: buildLookupWhere(idOrSlug),
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'BLOG_NOT_FOUND', 'Blog post not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only edit your own blog posts');
  }

  const updated = await prisma.blogPost.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
    },
    include: { user: { select: AUTHOR_SELECT } },
  });

  return mapBlogPost(updated);
}

export async function deleteBlogPost(userId: string, idOrSlug: string): Promise<void> {
  const prisma = requireDatabase();

  const existing = await prisma.blogPost.findFirst({
    where: buildLookupWhere(idOrSlug),
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'BLOG_NOT_FOUND', 'Blog post not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own blog posts');
  }

  await prisma.blogPost.delete({ where: { id: existing.id } });
}
