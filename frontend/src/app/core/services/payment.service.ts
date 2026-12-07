import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface OrderItemDetail {
  id: string;
  orderId: string;
  variantId: string;
  quantity: number;
  price: number;
  subtotal: number;
  variant: {
    id: string;
    size: string;
    color?: string | null;
    condition: string;
    image?: string | null;
  } | null;
  product: {
    id: string;
    title: string;
    slug?: string;
    status: string;
    brand: string;
    category: string;
    sellerId: string;
    seller: {
      id: string;
      username: string;
    };
  } | null;
}

export interface PaymentSummary {
  id: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | string;
  amount: number;
  currency: string;
  paidAt?: string | null;
}

export interface OrderDetail {
  id: string;
  userId: string;
  total_price: number;
  total_items: number;
  status: 'PENDING' | 'PAID' | 'CONFIRMED' | 'CANCELLED' | string;
  createdAt: string;
  updatedAt?: string;
  items: OrderItemDetail[];
  payment: PaymentSummary | null;
}

export interface PaymentIntentResponse {
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
  currency: string;
  status: string;
}

export interface ConfirmPaymentResponse {
  order: OrderDetail;
  payment: PaymentSummary;
  alreadyPaid: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly ordersUrl = `${environment.apiUrl}/orders`;
  private readonly paymentsUrl = `${environment.apiUrl}/payments`;

  getOrderById(orderId: string): Observable<OrderDetail> {
    return this.http
      .get<{ success: boolean; data: OrderDetail }>(`${this.ordersUrl}/${orderId}`, {
        withCredentials: true,
      })
      .pipe(map((res) => res.data));
  }

  createOrReusePaymentIntent(orderId: string): Observable<PaymentIntentResponse> {
    return this.http
      .post<{ success: boolean; data: PaymentIntentResponse }>(
        `${this.paymentsUrl}/${orderId}/intent`,
        {},
        { withCredentials: true }
      )
      .pipe(map((res) => res.data));
  }

  confirmPayment(orderId: string): Observable<ConfirmPaymentResponse> {
    return this.http
      .post<{ success: boolean; data: ConfirmPaymentResponse }>(
        `${this.paymentsUrl}/${orderId}/confirm`,
        {},
        { withCredentials: true }
      )
      .pipe(map((res) => res.data));
  }
}
