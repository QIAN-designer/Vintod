import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { CartService, CartItemData } from '../../core/services/cart.service';
import { BookingService } from '../../core/services/booking.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink],
  template: `
    <section class="relative w-full pb-24 px-4 sm:px-6 lg:px-8 text-slate-900 dark:text-stone-100">
      <div class="max-w-6xl mx-auto pt-4 space-y-6">

        <!-- Cabecera -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#007782] dark:text-[#4db8c4] bg-[#007782]/10 dark:bg-[#007782]/25 px-3 py-1 rounded-full mb-2">
              <span class="material-symbols-outlined text-[15px]">shopping_cart</span>
              <span>Mi Carrito</span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-stone-100">
              Tu carrito de compra
            </h1>
            <p class="text-sm text-slate-600 dark:text-stone-400 mt-1">
              {{ cartService.totalItems() }} {{ cartService.totalItems() === 1 ? 'artículo' : 'artículos' }} en tu cesta.
            </p>
          </div>

          <a
            routerLink="/products"
            class="inline-flex items-center gap-2 self-start sm:self-auto bg-white/80 dark:bg-stone-900/80 hover:bg-white dark:hover:bg-stone-900 backdrop-blur-md border border-white/70 dark:border-stone-800 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-slate-700 dark:text-stone-200 hover:text-[#007782] dark:hover:text-[#4db8c4] shadow-2xs transition-all"
          >
            <span class="material-symbols-outlined text-[18px]">storefront</span>
            <span>Seguir explorando</span>
          </a>
        </div>

        @if (cartService.loading() && cartService.items().length === 0) {
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
            <div class="lg:col-span-8 space-y-4">
              <div class="h-32 bg-white/80 dark:bg-stone-900/80 rounded-3xl border border-white/60 dark:border-stone-800"></div>
              <div class="h-32 bg-white/80 dark:bg-stone-900/80 rounded-3xl border border-white/60 dark:border-stone-800"></div>
            </div>
            <div class="lg:col-span-4 h-64 bg-white/80 dark:bg-stone-900/80 rounded-3xl border border-white/60 dark:border-stone-800"></div>
          </div>
        } @else if (cartService.items().length === 0) {
          <!-- Estado vacío -->
          <div class="bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-white/70 dark:border-stone-800 rounded-3xl p-10 sm:p-14 text-center max-w-lg mx-auto shadow-sm mt-6">
            <div class="w-16 h-16 rounded-full bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] mx-auto flex items-center justify-center mb-4">
              <span class="material-symbols-outlined text-3xl">shopping_cart</span>
            </div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-stone-100">
              Tu carrito está vacío
            </h2>
            <p class="text-sm text-slate-600 dark:text-stone-400 mt-2 mb-6 leading-relaxed">
              Explora el catálogo y añade tus prendas favoritas desde la página de detalle.
            </p>
            <a
              routerLink="/products"
              class="inline-flex items-center gap-2 bg-[#007782] hover:bg-[#005f69] text-white px-6 py-3 rounded-full text-sm font-semibold shadow-sm transition-all"
            >
              <span class="material-symbols-outlined text-[18px]">explore</span>
              <span>Ir al catálogo</span>
            </a>
          </div>
        } @else {
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

            <!-- Lista de productos en el carrito -->
            <div class="lg:col-span-8 space-y-4">
              @for (item of cartService.items(); track item.id) {
                <article class="bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-white/70 dark:border-stone-800 rounded-3xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row gap-4 sm:items-center">
                  <!-- Imagen -->
                  <a
                    [routerLink]="['/products', item.product?.slug || item.product?.id]"
                    class="w-full sm:w-24 h-44 sm:h-28 rounded-2xl overflow-hidden bg-slate-100 dark:bg-stone-800 shrink-0 block"
                  >
                    <img
                      [src]="item.variant?.image || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=400&auto=format&fit=crop&q=80'"
                      [alt]="item.product?.title || 'Prenda'"
                      class="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </a>

                  <!-- Información -->
                  <div class="flex-1 min-w-0 space-y-1.5">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <p class="text-[11px] font-bold uppercase tracking-wider text-[#007782] dark:text-[#4db8c4]">
                          {{ item.product?.brand || 'Vintage' }}
                        </p>
                        <a
                          [routerLink]="['/products', item.product?.slug || item.product?.id]"
                          class="text-base font-bold text-slate-900 dark:text-stone-100 hover:text-[#007782] dark:hover:text-[#4db8c4] line-clamp-1 transition-colors"
                        >
                          {{ item.product?.title || 'Prenda' }}
                        </a>
                      </div>

                      <button
                        type="button"
                        (click)="removeItem(item)"
                        [disabled]="busyVariantId() === item.id_variant"
                        class="w-8 h-8 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                        aria-label="Eliminar del carrito"
                        title="Eliminar del carrito"
                      >
                        <span class="material-symbols-outlined text-[19px]">delete</span>
                      </button>
                    </div>

                    <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-stone-400">
                      @if (item.variant?.size) {
                        <span class="bg-slate-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full font-semibold">
                          Talla {{ item.variant?.size }}
                        </span>
                      }
                      @if (item.variant?.condition) {
                        <span class="bg-slate-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full font-semibold">
                          {{ item.variant?.condition }}
                        </span>
                      }
                      @if (item.product?.seller?.username) {
                        <span>Vendedor: &#64;{{ item.product?.seller?.username }}</span>
                      }
                    </div>

                    <!-- Controles de cantidad y subtotal -->
                    <div class="flex items-center justify-between pt-2">
                      <div class="inline-flex items-center gap-1 bg-slate-100 dark:bg-stone-800 rounded-full p-1">
                        <button
                          type="button"
                          (click)="changeQuantity(item, -1)"
                          [disabled]="busyVariantId() === item.id_variant || item.quantity <= 1"
                          class="w-7 h-7 rounded-full bg-white dark:bg-stone-900 text-slate-700 dark:text-stone-200 hover:text-[#007782] flex items-center justify-center shadow-2xs disabled:opacity-40 cursor-pointer transition-colors"
                          aria-label="Disminuir cantidad"
                        >
                          <span class="material-symbols-outlined text-[16px]">remove</span>
                        </button>
                        <span class="w-8 text-center text-xs font-extrabold tabular-nums">
                          {{ item.quantity }}
                        </span>
                        <button
                          type="button"
                          (click)="changeQuantity(item, 1)"
                          [disabled]="busyVariantId() === item.id_variant || item.quantity >= (item.variant?.stock ?? 1)"
                          class="w-7 h-7 rounded-full bg-white dark:bg-stone-900 text-slate-700 dark:text-stone-200 hover:text-[#007782] flex items-center justify-center shadow-2xs disabled:opacity-40 cursor-pointer transition-colors"
                          aria-label="Aumentar cantidad"
                        >
                          <span class="material-symbols-outlined text-[16px]">add</span>
                        </button>
                      </div>

                      <div class="text-right">
                        <p class="text-lg font-black text-slate-900 dark:text-stone-100 tabular-nums">
                          {{ item.subtotal | currency:'EUR':'symbol':'1.2-2' }}
                        </p>
                        @if (item.quantity > 1) {
                          <p class="text-[11px] text-slate-400 dark:text-stone-400 tabular-nums">
                            {{ item.price | currency:'EUR':'symbol':'1.2-2' }} / ud.
                          </p>
                        }
                      </div>
                    </div>
                  </div>
                </article>
              }
            </div>

            <!-- Resumen del pedido -->
            <aside class="lg:col-span-4 bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-white/70 dark:border-stone-800 rounded-3xl p-6 shadow-sm space-y-5 sticky top-24">
              <h2 class="text-lg font-extrabold text-slate-900 dark:text-stone-100">
                Resumen del carrito
              </h2>

              <div class="space-y-2.5 text-sm border-y border-slate-100 dark:border-stone-800 py-4">
                <div class="flex items-center justify-between text-slate-600 dark:text-stone-300">
                  <span>Artículos totales</span>
                  <span class="font-bold tabular-nums">{{ cartService.totalItems() }}</span>
                </div>
                <div class="flex items-center justify-between text-slate-600 dark:text-stone-300">
                  <span>Protección al comprador</span>
                  <span class="font-semibold text-emerald-600 dark:text-emerald-400">Incluida</span>
                </div>
                <div class="flex items-center justify-between text-base font-black text-slate-900 dark:text-stone-100 pt-2">
                  <span>Total</span>
                  <span class="text-xl tabular-nums">{{ cartService.totalPrice() | currency:'EUR':'symbol':'1.2-2' }}</span>
                </div>
              </div>

              <div class="space-y-2.5">
                <button
                  type="button"
                  (click)="handleCheckout()"
                  [disabled]="submittingOrder() || cartService.items().length === 0"
                  class="w-full py-3.5 px-6 rounded-full bg-[#007782] hover:bg-[#005f69] disabled:opacity-50 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  @if (submittingOrder()) {
                    <svg class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Confirmando reserva...</span>
                  } @else {
                    <span class="material-symbols-outlined text-[19px]">event_available</span>
                    <span>Confirmar reserva / Tramitar pedido</span>
                  }
                </button>

                <button
                  type="button"
                  (click)="handleClearCart()"
                  class="w-full py-2.5 px-5 rounded-full border border-slate-200 dark:border-stone-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:border-rose-200 dark:hover:border-rose-900 text-slate-600 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-400 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <span class="material-symbols-outlined text-[16px]">delete_sweep</span>
                  <span>Vaciar carrito</span>
                </button>
              </div>
            </aside>

          </div>
        }

      </div>
    </section>
  `,
})
export class CartComponent implements OnInit {
  cartService = inject(CartService);
  private bookingService = inject(BookingService);
  private router = inject(Router);
  busyVariantId = signal<string | null>(null);
  submittingOrder = signal<boolean>(false);

