import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SocketService {
  private socket: Socket | null = null;
  private readonly eventSubjects = new Map<string, Subject<any>>();

  private get socketUrl(): string {
    return environment.apiUrl.replace(/\/api\/?$/, '');
  }

  connect(): void {
    if (this.socket?.connected) return;

    if (!this.socket) {
      this.socket = io(this.socketUrl, {
        withCredentials: true,
        transports: ['websocket', 'polling'],
        autoConnect: true,
      });

      this.eventSubjects.forEach((subject, eventName) => {
        this.socket?.on(eventName, (payload: any) => subject.next(payload));
      });
    } else {
      this.socket.connect();
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  joinConversation(conversationId: string): void {
    if (!conversationId) return;
    this.connect();
    this.socket?.emit('join_conversation', conversationId);
  }

  leaveConversation(conversationId: string): void {
    if (!conversationId) return;
    this.socket?.emit('leave_conversation', conversationId);
  }

  on<T = any>(eventName: string): Observable<T> {
    let subject = this.eventSubjects.get(eventName);
    if (!subject) {
      subject = new Subject<T>();
      this.eventSubjects.set(eventName, subject);
      if (this.socket) {
        this.socket.on(eventName, (payload: T) => subject!.next(payload));
      }
    }
    return subject.asObservable();
  }
}
