import {
  AfterViewInit,
  Component,
  OnInit,
  TemplateRef,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { NotificationService } from '../../../core/services/notification.service';
import { TableComponent, TableColumn } from '../../../shared/components/table/table.component';
import { BadgeComponent } from '../../../shared/components/badge/badge.component';
import { SearchBarComponent } from '../../../shared/components/search-bar/search-bar.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';

interface ApiBrand {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  isActive: boolean;
  _count?: { products: number };
}

@Component({
  selector: 'app-admin-brands',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TableComponent,
    BadgeComponent,
    SearchBarComponent,
    ModalComponent,
  ],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Gestión de Marcas</h1>
          <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Administra en tiempo real las marcas del catálogo almacenadas en base de datos.
          </p>
        </div>
        <button
          type="button"
          (click)="openCreateModal()"
          class="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition-all cursor-pointer"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Nueva Marca</span>
        </button>
      </div>

      <!-- Search Toolbar -->
      <div class="bg-white/80 dark:bg-[#15262b]/80 p-4 rounded-xl border border-slate-200 dark:border-white/10 shadow-xs flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div class="w-full sm:w-96">
          <app-search-bar
            placeholder="Buscar marca por nombre o slug..."
            [searchTerm]="searchQuery()"
            (searchChange)="searchQuery.set($event)"
          ></app-search-bar>
        </div>
        <div class="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          @if (loading()) {
            <span class="text-teal-600 dark:text-teal-400 font-semibold">Cargando...</span>
          }
          <span>Total marcas: <strong class="text-slate-800 dark:text-stone-100">{{ brands().length }}</strong></span>
        </div>
      </div>

      <!-- Table -->
      <app-table
        [columns]="columns"
        [data]="filteredBrands()"
        emptyMessage="No se encontraron marcas"
        [hasActions]="true"
        [actionsTemplate]="actionsTemplate"
      >
      </app-table>

      <!-- Cell Templates -->
      <ng-template #brandTpl let-b="row">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/10 flex items-center justify-center text-lg overflow-hidden border border-slate-200 dark:border-white/10 shrink-0">
            @if (b.logoUrl) {
              <img [src]="b.logoUrl" [alt]="b.name" class="w-full h-full object-contain p-1" />
            } @else {
              <span>🏷️</span>
            }
          </div>
          <div>
            <div class="font-semibold text-slate-900 dark:text-white">{{ b.name }}</div>
            <div class="text-xs text-slate-400 font-mono">slug: {{ b.slug }}</div>
          </div>
        </div>
      </ng-template>

      <ng-template #productsCountTpl let-b="row">
        <span class="font-bold text-slate-700 dark:text-stone-200 tabular-nums">
          {{ b._count?.products ?? 0 }}
        </span>
      </ng-template>

      <ng-template #statusTpl let-b="row">
        <app-badge [color]="b.isActive ? 'emerald' : 'gray'" [dot]="true">
          {{ b.isActive ? 'Activa' : 'Desactivada' }}
        </app-badge>
      </ng-template>

      <ng-template #actionsTemplate let-b="row">
        <div class="flex items-center justify-end gap-2">
          <button
            type="button"
            (click)="toggleActive(b)"
            [title]="b.isActive ? 'Desactivar marca' : 'Activar marca'"
            class="p-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
            [class]="b.isActive ? 'border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100' : 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'"
          >
            {{ b.isActive ? 'Desactivar' : 'Activar' }}
          </button>
          <button
            type="button"
            (click)="openEditModal(b)"
            title="Editar marca"
            class="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-stone-300 hover:text-teal-700 hover:border-teal-300 bg-white/80 dark:bg-[#15262b]/80 transition-colors cursor-pointer"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            type="button"
            (click)="deleteBrand(b)"
            title="Eliminar marca"
            class="p-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 hover:bg-rose-50 dark:bg-rose-500/15 transition-colors cursor-pointer"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </ng-template>

      <!-- Modal Create / Edit Brand -->
      <app-modal
        [isOpen]="isModalOpen()"
        [title]="editingId() ? 'Editar Marca' : 'Crear Nueva Marca'"
        (close)="closeModal()"
      >
        <form [formGroup]="brandForm" (ngSubmit)="saveBrand()" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-slate-700 dark:text-stone-300 mb-1">Nombre *</label>
            <input
              type="text"
              formControlName="name"
              placeholder="Ej. Nike, Zara, Carhartt..."
              class="block w-full px-3 py-2 text-sm bg-white dark:bg-[#0f1c20] text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 dark:text-stone-300 mb-1">URL del Logo (opcional)</label>
            <input
              type="url"
              formControlName="logoUrl"
              placeholder="https://..."
              class="block w-full px-3 py-2 text-sm bg-white dark:bg-[#0f1c20] text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          <label class="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-stone-300 cursor-pointer">
            <input type="checkbox" formControlName="isActive" class="rounded text-teal-600 focus:ring-teal-500" />
            <span>Marca activa en el catálogo</span>
          </label>

          <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              (click)="closeModal()"
              class="px-4 py-2 text-sm font-medium text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/10 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              [disabled]="brandForm.invalid || saving()"
              class="px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {{ saving() ? 'Guardando...' : (editingId() ? 'Guardar cambios' : 'Crear marca') }}
            </button>
          </div>
        </form>
      </app-modal>
    </div>
  `,
})
export class AdminBrandsComponent implements OnInit, AfterViewInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  private readonly notify = inject(NotificationService);
  private readonly apiUrl = `${environment.apiUrl}/brands`;

  @ViewChild('brandTpl') brandTpl!: TemplateRef<any>;
  @ViewChild('productsCountTpl') productsCountTpl!: TemplateRef<any>;
  @ViewChild('statusTpl') statusTpl!: TemplateRef<any>;

  brands = signal<ApiBrand[]>([]);
  loading = signal<boolean>(false);
  saving = signal<boolean>(false);
  searchQuery = signal<string>('');
  isModalOpen = signal<boolean>(false);
  editingId = signal<string | null>(null);

  columns: TableColumn[] = [];

  brandForm: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    logoUrl: [''],
    isActive: [true],
  });

  filteredBrands = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.brands();
    return this.brands().filter(
      (b) => b.name.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q)
    );
  });

  ngOnInit(): void {
    this.loadBrands();
  }

  ngAfterViewInit(): void {
    this.columns = [
      { key: 'name', label: 'Marca', cellTemplate: this.brandTpl },
      { key: 'products', label: 'Prendas', cellTemplate: this.productsCountTpl },
      { key: 'isActive', label: 'Estado', cellTemplate: this.statusTpl },
    ];
  }

  loadBrands(): void {
    this.loading.set(true);
    this.http
      .get<{ success: boolean; data: ApiBrand[] }>(this.apiUrl, {
        params: { limit: 200 },
        withCredentials: true,
      })
      .subscribe({
        next: (res) => {
          this.brands.set(Array.isArray(res?.data) ? res.data : []);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notify.error('No se pudieron cargar las marcas.');
        },
      });
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.brandForm.reset({ name: '', logoUrl: '', isActive: true });
    this.isModalOpen.set(true);
  }

  openEditModal(brand: ApiBrand): void {
    this.editingId.set(brand.id);
    this.brandForm.reset({
      name: brand.name,
      logoUrl: brand.logoUrl || '',
      isActive: brand.isActive,
    });
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.isModalOpen.set(false);
  }

  saveBrand(): void {
    if (this.brandForm.invalid || this.saving()) return;
    this.saving.set(true);

    const raw = this.brandForm.value;
    const payload: any = {
      name: String(raw.name || '').trim(),
      isActive: !!raw.isActive,
    };
    if (raw.logoUrl && String(raw.logoUrl).trim()) {
      payload.logoUrl = String(raw.logoUrl).trim();
    }

    const id = this.editingId();
    const req$ = id
      ? this.http.patch(`${this.apiUrl}/${id}`, payload, { withCredentials: true })
      : this.http.post(this.apiUrl, payload, { withCredentials: true });

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeModal();
        this.notify.success(id ? 'Marca actualizada correctamente.' : 'Marca creada correctamente.');
        this.loadBrands();
      },
      error: (err) => {
        this.saving.set(false);
        const msg = err?.error?.error?.message || err?.error?.message || 'Error al guardar la marca.';
        this.notify.error(msg);
      },
    });
  }

  toggleActive(brand: ApiBrand): void {
    this.http
      .patch(
        `${this.apiUrl}/${brand.id}`,
        { isActive: !brand.isActive },
        { withCredentials: true }
      )
      .subscribe({
        next: () => {
          this.notify.success(brand.isActive ? 'Marca desactivada.' : 'Marca activada.');
          this.loadBrands();
        },
        error: (err) => {
          const msg = err?.error?.error?.message || err?.error?.message || 'No se pudo cambiar el estado.';
          this.notify.error(msg);
        },
      });
  }

  deleteBrand(brand: ApiBrand): void {
    if (!confirm(`¿Seguro que quieres eliminar la marca "${brand.name}"?`)) return;

    this.http.delete(`${this.apiUrl}/${brand.id}`, { withCredentials: true }).subscribe({
      next: () => {
        this.notify.success(`Marca "${brand.name}" eliminada.`);
        this.loadBrands();
      },
      error: (err) => {
        const msg =
          err?.error?.error?.message ||
          err?.error?.message ||
          'No se puede eliminar esta marca (puede tener productos asociados).';
        this.notify.error(msg);
      },
    });
  }
}
