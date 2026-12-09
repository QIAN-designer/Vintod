import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subscription, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SocketService } from '../services/socket.service';

export type NotificationType = 'NEW_OFFER' | 'OFFER_UPDATED' | 'ORDER_PAID' | 'NEW_REVIEW';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType | string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationsResponse {
  success: boolean;
  data: {
    notifications: AppNotification[];
    unreadCount: number;
  };
}

@Injectable({
  providedIn: 'root',
})
export class NotificationsStore {
  private readonly http = inject(HttpClient);
  private readonly socketService = inject(SocketService);
  private readonly apiUrl = `${environment.apiUrl}/notifications`;

  readonly notifications = signal<AppNotification[]>([]);
  readonly loading = signal<boolean>(false);
  readonly unreadCount = computed(
    () => this.notifications().filter((n) => !n.isRead).length
  );

  private realtimeSub: Subscription | null = null;

  initRealtime(): void {
    this.socketService.connect();
    if (this.realtimeSub) return;

    this.realtimeSub = this.socketService
      .on<AppNotification>('new_notification')
      .subscribe((incoming) => {
        if (!incoming?.id) return;
        this.notifications.update((list) => {
          const withoutDup = list.filter((item) => item.id !== incoming.id);
          return [incoming, ...withoutDup].slice(0, 30);
        });
      });
  }

  loadNotifications(): Observable<NotificationsResponse> {
    this.loading.set(true);
    return this.http
      .get<NotificationsResponse>(this.apiUrl, { withCredentials: true })
      .pipe(
        tap({
          next: (res) => {
            this.notifications.set(res?.data?.notifications || []);
            this.loading.set(false);
          },
          error: () => {
            this.loading.set(false);
          },
        })
      );
  }

  markAsRead(id: string): void {
    const target = this.notifications().find((n) => n.id === id);
    if (!target || target.isRead) return;

    // Actualización optimista
    this.notifications.update((list) =>
      list.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );

    this.http
      .patch(`${this.apiUrl}/${id}/read`, {}, { withCredentials: true })
      .subscribe({ error: () => {} });
  }

  markAllAsRead(): void {
    if (this.unreadCount() === 0) return;

    this.notifications.update((list) =>
      list.map((item) => ({ ...item, isRead: true }))
    );

    this.http
      .patch(`${this.apiUrl}/read-all`, {}, { withCredentials: true })
      .subscribe({ error: () => {} });
  }

  reset(): void {
    this.notifications.set([]);
    this.loading.set(false);
  }
}
