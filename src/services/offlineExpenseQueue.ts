import * as FileSystem from 'expo-file-system/legacy';
import { api } from './api';

export type QueuedExpense = {
  id: string;
  payload: Record<string, any>;
  queuedAt: string;
  attempts: number;
  lastError?: string;
  needsReview?: boolean;
};

const queueFile = `${FileSystem.documentDirectory}splitgrid-expense-queue.json`;
let operation = Promise.resolve();
let activeSync: Promise<{ synced: number; failed: number; remaining: QueuedExpense[] }> | null = null;

const safelyRead = async (): Promise<QueuedExpense[]> => {
  try {
    const info = await FileSystem.getInfoAsync(queueFile);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(queueFile);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const safelyWrite = async (items: QueuedExpense[]) => {
  await FileSystem.writeAsStringAsync(queueFile, JSON.stringify(items));
};

export const makeClientRequestId = () =>
  `expense-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

export const getQueuedExpenses = () => safelyRead();

export const enqueueExpense = (payload: Record<string, any>) => {
  const task = operation.then(async () => {
    const items = await safelyRead();
    const id = payload.clientRequestId || makeClientRequestId();
    if (!items.some((item) => item.id === id)) {
      items.push({ id, payload: { ...payload, clientRequestId: id, allowDuplicate: true }, queuedAt: new Date().toISOString(), attempts: 0 });
      await safelyWrite(items);
    }
    return id;
  });
  operation = task.then(() => undefined, () => undefined);
  return task;
};

export const removeQueuedExpense = (id: string) => {
  const task = operation.then(async () => {
    const items = await safelyRead();
    await safelyWrite(items.filter((item) => item.id !== id));
  });
  operation = task.then(() => undefined, () => undefined);
  return task;
};

export const retryQueuedExpense = (id: string) => {
  const task = operation.then(async () => {
    const items = await safelyRead();
    await safelyWrite(items.map((item) => item.id === id
      ? { ...item, needsReview: false, lastError: undefined }
      : item));
  });
  operation = task.then(() => undefined, () => undefined);
  return task;
};

const performSync = async (): Promise<{ synced: number; failed: number; remaining: QueuedExpense[] }> => {
  await operation;
  const items = await safelyRead();
  if (!items.length) return { synced: 0, failed: 0, remaining: [] };
  const remaining: QueuedExpense[] = [];
  let synced = 0;
  let failed = 0;
  for (const item of items) {
    if (item.needsReview) {
      remaining.push(item);
      continue;
    }
    try {
      await api.post('/expenses', item.payload);
      synced += 1;
    } catch (error: any) {
      const status = error.response?.status;
      const retryable = !status || status >= 500 || status === 408 || status === 429;
      remaining.push({
        ...item,
        attempts: item.attempts + 1,
        lastError: error.response?.data?.error || error.message || 'Synchronization failed',
        needsReview: !retryable,
      });
      failed += 1;
    }
  }
  await safelyWrite(remaining);
  return { synced, failed, remaining };
};

export const syncQueuedExpenses = () => {
  if (activeSync) return activeSync;
  activeSync = performSync().finally(() => {
    activeSync = null;
  });
  return activeSync;
};
