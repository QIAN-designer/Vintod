import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatStore } from '../../store/chat.store';
import { AuthStore } from '../../../../core/auth/auth.store';
import { CartService } from '../../../../core/services/cart.service';
import { ChatMessage, ConversationSummary } from '../../models/chat.model';
import { MakeOfferModalComponent } from '../../components/make-offer-modal/make-offer-modal.component';

type InboxFilter = 'ALL' | 'BUYING' | 'SELLING';

@Component({
  selector: 'app-messages-page',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    FormsModule,
    RouterLink,
    MakeOfferModalComponent,
  ],
  template: `
    <section class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-8 text-slate-900 dark:text-stone-100">
      <div
        class="grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-7rem)] min-h-[560px] rounded-3xl overflow-hidden bg-white/80 dark:bg-[#111e21]/85 backdrop-blur-md border border-white/60 dark:border-white/10 shadow-lg"
      >
        <!-- COLUMNA IZQUIERDA: BANDEJA DE ENTRADA -->
        <aside
          class="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200/70 dark:border-white/10 flex flex-col min-h-0"
          [class.hidden]="!!chatStore.activeConversation()"
          [class.lg:flex]="true"
        >
          <!-- Cabecera y búsqueda -->
          <div class="p-4 border-b border-slate-200/70 dark:border-white/10 space-y-3">
            <div class="flex items-center justify-between">
              <h1 class="text-lg font-extrabold tracking-tight flex items-center gap-2">
                <span class="material-symbols-outlined text-[#007782] dark:text-teal-300 text-[22px]">
                  chat
                </span>
                <span>Mensajes</span>
              </h1>
              @if (chatStore.unreadTotal() > 0) {
                <span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#007782] text-white">
                  {{ chatStore.unreadTotal() }} sin leer
                </span>
              }
            </div>

            <div class="relative">
              <span class="material-symbols-outlined text-[18px] text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event)"
                placeholder="Buscar por usuario o prenda..."
                class="w-full pl-10 pr-4 py-2 text-sm bg-white/90 dark:bg-[#16262b] border border-slate-200/80 dark:border-white/10 rounded-full focus:outline-none focus:ring-2 focus:ring-[#007782]"
              />
            </div>

            <!-- Pestañas Todos / Comprando / Vendiendo -->
            <div class="grid grid-cols-3 gap-1 bg-slate-100/80 dark:bg-[#0d171a] p-1 rounded-full text-xs font-bold">
              <button
                type="button"
                (click)="inboxFilter.set('ALL')"
                class="py-1.5 rounded-full transition-all cursor-pointer"
                [ngClass]="
                  inboxFilter() === 'ALL'
                    ? 'bg-[#007782] text-white shadow-2xs'
                    : 'text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100'
                "
              >
                Todos
              </button>
              <button
                type="button"
                (click)="inboxFilter.set('BUYING')"
                class="py-1.5 rounded-full transition-all cursor-pointer"
                [ngClass]="
                  inboxFilter() === 'BUYING'
                    ? 'bg-[#007782] text-white shadow-2xs'
                    : 'text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100'
                "
              >
                Comprando
              </button>
              <button
                type="button"
                (click)="inboxFilter.set('SELLING')"
                class="py-1.5 rounded-full transition-all cursor-pointer"
                [ngClass]="
                  inboxFilter() === 'SELLING'
                    ? 'bg-[#007782] text-white shadow-2xs'
                    : 'text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100'
                "
              >
                Vendiendo
              </button>
            </div>
          </div>

          <!-- Lista de conversaciones -->
          <div class="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
            @if (chatStore.loading() && chatStore.conversations().length === 0) {
              <div class="p-4 space-y-3 animate-pulse">
                @for (i of [1, 2, 3, 4]; track i) {
                  <div class="h-16 rounded-2xl bg-slate-200/70 dark:bg-white/5"></div>
                }
              </div>
            } @else if (filteredConversations().length === 0) {
              <div class="p-8 text-center space-y-2">
                <div class="w-12 h-12 rounded-full bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-teal-300 mx-auto flex items-center justify-center">
                  <span class="material-symbols-outlined text-2xl">forum</span>
                </div>
                <p class="text-sm font-bold">No hay conversaciones</p>
                <p class="text-xs text-slate-500 dark:text-stone-400">
                  Entra en cualquier prenda del catálogo para preguntar al vendedor o hacer una oferta.
                </p>
              </div>
            } @else {
              @for (conv of filteredConversations(); track conv.id) {
                <button
                  type="button"
                  (click)="selectConversation(conv)"
                  class="w-full p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer hover:bg-[#007782]/5 dark:hover:bg-white/5"
                  [ngClass]="
                    chatStore.activeConversation()?.id === conv.id
                      ? 'bg-[#007782]/10 dark:bg-[#007782]/20'
                      : ''
                  "
                >
                  <!-- Avatar interlocutor -->
                  <img
                    [src]="conv.otherUser?.avatarUrl || 'https://ui-avatars.com/api/?name=' + (conv.otherUser?.username || 'U') + '&background=007782&color=fff'"
                    [alt]="conv.otherUser?.username || 'Usuario'"
                    class="w-11 h-11 rounded-full object-cover shrink-0 ring-2 ring-white/70 dark:ring-white/10"
                  />

                  <!-- Texto -->
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-sm font-bold truncate">
                        &#64;{{ conv.otherUser?.username || 'usuario' }}
                      </p>
                      <span class="text-[11px] text-slate-400 dark:text-stone-500 shrink-0">
                        {{ conv.lastMessageAt | date:'HH:mm' }}
                      </span>
                    </div>
                    <p class="text-xs font-semibold text-[#007782] dark:text-teal-300 truncate">
                      {{ conv.product?.title || 'Prenda' }}
                    </p>
                    <div class="flex items-center justify-between gap-2 mt-0.5">
                      <p class="text-xs text-slate-500 dark:text-stone-400 truncate">
                        {{ getLastMessagePreview(conv) }}
                      </p>
                      @if (conv.unreadCount > 0) {
                        <span class="min-w-5 h-5 px-1.5 rounded-full bg-[#007782] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                          {{ conv.unreadCount }}
                        </span>
                      }
                    </div>
                  </div>

                  <!-- Miniatura prenda -->
                  <img
                    [src]="conv.product?.image || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=200&auto=format&fit=crop&q=80'"
                    [alt]="conv.product?.title || 'Prenda'"
                    class="w-12 h-12 rounded-xl object-cover bg-slate-100 dark:bg-stone-800 shrink-0"
                  />
                </button>
              }
            }
          </div>
        </aside>

        <!-- COLUMNA DERECHA: HILO DE CONVERSACIÓN -->
        <main
          class="lg:col-span-8 flex flex-col min-h-0"
          [class.hidden]="!chatStore.activeConversation()"
          [class.lg:flex]="true"
        >
          @if (chatStore.activeConversation(); as conv) {
            <!-- Cabecera fija de prenda -->
            <header class="p-3.5 sm:p-4 border-b border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-[#111e21]/90 flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  (click)="backToInbox()"
                  class="lg:hidden w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                  aria-label="Volver"
                >
                  <span class="material-symbols-outlined text-[20px]">arrow_back</span>
                </button>

                <a
                  [routerLink]="['/products', conv.product?.slug || conv.product?.id]"
                  class="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 dark:bg-stone-800 shrink-0 block"
                >
                  <img
                    [src]="conv.product?.image || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=200&auto=format&fit=crop&q=80'"
                    [alt]="conv.product?.title || 'Prenda'"
                    class="w-full h-full object-cover"
                  />
                </a>

                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <a
                      [routerLink]="['/products', conv.product?.slug || conv.product?.id]"
                      class="text-sm sm:text-base font-extrabold hover:text-[#007782] dark:hover:text-teal-300 truncate transition-colors"
                    >
                      {{ conv.product?.title || 'Prenda' }}
                    </a>
                    <span class="text-xs text-slate-500 dark:text-stone-400 hidden sm:inline">
                      · &#64;{{ conv.otherUser?.username }}
                    </span>
                  </div>

                  <div class="flex items-center gap-2 mt-0.5">
                    @if (conv.agreedPrice !== null) {
                      <span class="text-xs line-through text-slate-400 tabular-nums">
                        {{ conv.product?.price | currency:'EUR':'symbol':'1.2-2' }}
                      </span>
                      <span class="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {{ conv.agreedPrice | currency:'EUR':'symbol':'1.2-2' }}
                      </span>
                      <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        Precio acordado
                      </span>
                    } @else {
                      <span class="text-sm font-black text-slate-900 dark:text-stone-100 tabular-nums">
                        {{ conv.product?.price | currency:'EUR':'symbol':'1.2-2' }}
                      </span>
                    }
                  </div>
                </div>
              </div>

              <!-- Botón Añadir al carrito (solo comprador) -->
              @if (conv.role === 'BUYER' && conv.product?.status === 'available' && conv.product?.variantId) {
                <button
                  type="button"
                  (click)="addToCartFromChat(conv)"
                  [disabled]="addingToCart()"
                  class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#007782] hover:bg-[#005f69] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-xs transition-all cursor-pointer"
                >
                  <span class="material-symbols-outlined text-[18px]">add_shopping_cart</span>
                  <span>
                    {{ addingToCart() ? 'Añadiendo...' : 'Añadir al carrito' }}
                  </span>
                </button>
              }
            </header>

            <!-- Mensajes -->
            <div #messagesContainer class="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              @if (chatStore.loadingMessages()) {
                <div class="space-y-3 animate-pulse">
                  <div class="h-12 w-2/3 rounded-2xl bg-slate-200/70 dark:bg-white/5"></div>
                  <div class="h-12 w-1/2 ml-auto rounded-2xl bg-[#007782]/20"></div>
                </div>
              } @else if (chatStore.messages().length === 0) {
                <div class="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                  <span class="material-symbols-outlined text-4xl text-[#007782]/50">waving_hand</span>
                  <p class="text-sm font-bold">Inicia la conversación</p>
                  <p class="text-xs text-slate-500 dark:text-stone-400 max-w-xs">
                    Pregunta cualquier detalle sobre la prenda o envía una oferta de precio directamente.
                  </p>
                </div>
              } @else {
                @for (msg of chatStore.messages(); track msg.id) {
                  @if (msg.type === 'OFFER') {
                    <!-- TARJETA INTERACTIVA DE OFERTA -->
                    <div
                      class="flex"
                      [class.justify-end]="isMine(msg)"
                      [class.justify-start]="!isMine(msg)"
                    >
                      <div class="w-full max-w-sm rounded-2xl p-4 border border-[#007782]/30 bg-[#f8f3ed]/90 dark:bg-[#15262b] shadow-xs space-y-3">
                        <div class="flex items-center justify-between gap-2">
                          <span class="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#007782] dark:text-teal-300">
                            <span class="material-symbols-outlined text-[16px]">sell</span>
                            <span>Oferta de precio</span>
                          </span>
                          <span
                            class="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                            [ngClass]="getOfferBadgeClass(msg.offerStatus)"
                          >
                            {{ getOfferStatusLabel(msg.offerStatus) }}
                          </span>
                        </div>

                        <div class="flex items-baseline gap-2.5">
                          <span class="text-2xl font-black text-slate-900 dark:text-stone-100 tabular-nums">
                            {{ msg.offerAmount | currency:'EUR':'symbol':'1.2-2' }}
                          </span>
                          <span class="text-sm line-through text-slate-400 tabular-nums">
                            {{ conv.product?.price | currency:'EUR':'symbol':'1.2-2' }}
                          </span>
                        </div>

                        @if (msg.content) {
                          <p class="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
                            “{{ msg.content }}”
                          </p>
                        }

                        <!-- Acciones para el receptor si está PENDING -->
                        @if (!isMine(msg) && msg.offerStatus === 'PENDING') {
                          <div class="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              (click)="onRespondOffer(conv.id, msg, 'ACCEPT')"
                              [disabled]="chatStore.sending()"
                              class="flex-1 py-2 px-3 rounded-xl bg-[#007782] hover:bg-[#005f69] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              Aceptar
                            </button>
                            <button
                              type="button"
                              (click)="onRespondOffer(conv.id, msg, 'REJECT')"
                              [disabled]="chatStore.sending()"
                              class="flex-1 py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              Rechazar
                            </button>
                            <button
                              type="button"
                              (click)="openCounterModal(msg)"
                              [disabled]="chatStore.sending()"
                              class="w-full sm:w-auto py-2 px-3 rounded-xl border border-slate-300 dark:border-white/15 hover:border-[#007782] text-slate-700 dark:text-stone-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              Contraofertar
                            </button>
                          </div>
                        }

                        <p class="text-[10px] text-slate-400 dark:text-stone-500 text-right">
                          {{ msg.createdAt | date:'dd/MM HH:mm' }}
                        </p>
                      </div>
                    </div>
                  } @else {
                    <!-- BURBUJA DE TEXTO -->
                    <div
                      class="flex"
                      [class.justify-end]="isMine(msg)"
                      [class.justify-start]="!isMine(msg)"
                    >
                      <div
                        class="max-w-[78%] px-4 py-2.5 text-sm shadow-2xs space-y-1"
                        [ngClass]="
                          isMine(msg)
                            ? 'bg-[#007782] text-white rounded-2xl rounded-br-sm'
                            : 'bg-white/90 dark:bg-[#16262b] text-slate-800 dark:text-slate-100 border border-slate-200/60 dark:border-white/10 rounded-2xl rounded-bl-sm'
                        "
                      >
                        <p class="whitespace-pre-wrap break-words leading-relaxed">{{ msg.content }}</p>
                        <p
                          class="text-[10px] text-right"
                          [ngClass]="isMine(msg) ? 'text-white/75' : 'text-slate-400 dark:text-stone-500'"
                        >
                          {{ msg.createdAt | date:'HH:mm' }}
                          @if (isMine(msg) && msg.isRead) { · Leído }
                        </p>
                      </div>
                    </div>
                  }
                }
              }
            </div>

            <!-- Barra inferior de envío -->
            <form
              (ngSubmit)="sendMessage()"
              class="p-3 sm:p-4 border-t border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-[#111e21]/90 flex items-center gap-2"
            >
              @if (conv.product?.status === 'available') {
                <button
                  type="button"
                  (click)="openOfferModal()"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border-2 border-[#007782] text-[#007782] dark:text-teal-300 hover:bg-[#007782]/10 text-xs font-bold shrink-0 transition-colors cursor-pointer"
                  title="Hacer una oferta"
                >
                  <span class="material-symbols-outlined text-[18px]">sell</span>
                  <span class="hidden sm:inline">Hacer oferta</span>
                </button>
              }

              <input
                type="text"
                name="draftMessage"
                [ngModel]="draftText()"
                (ngModelChange)="draftText.set($event)"
                placeholder="Escribe un mensaje..."
                autocomplete="off"
                class="flex-1 px-4 py-2.5 text-sm bg-white dark:bg-[#16262b] border border-slate-200 dark:border-white/15 rounded-full focus:outline-none focus:ring-2 focus:ring-[#007782]"
              />

              <button
                type="submit"
                [disabled]="chatStore.sending() || !draftText().trim()"
                class="w-10 h-10 rounded-full bg-[#007782] hover:bg-[#005f69] disabled:opacity-40 text-white flex items-center justify-center shrink-0 shadow-xs transition-all cursor-pointer"
                aria-label="Enviar mensaje"
              >
                <span class="material-symbols-outlined text-[20px]">send</span>
              </button>
            </form>
          } @else {
            <!-- Estado sin conversación seleccionada -->
            <div class="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-teal-300 flex items-center justify-center">
                <span class="material-symbols-outlined text-3xl">chat_bubble</span>
              </div>
              <h2 class="text-lg font-extrabold">Selecciona una conversación</h2>
              <p class="text-sm text-slate-500 dark:text-stone-400 max-w-sm">
                Elige un chat de la izquierda para ver los mensajes, negociar ofertas o añadir una prenda al carrito con el precio acordado.
              </p>
            </div>
          }
        </main>
      </div>

      <!-- Modal Hacer oferta / Contraofertar -->
      @if (chatStore.activeConversation(); as activeConv) {
        <app-make-offer-modal
          [open]="offerModalOpen()"
          [productTitle]="activeConv.product?.title || ''"
          [originalPrice]="activeConv.product?.price || 0"
          [submitting]="chatStore.sending()"
          [title]="counterTargetMessage() ? 'Enviar contraoferta' : 'Hacer una oferta'"
          [submitLabel]="counterTargetMessage() ? 'Enviar contraoferta' : 'Enviar oferta'"
          (closed)="closeOfferModal()"
          (submitted)="handleOfferSubmitted($event)"
        />
      }
    </section>
  `,
})
export class MessagesPageComponent implements OnInit, OnDestroy {
  chatStore = inject(ChatStore);
  private readonly authStore = inject(AuthStore);
  private readonly cartService = inject(CartService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  @ViewChild('messagesContainer') messagesContainer?: ElementRef<HTMLDivElement>;

  searchQuery = signal<string>('');
  inboxFilter = signal<InboxFilter>('ALL');
  draftText = signal<string>('');
  addingToCart = signal<boolean>(false);

  offerModalOpen = signal<boolean>(false);
  counterTargetMessage = signal<ChatMessage | null>(null);

  private routeSub?: Subscription;

  filteredConversations = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const filter = this.inboxFilter();

    return this.chatStore.conversations().filter((c) => {
      if (filter === 'BUYING' && c.role !== 'BUYER') return false;
      if (filter === 'SELLING' && c.role !== 'SELLER') return false;
      if (!q) return true;
      const haystack = [c.otherUser?.username, c.product?.title, c.product?.brand]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  });

  constructor() {
    effect(() => {
      this.chatStore.messages();
      setTimeout(() => this.scrollToBottom(), 40);
    });
  }

  ngOnInit(): void {
    this.chatStore.initRealtime();
    this.chatStore.loadConversations().subscribe({ error: () => {} });

    this.routeSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.chatStore.openConversation(id).subscribe({
          error: (err) => {
            Swal.fire({
              icon: 'error',
              title: 'No se pudo abrir el chat',
              text: err?.error?.message || 'Conversación no disponible.',
              confirmButtonColor: '#007782',
            });
            this.router.navigate(['/messages']);
          },
        });
      } else {
        this.chatStore.activeConversation.set(null);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  selectConversation(conv: ConversationSummary): void {
    this.router.navigate(['/messages', conv.id]);
  }

  backToInbox(): void {
    this.chatStore.activeConversation.set(null);
    this.router.navigate(['/messages']);
  }

  isMine(msg: ChatMessage): boolean {
    return msg.senderId === this.authStore.user()?.id;
  }

  getLastMessagePreview(conv: ConversationSummary): string {
    const msg = conv.lastMessage;
    if (!msg) return 'Sin mensajes aún';
    if (msg.type === 'OFFER' && msg.offerAmount !== null) {
      return `Oferta: ${msg.offerAmount.toFixed(2).replace('.', ',')} €`;
    }
    return msg.content || '';
  }

  getOfferStatusLabel(status: ChatMessage['offerStatus']): string {
    switch (status) {
      case 'ACCEPTED':
        return 'Aceptada ✓';
      case 'REJECTED':
        return 'Rechazada ✕';
      case 'COUNTERED':
        return 'Contraofertada';
      default:
        return 'Pendiente';
    }
  }

  getOfferBadgeClass(status: ChatMessage['offerStatus']): string {
    switch (status) {
      case 'ACCEPTED':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
      case 'REJECTED':
        return 'bg-rose-500/15 text-rose-600 dark:text-rose-400';
      case 'COUNTERED':
        return 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-stone-300';
      default:
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    }
  }

  sendMessage(): void {
    const conv = this.chatStore.activeConversation();
    const text = this.draftText().trim();
    if (!conv || !text) return;

    this.draftText.set('');
    this.chatStore.sendText(conv.id, text).subscribe({
      error: (err) => {
        this.draftText.set(text);
        Swal.fire({
          icon: 'error',
          title: 'Error al enviar',
          text: err?.error?.message || 'No se pudo enviar el mensaje.',
          confirmButtonColor: '#007782',
        });
      },
    });
  }

  openOfferModal(): void {
    this.counterTargetMessage.set(null);
    this.offerModalOpen.set(true);
  }

  openCounterModal(msg: ChatMessage): void {
    this.counterTargetMessage.set(msg);
    this.offerModalOpen.set(true);
  }

  closeOfferModal(): void {
    this.offerModalOpen.set(false);
    this.counterTargetMessage.set(null);
  }

  handleOfferSubmitted(ev: { amount: number; content?: string }): void {
    const conv = this.chatStore.activeConversation();
    if (!conv) return;

    const counterTarget = this.counterTargetMessage();
    if (counterTarget) {
      this.chatStore
        .respondToOffer(conv.id, counterTarget.id, 'COUNTER', ev.amount)
        .subscribe({
          next: () => this.closeOfferModal(),
          error: (err) => {
            Swal.fire({
              icon: 'error',
              title: 'No se pudo contraofertar',
              text: err?.error?.message || 'Revisa el importe introducido.',
              confirmButtonColor: '#007782',
            });
          },
        });
    } else {
      this.chatStore.sendOffer(conv.id, ev.amount, ev.content).subscribe({
        next: () => this.closeOfferModal(),
        error: (err) => {
          Swal.fire({
            icon: 'error',
            title: 'No se pudo enviar la oferta',
            text: err?.error?.message || 'Revisa el importe introducido.',
            confirmButtonColor: '#007782',
          });
        },
      });
    }
  }

  onRespondOffer(
    conversationId: string,
    msg: ChatMessage,
    action: 'ACCEPT' | 'REJECT'
  ): void {
    this.chatStore.respondToOffer(conversationId, msg.id, action).subscribe({
      next: () => {
        if (action === 'ACCEPT') {
          Swal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2200,
          }).fire({
            icon: 'success',
            title: `Oferta de ${msg.offerAmount?.toFixed(2)} € aceptada`,
          });
        }
      },
      error: (err) => {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: err?.error?.message || 'No se pudo actualizar la oferta.',
          confirmButtonColor: '#007782',
        });
      },
    });
  }

  addToCartFromChat(conv: ConversationSummary): void {
    const variantId = conv.product?.variantId;
    if (!variantId || this.addingToCart()) return;

    this.addingToCart.set(true);
    this.cartService.addItem(variantId, 1).subscribe({
      next: () => {
        this.addingToCart.set(false);
        const appliedPrice = conv.agreedPrice ?? conv.product?.price ?? 0;
        Swal.fire({
          icon: 'success',
          title: 'Añadido al carrito',
          text: `Prenda añadida por ${appliedPrice.toFixed(2)} €.`,
          showCancelButton: true,
          confirmButtonColor: '#007782',
          cancelButtonColor: '#64748b',
          confirmButtonText: 'Ir al carrito',
          cancelButtonText: 'Seguir en el chat',
        }).then((r) => {
          if (r.isConfirmed) {
            this.router.navigate(['/cart']);
          }
        });
      },
      error: (err: any) => {
        this.addingToCart.set(false);
        Swal.fire({
          icon: 'error',
          title: 'No se pudo añadir al carrito',
          text: err?.error?.message || 'Inténtalo de nuevo.',
          confirmButtonColor: '#007782',
        });
      },
    });
  }

  private scrollToBottom(): void {
    const el = this.messagesContainer?.nativeElement;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }
}
