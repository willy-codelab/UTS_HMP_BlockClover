import { CatalogSnapshot } from '../models/api.model';
import { DexieCatalogCacheService } from './dexie-catalog-cache.service';

describe('DexieCatalogCacheService', () => {
  const snapshot: CatalogSnapshot = {
    version: 1,
    savedAt: '2026-12-11T09:00:00.000Z',
    products: [
      {
        id: 1,
        name: 'Beras Ramos 5 kg',
        category: 'Sembako',
        purchasePrice: 68000,
        sellingPrice: 75000,
        stock: 14,
        sold: 18,
      },
    ],
  };

  function fixtureStore() {
    let value: Record<string, unknown> | undefined;

    return {
      get: async () => value as never,
      put: async (next: Record<string, unknown>) => {
        value = structuredClone(next);
      },
      read: () => value,
    };
  }

  it('replaces and reads the latest snapshot through the cache contract', async () => {
    const store = fixtureStore();
    const cache = new DexieCatalogCacheService();
    (cache as unknown as { snapshots: typeof store }).snapshots = store;

    await cache.replace(snapshot);
    const restored = await cache.read();

    expect(restored).toEqual(snapshot);
    expect(restored).not.toBe(snapshot);
  });

  it('returns undefined for an empty cache', async () => {
    const store = fixtureStore();
    const cache = new DexieCatalogCacheService();
    (cache as unknown as { snapshots: typeof store }).snapshots = store;

    await expect(cache.read()).resolves.toBeUndefined();
  });

  it('rejects an invalid snapshot before writing', async () => {
    const store = fixtureStore();
    const cache = new DexieCatalogCacheService();
    (cache as unknown as { snapshots: typeof store }).snapshots = store;

    await expect(
      cache.replace({
        version: 1,
        savedAt: 'not-a-date',
        products: [],
      }),
    ).rejects.toThrow('Snapshot katalog tidak valid');
    expect(store.read()).toBeUndefined();
  });

  it('propagates IndexedDB fixture errors', async () => {
    const cache = new DexieCatalogCacheService();
    (cache as unknown as { snapshots: CatalogSnapshotStoreFixture }).snapshots = {
      get: async () => {
        throw new Error('IndexedDB unavailable');
      },
      put: async () => undefined,
    };

    await expect(cache.read()).rejects.toThrow('IndexedDB unavailable');
  });
});

interface CatalogSnapshotStoreFixture {
  get(key: 'latest'): Promise<unknown>;
  put(value: unknown): Promise<unknown>;
}
