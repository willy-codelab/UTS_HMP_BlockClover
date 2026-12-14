# Felix cart and cache handoff

## CartService

The cart draft is stored in Local Storage under `simobile-cart.v1`.

The current persisted format is:

```json
{
  "version": 2,
  "items": [
    { "productId": 1, "quantity": 2 }
  ]
}
```

Stable operations:

```ts
add(productId: number): CartItem
setQuantity(productId: number, quantity: number): CartItem | undefined
remove(productId: number): boolean
getItems(): CartItem[]
getTotal(): number
clear(): void
markCatalogUnavailable(): void
reconcileCatalog(): CartDraftStatus
getDraftStatus(): CartDraftStatus
```

`markCatalogUnavailable()` preserves the draft without matching it to a catalog.
`reconcileCatalog()` marks the catalog ready and reports missing products, zero
stock, or quantities above current stock. Failed checkout must not call `clear()`.

## CatalogCache

The Dexie adapter is `DexieCatalogCacheService` and implements:

```ts
interface CatalogCache {
  read(): Promise<CatalogSnapshot | undefined>;
  replace(snapshot: CatalogSnapshot): Promise<void>;
}
```

The cache stores one record named `latest` in the version-1
`simobile-catalog-cache` database. `read()` returns `undefined` for an empty or
invalid cache. A valid server response with `products: []` is returned as a
snapshot and is therefore distinguishable from an empty cache.

## Checkout handoff

CartPage calls:

```ts
checkoutServer(items, branchId, requestId): Observable<ApiTransaction>
```

The current source uses the agreed default `branchId = 1`. A selectable branch
requires the shared branch fixture/provider from Jason or Willy before Felix can
test a non-default branch without inventing data.
