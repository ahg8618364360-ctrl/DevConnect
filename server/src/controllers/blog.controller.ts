import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import {
  createBlogPost,
  deleteBlogPost,
  getBlogPostByIdOrSlug,
  getBlogPostsByAuthor,
  getMyBlogPosts,
  getPublishedBlogPosts,
  updateBlogPost,
} from '../services/blog.service.js';
import { AppError } from '../utils/errors.js';
import { usernameParamSchema } from '../validators/common.js';
import {
  blogIdentifierParamSchema,
  createBlogSchema,
  updateBlogSchema,
} from '../validators/blog.validator.js';

function requireAuthUser(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const input = createBlogSchema.parse(req.body);
  const post = await createBlogPost(userId, input);
  res.status(201).json(createApiResponse({ post }, 'Blog post created successfully'));
}

export async function listPublished(req: Request, res: Response): Promise<void> {
  const search = typeof req.query.q === 'string' ? req.query.q : undefined;
  const posts = await getPublishedBlogPosts(search);
  res.status(200).json(createApiResponse({ posts }, 'Blog posts retrieved successfully'));
}

export async function listMine(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const posts = await getMyBlogPosts(userId);
  res.status(200).json(createApiResponse({ posts }, 'Author blog posts retrieved successfully'));
}

export async function listByAuthor(req: Request, res: Response): Promise<void> {
  const { username } = usernameParamSchema.parse(req.params);
  const posts = await getBlogPostsByAuthor(username, req.user?.id);
  res.status(200).json(createApiResponse({ posts }, 'Author blog posts retrieved successfully'));
}

export async function getByIdOrSlug(req: Request, res: Response): Promise<void> {
  const { idOrSlug } = blogIdentifierParamSchema.parse(req.params);
  const post = await getBlogPostByIdOrSlug(idOrSlug, req.user?.id);
  res.status(200).json(createApiResponse({ post }, 'Blog post retrieved successfully'));
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { idOrSlug } = blogIdentifierParamSchema.parse(req.params);
  const input = updateBlogSchema.parse(req.body);
  const post = await updateBlogPost(userId, idOrSlug, input);
  res.status(200).json(createApiResponse({ post }, 'Blog post updated successfully'));
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { idOrSlug } = blogIdentifierParamSchema.parse(req.params);
  await deleteBlogPost(userId, idOrSlug);
  res.status(200).json(createApiResponse({}, 'Blog post deleted successfully'));
}
