import type { ProjectStatus } from './types';

export type SimpleProjectStatus = ProjectStatus;

export const simpleProjectStatus = (status: ProjectStatus): SimpleProjectStatus => status;

export const projectStatusLabel = (status: ProjectStatus): string =>
  status === 'completed' ? 'Completed' : 'Active';