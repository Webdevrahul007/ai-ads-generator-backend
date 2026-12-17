import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContextStore {
  requestId: string;
  userId?: string;
  organizationId?: string;
}

const requestContextStorage = new AsyncLocalStorage<RequestContextStore>();

export const RequestContext = {
  run<T>(store: RequestContextStore, fn: () => T): T {
    return requestContextStorage.run(store, fn);
  },

  get(): RequestContextStore | undefined {
    return requestContextStorage.getStore();
  },

  getRequestId(): string | undefined {
    return requestContextStorage.getStore()?.requestId;
  },

  setIdentity(identity: { userId?: string; organizationId?: string }): void {
    const store = requestContextStorage.getStore();
    if (!store) return;
    if (identity.userId !== undefined) store.userId = identity.userId;
    if (identity.organizationId !== undefined) store.organizationId = identity.organizationId;
  },
};
