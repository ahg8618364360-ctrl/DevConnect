import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import { uploadAvatarToCloudinary, type AvatarUploadFn } from '../lib/cloudinary.js';
import {
  addSkill,
  deleteSkill,
  getMyProfile,
  getPublicProfileByUsername,
  updateMyAvatar,
  updateMyProfile,
  updateSkill,
} from '../services/profile.service.js';
import { AppError } from '../utils/errors.js';
import { usernameParamSchema } from '../validators/common.js';
import {
  skillBodySchema,
  skillIdParamSchema,
  updateProfileSchema,
} from '../validators/profile.validator.js';

function requireAuthUser(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export async function getMe(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const profile = await getMyProfile(userId);
  res.status(200).json(createApiResponse({ profile }, 'Profile retrieved successfully'));
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const input = updateProfileSchema.parse(req.body);
  const profile = await updateMyProfile(userId, input);
  res.status(200).json(createApiResponse({ profile }, 'Profile updated successfully'));
}

export async function getByUsername(req: Request, res: Response): Promise<void> {
  const { username } = usernameParamSchema.parse(req.params);
  const profile = await getPublicProfileByUsername(username);
  res.status(200).json(createApiResponse({ profile }, 'Public profile retrieved successfully'));
}

export function createUploadAvatarHandler(uploadFn: AvatarUploadFn = uploadAvatarToCloudinary) {
  return async function uploadAvatar(req: Request, res: Response): Promise<void> {
    const userId = requireAuthUser(req);
    if (!req.file) {
      throw new AppError(400, 'FILE_REQUIRED', 'Avatar image file is required');
    }

    const avatarUrl = await uploadFn(req.file.buffer, userId);
    const profile = await updateMyAvatar(userId, avatarUrl);
    res.status(200).json(createApiResponse({ profile }, 'Avatar uploaded successfully'));
  };
}

export async function createSkill(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { name } = skillBodySchema.parse(req.body);
  const skill = await addSkill(userId, name);
  res.status(201).json(createApiResponse({ skill }, 'Skill added successfully'));
}

export async function editSkill(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { skillId } = skillIdParamSchema.parse(req.params);
  const { name } = skillBodySchema.parse(req.body);
  const skill = await updateSkill(userId, skillId, name);
  res.status(200).json(createApiResponse({ skill }, 'Skill updated successfully'));
}

export async function removeSkill(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { skillId } = skillIdParamSchema.parse(req.params);
  await deleteSkill(userId, skillId);
  res.status(200).json(createApiResponse({}, 'Skill deleted successfully'));
}
