import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Stripe,
  StripeCardElement,
  StripeCardElementChangeEvent,
  StripeElements,
  loadStripe,
} from '@stripe/stripe-js';
import Swal from 'sweetalert2';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../../core/auth/auth.store';
import {
  OrderDetail,
  PaymentService,
} from '../../core/services/payment.service';
import { ThemeService } from '../../core/services/theme.service';
import { CartService } from '../../core/services/cart.service';

@Component({
  selector: 'app-checkout-payment',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink],
  template: `
    <section class="relative w-full pb-24 px-4 sm:px-6 lg:px-8 text-slate-900 dark:text-stone-100">
      <div class="max-w-5xl mx-auto pt-4 space-y-6">

        <!-- Cabecera -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#007782] dark:text-[#4db8c4] bg-[#007782]/10 dark:bg-[#007782]/25 px-3 py-1 rounded-full mb-2">
              <span class="material-symbols-outlined text-[15px]">lock</span>
              <span>Pago seguro con Stripe</span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-stone-100">
              Finalizar compra
            </h1>
            @if (order(); as ord) {
              <p class="text-sm text-slate-600 dark:text-stone-400 mt-1">
                Pedido <span class="font-mono font-bold">#{{ ord.id.slice(-6).toUpperCase() }}</span> · {{ ord.total_items }} {{ ord.total_items === 1 ? 'prenda reservada' : 'prendas reservadas' }}
                @if (remainingLabel()) {
                  <span class="ml-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <span class="material-symbols-outlined text-[14px]">timer</span>
                    <span>Reserva: {{ remainingLabel() }}</span>
                  </span>
                }
              </p>
            }
          </div>

          <a
            routerLink="/profile"
            [queryParams]="{ tab: 'bookings' }"
            class="inline-flex items-center gap-2 self-start sm:self-auto bg-white/80 dark:bg-[#111e21]/85 hover:bg-white dark:hover:bg-[#16262b] backdrop-blur-md border border-white/70 dark:border-white/10 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-slate-700 dark:text-stone-200 hover:text-[#007782] dark:hover:text-[#4db8c4] shadow-2xs transition-all"
          >
            <span class="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>Mis pedidos</span>
          </a>
        </div>

        @if (isLoadingPage()) {
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
            <div class="lg:col-span-7 h-80 bg-white/80 dark:bg-[#111e21]/85 rounded-3xl border border-white/60 dark:border-white/10"></div>
            <div class="lg:col-span-5 h-80 bg-white/80 dark:bg-[#111e21]/85 rounded-3xl border border-white/60 dark:border-white/10"></div>
          </div>
        } @else if (!order()) {
          <div class="bg-white/80 dark:bg-[#111e21]/85 backdrop-blur-md border border-white/70 dark:border-white/10 rounded-3xl p-10 text-center max-w-lg mx-auto shadow-sm">
            <div class="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 mx-auto flex items-center justify-center mb-4">
              <span class="material-symbols-outlined text-3xl">error</span>
            </div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-stone-100">
              No se pudo cargar el pedido
            </h2>
            <p class="text-sm text-slate-600 dark:text-stone-400 mt-2 mb-6">
              {{ paymentError() || 'El pedido no existe o no tienes permisos para abonarlo.' }}
            </p>
            <a
              routerLink="/profile"
              [queryParams]="{ tab: 'bookings' }"
              class="inline-flex items-center gap-2 bg-[#007782] hover:bg-[#005f69] text-white px-6 py-3 rounded-full text-sm font-semibold shadow-sm transition-all"
            >
              <span>Volver a mis pedidos</span>
            </a>
          </div>
        } @else {
          @if (order(); as ord) {
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

              <!-- Columna izquierda: Tarjeta Glassmorphic de Pago Stripe -->
              <div class="lg:col-span-7 bg-white/80 dark:bg-[#111e21]/85 backdrop-blur-md border border-white/70 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                <div class="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-4">
                  <div>
                    <h2 class="text-lg font-extrabold text-slate-900 dark:text-stone-100">
                      Datos de la tarjeta
                    </h2>
                    <p class="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                      Transacción cifrada de extremo a extremo por Stripe.
                    </p>
                  </div>
                  <div class="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-full border border-emerald-200/70 dark:border-emerald-900/50">
                    <span class="material-symbols-outlined text-[15px]">verified_user</span>
                    <span>SSL</span>
                  </div>
                </div>

                @if (needsBackendConfirmOnly()) {
                  <div class="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 text-sm text-amber-800 dark:text-amber-200 space-y-2">
                    <div class="flex items-center gap-2 font-bold">
                      <span class="material-symbols-outlined text-[18px]">sync</span>
                      <span>Pago autorizado en Stripe pendiente de confirmación</span>
                    </div>
                    <p class="text-xs leading-relaxed">
                      Tu tarjeta ya ha sido procesada correctamente. Pulsa el botón inferior para finalizar la confirmación del pedido sin volver a realizar ningún cobro.
                    </p>
                  </div>
                } @else {
                  <!-- Elemento de Tarjeta Stripe.js -->
                  <div class="space-y-2">
                    <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300">
                      Tarjeta de crédito o débito
                    </label>
                    <div
                      #cardElement
                      class="w-full px-4 py-3.5 rounded-2xl bg-white/95 dark:bg-[#0d171a] border border-slate-200 dark:border-white/15 focus-within:ring-2 focus-within:ring-[#007782] transition-all min-h-[48px]"
                    ></div>
                    @if (!isCardReady() && !paymentError()) {
                      <p class="text-xs text-slate-400 dark:text-stone-400 flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-[14px] animate-spin">progress_activity</span>
                        <span>Cargando formulario seguro de Stripe...</span>
                      </p>
                    }
                  </div>
                }

                @if (paymentError()) {
                  <div
                    role="alert"
                    class="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
                  >
                    <span class="material-symbols-outlined text-[18px] shrink-0 mt-0.5">error</span>
                    <span>{{ paymentError() }}</span>
                  </div>
                }

                <button
                  type="button"
                  (click)="handlePayNow()"
                  [disabled]="isPayButtonDisabled()"
                  class="w-full py-3.5 px-6 rounded-full bg-[#007782] hover:bg-[#005f69] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  @if (isProcessing()) {
                    <svg class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Procesando pago...</span>
                  } @else if (needsBackendConfirmOnly()) {
                    <span class="material-symbols-outlined text-[19px]">check_circle</span>
                    <span>Confirmar pedido ({{ ord.total_price | currency:'EUR':'symbol':'1.2-2' }})</span>
                  } @else {
                    <span class="material-symbols-outlined text-[19px]">lock</span>
                    <span>Pagar ahora · {{ ord.total_price | currency:'EUR':'symbol':'1.2-2' }}</span>
                  }
                </button>

                <p class="text-[11px] text-center text-slate-500 dark:text-stone-400">
                  Las prendas de este pedido quedan reservadas para ti mientras completas el pago.
                </p>
              </div>

              <!-- Columna derecha: Resumen del pedido -->
              <aside class="lg:col-span-5 bg-white/80 dark:bg-[#111e21]/85 backdrop-blur-md border border-white/70 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
                <div class="flex items-center justify-between">
                  <h2 class="text-lg font-extrabold text-slate-900 dark:text-stone-100">
                    Resumen del pedido
                  </h2>
                  <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-900/50">
                    {{ ord.status }}
                  </span>
                </div>

                <div class="divide-y divide-slate-100 dark:divide-white/10 max-h-72 overflow-y-auto pr-1">
                  @for (item of ord.items; track item.id) {
                    <div class="py-3 flex items-center gap-3">
                      <img
                        [src]="item.variant?.image || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=200&auto=format&fit=crop&q=80'"
                        [alt]="item.product?.title || 'Prenda'"
                        class="w-14 h-16 rounded-xl object-cover bg-slate-100 dark:bg-stone-800 shrink-0"
                      />
                      <div class="flex-1 min-w-0">
                        <p class="text-[10px] font-bold uppercase tracking-wider text-[#007782] dark:text-[#4db8c4]">
                          {{ item.product?.brand || 'Vintage' }}
                        </p>
                        <p class="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                          {{ item.product?.title || 'Prenda' }}
                        </p>
                        <p class="text-xs text-slate-500 dark:text-stone-400">
                          @if (item.variant?.size) { Talla {{ item.variant?.size }} · }
                          Cant. {{ item.quantity }}
                        </p>
                      </div>
                      <p class="text-sm font-extrabold text-slate-900 dark:text-stone-100 tabular-nums shrink-0">
                        {{ item.subtotal | currency:'EUR':'symbol':'1.2-2' }}
                      </p>
                    </div>
                  }
                </div>

                <div class="space-y-2 text-sm border-t border-slate-200/70 dark:border-white/10 pt-4">
                  <div class="flex items-center justify-between text-slate-600 dark:text-stone-300">
                    <span>Artículos</span>
                    <span class="font-bold tabular-nums">{{ ord.total_items }}</span>
                  </div>
                  <div class="flex items-center justify-between text-slate-600 dark:text-stone-300">
                    <span>Protección al comprador</span>
                    <span class="font-semibold text-emerald-600 dark:text-emerald-400">Incluida</span>
                  </div>
                  <div class="flex items-center justify-between text-base font-black text-slate-900 dark:text-stone-100 pt-2 border-t border-slate-100 dark:border-white/10">
                    <span>Total a pagar</span>
                    <span class="text-xl tabular-nums">{{ ord.total_price | currency:'EUR':'symbol':'1.2-2' }}</span>
                  </div>
                </div>

                <button
                  type="button"
                  (click)="handleCancelOrder()"
                  [disabled]="isProcessing() || isCancelling()"
                  class="w-full py-2.5 px-4 rounded-full border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold text-rose-600 dark:text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {{ isCancelling() ? 'Cancelando reserva...' : 'Cancelar compra y liberar prendas' }}
                </button>
              </aside>

            </div>
          }
        }
      </div>
    </section>
  `,
})
export class CheckoutPaymentComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paymentService = inject(PaymentService);
  private readonly cartService = inject(CartService);
  private readonly authStore = inject(AuthStore);
  private readonly themeService = inject(ThemeService);

  private cardContainerRef?: ElementRef<HTMLDivElement>;
  @ViewChild('cardElement')
  set cardElementRef(ref: ElementRef<HTMLDivElement> | undefined) {
    this.cardContainerRef = ref;
    if (ref && this.stripe && this.clientSecret() && !this.cardElement) {
      this.mountCardElement();
    }
  }

  order = signal<OrderDetail | null>(null);
  clientSecret = signal<string | null>(null);
  isLoadingPage = signal<boolean>(true);
  isCardReady = signal<boolean>(false);
  isCardComplete = signal<boolean>(false);
  isProcessing = signal<boolean>(false);
  isCancelling = signal<boolean>(false);
  paymentError = signal<string | null>(null);
  needsBackendConfirmOnly = signal<boolean>(false);
  remainingLabel = signal<string>('');

  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;
  private cardElement: StripeCardElement | null = null;
  private orderId = '';
  private countdownTimer?: ReturnType<typeof setInterval>;
  private paymentFinished = false;
  private cancelTriggered = false;

  constructor() {
    effect(() => {
      const isDark = this.themeService.darkMode();
      if (this.cardElement) {
        this.cardElement.update({ style: this.getCardStyle(isDark) });
      }
    });
  }

  ngOnInit(): void {
    this.orderId = this.route.snapshot.paramMap.get('orderId') || '';
    if (!this.orderId) {
      this.isLoadingPage.set(false);
      this.paymentError.set('Identificador de pedido no válido.');
      return;
    }

    this.loadOrderAndIntent();
  }

  @HostListener('window:beforeunload')
  onBeforeUnload(): void {
    this.releaseIfUnpaid();
  }

  ngOnDestroy(): void {
    this.stopCountdown();
    this.releaseIfUnpaid();
    this.destroyCardElement();
  }

  private releaseIfUnpaid(): void {
    const ord = this.order();
    if (
      !this.orderId ||
      this.paymentFinished ||
      this.cancelTriggered ||
      this.isProcessing() ||
      this.needsBackendConfirmOnly() ||
      !ord ||
      ord.status !== 'PENDING'
    ) {
      return;
    }
    this.cancelTriggered = true;
    this.paymentService.cancelOrderKeepalive(this.orderId);
  }

  private startCountdown(order: OrderDetail): void {
    this.stopCountdown();
    const expiresAtMs = order.expiresAt
      ? new Date(order.expiresAt).getTime()
      : new Date(order.createdAt).getTime() + 15 * 60 * 1000;

    const tick = () => {
      const diffMs = expiresAtMs - Date.now();
      if (diffMs <= 0) {
        this.remainingLabel.set('00:00');
        this.stopCountdown();
        this.handleReservationExpired();
        return;
      }
      const totalSec = Math.ceil(diffMs / 1000);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      this.remainingLabel.set(
        `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      );
    };

    tick();
    this.countdownTimer = setInterval(tick, 1000);
  }

  private stopCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
  }

  private handleReservationExpired(): void {
    if (this.paymentFinished || this.cancelTriggered) return;
    this.cancelTriggered = true;
    this.paymentService.cancelOrder(this.orderId).subscribe({
      next: () => {},
      error: () => {},
    });
    Swal.fire({
      icon: 'warning',
      title: 'Reserva expirada',
      text: 'Han pasado los 15 minutos de reserva. Las prendas han vuelto a estar disponibles en el catálogo.',
      confirmButtonColor: '#007782',
    }).then(() => {
      this.router.navigate(['/products']);
    });
  }

  handleCancelOrder(): void {
    if (!this.orderId || this.isProcessing() || this.isCancelling()) return;
    this.isCancelling.set(true);
    this.cancelTriggered = true;
    this.stopCountdown();

    this.paymentService.cancelOrder(this.orderId).subscribe({
      next: () => {
        this.isCancelling.set(false);
        this.cartService.loadCart().subscribe({ error: () => {} });
        this.router.navigate(['/cart']);
      },
      error: () => {
        this.isCancelling.set(false);
        this.router.navigate(['/products']);
      },
    });
  }

  isPayButtonDisabled(): boolean {
    if (this.isProcessing()) return true;
    if (this.needsBackendConfirmOnly()) return false;
    return !this.clientSecret() || !this.isCardReady() || !this.isCardComplete();
  }

  private loadOrderAndIntent(): void {
    this.isLoadingPage.set(true);
    this.paymentError.set(null);

    this.paymentService.getOrderById(this.orderId).subscribe({
      next: (order) => {
        this.order.set(order);

        if (order.status === 'PAID') {
          this.paymentFinished = true;
          this.isLoadingPage.set(false);
          Swal.fire({
            icon: 'info',
            title: 'Pedido ya pagado',
            text: 'Este pedido ya fue abonado anteriormente.',
            confirmButtonColor: '#007782',
          }).then(() => {
            this.router.navigate(['/profile'], { queryParams: { tab: 'bookings' } });
          });
          return;
        }

        if (order.status !== 'PENDING') {
          this.isLoadingPage.set(false);
          this.paymentError.set(`El pedido se encuentra en estado ${order.status} y no puede pagarse.`);
          return;
        }

        this.startCountdown(order);

        this.paymentService.createOrReusePaymentIntent(order.id).subscribe({
          next: async (intentRes) => {
            this.clientSecret.set(intentRes.clientSecret);

            // Si Stripe ya cobró este PaymentIntent antes de terminar /confirm (ej. recarga de página)
            if (intentRes.status === 'succeeded') {
              this.needsBackendConfirmOnly.set(true);
              this.isLoadingPage.set(false);
              this.confirmWithBackend();
              return;
            }

            await this.initStripeAndMount();
          },
          error: (err) => {
            this.isLoadingPage.set(false);
            const msg =
              err?.error?.error?.message ||
              err?.error?.message ||
              'No se pudo inicializar el pago con Stripe.';
            this.paymentError.set(msg);
          },
        });
      },
      error: (err) => {
        this.isLoadingPage.set(false);
        const msg =
          err?.error?.error?.message ||
          err?.error?.message ||
          'No se pudo cargar la información del pedido.';
        this.paymentError.set(msg);
      },
    });
  }

  private async initStripeAndMount(): Promise<void> {
    const publishableKey = (environment.stripePublishableKey || '').trim();
    if (!publishableKey) {
      this.isLoadingPage.set(false);
      this.paymentError.set(
        'Falta configurar la clave pública de Stripe (stripePublishableKey) en el entorno del frontend.'
      );
      return;
    }

    try {
      this.stripe = await loadStripe(publishableKey);
      if (!this.stripe) {
        this.isLoadingPage.set(false);
        this.paymentError.set('No se pudo cargar Stripe.js en el navegador.');
        return;
      }

      this.isLoadingPage.set(false);
      setTimeout(() => {
        if (this.cardContainerRef && !this.cardElement) {
          this.mountCardElement();
        }
      }, 0);
    } catch {
      this.isLoadingPage.set(false);
      this.paymentError.set('Error al inicializar el SDK de Stripe.');
    }
  }

  private mountCardElement(): void {
    if (!this.stripe || !this.cardContainerRef?.nativeElement || this.cardElement) {
      return;
    }

    this.elements = this.stripe.elements();
    this.cardElement = this.elements.create('card', {
      hidePostalCode: true,
      style: this.getCardStyle(this.themeService.darkMode()),
    });

    this.cardElement.on('ready', () => {
      this.isCardReady.set(true);
    });

    this.cardElement.on('change', (event: StripeCardElementChangeEvent) => {
      this.isCardComplete.set(event.complete);
      this.paymentError.set(event.error ? event.error.message : null);
    });

    this.cardElement.mount(this.cardContainerRef.nativeElement);
  }

  private destroyCardElement(): void {
    if (this.cardElement) {
      try {
        this.cardElement.unmount();
        this.cardElement.destroy();
      } catch {
        // Ignorar errores al destruir
      }
      this.cardElement = null;
    }
    this.elements = null;
  }

  private getCardStyle(isDark: boolean) {
    return {
      base: {
        color: isDark ? '#f5f5f4' : '#0f172a',
        fontFamily: '"DM Sans", "Plus Jakarta Sans", system-ui, sans-serif',
        fontSmoothing: 'antialiased',
        fontSize: '15px',
        '::placeholder': {
          color: isDark ? '#78716c' : '#94a3b8',
        },
        iconColor: isDark ? '#4db8c4' : '#007782',
      },
      invalid: {
        color: '#e11d48',
        iconColor: '#e11d48',
      },
    };
  }

  async handlePayNow(): Promise<void> {
    if (this.isProcessing()) return;

    this.isProcessing.set(true);
    this.paymentError.set(null);

    if (this.needsBackendConfirmOnly()) {
      this.confirmWithBackend();
      return;
    }

    const secret = this.clientSecret();
    if (!this.stripe || !this.cardElement || !secret) {
      this.isProcessing.set(false);
      this.paymentError.set('El formulario de tarjeta no está listo todavía.');
      return;
    }

    try {
      const user = this.authStore.user();
      const result = await this.stripe.confirmCardPayment(secret, {
        payment_method: {
          card: this.cardElement,
          billing_details: {
            name: this.authStore.username(),
            email: user?.email || undefined,
          },
        },
      });

      if (result.error) {
        this.isProcessing.set(false);
        this.paymentError.set(
          result.error.message || 'El pago no pudo completarse. Revisa tu tarjeta e inténtalo de nuevo.'
        );
        return;
      }

      if (result.paymentIntent?.status === 'succeeded') {
        this.needsBackendConfirmOnly.set(true);
        this.confirmWithBackend();
        return;
      }

      this.isProcessing.set(false);
      this.paymentError.set(
        `Estado de pago no completado (${result.paymentIntent?.status || 'desconocido'}).`
      );
    } catch {
      this.isProcessing.set(false);
      this.paymentError.set('Error de comunicación con Stripe. Puedes reintentar el pago.');
    }
  }

  private confirmWithBackend(): void {
    const ord = this.order();
    if (!ord) {
      this.isProcessing.set(false);
      return;
    }

    this.isProcessing.set(true);
    this.paymentService.confirmPayment(ord.id).subscribe({
      next: () => {
        this.paymentFinished = true;
        this.stopCountdown();
        this.isProcessing.set(false);
        Swal.fire({
          icon: 'success',
          title: '¡Pago completado!',
          html: `
            <div class="text-sm text-slate-600 space-y-1.5 mt-2">
              <p>Tu pedido <strong>#${ord.id.slice(-6).toUpperCase()}</strong> se ha pagado correctamente.</p>
              <p>Total abonado: <strong>${ord.total_price.toFixed(2)} €</strong></p>
            </div>
          `,
          confirmButtonColor: '#007782',
          confirmButtonText: 'Ver mis pedidos',
        }).then(() => {
          this.router.navigate(['/profile'], { queryParams: { tab: 'bookings' } });
        });
      },
      error: (err) => {
        this.isProcessing.set(false);
        const msg =
          err?.error?.error?.message ||
          err?.error?.message ||
          'El pago se procesó en Stripe, pero falló la confirmación en el servidor. Pulsa de nuevo para reintentar.';
        this.paymentError.set(msg);
      },
    });
  }
}
