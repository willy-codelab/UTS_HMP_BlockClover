export interface Product {
    id: number;
    name: string;
    category: string;
    purchasePrice: number;
    sellingPrice: number;
    stock: number;
    imageUrl?: string;
    sold: number;
}

export type ProductPayload = Omit<Product, 'id' | 'sold'>;

export function isProduct(value: unknown): value is Product {
    if (typeof value !== 'object' || value === null) return false;
    const product = value as Record<string, unknown>;
    return Number.isSafeInteger(product['id']) && (product['id'] as number) > 0 &&
        typeof product['name'] === 'string' && product['name'].trim().length > 0 &&
        typeof product['category'] === 'string' &&
        Number.isSafeInteger(product['purchasePrice']) && (product['purchasePrice'] as number) > 0 &&
        Number.isSafeInteger(product['sellingPrice']) && (product['sellingPrice'] as number) > 0 &&
        Number.isSafeInteger(product['stock']) && (product['stock'] as number) >= 0 &&
        Number.isSafeInteger(product['sold']) && (product['sold'] as number) >= 0 &&
        (product['imageUrl'] === undefined || typeof product['imageUrl'] === 'string');
}
