import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface BookingBuyer {
  id: string;
  username: string;
  email: string;
  name?: string | null;
  avatar?: string | null;
}

export interface BookingOrderSummary {
  id: string;
  total_price: number;
  total_items: number;
  status: 'PENDING' | 'PAID' | 'CONFIRMED' | 'CANCELLED' | string;
  createdAt: string;
  payment?: {
    id: string;
    status: string;
    paidAt?: string | null;
  } | null;
}

export interface BookingProductSummary {
  id: string;
  title: string;
  slug: string;
  brand: string | null;
  category: string | null;
  size: string | null;
  condition: string | null;
  image: string | null;
  seller: {
    id: string;
    username: string;
    name?: string | null;
  } | null;
}

export interface BookingItem {
  id: string;
  orderId: string;
  userId: string;
  variantId: string;
  quantity: number;
  price: number;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | string;
  createdAt: string;
  updatedAt?: string;
  buyer: BookingBuyer | null;
  order: BookingOrderSummary | null;
  product: BookingProductSummary | null;
}

export interface CreateOrderFromCartResponse {
  order: BookingOrderSummary;
  items: Array<{
    id: string;
    orderId: string;
    variantId: string;
    quantity: number;
    price: number;
    subtotal: number;
  }>;
  bookings: Array<{
    id: string;
    userId: string;
    orderId: string;
    variantId: string;
    status: string;
    createdAt: string;
  }>;
}

@Injectable({
  providedIn: 'root',
})
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly ordersUrl = `${environment.apiUrl}/orders`;
  private readonly bookingsUrl = `${environment.apiUrl}/bookings`;

  createOrderFromCart(idempotencyKey?: string): Observable<CreateOrderFromCartResponse> {
    const key =
      idempotencyKey ??
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `order-${Date.now()}-${Math.random().toString(36).slice(2)}`);

    const headers = new HttpHeaders({
      'Idempotency-Key': key,
    });

    return this.http
      .post<{ success: boolean; data: CreateOrderFromCartResponse }>(
        `${this.ordersUrl}/from-cart`,
        {},
        { withCredentials: true, headers }
      )
      .pipe(map((res) => res.data));
  }

  getMyBookings(): Observable<BookingItem[]> {
    return this.http
      .get<{ success: boolean; data: BookingItem[] }>(`${this.bookingsUrl}/me`, {
        withCredentials: true,
      })
      .pipe(map((res) => res.data ?? []));
  }

  getAllBookings(): Observable<BookingItem[]> {
    return this.http
      .get<{ success: boolean; data: BookingItem[] }>(this.bookingsUrl, {
        withCredentials: true,
      })
      .pipe(map((res) => res.data ?? []));
  }
}
