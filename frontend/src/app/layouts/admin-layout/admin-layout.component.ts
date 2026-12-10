import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthStore } from '../../core/auth/auth.store';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationsStore } from '../../core/store/notifications.store';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, FormsModule, ThemeToggleComponent],
  template: `
    <div
      class="relative min-h-screen flex bg-[#f5ebe0] dark:bg-[#0b1416] text-slate-900 dark:text-stone-100 font-sans antialiased overflow-x-hidden transition-colors duration-300"
    >
      <!-- Fondo editorial: formas orgánicas + patrón SVG line-art sutil de prendas y perchas -->
      <div class="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <!-- Blob terracota / teal oscuro -->
        <div
          class="absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-[#d97757]/25 dark:bg-[#004b52]/40 blur-3xl"
        ></div>
        <div
          class="absolute -bottom-32 -right-24 w-[480px] h-[480px] rounded-full bg-[#007782]/20 dark:bg-[#004b52]/35 blur-3xl"
        ></div>
        <div
          class="absolute top-1/3 right-1/4 w-[280px] h-[280px] rounded-full bg-[#d97757]/15 dark:bg-[#007782]/15 blur-3xl"
        ></div>

        <!-- Patrón SVG line-art sutil de perchas y prendas -->
        <svg
          class="absolute inset-0 w-full h-full opacity-[0.07] dark:opacity-10 text-[#007782] dark:text-teal-300"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="vintod-editorial-pattern" width="160" height="160" patternUnits="userSpaceOnUse">
              <!-- Percha minimalista -->
              <path
                d="M80 28a8 8 0 1 1 8 8c0 4-8 6-8 10M44 64l36-18 36 18a4 4 0 0 1-2 7H46a4 4 0 0 1-2-7z"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- Silueta camiseta line-art -->
              <path
                d="M118 102l10-6 8 10-8 6v26h-28v-26l-8-6 8-10 10 6a8 8 0 0 0 8 0z"
                fill="none"
                stroke="currentColor"
                stroke-width="1.3"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- Etiqueta de prenda -->
              <path
                d="M22 108h14l10 12-10 12H22a3 3 0 0 1-3-3v-18a3 3 0 0 1 3-3zm5 12a2 2 0 1 0 0 .01"
                fill="none"
                stroke="currentColor"
                stroke-width="1.3"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#vintod-editorial-pattern)" />
        </svg>
      </div>

      <!-- Backdrop móvil -->
      @if (isSidebarOpen()) {
        <div
          class="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-xs lg:hidden"
          (click)="toggleSidebar()"
        ></div>
      }

      <!-- Contenedor central Glassmorphic -->
      <div class="relative z-10 flex-1 flex p-3 sm:p-5 lg:p-6 max-w-[1600px] mx-auto w-full">
        <div
          class="flex-1 flex min-w-0 bg-white/80 dark:bg-[#111e21]/85 backdrop-blur-md border border-white/60 dark:border-white/10 rounded-3xl shadow-lg overflow-hidden"
        >
          <!-- Sidebar Lateral Fijo (w-60 / 240px en escritorio, drawer en móvil) -->
          <aside
            class="fixed inset-y-0 left-0 z-50 w-60 shrink-0 bg-white/95 dark:bg-[#0f1b1e]/95 lg:bg-transparent lg:dark:bg-transparent backdrop-blur-xl lg:backdrop-blur-none border-r border-stone-200/60 dark:border-white/10 p-5 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:static lg:translate-x-0"
            [class.translate-x-0]="isSidebarOpen()"
            [class.-translate-x-full]="!isSidebarOpen()"
          >
            <div>
              <!-- Marca -->
              <div class="flex items-center justify-between mb-7">
                <a routerLink="/admin" class="flex items-center gap-2.5 group">
                  <div
                    class="w-9 h-9 rounded-full bg-[#007782] flex items-center justify-center shadow-sm shadow-[#007782]/30 group-hover:scale-105 transition-transform"
                  >
                    <span class="text-white font-black text-lg leading-none">V</span>
                  </div>
                  <div class="flex flex-col">
                    <span class="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-none">
                      Vintod
                    </span>
                    <span class="text-[10px] font-bold uppercase tracking-widest text-[#007782] dark:text-teal-400 mt-0.5">
                      Backoffice
                    </span>
                  </div>
                </a>

                <button
                  type="button"
                  (click)="toggleSidebar()"
                  class="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-stone-200/60 dark:hover:bg-white/10"
                  aria-label="Cerrar menú"
                >
                  <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <!-- Menú Principal -->
              <nav class="space-y-1.5" aria-label="Navegación Admin">
                <a
                  routerLink="/admin"
                  [routerLinkActiveOptions]="{ exact: true }"
                  routerLinkActive="bg-[#007782] !text-white font-semibold shadow-xs"
                  (click)="closeSidebarOnMobile()"
                  class="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all"
                >
                  <span class="material-symbols-outlined text-[20px]">dashboard</span>
                  <span>Dashboard</span>
                </a>

                <a
                  routerLink="/admin/products"
                  routerLinkActive="bg-[#007782] !text-white font-semibold shadow-xs"
                  (click)="closeSidebarOnMobile()"
                  class="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all"
                >
                  <span class="material-symbols-outlined text-[20px]">checkroom</span>
                  <span>Productos</span>
                </a>

                <a
                  routerLink="/admin/orders"
                  routerLinkActive="bg-[#007782] !text-white font-semibold shadow-xs"
                  (click)="closeSidebarOnMobile()"
                  class="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all"
                >
                  <span class="material-symbols-outlined text-[20px]">shopping_bag</span>
                  <span>Pedidos</span>
                </a>

                <a
                  routerLink="/admin/users"
                  routerLinkActive="bg-[#007782] !text-white font-semibold shadow-xs"
                  (click)="closeSidebarOnMobile()"
                  class="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all"
                >
                  <span class="material-symbols-outlined text-[20px]">group</span>
                  <span>Usuarios</span>
                </a>

                <a
                  routerLink="/admin/brands"
                  routerLinkActive="bg-[#007782] !text-white font-semibold shadow-xs"
                  (click)="closeSidebarOnMobile()"
                  class="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all"
                >
                  <span class="material-symbols-outlined text-[20px]">sell</span>
                  <span>Marcas</span>
                </a>

                <a
                  routerLink="/admin/categories"
                  routerLinkActive="bg-[#007782] !text-white font-semibold shadow-xs"
                  (click)="closeSidebarOnMobile()"
                  class="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all"
                >
                  <span class="material-symbols-outlined text-[20px]">category</span>
                  <span>Categorías</span>
                </a>
              </nav>
            </div>

            <!-- Enlaces Inferiores del Sidebar -->
            <div class="pt-4 border-t border-stone-200/60 dark:border-white/10 space-y-1.5">
              <a
                routerLink="/products"
                class="flex items-center gap-2.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/10 hover:text-[#007782] dark:hover:text-teal-300 transition-colors"
              >
                <span class="material-symbols-outlined text-[18px]">open_in_new</span>
                <span>Ver tienda pública</span>
              </a>

              <button
                type="button"
                (click)="handleLogout()"
                class="w-full flex items-center gap-2.5 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <span class="material-symbols-outlined text-[18px]">logout</span>
                <span>Cerrar sesión</span>
              </button>
            </div>
          </aside>

          <!-- Área de Trabajo Principal -->
          <div class="flex-1 flex flex-col min-w-0">
            <!-- Cabecera Superior del Área de Trabajo -->
            <header
              class="px-5 sm:px-7 py-4 border-b border-stone-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 shrink-0"
            >
              <!-- Izquierda: Título y subtítulo dinámico -->
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  (click)="toggleSidebar()"
                  class="lg:hidden p-2 rounded-xl text-slate-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-white/10"
                  aria-label="Abrir menú"
                >
                  <span class="material-symbols-outlined text-[22px]">menu</span>
                </button>
                <div>
                  <h1 class="text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                    Admin Panel
                  </h1>
                  <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Hola, {{ authStore.username() }} (Admin)
                  </p>
                </div>
              </div>

              <!-- Derecha: Búsqueda global, Theme Toggle, Notificaciones y Avatar -->
              <div class="flex items-center gap-3">
                <div class="relative hidden sm:block">
                  <span
                    class="material-symbols-outlined text-[17px] text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    search
                  </span>
                  <input
                    type="text"
                    [(ngModel)]="globalSearch"
                    (keydown.enter)="onGlobalSearch()"
                    placeholder="Buscar..."
                    class="w-44 md:w-60 rounded-full bg-white/75 dark:bg-[#0d171a]/80 border border-stone-200/70 dark:border-white/10 pl-9 pr-4 py-1.5 text-sm text-slate-800 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 transition-all"
                  />
                </div>

                <!-- Interruptor de tema Claro / Oscuro -->
                <app-theme-toggle></app-theme-toggle>

                <!-- Botón de notificaciones -->
                <button
                  type="button"
                  (click)="onNotificationsClick()"
                  class="relative w-9 h-9 rounded-full bg-white/70 dark:bg-[#0d171a]/80 border border-stone-200/70 dark:border-white/10 text-slate-600 dark:text-stone-300 hover:text-[#007782] dark:hover:text-teal-300 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Notificaciones"
                  title="Notificaciones"
                >
                  <span class="material-symbols-outlined text-[20px]">notifications</span>
                  @if (notificationsStore.unreadCount() > 0) {
                    <span
                      class="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#d97757] text-white text-[10px] font-extrabold flex items-center justify-center"
                    >
                      {{ notificationsStore.unreadCount() }}
                    </span>
                  }
                </button>

                <!-- Avatar circular del administrador -->
                <a
                  routerLink="/profile"
                  class="flex items-center gap-2 p-0.5 rounded-full ring-2 ring-[#007782]/30 hover:ring-[#007782] transition-all"
                  title="Mi perfil"
                >
                  <img
                    [src]="authStore.avatar()"
                    [alt]="authStore.username()"
                    class="w-8 h-8 rounded-full object-cover"
                  />
                </a>
              </div>
            </header>

            <!-- Contenido dinámico de rutas hijas -->
            <main class="flex-1 overflow-y-auto p-5 sm:p-7">
              <router-outlet></router-outlet>
            </main>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AdminLayoutComponent {
  authStore = inject(AuthStore);
  notificationsStore = inject(NotificationsStore);
  private authService = inject(AuthService);
  private router = inject(Router);

  isSidebarOpen = signal<boolean>(false);
  globalSearch = '';

  constructor() {
    effect(() => {
      if (this.authStore.isAuthenticated()) {
        this.notificationsStore.initRealtime();
        this.notificationsStore.loadNotifications().subscribe({ error: () => {} });
      }
    });
  }

  toggleSidebar(): void {
    this.isSidebarOpen.update((v) => !v);
  }

  closeSidebarOnMobile(): void {
    this.isSidebarOpen.set(false);
  }

  onGlobalSearch(): void {
    const q = this.globalSearch.trim();
    this.router.navigate(['/admin'], {
      queryParams: q ? { search: q, page: 1 } : { search: null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  onNotificationsClick(): void {
    const unread = this.notificationsStore.unreadCount();
    Swal.fire({
      icon: unread > 0 ? 'info' : 'success',
      title: 'Notificaciones',
      text:
        unread > 0
          ? `Tienes ${unread} notificación(es) sin leer.`
          : 'Estás al día. No tienes notificaciones pendientes.',
      showCancelButton: unread > 0,
      confirmButtonText: unread > 0 ? 'Marcar todas como leídas' : 'Cerrar',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: '#007782',
    }).then((res) => {
      if (res.isConfirmed && unread > 0) {
        this.notificationsStore.markAllAsRead();
      }
    });
  }

  handleLogout(): void {
    Swal.fire({
      title: '¿Cerrar sesión?',
      text: 'Saldrás del panel de administración de Vintod.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#007782',
    }).then((result) => {
      if (result.isConfirmed) {
        this.authService.logout();
        this.authStore.clearSession();
        this.router.navigate(['/login']);
      }
    });
  }
}
