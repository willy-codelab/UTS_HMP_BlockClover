import Dexie, { Table } from 'dexie';
import { Injectable } from '@angular/core';
import { CatalogCache, CatalogSnapshot } from '../models/api.model';
import { isProduct } from '../models/product.model';

interface CatalogSnapshotRow extends CatalogSnapshot {
  id: 'latest';
}

interface CatalogSnapshotStore {
  get(key: 'latest'): Promise<CatalogSnapshotRow | undefined>;
  put(value: CatalogSnapshotRow): Promise<unknown>;
}

class CatalogCacheDatabase extends Dexie {
  snapshots!: Table<CatalogSnapshotRow, string>;

  constructor() {
    super('simobile-catalog-cache');
    this.version(1).stores({ snapshots: 'id' });
  }
}

@Injectable({ providedIn: 'root' })
export class DexieCatalogCacheService implements CatalogCache {
  private readonly database = new CatalogCacheDatabase();
  private readonly snapshots: CatalogSnapshotStore = this.database.snapshots;

  async read(): Promise<CatalogSnapshot | undefined> {
    const row = await this.snapshots.get('latest');

    if (!row || !this.isValidSnapshot(row)) {
      return undefined;
    }

    return this.cloneSnapshot(row);
  }

  async replace(snapshot: CatalogSnapshot): Promise<void> {
    if (!this.isValidSnapshot(snapshot)) {
      throw new TypeError('Snapshot katalog tidak valid.');
    }

    await this.snapshots.put({
      id: 'latest',
      ...this.cloneSnapshot(snapshot),
    });
  }

  async close(): Promise<void> {
    this.database.close();
  }

  private isValidSnapshot(value: unknown): value is CatalogSnapshot {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    const snapshot = value as { version?: unknown; savedAt?: unknown; products?: unknown };

    return (
      snapshot.version === 1 &&
      typeof snapshot.savedAt === 'string' &&
      Number.isFinite(Date.parse(snapshot.savedAt)) &&
      Array.isArray(snapshot.products) && snapshot.products.every(isProduct)
    );
  }

  private cloneSnapshot(snapshot: CatalogSnapshot): CatalogSnapshot {
    return {
      version: 1,
      savedAt: snapshot.savedAt,
      products: snapshot.products.map((product) => ({ ...product })),
    };
  }
}