  ngOnInit(): void {
    this.cartService.loadCart().subscribe({ error: () => {} });
  }

  changeQuantity(item: CartItemData, delta: number): void {
    const nextQty = item.quantity + delta;
    if (nextQty < 1) return;

    this.busyVariantId.set(item.id_variant);
    this.cartService.updateQuantity(item.id_variant, nextQty).subscribe({
      next: () => this.busyVariantId.set(null),
      error: () => this.busyVariantId.set(null),
    });
  }

  removeItem(item: CartItemData): void {
    this.busyVariantId.set(item.id_variant);
    this.cartService.removeItem(item.id_variant).subscribe({
      next: () => {
        this.busyVariantId.set(null);
        Swal.mixin({
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 1800,
        }).fire({
          icon: 'success',
          title: 'Prenda eliminada del carrito',
        });
      },
      error: () => this.busyVariantId.set(null),
    });
  }

  handleClearCart(): void {
    Swal.fire({
      title: '¿Vaciar carrito?',
      text: 'Se eliminarán todos los artículos de tu carrito.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, vaciar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.cartService.clearCart().subscribe({
          next: () => {
            Swal.mixin({
              toast: true,
              position: 'top-end',
              showConfirmButton: false,
              timer: 1800,
            }).fire({
              icon: 'success',
              title: 'Carrito vaciado',
            });
          },
          error: () => {},
        });
      }
    });
  }

  handleCheckout(): void {
    if (this.submittingOrder() || this.cartService.items().length === 0) return;

    const totalItems = this.cartService.totalItems();
    const totalPrice = this.cartService.totalPrice();

    this.submittingOrder.set(true);
    this.bookingService.createOrderFromCart().subscribe({
      next: (res) => {
        this.submittingOrder.set(false);
        this.cartService.resetLocalCart();

        Swal.fire({
          title: '¡Reserva confirmada!',
          html: `
            <div class="text-left text-sm text-slate-600 space-y-2 mt-2">
              <p>Se ha registrado tu pedido <strong>#${res.order.id.slice(-6).toUpperCase()}</strong>.</p>
              <p>Artículos reservados: <strong>${totalItems}</strong></p>
              <p>Importe total: <strong>${totalPrice.toFixed(2)} €</strong></p>
              <p class="text-xs text-slate-500">Puedes consultar todas tus reservas desde la pestaña "Mis reservas" en tu perfil.</p>
            </div>
          `,
          icon: 'success',
          showCancelButton: true,
          confirmButtonColor: '#007782',
          cancelButtonColor: '#64748b',
          confirmButtonText: 'Ver mis reservas',
          cancelButtonText: 'Seguir explorando',
        }).then((result) => {
          if (result.isConfirmed) {
            this.router.navigate(['/profile'], { queryParams: { tab: 'bookings' } });
          }
        });
      },
      error: (err) => {
        this.submittingOrder.set(false);
        Swal.fire({
          title: 'No se pudo confirmar la reserva',
          text: err?.error?.message || 'Ha ocurrido un error al tramitar tu pedido.',
          icon: 'error',
          confirmButtonColor: '#007782',
          confirmButtonText: 'Entendido',
        });
      },
    });
  }
}
