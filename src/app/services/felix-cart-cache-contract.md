# Felix cart and cache handoff

## CartService

The cart draft is stored in Local Storage under `simobile-cart.v1`.

The current persisted format is:

```json
{
  "version": 3,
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
At runtime the cart observes `ProductService.catalogReady$` and `products$`;
opening CartPage does not force catalog readiness. Version 1/2 drafts are still read.

An unresolved checkout is stored in the same envelope as optional
`checkoutAttempt` with its request ID, branch ID, and submitted item snapshots.
The draft cannot be edited until that attempt is confirmed or definitively rejected.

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

CartPage loads active branches from `branches.php`. The selected branch and the
persisted request ID are passed explicitly to checkout; retries after reload keep
both values. Only a confirmed server result clears the draft.

`CATALOG_CACHE` is registered in AppModule with the Dexie adapter. ProductService
loads it at startup, refreshes from PHP, and updates it after successful mutations.
