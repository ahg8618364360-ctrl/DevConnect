import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import {
  createProject,
  deleteProject,
  getMyProjects,
  getProjectById,
  getProjectsByUsername,
  updateProject,
} from '../services/project.service.js';
import { AppError } from '../utils/errors.js';
import { usernameParamSchema } from '../validators/common.js';
import {
  createProjectSchema,
  projectIdParamSchema,
  updateProjectSchema,
} from '../validators/project.validator.js';

function requireAuthUser(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const input = createProjectSchema.parse(req.body);
  const project = await createProject(userId, input);
  res.status(201).json(createApiResponse({ project }, 'Project created successfully'));
}

export async function listMine(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const projects = await getMyProjects(userId);
  res.status(200).json(createApiResponse({ projects }, 'Projects retrieved successfully'));
}

export async function getById(req: Request, res: Response): Promise<void> {
  const { projectId } = projectIdParamSchema.parse(req.params);
  const project = await getProjectById(projectId);
  res.status(200).json(createApiResponse({ project }, 'Project retrieved successfully'));
}

export async function listByUsername(req: Request, res: Response): Promise<void> {
  const { username } = usernameParamSchema.parse(req.params);
  const projects = await getProjectsByUsername(username);
  res
    .status(200)
    .json(createApiResponse({ projects }, 'Developer projects retrieved successfully'));
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { projectId } = projectIdParamSchema.parse(req.params);
  const input = updateProjectSchema.parse(req.body);
  const project = await updateProject(userId, projectId, input);
  res.status(200).json(createApiResponse({ project }, 'Project updated successfully'));
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { projectId } = projectIdParamSchema.parse(req.params);
  await deleteProject(userId, projectId);
  res.status(200).json(createApiResponse({}, 'Project deleted successfully'));
}
