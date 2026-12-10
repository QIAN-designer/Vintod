import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BookingService, BookingItem } from '../../../core/services/booking.service';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100">
            Pedidos y Reservas
          </h1>
          <p class="mt-1 text-sm text-slate-500 dark:text-stone-400">
            Visualiza en tiempo real todas las reservas realizadas por los usuarios en la plataforma.
          </p>
        </div>

        <button
          type="button"
          (click)="loadBookings()"
          [disabled]="loading()"
          class="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 hover:border-[#007782] text-sm font-semibold text-slate-700 dark:text-stone-200 transition-colors cursor-pointer disabled:opacity-50"
        >
          <span class="material-symbols-outlined text-[18px]" [class.animate-spin]="loading()">refresh</span>
          <span>Actualizar</span>
        </button>
      </div>

      <!-- KPIs -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="bg-white dark:bg-stone-900 rounded-2xl border border-slate-200 dark:border-stone-800 p-5 shadow-2xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Total reservas
          </p>
          <p class="text-2xl font-extrabold text-slate-900 dark:text-stone-100 mt-1 tabular-nums">
            {{ bookings().length }}
          </p>
        </div>

        <div class="bg-white dark:bg-stone-900 rounded-2xl border border-slate-200 dark:border-stone-800 p-5 shadow-2xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Confirmadas
          </p>
          <p class="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {{ confirmedCount() }}
          </p>
        </div>

        <div class="bg-white dark:bg-stone-900 rounded-2xl border border-slate-200 dark:border-stone-800 p-5 shadow-2xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Volumen reservado
          </p>
          <p class="text-2xl font-extrabold text-[#007782] dark:text-[#4db8c4] mt-1 tabular-nums">
            {{ totalVolume() | currency:'EUR':'symbol':'1.2-2' }}
          </p>
        </div>
      </div>

      <!-- Filtros -->
      <div class="flex flex-col sm:flex-row gap-3">
        <div class="relative flex-1">
          <span class="material-symbols-outlined text-[19px] text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
            search
          </span>
          <input
            type="text"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Buscar por pedido, comprador, vendedor o prenda..."
            class="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-stone-900 text-slate-900 dark:text-stone-100 border border-slate-200 dark:border-stone-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007782]"
          />
        </div>

        <select
          [ngModel]="statusFilter()"
          (ngModelChange)="statusFilter.set($event)"
          class="px-4 py-2.5 text-sm bg-white dark:bg-stone-900 text-slate-700 dark:text-stone-200 border border-slate-200 dark:border-stone-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007782]"
        >
          <option value="ALL">Todos los estados</option>
          <option value="PENDING">Pendientes de pago</option>
          <option value="CONFIRMED">Confirmadas / Pagadas</option>
          <option value="CANCELLED">Canceladas</option>
        </select>
      </div>

      <!-- Tabla de reservas -->
      <div class="bg-white dark:bg-stone-900 rounded-2xl border border-slate-200 dark:border-stone-800 shadow-2xs overflow-hidden">
        @if (loading()) {
          <div class="p-8 space-y-3 animate-pulse">
            @for (row of [1, 2, 3, 4]; track row) {
              <div class="h-12 bg-slate-100 dark:bg-stone-800 rounded-xl"></div>
            }
          </div>
        } @else if (errorMessage()) {
          <div class="p-10 text-center space-y-2">
            <span class="material-symbols-outlined text-3xl text-rose-500">error</span>
            <p class="text-sm font-semibold text-slate-700 dark:text-stone-200">{{ errorMessage() }}</p>
          </div>
        } @else if (filteredBookings().length === 0) {
          <div class="p-12 text-center space-y-2">
            <span class="material-symbols-outlined text-4xl text-slate-300 dark:text-stone-600">event_busy</span>
            <p class="text-sm font-semibold text-slate-700 dark:text-stone-200">
              No hay reservas que coincidan con el filtro actual.
            </p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200 dark:divide-stone-800 text-sm">
              <thead class="bg-slate-50 dark:bg-stone-950/50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                <tr>
                  <th class="px-5 py-3.5 text-left">Pedido</th>
                  <th class="px-5 py-3.5 text-left">Prenda</th>
                  <th class="px-5 py-3.5 text-left">Comprador</th>
                  <th class="px-5 py-3.5 text-left">Cant.</th>
                  <th class="px-5 py-3.5 text-left">Importe</th>
                  <th class="px-5 py-3.5 text-left">Estado</th>
                  <th class="px-5 py-3.5 text-left">Fecha</th>
                  <th class="px-5 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-stone-800/80">
                @for (booking of filteredBookings(); track booking.id) {
                  <tr class="hover:bg-slate-50 dark:bg-[#0f1c20]/70/80 dark:hover:bg-stone-800/40 transition-colors">
                    <td class="px-5 py-3.5 font-mono text-xs font-bold text-slate-700 dark:text-stone-300 whitespace-nowrap">
                      #{{ booking.orderId.slice(-6).toUpperCase() }}
                    </td>
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-3 min-w-[200px]">
                        <img
                          [src]="booking.product?.image || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=200&auto=format&fit=crop&q=80'"
                          [alt]="booking.product?.title || 'Prenda'"
                          class="w-10 h-10 rounded-lg object-cover bg-slate-100 dark:bg-stone-800 shrink-0"
                        />
                        <div class="min-w-0">
                          <p class="font-semibold text-slate-900 dark:text-stone-100 truncate max-w-[220px]">
                            {{ booking.product?.title || 'Prenda eliminada' }}
                          </p>
                          <p class="text-xs text-slate-500 dark:text-stone-400">
                            {{ booking.product?.brand || 'Vintage' }}
                            @if (booking.product?.size) { · Talla {{ booking.product?.size }} }
                          </p>
                        </div>
                      </div>
                    </td>
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <p class="font-semibold text-slate-800 dark:text-stone-200">
                        &#64;{{ booking.buyer?.username || 'usuario' }}
                      </p>
                      <p class="text-xs text-slate-500 dark:text-stone-400">
                        {{ booking.buyer?.email || '' }}
                      </p>
                    </td>
                    <td class="px-5 py-3.5 font-bold tabular-nums text-slate-700 dark:text-stone-200">
                      {{ booking.quantity }}
                    </td>
                    <td class="px-5 py-3.5 font-extrabold tabular-nums text-slate-900 dark:text-stone-100 whitespace-nowrap">
                      {{ (booking.price * booking.quantity) | currency:'EUR':'symbol':'1.2-2' }}
                    </td>
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
                        [ngClass]="
                          booking.status === 'CONFIRMED'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : booking.status === 'PENDING'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        "
                      >
                        <span
                          class="w-1.5 h-1.5 rounded-full"
                          [ngClass]="
                            booking.status === 'CONFIRMED'
                              ? 'bg-emerald-500'
                              : booking.status === 'PENDING'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                          "
                        ></span>
                        {{
                          booking.status === 'CONFIRMED'
                            ? 'Confirmada'
                            : booking.status === 'PENDING'
                              ? 'Pendiente de pago'
                              : 'Cancelada'
                        }}
                      </span>
                    </td>
                    <td class="px-5 py-3.5 text-xs text-slate-500 dark:text-stone-400 whitespace-nowrap">
                      {{ booking.createdAt | date:'dd/MM/yyyy HH:mm' }}
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        (click)="selectedBooking.set(booking)"
                        class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#007782] dark:text-[#4db8c4] hover:bg-[#007782]/10 transition-colors cursor-pointer"
                      >
                        <span class="material-symbols-outlined text-[16px]">visibility</span>
                        <span>Detalle</span>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <!-- Modal de detalle -->
      @if (selectedBooking(); as booking) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          (click)="selectedBooking.set(null)"
        >
          <div
            class="bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-xl space-y-5"
            (click)="$event.stopPropagation()"
          >
            <div class="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-stone-800 pb-4">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-[#007782] dark:text-[#4db8c4]">
                  Reserva #{{ booking.id.slice(-6).toUpperCase() }}
                </p>
                <h3 class="text-lg font-extrabold text-slate-900 dark:text-stone-100 mt-0.5">
                  Pedido #{{ booking.orderId.slice(-6).toUpperCase() }}
                </h3>
              </div>
              <button
                type="button"
                (click)="selectedBooking.set(null)"
                class="w-8 h-8 rounded-full hover:bg-slate-100 dark:bg-white/10 dark:hover:bg-stone-800 flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer"
              >
                <span class="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div class="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p class="text-xs text-slate-500 dark:text-stone-400">Comprador</p>
                <p class="font-semibold text-slate-900 dark:text-stone-100">&#64;{{ booking.buyer?.username || 'usuario' }}</p>
                <p class="text-xs text-slate-500 dark:text-stone-400">{{ booking.buyer?.email }}</p>
              </div>
              <div>
                <p class="text-xs text-slate-500 dark:text-stone-400">Vendedor</p>
                <p class="font-semibold text-slate-900 dark:text-stone-100">
                  &#64;{{ booking.product?.seller?.username || 'N/A' }}
                </p>
              </div>
              <div>
                <p class="text-xs text-slate-500 dark:text-stone-400">Prenda</p>
                <a
                  [routerLink]="['/products', booking.product?.slug || booking.product?.id]"
                  (click)="selectedBooking.set(null)"
                  class="font-semibold text-[#007782] dark:text-[#4db8c4] hover:underline"
                >
                  {{ booking.product?.title || 'Prenda' }}
                </a>
              </div>
              <div>
                <p class="text-xs text-slate-500 dark:text-stone-400">Importe</p>
                <p class="font-extrabold text-slate-900 dark:text-stone-100">
                  {{ (booking.price * booking.quantity) | currency:'EUR':'symbol':'1.2-2' }}
                  <span class="text-xs font-normal text-slate-500 dark:text-slate-400">({{ booking.quantity }} ud.)</span>
                </p>
              </div>
            </div>

            <div class="flex justify-end pt-3 border-t border-slate-100 dark:border-stone-800">
              <button
                type="button"
                (click)="selectedBooking.set(null)"
                class="px-5 py-2 rounded-full bg-[#007782] hover:bg-[#005f69] text-white text-sm font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminOrdersComponent implements OnInit {
  private readonly bookingService = inject(BookingService);

  bookings = signal<BookingItem[]>([]);
  loading = signal<boolean>(true);
  errorMessage = signal<string | null>(null);
  searchQuery = signal<string>('');
  statusFilter = signal<string>('ALL');
  selectedBooking = signal<BookingItem | null>(null);

  confirmedCount = computed(
    () => this.bookings().filter((b) => b.status === 'CONFIRMED').length
  );

  totalVolume = computed(() =>
    this.bookings().reduce((acc, b) => acc + b.price * b.quantity, 0)
  );

  filteredBookings = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();

    return this.bookings().filter((b) => {
      if (status !== 'ALL' && b.status !== status) return false;
      if (!query) return true;

      const haystack = [
        b.orderId,
        b.id,
        b.buyer?.username,
        b.buyer?.email,
        b.product?.title,
        b.product?.brand,
        b.product?.seller?.username,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  });

  ngOnInit(): void {
    this.loadBookings();
  }

  loadBookings(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.bookingService.getAllBookings().subscribe({
      next: (data) => {
        this.bookings.set(data || []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(
          err?.error?.message || 'No se pudieron cargar las reservas.'
        );
      },
    });
  }
}
