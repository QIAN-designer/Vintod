import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { ProductsStore } from '../../../core/store/products.store';
import { AdminStore } from '../../../core/services/admin.store';
import { Product } from '../../../core/models/marketplace.model';

type QuickStatusFilter = 'ALL' | 'ACTIVE' | 'PENDING';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="space-y-6">
      <!-- Fila de 4 Tarjetas KPI -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 my-1">
        <!-- KPI 1: Total Prendas -->
        <div
          class="rounded-2xl p-4 bg-white/70 dark:bg-[#15262b]/80 border border-teal-500/30 backdrop-blur-sm flex items-start justify-between shadow-2xs"
        >
          <div>
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Prendas</p>
            <p class="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {{ productsStore.totalProductsCount() }}
            </p>
            <p class="text-xs font-semibold text-[#007782] dark:text-teal-300 mt-1">
              {{ stats().productsGrowth }}
            </p>
          </div>
          <div class="w-10 h-10 rounded-xl bg-teal-500/15 text-[#007782] dark:text-teal-300 flex items-center justify-center">
            <span class="material-symbols-outlined text-[22px]">checkroom</span>
          </div>
        </div>

        <!-- KPI 2: Pedidos -->
        <div
          class="rounded-2xl p-4 bg-white/70 dark:bg-[#15262b]/80 border border-orange-400/30 backdrop-blur-sm flex items-start justify-between shadow-2xs"
        >
          <div>
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Pedidos</p>
            <p class="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {{ adminStore.orders().length }}
            </p>
            <p class="text-xs font-semibold text-[#d97757] dark:text-orange-300 mt-1">
              {{ stats().newOrders }} nuevos
            </p>
          </div>
          <div class="w-10 h-10 rounded-xl bg-orange-400/15 text-[#d97757] dark:text-orange-300 flex items-center justify-center">
            <span class="material-symbols-outlined text-[22px]">shopping_cart</span>
          </div>
        </div>

        <!-- KPI 3: Usuarios -->
        <div
          class="rounded-2xl p-4 bg-white/70 dark:bg-[#15262b]/80 border border-cyan-500/30 backdrop-blur-sm flex items-start justify-between shadow-2xs"
        >
          <div>
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Usuarios</p>
            <p class="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {{ adminStore.users().length }}
            </p>
            <p class="text-xs font-semibold text-cyan-700 dark:text-cyan-300 mt-1">
              Activos ({{ adminStore.activeUsersCount() }})
            </p>
          </div>
          <div class="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
            <span class="material-symbols-outlined text-[22px]">group</span>
          </div>
        </div>

        <!-- KPI 4: Marcas -->
        <div
          class="rounded-2xl p-4 bg-white/70 dark:bg-[#15262b]/80 border border-amber-400/30 backdrop-blur-sm flex items-start justify-between shadow-2xs"
        >
          <div>
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Marcas</p>
            <p class="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {{ adminStore.brands().length }}
            </p>
            <p class="text-xs font-semibold text-amber-700 dark:text-amber-300 mt-1">
              {{ adminStore.categories().length }} categorías
            </p>
          </div>
          <div class="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
            <span class="material-symbols-outlined text-[22px]">sell</span>
          </div>
        </div>
      </div>

      <!-- Tabla de Gestión y Moderación ("Gestión de Productos y Pedidos") -->
      <section
        class="rounded-2xl bg-white/75 dark:bg-[#15262b]/75 border border-stone-200/70 dark:border-white/10 backdrop-blur-sm shadow-sm overflow-hidden"
      >
        <!-- Cabecera de Tabla -->
        <div
          class="px-5 py-4 border-b border-stone-200/60 dark:border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div class="flex items-center gap-2 flex-wrap">
            <h2 class="text-base font-bold text-slate-900 dark:text-white">
              Gestión de Productos y Pedidos
            </h2>
            @if (sellerFilter()) {
              <button
                type="button"
                (click)="clearSellerFilter()"
                class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#007782]/15 text-[#007782] dark:text-teal-300 cursor-pointer"
              >
                <span>&#64;{{ sellerFilter() }}</span>
                <span class="material-symbols-outlined text-[14px]">close</span>
              </button>
            }
          </div>

          <!-- Filtro rápido de estado -->
          <div
            class="inline-flex items-center rounded-full bg-stone-100/90 dark:bg-[#0d171a]/80 p-1 border border-stone-200/70 dark:border-white/10 self-start sm:self-auto"
          >
            <button
              type="button"
              (click)="setStatusFilter('ALL')"
              class="px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer"
              [class.bg-[#007782]]="statusFilter() === 'ALL'"
              [class.text-white]="statusFilter() === 'ALL'"
              [class.text-slate-600]="statusFilter() !== 'ALL'"
              [class.dark:text-stone-300]="statusFilter() !== 'ALL'"
            >
              Todos
            </button>
            <button
              type="button"
              (click)="setStatusFilter('ACTIVE')"
              class="px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer"
              [class.bg-[#007782]]="statusFilter() === 'ACTIVE'"
              [class.text-white]="statusFilter() === 'ACTIVE'"
              [class.text-slate-600]="statusFilter() !== 'ACTIVE'"
              [class.dark:text-stone-300]="statusFilter() !== 'ACTIVE'"
            >
              Activos
            </button>
            <button
              type="button"
              (click)="setStatusFilter('PENDING')"
              class="px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer"
              [class.bg-[#007782]]="statusFilter() === 'PENDING'"
              [class.text-white]="statusFilter() === 'PENDING'"
              [class.text-slate-600]="statusFilter() !== 'PENDING'"
              [class.dark:text-stone-300]="statusFilter() !== 'PENDING'"
            >
              Pendientes
            </button>
          </div>
        </div>

        <!-- Tabla responsive -->
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-stone-200/60 dark:divide-white/10 text-left text-sm">
            <thead class="bg-stone-50/70 dark:bg-[#0f1c20]/70">
              <tr>
                <th class="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Prenda / Ítem
                </th>
                <th class="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Precio
                </th>
                <th class="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Vendedor
                </th>
                <th class="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Estado
                </th>
                <th class="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Visibilidad
                </th>
                <th class="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-200/50 dark:divide-white/5">
              @if (paginatedProducts().length === 0) {
                <tr>
                  <td colspan="6" class="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No hay prendas que coincidan con el filtro seleccionado.
                  </td>
                </tr>
              } @else {
                @for (item of paginatedProducts(); track item._id || item.id) {
                  <tr class="hover:bg-stone-50/60 dark:hover:bg-white/5 transition-colors">
                    <!-- 1. Prenda / Ítem -->
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-3">
                        <img
                          [src]="getThumb(item)"
                          [alt]="item.title"
                          class="w-11 h-11 rounded-lg object-cover bg-stone-200 dark:bg-stone-800 shrink-0"
                        />
                        <div class="min-w-0">
                          <p class="font-bold text-slate-900 dark:text-white truncate max-w-[220px]">
                            {{ item.title }}
                          </p>
                          <p class="text-xs text-slate-500 dark:text-slate-400">
                            Talla {{ item.size || 'Única' }}
                          </p>
                        </div>
                      </div>
                    </td>

                    <!-- 2. Precio -->
                    <td class="px-4 py-3.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {{ item.price | currency: 'EUR' : 'symbol' : '1.2-2' }}
                    </td>

                    <!-- 3. Vendedor -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        (click)="filterBySeller(getSellerHandle(item))"
                        class="text-xs font-semibold text-[#007782] dark:text-teal-300 hover:underline cursor-pointer"
                      >
                        &#64;{{ getSellerHandle(item) }}
                      </button>
                    </td>

                    <!-- 4. Estado -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold"
                        [class]="getStatusBadgeClass(item)"
                      >
                        {{ getStatusLabel(item) }}
                      </span>
                    </td>

                    <!-- 5. Visibilidad / Toggle Switch -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        role="switch"
                        [attr.aria-checked]="item.isActive !== false"
                        (click)="toggleActive(item)"
                        class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer"
                        [class.bg-[#007782]]="item.isActive !== false"
                        [class.bg-stone-300]="item.isActive === false"
                        [class.dark:bg-stone-700]="item.isActive === false"
                        [title]="item.isActive !== false ? 'Desactivar prenda' : 'Activar prenda'"
                      >
                        <span
                          class="inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform"
                          [class.translate-x-6]="item.isActive !== false"
                          [class.translate-x-1]="item.isActive === false"
                        ></span>
                      </button>
                    </td>

                    <!-- 6. Acciones -->
                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        <a
                          [routerLink]="['/admin/products', item._id || item.id, 'edit']"
                          class="p-2 rounded-lg text-slate-500 dark:text-stone-300 hover:text-[#007782] dark:hover:text-teal-300 hover:bg-[#007782]/10 transition-colors"
                          title="Editar prenda"
                        >
                          <span class="material-symbols-outlined text-[18px]">edit</span>
                        </a>
                        <button
                          type="button"
                          (click)="deleteProduct(item)"
                          class="p-2 rounded-lg text-slate-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Eliminar prenda"
                        >
                          <span class="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <!-- Pie de Tabla (Paginación sincronizada con URL) -->
        <div
          class="px-5 py-3.5 border-t border-stone-200/60 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400"
        >
          <span>Pág {{ page() }} de {{ totalPages() }}</span>

          <div class="inline-flex items-center gap-1">
            <button
              type="button"
              [disabled]="page() <= 1"
              (click)="goToPage(page() - 1)"
              class="w-8 h-8 rounded-lg flex items-center justify-center border border-stone-200/70 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Página anterior"
            >
              <span class="material-symbols-outlined text-[16px]">chevron_left</span>
            </button>

            @for (p of visiblePages(); track p) {
              <button
                type="button"
                (click)="goToPage(p)"
                class="w-8 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                [class.bg-[#007782]]="p === page()"
                [class.text-white]="p === page()"
                [class.hover:bg-stone-100]="p !== page()"
                [class.dark:hover:bg-white/10]="p !== page()"
              >
                {{ p }}
              </button>
            }

            <button
              type="button"
              [disabled]="page() >= totalPages()"
              (click)="goToPage(page() + 1)"
              class="w-8 h-8 rounded-lg flex items-center justify-center border border-stone-200/70 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Página siguiente"
            >
              <span class="material-symbols-outlined text-[16px]">chevron_right</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  productsStore = inject(ProductsStore);
  adminStore = inject(AdminStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly pageSize = 8;
  page = signal<number>(1);
  searchQuery = signal<string>('');
  sellerFilter = signal<string>('');
  statusFilter = signal<QuickStatusFilter>('ALL');

  stats = computed(() => {
    const total = this.productsStore.totalProductsCount();
    const active = this.productsStore.activeProductsCount();
    const pct = total > 0 ? Math.round((active / total) * 100) : 0;
    const pendingOrders = this.adminStore
      .orders()
      .filter((o: any) => o.status === 'PENDING' || o.status === 'PAID').length;

    return {
      productsGrowth: `${pct}% activas`,
      newOrders: pendingOrders,
    };
  });

  filteredProducts = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const seller = this.sellerFilter().trim().toLowerCase();
    const status = this.statusFilter();

    return this.productsStore.products().filter((item) => {
      if (status === 'ACTIVE' && item.isActive === false) return false;
      if (status === 'PENDING' && item.status !== 'reserved' && item.isActive !== false) return false;

      if (seller && this.getSellerHandle(item).toLowerCase() !== seller) {
        return false;
      }

      if (q) {
        const hay = `${item.title} ${item.brand || ''} ${this.getSellerHandle(item)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredProducts().length / this.pageSize))
  );

  paginatedProducts = computed(() => {
    const current = Math.min(this.page(), this.totalPages());
    const start = (current - 1) * this.pageSize;
    return this.filteredProducts().slice(start, start + this.pageSize);
  });

  visiblePages = computed(() => {
    const total = this.totalPages();
    const current = this.page();
    const start = Math.max(1, current - 2);
    const end = Math.min(total, start + 4);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  });

  ngOnInit(): void {
    this.productsStore.loadProducts();
    this.adminStore.loadUsers();

    this.route.queryParamMap.subscribe((params) => {
      const p = Number(params.get('page') || 1);
      this.page.set(Number.isFinite(p) && p >= 1 ? p : 1);
      this.searchQuery.set(params.get('search') || '');
      this.sellerFilter.set(params.get('seller') || '');
    });
  }

  setStatusFilter(filter: QuickStatusFilter): void {
    this.statusFilter.set(filter);
    this.goToPage(1);
  }

  filterBySeller(handle: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { seller: handle, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  clearSellerFilter(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { seller: null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  goToPage(target: number): void {
    const clamped = Math.max(1, Math.min(target, this.totalPages()));
    this.page.set(clamped);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: clamped },
      queryParamsHandling: 'merge',
    });
  }

  getThumb(item: Product): string {
    return (
      item.image ||
      item.images?.[0] ||
      'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=120&auto=format&fit=crop&q=60'
    );
  }

  getSellerHandle(item: any): string {
    return (
      item.seller?.username ||
      item.seller?.profile?.username ||
      item.sellerName ||
      'vintod'
    );
  }

  getStatusLabel(item: Product): string {
    if (item.status === 'sold') return 'Vendido';
    if (item.status === 'reserved') return 'Reservado';
    return 'Disponible';
  }

  getStatusBadgeClass(item: Product): string {
    if (item.status === 'sold') {
      return 'bg-stone-500/15 text-slate-600 dark:text-slate-400';
    }
    if (item.status === 'reserved') {
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    }
    return 'bg-teal-500/15 text-[#007782] dark:text-teal-300';
  }

  toggleActive(item: Product): void {
    const id = item._id || item.id;
    if (!id) return;
    this.productsStore.toggleProductActive(id);
  }

  deleteProduct(item: Product): void {
    const id = item._id || item.id;
    if (!id) return;
    Swal.fire({
      title: '¿Eliminar prenda?',
      text: `"${item.title}" se enviará a la papelera.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#e11d48',
    }).then((res) => {
      if (res.isConfirmed) {
        this.productsStore.deleteProductData(id);
      }
    });
  }
}
