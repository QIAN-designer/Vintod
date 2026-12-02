import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subscription, map, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SocketService } from '../../../core/services/socket.service';
import { AuthStore } from '../../../core/auth/auth.store';
import {
  ChatMessage,
  ConversationSummary,
  OfferUpdatedEvent,
} from '../models/chat.model';

@Injectable({
  providedIn: 'root',
})
export class ChatStore {
  private readonly http = inject(HttpClient);
  private readonly socket = inject(SocketService);
  private readonly authStore = inject(AuthStore);
  private readonly apiUrl = `${environment.apiUrl}/conversations`;

  conversations = signal<ConversationSummary[]>([]);
  activeConversation = signal<ConversationSummary | null>(null);
  messages = signal<ChatMessage[]>([]);
  loading = signal<boolean>(false);
  loadingMessages = signal<boolean>(false);
  sending = signal<boolean>(false);

  unreadTotal = computed(() =>
    this.conversations().reduce((sum, c) => sum + (c.unreadCount || 0), 0)
  );

  private realtimeSub: Subscription | null = null;
  private joinedConversationId: string | null = null;

  initRealtime(): void {
    if (!this.authStore.isAuthenticated()) return;
    this.socket.connect();

    if (this.realtimeSub) return;

    this.realtimeSub = new Subscription();

    this.realtimeSub.add(
      this.socket.on<ChatMessage>('new_message').subscribe((msg) => {
        this.handleIncomingMessage(msg);
      })
    );

    this.realtimeSub.add(
      this.socket.on<OfferUpdatedEvent>('offer_updated').subscribe((ev) => {
        this.handleOfferUpdated(ev);
      })
    );

    this.realtimeSub.add(
      this.socket
        .on<{ conversationId: string; readerId: string }>('messages_read')
        .subscribe(({ conversationId, readerId }) => {
          const currentUserId = this.authStore.user()?.id;
          if (readerId !== currentUserId && this.activeConversation()?.id === conversationId) {
            this.messages.update((list) =>
              list.map((m) => (m.senderId === currentUserId ? { ...m, isRead: true } : m))
            );
          }
        })
    );
  }

  disconnectRealtime(): void {
    if (this.joinedConversationId) {
      this.socket.leaveConversation(this.joinedConversationId);
      this.joinedConversationId = null;
    }
    this.realtimeSub?.unsubscribe();
    this.realtimeSub = null;
    this.socket.disconnect();
  }

  loadConversations(): Observable<ConversationSummary[]> {
    this.loading.set(true);
    return this.http
      .get<{ success: boolean; data: ConversationSummary[] }>(this.apiUrl, {
        withCredentials: true,
      })
      .pipe(
        map((res) => res.data ?? []),
        tap({
          next: (list) => {
            this.conversations.set(list);
            this.loading.set(false);
          },
          error: () => this.loading.set(false),
        })
      );
  }

  startOrGetConversation(productId: string): Observable<ConversationSummary> {
    return this.http
      .post<{ success: boolean; data: ConversationSummary }>(
        this.apiUrl,
        { productId },
        { withCredentials: true }
      )
      .pipe(
        map((res) => res.data),
        tap((conv) => {
          this.upsertConversation(conv);
        })
      );
  }

  openConversation(conversationId: string): Observable<{
    conversation: ConversationSummary;
    messages: ChatMessage[];
  }> {
    this.initRealtime();

    if (this.joinedConversationId && this.joinedConversationId !== conversationId) {
      this.socket.leaveConversation(this.joinedConversationId);
    }
    this.joinedConversationId = conversationId;
    this.socket.joinConversation(conversationId);

    this.loadingMessages.set(true);
    return this.http
      .get<{
        success: boolean;
        data: { conversation: ConversationSummary; messages: ChatMessage[] };
      }>(`${this.apiUrl}/${conversationId}/messages`, { withCredentials: true })
      .pipe(
        map((res) => res.data),
        tap({
          next: ({ conversation, messages }) => {
            this.activeConversation.set(conversation);
            this.messages.set(messages);
            this.conversations.update((list) =>
              list.map((c) => (c.id === conversation.id ? { ...c, ...conversation, unreadCount: 0 } : c))
            );
            this.loadingMessages.set(false);
          },
          error: () => this.loadingMessages.set(false),
        })
      );
  }

