import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import {
  endorseSkill,
  getDeveloperEndorsements,
  getPopularSkills,
  getSkillEndorsements,
  removeEndorsement,
} from '../services/endorsement.service.js';
import { AppError } from '../utils/errors.js';
import {
  createEndorsementSchema,
  developerTargetParamSchema,
  endorsementIdParamSchema,
  popularSkillsQuerySchema,
  skillIdParamSchema,
} from '../validators/endorsement.validator.js';

function requireAuthUser(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export async function createEndorsement(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { skillId } = createEndorsementSchema.parse(req.body);
  const payload = await endorseSkill(userId, skillId);
  res.status(201).json(createApiResponse(payload, 'Skill endorsed successfully'));
}

export async function deleteEndorsement(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { endorsementId } = endorsementIdParamSchema.parse(req.params);
  const payload = await removeEndorsement(userId, endorsementId);
  res.status(200).json(createApiResponse(payload, 'Endorsement removed successfully'));
}

export async function listSkillEndorsements(req: Request, res: Response): Promise<void> {
  const { skillId } = skillIdParamSchema.parse(req.params);
  const payload = await getSkillEndorsements(skillId, req.user?.id);
  res.status(200).json(createApiResponse(payload, 'Skill endorsements retrieved successfully'));
}

export async function listDeveloperEndorsements(req: Request, res: Response): Promise<void> {
  const { target } = developerTargetParamSchema.parse(req.params);
  const payload = await getDeveloperEndorsements(target, req.user?.id);
  res.status(200).json(createApiResponse(payload, 'Developer endorsements retrieved successfully'));
}

export async function listPopularSkills(req: Request, res: Response): Promise<void> {
  const { limit } = popularSkillsQuerySchema.parse(req.query);
  const skills = await getPopularSkills(limit);
  res.status(200).json(createApiResponse({ skills }, 'Popular skills retrieved successfully'));
}
