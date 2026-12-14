import { Product } from './product.model';
import { Transaction } from './transaction.model';

export interface Branch {
  id: number;
  name: string;
  address: string;
  openingHours: string;
  latitude: number;
  longitude: number;
}

export interface ApiTransaction extends Transaction {
  branchId: number;
}

export function isApiTransaction(value: unknown): value is ApiTransaction {
  if (typeof value !== 'object' || value === null) return false;
  const transaction = value as Record<string, unknown>;
  if (typeof transaction['id'] !== 'string' || !transaction['id'].trim() ||
      !isInteger(transaction['branchId'], 1) ||
      typeof transaction['createdAt'] !== 'string' || !Number.isFinite(Date.parse(transaction['createdAt'])) ||
      !Array.isArray(transaction['lines']) || transaction['lines'].length === 0 ||
      !isInteger(transaction['total'], 1) || !isInteger(transaction['profit'])) return false;
  let total = 0;
  let profit = 0;
  for (const value of transaction['lines']) {
    if (typeof value !== 'object' || value === null) return false;
    const line = value as Record<string, unknown>;
    if (!isInteger(line['productId'], 1) || typeof line['productName'] !== 'string' || !line['productName'].trim() ||
        !isInteger(line['purchasePrice'], 1) || !isInteger(line['price'], 1) || !isInteger(line['quantity'], 1) ||
        !isInteger(line['subtotal'], 1) || !isInteger(line['profit']) ||
        line['subtotal'] !== line['price'] * line['quantity'] ||
        line['profit'] !== (line['price'] - line['purchasePrice']) * line['quantity']) return false;
    total += line['subtotal'];
    profit += line['profit'];
  }
  return total === transaction['total'] && profit === transaction['profit'];
}

function isInteger(value: unknown, minimum = -Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum;
}

export interface CheckoutItem {
  productId: number;
  quantity: number;
}

export interface CheckoutPayload {
  branchId: number;
  requestId: string;
  items: CheckoutItem[];
}

export interface ApiErrorPayload {
  message: string;
}

export interface ImageUploadResponse {
  imageUrl: string;
}

export interface CatalogSnapshot {
  version: 1;
  savedAt: string;
  products: Product[];
}

export interface CatalogCache {
  read(): Promise<CatalogSnapshot | undefined>;
  replace(snapshot: CatalogSnapshot): Promise<void>;
}
