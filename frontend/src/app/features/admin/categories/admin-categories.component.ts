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

interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  parent?: { id: string; name: string } | null;
  isActive: boolean;
  _count?: { products: number; children?: number };
}

@Component({
  selector: 'app-admin-categories',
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
          <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Categorías del Catálogo</h1>
          <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Administra las categorías y subcategorías reales del catálogo con integridad jerárquica.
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
          <span>Nueva Categoría</span>
        </button>
      </div>

      <!-- Search Toolbar -->
      <div class="bg-white/80 dark:bg-[#15262b]/80 p-4 rounded-xl border border-slate-200 dark:border-white/10 shadow-xs flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div class="w-full sm:w-96">
          <app-search-bar
            placeholder="Buscar categoría por nombre o slug..."
            [searchTerm]="searchQuery()"
            (searchChange)="searchQuery.set($event)"
          ></app-search-bar>
        </div>
        <div class="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          @if (loading()) {
            <span class="text-teal-600 dark:text-teal-400 font-semibold">Cargando...</span>
          }
          <span>Total categorías: <strong class="text-slate-800 dark:text-stone-100">{{ categories().length }}</strong></span>
        </div>
      </div>

      <!-- Table -->
      <app-table
        [columns]="columns"
        [data]="filteredCategories()"
        emptyMessage="No se encontraron categorías"
        [hasActions]="true"
        [actionsTemplate]="actionsTemplate"
      >
      </app-table>

      <!-- Cell Templates -->
      <ng-template #catTpl let-c="row">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 flex items-center justify-center text-base shrink-0">
            🛍️
          </div>
          <div>
            <div class="font-semibold text-slate-900 dark:text-white">{{ c.name }}</div>
            <div class="text-xs text-slate-400 font-mono">slug: {{ c.slug }}</div>
          </div>
        </div>
      </ng-template>

      <ng-template #parentTpl let-c="row">
        <span class="text-xs font-medium text-slate-600 dark:text-stone-300">
          {{ getParentName(c) }}
        </span>
      </ng-template>

      <ng-template #productsCountTpl let-c="row">
        <span class="font-bold text-slate-700 dark:text-stone-200 tabular-nums">
          {{ c._count?.products ?? 0 }}
        </span>
      </ng-template>

      <ng-template #statusTpl let-c="row">
        <app-badge [color]="c.isActive ? 'emerald' : 'gray'" [dot]="true">
          {{ c.isActive ? 'Visible' : 'Oculta' }}
        </app-badge>
      </ng-template>

      <ng-template #actionsTemplate let-c="row">
        <div class="flex items-center justify-end gap-2">
          <button
            type="button"
            (click)="toggleActive(c)"
            [title]="c.isActive ? 'Ocultar categoría' : 'Activar categoría'"
            class="p-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
            [class]="c.isActive ? 'border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100' : 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'"
          >
            {{ c.isActive ? 'Ocultar' : 'Activar' }}
          </button>
          <button
            type="button"
            (click)="openEditModal(c)"
            title="Editar categoría"
            class="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-stone-300 hover:text-teal-700 hover:border-teal-300 bg-white/80 dark:bg-[#15262b]/80 transition-colors cursor-pointer"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            type="button"
            (click)="deleteCategory(c)"
            title="Eliminar categoría"
            class="p-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 hover:bg-rose-50 dark:bg-rose-500/15 transition-colors cursor-pointer"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </ng-template>

      <!-- Modal Create / Edit Category -->
      <app-modal
        [isOpen]="isModalOpen()"
        [title]="editingId() ? 'Editar Categoría' : 'Crear Nueva Categoría'"
        (close)="closeModal()"
      >
        <form [formGroup]="categoryForm" (ngSubmit)="saveCategory()" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-slate-700 dark:text-stone-300 mb-1">Nombre *</label>
            <input
              type="text"
              formControlName="name"
              placeholder="Ej. Chaquetas, Calzado, Accesorios..."
              class="block w-full px-3 py-2 text-sm bg-white dark:bg-[#0f1c20] text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 dark:text-stone-300 mb-1">Categoría padre (opcional)</label>
            <select
              formControlName="parentId"
              class="block w-full px-3 py-2 text-sm bg-white dark:bg-[#0f1c20] text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="">Ninguna (categoría raíz)</option>
              @for (opt of parentOptions(); track opt.id) {
                <option [value]="opt.id">{{ opt.name }}</option>
              }
            </select>
          </div>

          <label class="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-stone-300 cursor-pointer">
            <input type="checkbox" formControlName="isActive" class="rounded text-teal-600 focus:ring-teal-500" />
            <span>Categoría visible en el catálogo</span>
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
              [disabled]="categoryForm.invalid || saving()"
              class="px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {{ saving() ? 'Guardando...' : (editingId() ? 'Guardar cambios' : 'Crear categoría') }}
            </button>
          </div>
        </form>
      </app-modal>
    </div>
  `,
})
export class AdminCategoriesComponent implements OnInit, AfterViewInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  private readonly notify = inject(NotificationService);
  private readonly apiUrl = `${environment.apiUrl}/categories`;

  @ViewChild('catTpl') catTpl!: TemplateRef<any>;
  @ViewChild('parentTpl') parentTpl!: TemplateRef<any>;
  @ViewChild('productsCountTpl') productsCountTpl!: TemplateRef<any>;
  @ViewChild('statusTpl') statusTpl!: TemplateRef<any>;

  categories = signal<ApiCategory[]>([]);
  loading = signal<boolean>(false);
  saving = signal<boolean>(false);
  searchQuery = signal<string>('');
  isModalOpen = signal<boolean>(false);
  editingId = signal<string | null>(null);

  columns: TableColumn[] = [];

  categoryForm: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    parentId: [''],
    isActive: [true],
  });

  filteredCategories = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.categories();
    return this.categories().filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  });

  parentOptions = computed(() => {
    const currentId = this.editingId();
    return this.categories().filter((c) => c.id !== currentId);
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  ngAfterViewInit(): void {
    this.columns = [
      { key: 'name', label: 'Categoría', cellTemplate: this.catTpl },
      { key: 'parentId', label: 'Padre', cellTemplate: this.parentTpl },
      { key: 'products', label: 'Prendas', cellTemplate: this.productsCountTpl },
      { key: 'isActive', label: 'Estado', cellTemplate: this.statusTpl },
    ];
  }

  loadCategories(): void {
    this.loading.set(true);
    this.http
      .get<{ success: boolean; data: ApiCategory[] }>(this.apiUrl, {
        params: { limit: 300 },
        withCredentials: true,
      })
      .subscribe({
        next: (res) => {
          this.categories.set(Array.isArray(res?.data) ? res.data : []);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notify.error('No se pudieron cargar las categorías.');
        },
      });
  }

  getParentName(cat: ApiCategory): string {
    if (cat.parent?.name) return cat.parent.name;
    if (!cat.parentId) return 'Raíz';
    const found = this.categories().find((c) => c.id === cat.parentId);
    return found ? found.name : '—';
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.categoryForm.reset({ name: '', parentId: '', isActive: true });
    this.isModalOpen.set(true);
  }

  openEditModal(cat: ApiCategory): void {
    this.editingId.set(cat.id);
    this.categoryForm.reset({
      name: cat.name,
      parentId: cat.parentId || '',
      isActive: cat.isActive,
    });
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.isModalOpen.set(false);
  }

  saveCategory(): void {
    if (this.categoryForm.invalid || this.saving()) return;
    this.saving.set(true);

    const raw = this.categoryForm.value;
    const payload: any = {
      name: String(raw.name || '').trim(),
      parentId: raw.parentId ? String(raw.parentId) : null,
      isActive: !!raw.isActive,
    };

    const id = this.editingId();
    const req$ = id
      ? this.http.patch(`${this.apiUrl}/${id}`, payload, { withCredentials: true })
      : this.http.post(this.apiUrl, payload, { withCredentials: true });

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeModal();
        this.notify.success(id ? 'Categoría actualizada correctamente.' : 'Categoría creada correctamente.');
        this.loadCategories();
      },
      error: (err) => {
        this.saving.set(false);
        const msg = err?.error?.error?.message || err?.error?.message || 'Error al guardar la categoría.';
        this.notify.error(msg);
      },
    });
  }

  toggleActive(cat: ApiCategory): void {
    this.http
      .patch(
        `${this.apiUrl}/${cat.id}`,
        { isActive: !cat.isActive },
        { withCredentials: true }
      )
      .subscribe({
        next: () => {
          this.notify.success(cat.isActive ? 'Categoría ocultada.' : 'Categoría activada.');
          this.loadCategories();
        },
        error: (err) => {
          const msg = err?.error?.error?.message || err?.error?.message || 'No se pudo cambiar el estado.';
          this.notify.error(msg);
        },
      });
  }

  deleteCategory(cat: ApiCategory): void {
    if (!confirm(`¿Seguro que quieres eliminar la categoría "${cat.name}"?`)) return;

    this.http.delete(`${this.apiUrl}/${cat.id}`, { withCredentials: true }).subscribe({
      next: () => {
        this.notify.success(`Categoría "${cat.name}" eliminada.`);
        this.loadCategories();
      },
      error: (err) => {
        const msg =
          err?.error?.error?.message ||
          err?.error?.message ||
          'No se puede eliminar esta categoría (puede tener productos o subcategorías asociadas).';
        this.notify.error(msg);
      },
    });
  }
}
