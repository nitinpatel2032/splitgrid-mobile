import { create } from 'zustand';
import { api } from '../services/api';

export interface OfflineJob {
  id: string;
  endpoint: string;
  method: 'POST' | 'PUT' | 'DELETE';
  payload: any;
  timestamp: number;
}

interface OfflineState {
  queue: OfflineJob[];
  isOnline: boolean;
  addToQueue: (endpoint: string, method: 'POST' | 'PUT' | 'DELETE', payload: any) => void;
  removeFromQueue: (id: string) => void;
  setOnlineStatus: (status: boolean) => void;
  processQueue: () => Promise<void>;
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  queue: [],
  isOnline: true,

  addToQueue: (endpoint, method, payload) => {
    const newJob: OfflineJob = {
      id: Math.random().toString(36).substring(7),
      endpoint,
      method,
      payload,
      timestamp: Date.now(),
    };
    set((state) => ({ queue: [...state.queue, newJob] }));
    console.log(`[Offline Store] Queued mutation offline: ${method} ${endpoint}`);
  },

  removeFromQueue: (id) => {
    set((state) => ({ queue: state.queue.filter((job) => job.id !== id) }));
  },

  setOnlineStatus: (status) => {
    const wasOffline = !get().isOnline;
    set({ isOnline: status });
    console.log(`[Offline Store] Net connection updated: ${status ? 'ONLINE' : 'OFFLINE'}`);

    // If we transition from offline to online, trigger queue dispatch
    if (status && wasOffline) {
      get().processQueue();
    }
  },

  processQueue: async () => {
    const { queue, isOnline } = get();
    if (!isOnline || queue.length === 0) return;

    console.log(`[Offline Store] Synching ${queue.length} queued mutations to server...`);
    
    // Copy the queue to process sequentially
    const jobsToRun = [...queue];

    for (const job of jobsToRun) {
      try {
        if (job.method === 'POST') {
          await api.post(job.endpoint, job.payload);
        } else if (job.method === 'PUT') {
          await api.put(job.endpoint, job.payload);
        } else if (job.method === 'DELETE') {
          await api.delete(job.endpoint);
        }
        
        // Remove successful job from store queue
        get().removeFromQueue(job.id);
        console.log(`[Offline Store] Synced job ${job.id} successfully: ${job.method} ${job.endpoint}`);
      } catch (error: any) {
        console.error(`[Offline Store] Failed to sync job ${job.id}:`, error.message);
        // Halt queue processing if server fails to prevent transaction sequence errors
        break;
      }
    }
  },
}));
