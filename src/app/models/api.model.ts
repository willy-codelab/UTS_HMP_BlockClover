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