  sendText(conversationId: string, content: string): Observable<ChatMessage> {
    this.sending.set(true);
    return this.http
      .post<{ success: boolean; data: ChatMessage }>(
        `${this.apiUrl}/${conversationId}/messages`,
        { content },
        { withCredentials: true }
      )
      .pipe(
        map((res) => res.data),
        tap({
          next: (msg) => {
            this.handleIncomingMessage(msg);
            this.sending.set(false);
          },
          error: () => this.sending.set(false),
        })
      );
  }

  sendOffer(
    conversationId: string,
    offerAmount: number,
    content?: string
  ): Observable<ChatMessage> {
    this.sending.set(true);
    return this.http
      .post<{ success: boolean; data: ChatMessage }>(
        `${this.apiUrl}/${conversationId}/offers`,
        { offerAmount, content },
        { withCredentials: true }
      )
      .pipe(
        map((res) => res.data),
        tap({
          next: (msg) => {
            // Mark any previous pending offer in local state as COUNTERED
            if (this.activeConversation()?.id === conversationId) {
              this.messages.update((list) =>
                list.map((m) =>
                  m.type === 'OFFER' && m.offerStatus === 'PENDING'
                    ? { ...m, offerStatus: 'COUNTERED' }
                    : m
                )
              );
            }
            this.handleIncomingMessage(msg);
            this.sending.set(false);
          },
          error: () => this.sending.set(false),
        })
      );
  }

  respondToOffer(
    conversationId: string,
    messageId: string,
    action: 'ACCEPT' | 'REJECT' | 'COUNTER',
    counterAmount?: number
  ): Observable<OfferUpdatedEvent> {
    this.sending.set(true);
    return this.http
      .patch<{ success: boolean; data: OfferUpdatedEvent }>(
        `${this.apiUrl}/${conversationId}/offers/${messageId}`,
        { action, counterAmount },
        { withCredentials: true }
      )
      .pipe(
        map((res) => res.data),
        tap({
          next: (ev) => {
            this.handleOfferUpdated(ev);
            if (ev.counterMessage) {
              this.handleIncomingMessage(ev.counterMessage);
            }
            this.sending.set(false);
          },
          error: () => this.sending.set(false),
        })
      );
  }

  reset(): void {
    this.disconnectRealtime();
    this.conversations.set([]);
    this.activeConversation.set(null);
    this.messages.set([]);
  }

  private handleIncomingMessage(msg: ChatMessage): void {
    const currentUserId = this.authStore.user()?.id;
    const isActive = this.activeConversation()?.id === msg.conversationId;

    if (isActive) {
      this.messages.update((list) => {
        if (list.some((m) => m.id === msg.id)) return list;
        return [...list, msg];
      });
    }

    const exists = this.conversations().some((c) => c.id === msg.conversationId);
    if (!exists) {
      this.loadConversations().subscribe({ error: () => {} });
      return;
    }

    this.conversations.update((list) => {
      const updated = list.map((c) => {
        if (c.id !== msg.conversationId) return c;
        const shouldIncrementUnread = !isActive && msg.senderId !== currentUserId;
        return {
          ...c,
          lastMessage: msg,
          lastMessageAt: msg.createdAt,
          unreadCount: shouldIncrementUnread ? (c.unreadCount || 0) + 1 : c.unreadCount,
        };
      });
      return updated.sort(
        (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );
    });
  }

  private handleOfferUpdated(ev: OfferUpdatedEvent): void {
    if (this.activeConversation()?.id === ev.conversationId) {
      this.messages.update((list) =>
        list.map((m) => (m.id === ev.message.id ? { ...m, ...ev.message } : m))
      );
      if (ev.agreedPrice !== undefined) {
        this.activeConversation.update((conv) =>
          conv ? { ...conv, agreedPrice: ev.agreedPrice } : conv
        );
      }
    }

    this.conversations.update((list) =>
      list.map((c) =>
        c.id === ev.conversationId
          ? {
              ...c,
              agreedPrice: ev.agreedPrice ?? c.agreedPrice,
              lastMessage: c.lastMessage?.id === ev.message.id ? ev.message : c.lastMessage,
            }
          : c
      )
    );
  }

  private upsertConversation(conv: ConversationSummary): void {
    this.conversations.update((list) => {
      const idx = list.findIndex((c) => c.id === conv.id);
      if (idx === -1) return [conv, ...list];
      const next = [...list];
      next[idx] = { ...next[idx], ...conv };
      return next;
    });
  }
}
