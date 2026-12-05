import type { ProjectDto } from '@devconnect/shared';
import { requireDatabase } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';
import type {
  ValidatedCreateProjectInput,
  ValidatedUpdateProjectInput,
} from '../validators/project.validator.js';
import { mapProject } from './profile.service.js';

const AUTHOR_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
} as const;

export async function createProject(
  userId: string,
  input: ValidatedCreateProjectInput,
): Promise<ProjectDto> {
  const prisma = requireDatabase();

  const created = await prisma.project.create({
    data: {
      userId,
      title: input.title,
      description: input.description,
      techStack: input.techStack,
      githubUrl: input.githubUrl ?? null,
      liveUrl: input.liveUrl ?? null,
    },
    include: { user: { select: AUTHOR_SELECT } },
  });

  return mapProject(created);
}

export async function getMyProjects(userId: string): Promise<ProjectDto[]> {
  const prisma = requireDatabase();

  const rows = await prisma.project.findMany({
    where: { userId },
    include: { user: { select: AUTHOR_SELECT } },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map(mapProject);
}

export async function getProjectById(projectId: string): Promise<ProjectDto> {
  const prisma = requireDatabase();

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { user: { select: AUTHOR_SELECT } },
  });

  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  return mapProject(project);
}

export async function getProjectsByUsername(username: string): Promise<ProjectDto[]> {
  const prisma = requireDatabase();

  const developer = await prisma.user.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
    select: { id: true },
  });

  if (!developer) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', `Developer "${username}" not found`);
  }

  const rows = await prisma.project.findMany({
    where: { userId: developer.id },
    include: { user: { select: AUTHOR_SELECT } },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map(mapProject);
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: ValidatedUpdateProjectInput,
): Promise<ProjectDto> {
  const prisma = requireDatabase();

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only edit your own projects');
  }

  const updated = await prisma.project.update({
    where: { id: projectId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.techStack !== undefined ? { techStack: input.techStack } : {}),
      ...(input.githubUrl !== undefined ? { githubUrl: input.githubUrl } : {}),
      ...(input.liveUrl !== undefined ? { liveUrl: input.liveUrl } : {}),
    },
    include: { user: { select: AUTHOR_SELECT } },
  });

  return mapProject(updated);
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  const prisma = requireDatabase();

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own projects');
  }

  await prisma.project.delete({ where: { id: projectId } });
}
