import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CartItemData {
  id: string;
  id_cart: string;
  id_variant: string;
  quantity: number;
  price: number;
  subtotal: number;
  variant: {
    id: string;
    size: string;
    color?: string | null;
    condition: string;
    price: number;
    stock: number;
    image?: string | null;
  } | null;
  product: {
    id: string;
    title: string;
    slug?: string;
    status: string;
    brand: string;
    category: string;
    seller: {
      id: string;
      username: string;
      avatarUrl?: string | null;
    };
  } | null;
}

export interface CartData {
  id: string;
  id_user: string;
  total_price: number;
  total_items: number;
  updatedAt?: string;
  items: CartItemData[];
}

export interface CartApiResponse {
  success: boolean;
  data: CartData;
}

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/cart`;

  private httpOptions = {
    withCredentials: true,
  };

  private cartSignal = signal<CartData | null>(null);
  private loadingSignal = signal<boolean>(false);

  readonly cart = this.cartSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly items = computed(() => this.cartSignal()?.items ?? []);
  readonly totalItems = computed(() => this.cartSignal()?.total_items ?? 0);
  readonly totalPrice = computed(() => this.cartSignal()?.total_price ?? 0);

  loadCart(): Observable<CartApiResponse> {
    this.loadingSignal.set(true);
    return this.http.get<CartApiResponse>(this.baseUrl, this.httpOptions).pipe(
      tap({
        next: (res) => {
          if (res.success && res.data) {
            this.cartSignal.set(res.data);
          }
          this.loadingSignal.set(false);
        },
        error: () => {
          this.loadingSignal.set(false);
        },
      })
    );
  }

  private buildIdempotentOptions(idempotencyKey?: string) {
    const key =
      idempotencyKey ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

    return {
      ...this.httpOptions,
      headers: {
        'Idempotency-Key': key,
      },
    };
  }

  addItem(id_variant: string, quantity = 1, idempotencyKey?: string): Observable<CartApiResponse> {
    return this.http
      .post<CartApiResponse>(
        `${this.baseUrl}/items`,
        { id_variant, quantity },
        this.buildIdempotentOptions(idempotencyKey)
      )
      .pipe(
        tap((res) => {
          if (res.success && res.data) {
            this.cartSignal.set(res.data);
          }
        })
      );
  }

  updateQuantity(variantId: string, quantity: number, idempotencyKey?: string): Observable<CartApiResponse> {
    return this.http
      .patch<CartApiResponse>(
        `${this.baseUrl}/items/${variantId}`,
        { quantity },
        this.buildIdempotentOptions(idempotencyKey)
      )
      .pipe(
        tap((res) => {
          if (res.success && res.data) {
            this.cartSignal.set(res.data);
          }
        })
      );
  }

  removeItem(variantId: string, idempotencyKey?: string): Observable<CartApiResponse> {
    return this.http
      .delete<CartApiResponse>(
        `${this.baseUrl}/items/${variantId}`,
        this.buildIdempotentOptions(idempotencyKey)
      )
      .pipe(
        tap((res) => {
          if (res.success && res.data) {
            this.cartSignal.set(res.data);
          }
        })
      );
  }

  clearCart(idempotencyKey?: string): Observable<CartApiResponse> {
    return this.http
      .delete<CartApiResponse>(this.baseUrl, this.buildIdempotentOptions(idempotencyKey))
      .pipe(
        tap((res) => {
          if (res.success && res.data) {
            this.cartSignal.set(res.data);
          }
        })
      );
  }

  resetLocalCart(): void {
    this.cartSignal.set(null);
  }
}
