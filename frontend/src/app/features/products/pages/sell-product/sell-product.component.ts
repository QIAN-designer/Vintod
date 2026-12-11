import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ProductService } from '../../../../core/services/product.service';
import { AuthStore } from '../../../../core/auth/auth.store';
import { Brand, Category } from '../../../../core/models/marketplace.model';
import { resolveCategoryProfile, DynamicFieldDef } from '../../config/category-fields.config';
import Swal from 'sweetalert2';

interface UploadedImage {
  id: string;
  url: string;
  isCover: boolean;
  name: string;
}

@Component({
  selector: 'app-sell-product',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="relative w-full pb-24 px-4 sm:px-6 lg:px-8 text-slate-900 dark:text-stone-100 transition-colors duration-300">
      <div class="max-w-6xl mx-auto pt-4">

        <!-- Título Principal de la Página -->
        <div class="text-center mb-8">
          <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-stone-100">
            Vender una prenda
          </h1>
          <p class="text-sm text-slate-600 dark:text-stone-400 mt-1.5">
            Sube fotos, completa los detalles y dale una segunda vida a tu ropa.
          </p>
        </div>

        <!-- Formulario en Grid de 2 Columnas Glassmorphic -->
        <form [formGroup]="sellForm" (ngSubmit)="onSubmit()" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          <!-- Columna Izquierda: Upload de Fotos (lg:col-span-5) -->
          <div class="lg:col-span-5 bg-white/80 dark:bg-[#111e21]/80 backdrop-blur-md border border-white/60 dark:border-white/10 rounded-3xl p-6 sm:p-7 shadow-lg flex flex-col gap-5 transition-colors duration-300">
            <div class="flex items-center justify-between">
              <h2 class="text-lg font-bold text-slate-900 dark:text-stone-100">
                Fotos
              </h2>
              <span class="text-xs font-semibold text-slate-500 dark:text-stone-400">
                {{ images().length }}/10
              </span>
            </div>

            <!-- Zona Drag and Drop -->
            <div
              (dragover)="onDragOver($event)"
              (dragleave)="onDragLeave($event)"
              (drop)="onDrop($event)"
              class="border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all duration-200 flex flex-col items-center justify-center gap-3"
              [ngClass]="isDragging() 
                ? 'border-[#007782] dark:border-teal-400 bg-[#007782]/10 dark:bg-teal-500/10' 
                : 'border-stone-300 dark:border-teal-500/30 bg-[#fdfaf6]/50 dark:bg-[#0d171a]/50 hover:border-[#007782]/60'"
            >
              <!-- Icono ilustrativo de cámara y percha -->
              <div class="w-14 h-14 rounded-full bg-white/90 dark:bg-[#162428] text-[#007782] dark:text-[#2dd4bf] shadow-sm flex items-center justify-center">
                <span class="material-symbols-outlined text-[30px]">add_a_photo</span>
              </div>

              <div>
                <button
                  type="button"
                  (click)="fileInput.click()"
                  class="bg-[#007782] dark:bg-[#00838f] hover:bg-[#005f69] dark:hover:bg-[#00929f] text-white font-semibold text-sm rounded-xl py-2 px-5 transition-all shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span class="material-symbols-outlined text-[18px]">upload</span>
                  <span>Añadir fotos</span>
                </button>
                <input
                  #fileInput
                  type="file"
                  multiple
                  accept="image/*"
                  class="hidden"
                  (change)="onFileSelected($event)"
                />
              </div>

              <p class="text-xs text-slate-500 dark:text-stone-400">
                Sube hasta 10 fotos de tu prenda
              </p>
            </div>

            <!-- Galería de Miniaturas Subidas (Grid 4 columnas) -->
            @if (images().length > 0) {
              <div>
                <span class="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 mb-2 block">
                  Imágenes seleccionadas
                </span>
                <div class="grid grid-cols-4 gap-2.5">
                  @for (img of images(); track img.id; let i = $index) {
                    <div class="relative aspect-square rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-white/10 group shadow-2xs">
                      <img [src]="img.url" [alt]="img.name" class="w-full h-full object-cover" />

                      <!-- Badge Portada en la primera foto -->
                      @if (i === 0) {
                        <span class="absolute bottom-1 left-1 bg-black/75 backdrop-blur-sm text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          Portada
                        </span>
                      }

                      <!-- Botón eliminar foto (x) -->
                      <button
                        type="button"
                        (click)="removeImage(i)"
                        title="Eliminar foto"
                        class="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
                      >
                        ×
                      </button>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Tips de fotos -->
            <div class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">lightbulb</span>
              <p class="leading-relaxed">
                <strong>Consejo:</strong> Haz fotos con luz natural mostrando prenda completa, etiquetas y posibles detalles o imperfecciones.
              </p>
            </div>

          </div>

          <!-- Columna Derecha: Ficha de Detalles (lg:col-span-7) -->
          <div class="lg:col-span-7 bg-white/80 dark:bg-[#111e21]/80 backdrop-blur-md border border-white/60 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-lg flex flex-col gap-5 transition-colors duration-300">
            <h2 class="text-lg font-bold text-slate-900 dark:text-stone-100">
              Detalles del artículo
            </h2>

            <!-- Título -->
            <div>
              <label for="title" class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-stone-300 mb-1.5">
                Título *
              </label>
              <input
                id="title"
                type="text"
                formControlName="title"
                placeholder="ej. Chaqueta vaquera vintage años 90"
                class="w-full rounded-xl px-4 py-2.5 bg-[#fdfaf6]/90 dark:bg-[#0d171a] border border-stone-200 dark:border-white/10 text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 dark:focus:ring-teal-500/40 text-sm transition-all"
                [class.border-rose-500]="sellForm.get('title')?.touched && sellForm.get('title')?.invalid"
              />
              @if (sellForm.get('title')?.touched && sellForm.get('title')?.errors?.['required']) {
                <span class="text-xs text-rose-500 font-semibold mt-1 block">El título es obligatorio.</span>
              }
              @if (sellForm.get('title')?.touched && sellForm.get('title')?.errors?.['minlength']) {
                <span class="text-xs text-rose-500 font-semibold mt-1 block">El título debe tener al menos 6 caracteres.</span>
              }
            </div>

            <!-- Descripción -->
            <div>
              <label for="description" class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-stone-300 mb-1.5">
                Descripción *
              </label>
              <textarea
                id="description"
                rows="4"
                formControlName="description"
                placeholder="Describe el estado de la prenda, medidas exactas, tejido y corte..."
                class="w-full rounded-xl px-4 py-2.5 bg-[#fdfaf6]/90 dark:bg-[#0d171a] border border-stone-200 dark:border-white/10 text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 dark:focus:ring-teal-500/40 text-sm transition-all resize-y"
                [class.border-rose-500]="sellForm.get('description')?.touched && sellForm.get('description')?.invalid"
              ></textarea>
              @if (sellForm.get('description')?.touched && sellForm.get('description')?.errors?.['required']) {
                <span class="text-xs text-rose-500 font-semibold mt-1 block">La descripción es obligatoria.</span>
              }
            </div>

            <!-- Selector Jerárquico de Categoría (3 Desplegables en Cascada) -->
            <div class="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#fdfaf6] via-white to-[#007782]/[0.04] dark:from-[#0d171a] dark:via-[#111e22] dark:to-[#007782]/10 border border-stone-200/90 dark:border-white/10 shadow-2xs space-y-4">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <div class="w-8 h-8 rounded-xl bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-[18px]">category</span>
                  </div>
                  <div>
                    <label class="block text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-stone-200">
                      Categoría del artículo *
                    </label>
                    <p class="text-[11px] text-slate-500 dark:text-stone-400">
                      Elige departamento, subcategoría y tipo específico.
                    </p>
                  </div>
                </div>

                @if (selectedCategoryBreadcrumb()) {
                  <span class="inline-flex items-center gap-1 self-start sm:self-auto px-3 py-1 rounded-full text-[11px] font-bold bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] border border-[#007782]/20">
                    <span class="material-symbols-outlined text-[14px]">check_circle</span>
                    <span>{{ selectedCategoryBreadcrumb() }}</span>
                  </span>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <!-- Nivel 1: Categoría principal -->
                <div>
                  <label for="catRoot" class="block text-[11px] font-bold text-slate-600 dark:text-stone-400 mb-1">
                    1. Principal
                  </label>
                  <div class="relative">
                    <select
                      id="catRoot"
                      [value]="selectedRootId()"
                      (change)="onRootCategoryChange($event)"
                      class="w-full appearance-none rounded-xl pl-3.5 pr-9 py-2.5 bg-white dark:bg-[#0b1316] border border-stone-200 dark:border-white/15 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 focus:border-[#007782] text-sm font-medium transition-all cursor-pointer shadow-2xs"
                    >
                      <option value="">Selecciona...</option>
                      @for (root of categoryTree(); track root.id) {
                        <option [value]="root.id">{{ root.name }}</option>
                      }
                    </select>
                    <span class="material-symbols-outlined text-[18px] text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                      expand_more
                    </span>
                  </div>
                </div>

                <!-- Nivel 2: Subcategoría -->
                <div>
                  <label for="catGroup" class="block text-[11px] font-bold text-slate-600 dark:text-stone-400 mb-1">
                    2. Subcategoría
                  </label>
                  <div class="relative">
                    <select
                      id="catGroup"
                      [value]="selectedGroupId()"
                      [disabled]="availableGroups().length === 0"
                      (change)="onGroupCategoryChange($event)"
                      class="w-full appearance-none rounded-xl pl-3.5 pr-9 py-2.5 bg-white dark:bg-[#0b1316] border border-stone-200 dark:border-white/15 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 focus:border-[#007782] text-sm font-medium transition-all cursor-pointer shadow-2xs disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {{ availableGroups().length > 0 ? 'Selecciona...' : 'Elige primero principal' }}
                      </option>
                      @for (group of availableGroups(); track group.id) {
                        <option [value]="group.id">{{ group.name }}</option>
                      }
                    </select>
                    <span class="material-symbols-outlined text-[18px] text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                      expand_more
                    </span>
                  </div>
                </div>

                <!-- Nivel 3: Tipo específico -->
                <div>
                  <label for="catLeaf" class="block text-[11px] font-bold text-slate-600 dark:text-stone-400 mb-1">
                    3. Tipo específico
                  </label>
                  <div class="relative">
                    <select
                      id="catLeaf"
                      [value]="selectedLeafId()"
                      [disabled]="availableLeaves().length === 0"
                      (change)="onLeafCategoryChange($event)"
                      class="w-full appearance-none rounded-xl pl-3.5 pr-9 py-2.5 bg-white dark:bg-[#0b1316] border border-stone-200 dark:border-white/15 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 focus:border-[#007782] text-sm font-medium transition-all cursor-pointer shadow-2xs disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {{ availableLeaves().length > 0 ? 'Selecciona...' : 'Elige subcategoría' }}
                      </option>
                      @for (leaf of availableLeaves(); track leaf.id) {
                        <option [value]="leaf.id">{{ leaf.name }}</option>
                      }
                    </select>
                    <span class="material-symbols-outlined text-[18px] text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                      expand_more
                    </span>
                  </div>
                </div>
              </div>

              @if (sellForm.get('categoryId')?.touched && sellForm.get('categoryId')?.errors?.['required']) {
                <span class="text-xs text-rose-500 font-semibold block">Selecciona una categoría.</span>
              }
            </div>

            <!-- Marca (adaptada dinámicamente a la categoría) -->
            <div>
              <label for="brandName" class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-stone-300 mb-1.5">
                {{ brandLabel() }} *
              </label>
              <div class="relative">
                <select
                  id="brandName"
                  formControlName="brandName"
                  class="w-full appearance-none rounded-xl pl-4 pr-10 py-2.5 bg-[#fdfaf6]/90 dark:bg-[#0d171a] border border-stone-200 dark:border-white/10 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 dark:focus:ring-teal-500/40 text-sm transition-all cursor-pointer"
                >
                  <option value="" disabled>Selecciona {{ brandLabel().toLowerCase() }}...</option>
                  @for (b of availableBrandOptions(); track b) {
                    <option [value]="b">{{ b }}</option>
                  }
                  <option value="__custom__">Otra (escribir manualmente)...</option>
                </select>
                <span class="material-symbols-outlined text-[18px] text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                  expand_more
                </span>
              </div>
              @if (sellForm.get('brandName')?.value === '__custom__') {
                <input
                  type="text"
                  formControlName="customBrand"
                  placeholder="Escribe el nombre de la marca o editorial..."
                  class="mt-2 w-full rounded-xl px-4 py-2.5 bg-white dark:bg-[#0b1316] border border-stone-200 dark:border-white/15 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 text-sm"
                />
              }
              @if (sellForm.get('brandName')?.touched && sellForm.get('brandName')?.errors?.['required']) {
                <span class="text-xs text-rose-500 font-semibold mt-1 block">Selecciona una {{ brandLabel().toLowerCase() }}.</span>
              }
            </div>

            <!-- CAMPOS DINÁMICOS ADAPTADOS A TODAS LAS CATEGORÍAS Y SUBCATEGORÍAS -->
            @if (selectedRootId()) {
              @if (activeCategoryProfile(); as profile) {
                <div class="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#007782]/[0.04] via-white to-stone-50/70 dark:from-[#007782]/10 dark:via-[#111e22] dark:to-[#0d171a] border border-[#007782]/20 dark:border-[#4db8c4]/25 space-y-4">
                  <div class="flex items-center gap-2">
                    <div class="w-8 h-8 rounded-xl bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] flex items-center justify-center shrink-0">
                      <span class="material-symbols-outlined text-[19px]">{{ profile.icon }}</span>
                    </div>
                    <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-stone-200">
                      {{ profile.title }}
                    </h3>
                  </div>

                  <!-- Buscador automático por ISBN (solo para Libros) -->
                  @if (profile.hasIsbnLookup) {
                    <div>
                      <label for="bookIsbn" class="block text-[11px] font-bold text-slate-700 dark:text-stone-300 mb-1">
                        ISBN del libro (10 o 13 dígitos)
                      </label>
                      <div class="flex gap-2">
                        <input
                          id="bookIsbn"
                          type="text"
                          [value]="getDynamicValue('bookIsbn')"
                          (input)="setDynamicValue('bookIsbn', $any($event.target).value)"
                          placeholder="Ej: 9788498387087"
                          class="flex-1 rounded-xl px-3.5 py-2.5 bg-white dark:bg-[#0b1316] border border-stone-200 dark:border-white/15 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 text-sm"
                        />
                        <button
                          type="button"
                          (click)="lookupBookByIsbn()"
                          [disabled]="lookingUpIsbn()"
                          class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#007782] hover:bg-[#005f69] text-white text-xs font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <span class="material-symbols-outlined text-[16px]" [class.animate-spin]="lookingUpIsbn()">
                            {{ lookingUpIsbn() ? 'progress_activity' : 'search' }}
                          </span>
                          <span>{{ lookingUpIsbn() ? 'Buscando...' : 'Autocompletar' }}</span>
                        </button>
                      </div>
                    </div>
                  }

                  <!-- Campos dinámicos de la categoría -->
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    @for (field of profile.fields; track field.key) {
                      @if (field.type === 'text') {
                        <div>
                          <label [for]="'dyn_' + field.key" class="block text-[11px] font-bold text-slate-700 dark:text-stone-300 mb-1">
                            {{ field.label }}
                          </label>
                          <input
                            [id]="'dyn_' + field.key"
                            type="text"
                            [value]="getDynamicValue(field.key)"
                            (input)="setDynamicValue(field.key, $any($event.target).value)"
                            [placeholder]="field.placeholder || ''"
                            class="w-full rounded-xl px-3.5 py-2.5 bg-white dark:bg-[#0b1316] border border-stone-200 dark:border-white/15 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 text-sm"
                          />
                        </div>
                      } @else if (field.type === 'select') {
                        <div>
                          <label [for]="'dyn_' + field.key" class="block text-[11px] font-bold text-slate-700 dark:text-stone-300 mb-1">
                            {{ field.label }}
                          </label>
                          <div class="relative">
                            <select
                              [id]="'dyn_' + field.key"
                              [value]="getDynamicValue(field.key)"
                              (change)="setDynamicValue(field.key, $any($event.target).value)"
                              class="w-full appearance-none rounded-xl pl-3.5 pr-9 py-2.5 bg-white dark:bg-[#0b1316] border border-stone-200 dark:border-white/15 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 text-sm cursor-pointer"
                            >
                              <option value="">Selecciona...</option>
                              @for (opt of field.options || []; track opt) {
                                <option [value]="opt">{{ opt }}</option>
                              }
                            </select>
                            <span class="material-symbols-outlined text-[18px] text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                              expand_more
                            </span>
                          </div>
                        </div>
                      } @else if (field.type === 'checkbox') {
                        <div class="sm:col-span-2 pt-1">
                          <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-stone-300 cursor-pointer">
                            <input
                              type="checkbox"
                              [checked]="!!getDynamicValue(field.key)"
                              (change)="setDynamicValue(field.key, $any($event.target).checked)"
                              class="rounded text-[#007782] focus:ring-[#007782]"
                            />
                            <span>{{ field.label }}</span>
                          </label>
                        </div>
                      }
                    }
                  </div>
                </div>
              }
            }

            <!-- Fila Talla y Estado -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <!-- Selector de Tallas (adaptado a la categoría) -->
              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-stone-300 mb-1.5">
                  {{ sizeLabel() }} *
                </label>
                <div class="flex flex-wrap gap-2">
                  @for (sz of dynamicSizes(); track sz) {
                    <button
                      type="button"
                      (click)="selectSize(sz)"
                      class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border"
                      [ngClass]="sellForm.get('size')?.value === sz
                        ? 'bg-[#007782] text-white border-[#007782] shadow-sm dark:bg-teal-500 dark:border-teal-500'
                        : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300 border-stone-200 dark:border-white/5 hover:bg-stone-200/70'"
                    >
                      {{ sz }}
                    </button>
                  }
                </div>
                @if (sellForm.get('size')?.touched && sellForm.get('size')?.errors?.['required']) {
                  <span class="text-xs text-rose-500 font-semibold mt-1 block">Selecciona una talla.</span>
                }
              </div>

              <!-- Estado / Condición -->
              <div>
                <label for="condition" class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-stone-300 mb-1.5">
                  Estado *
                </label>
                <select
                  id="condition"
                  formControlName="condition"
                  class="w-full rounded-xl px-4 py-2.5 bg-[#fdfaf6]/90 dark:bg-[#0d171a] border border-stone-200 dark:border-white/10 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 dark:focus:ring-teal-500/40 text-sm transition-all cursor-pointer"
                >
                  <option value="" disabled selected>Estado de la prenda...</option>
                  @for (cond of availableConditions; track cond) {
                    <option [value]="cond">{{ cond }}</option>
                  }
                </select>
                @if (sellForm.get('condition')?.touched && sellForm.get('condition')?.errors?.['required']) {
                  <span class="text-xs text-rose-500 font-semibold mt-1 block">Selecciona el estado.</span>
                }
              </div>
            </div>

            <!-- Fila Precio y Opciones de Envío -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-2 border-t border-slate-100 dark:border-white/10">
              <!-- Precio -->
              <div>
                <label for="price" class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-stone-300 mb-1.5">
                  Precio (€) *
                </label>
                <div class="relative">
                  <input
                    id="price"
                    type="number"
                    step="0.50"
                    min="1"
                    formControlName="price"
                    placeholder="0.00"
                    class="w-full rounded-xl pl-4 pr-9 py-2.5 bg-[#fdfaf6]/90 dark:bg-[#0d171a] border border-stone-200 dark:border-white/10 text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#007782]/40 dark:focus:ring-teal-500/40 text-sm font-bold transition-all"
                  />
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400 dark:text-stone-500">€</span>
                </div>
                @if (sellForm.get('price')?.touched && sellForm.get('price')?.errors?.['required']) {
                  <span class="text-xs text-rose-500 font-semibold mt-1 block">Indica un precio de venta.</span>
                }
                @if (sellForm.get('price')?.touched && sellForm.get('price')?.errors?.['min']) {
                  <span class="text-xs text-rose-500 font-semibold mt-1 block">El precio mínimo es de 1€.</span>
                }
              </div>

              <!-- Checkbox de Envíos -->
              <div class="pt-5">
                <label class="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    formControlName="acceptShipping"
                    class="w-4 h-4 rounded text-[#007782] focus:ring-[#007782] border-stone-300 cursor-pointer"
                  />
                  <span class="text-xs font-semibold text-slate-700 dark:text-stone-300">
                    Acepto envíos nacionales e internacionales
                  </span>
                </label>
              </div>
            </div>

            <!-- Botón de Publicación -->
            <div class="pt-4 flex justify-end">
              <button
                type="submit"
                [disabled]="isSubmitting()"
                class="rounded-full bg-[#007782] dark:bg-[#00838f] hover:bg-[#005f69] dark:hover:bg-[#00929f] active:scale-95 disabled:opacity-50 text-white font-semibold py-3 px-8 transition-all shadow-md flex items-center gap-2 cursor-pointer text-sm sm:text-base"
              >
                @if (isSubmitting()) {
                  <span class="material-symbols-outlined text-[20px] animate-spin">progress_activity</span>
                  <span>Publicando prenda...</span>
                } @else {
                  <span class="material-symbols-outlined text-[20px]">check_circle</span>
                  <span>Publicar artículo</span>
                }
              </button>
            </div>

          </div>

        </form>

      </div>
    </div>
  `
})
export class SellProductComponent implements OnInit {
  private fb = inject(FormBuilder);
  private productService = inject(ProductService);
  private router = inject(Router);
  authStore = inject(AuthStore);

  sellForm!: FormGroup;
  images = signal<UploadedImage[]>([]);
  isDragging = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);

  categories = signal<Category[]>([]);
  categoryTree = signal<any[]>([]);
  selectedRootId = signal<string>('');
  selectedGroupId = signal<string>('');
  selectedLeafId = signal<string>('');

  availableGroups = computed(() => {
    const rootId = this.selectedRootId();
    if (!rootId) return [];
    const root = this.categoryTree().find((c) => c.id === rootId);
    return root?.children || [];
  });

  availableLeaves = computed(() => {
    const groupId = this.selectedGroupId();
    if (!groupId) return [];
    const group = this.availableGroups().find((g: any) => g.id === groupId);
    return group?.children || [];
  });

  selectedCategoryBreadcrumb = computed(() => {
    const parts: string[] = [];
    const root = this.categoryTree().find((c) => c.id === this.selectedRootId());
    if (root) parts.push(root.name);
    const group = this.availableGroups().find((g: any) => g.id === this.selectedGroupId());
    if (group) parts.push(group.name);
    const leaf = this.availableLeaves().find((l: any) => l.id === this.selectedLeafId());
    if (leaf) parts.push(leaf.name);
    return parts.join(' › ');
  });

  selectedCategorySlug = computed(() => {
    const leaf = this.availableLeaves().find((l: any) => l.id === this.selectedLeafId());
    if (leaf?.slug) return String(leaf.slug);
    const group = this.availableGroups().find((g: any) => g.id === this.selectedGroupId());
    if (group?.slug) return String(group.slug);
    const root = this.categoryTree().find((c) => c.id === this.selectedRootId());
    return root?.slug ? String(root.slug) : '';
  });

  activeCategoryProfile = computed(() =>
    resolveCategoryProfile(
      this.selectedCategorySlug(),
      this.brands().map((b) => b.name)
    )
  );

  brandLabel = computed(() => this.activeCategoryProfile().brandLabel);
  sizeLabel = computed(() => this.activeCategoryProfile().sizeLabel);
  dynamicSizes = computed<string[]>(() => this.activeCategoryProfile().sizes);
  availableBrandOptions = computed<string[]>(() => this.activeCategoryProfile().brands);

  dynamicValues = signal<Record<string, any>>({});
  lookingUpIsbn = signal<boolean>(false);
  brands = signal<Brand[]>([]);

  readonly availableSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '38', '39', '40', '41', '42'];
  readonly availableConditions = [
    'Nuevo con etiquetas',
    'Muy bueno',
    'Bueno',
    'Con señales de uso'
  ];

  ngOnInit(): void {
    this.initForm();
    this.loadMetadata();
  }

  private initForm(): void {
    this.sellForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(75)]],
      description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(1000)]],
      categoryId: ['', Validators.required],
      brandName: ['', Validators.required],
      customBrand: [''],
      size: ['M', Validators.required],
      condition: ['Muy bueno', Validators.required],
      price: [null, [Validators.required, Validators.min(1)]],
      acceptShipping: [true],
      // Campos dinámicos para Libros
      bookIsbn: [''],
      bookAuthor: [''],
      bookPublisher: [''],
      bookLanguage: ['Español'],
      bookBinding: ['Tapa blanda'],
      // Campos dinámicos para Electrónica
      deviceModel: [''],
      deviceStorage: [''],
      deviceRam: [''],
      deviceColor: [''],
      includesOriginalBox: [false],
    });
  }

  private loadMetadata(): void {
    this.productService.getCategoryTree(true).subscribe({
      next: res => {
        if (res && Array.isArray(res.data) && res.data.length > 0) {
          this.categoryTree.set(res.data);
          const flattened: Category[] = [];
          const walk = (nodes: any[], trail: string[]) => {
            for (const node of nodes) {
              const path = [...trail, node.name];
              flattened.push({
                ...node,
                name: path.join(' › '),
              });
              if (Array.isArray(node.children) && node.children.length > 0) {
                walk(node.children, path);
              }
            }
          };
          walk(res.data, []);
          this.categories.set(flattened);
        }
      },
      error: () => {
        // Fallback en caso de desconexión
        this.categories.set([
          { id: '6adfaed7c6d2ab76fecb67a6', name: 'Hombre', slug: 'hombre', itemCount: 10, isActive: true, createdAt: '' },
          { id: '6adfaed7c6d2ab76fecb67a7', name: 'Mujer', slug: 'mujer', itemCount: 15, isActive: true, createdAt: '' },
          { id: '6adfaed7c6d2ab76fecb67a8', name: 'Niños y Bebés', slug: 'ninos-y-bebes', itemCount: 8, isActive: true, createdAt: '' },
          { id: '6adfaed7c6d2ab76fecb67a9', name: 'Hogar', slug: 'hogar', itemCount: 6, isActive: true, createdAt: '' }
        ]);
      }
    });

    this.productService.getBrands().subscribe({
      next: res => {
        if (res && res.data) this.brands.set(res.data);
      },
      error: () => {
        this.brands.set([
          { id: '6adfaed7c6d2ab76fecb67aa', name: 'Nike', slug: 'nike', description: '', itemCount: 12, isActive: true, featured: true, createdAt: '' },
          { id: '6adfaed7c6d2ab76fecb67ab', name: "Levi's", slug: 'levis', description: '', itemCount: 14, isActive: true, featured: true, createdAt: '' },
          { id: '6adfaed7c6d2ab76fecb67ac', name: 'Adidas', slug: 'adidas', description: '', itemCount: 10, isActive: true, featured: true, createdAt: '' },
          { id: '6adfaed7c6d2ab76fecb67ad', name: 'Zara', slug: 'zara', description: '', itemCount: 9, isActive: true, featured: false, createdAt: '' },
          { id: '6adfaed7c6d2ab76fecb67ae', name: 'Vans', slug: 'vans', description: '', itemCount: 5, isActive: true, featured: false, createdAt: '' }
        ]);
      }
    });
  }

  onRootCategoryChange(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.selectedRootId.set(id);
    this.selectedGroupId.set('');
    this.selectedLeafId.set('');
    this.sellForm.get('categoryId')?.setValue(id);
    this.sellForm.get('categoryId')?.markAsTouched();
    this.syncCategoryDefaults();
  }

  onGroupCategoryChange(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.selectedGroupId.set(id);
    this.selectedLeafId.set('');
    this.sellForm.get('categoryId')?.setValue(id || this.selectedRootId());
    this.sellForm.get('categoryId')?.markAsTouched();
    this.syncCategoryDefaults();
  }

  onLeafCategoryChange(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.selectedLeafId.set(id);
    this.sellForm.get('categoryId')?.setValue(id || this.selectedGroupId() || this.selectedRootId());
    this.sellForm.get('categoryId')?.markAsTouched();
    this.syncCategoryDefaults();
  }

  getDynamicValue(key: string): any {
    return this.dynamicValues()[key] ?? '';
  }

  setDynamicValue(key: string, value: any): void {
    this.dynamicValues.update((curr) => ({ ...curr, [key]: value }));
  }

  private syncCategoryDefaults(): void {
    const profile = this.activeCategoryProfile();
    const sizes = profile.sizes;
    const currentSize = this.sellForm.get('size')?.value;
    if (!sizes.includes(currentSize)) {
      this.sellForm.get('size')?.setValue(sizes[0] || 'Única');
    }
    const currentBrand = this.sellForm.get('brandName')?.value;
    if (currentBrand && currentBrand !== '__custom__' && !profile.brands.includes(currentBrand)) {
      this.sellForm.get('brandName')?.setValue('');
    }
    const nextDyn: Record<string, any> = {};
    for (const f of profile.fields) {
      if (f.defaultValue !== undefined) {
        nextDyn[f.key] = f.defaultValue;
      }
    }
    this.dynamicValues.set(nextDyn);
  }

  async lookupBookByIsbn(): Promise<void> {
    const rawIsbn = String(this.getDynamicValue('bookIsbn') || '').replace(/[^0-9Xx]/g, '').trim();
    if (rawIsbn.length !== 10 && rawIsbn.length !== 13) {
      Swal.fire({
        icon: 'warning',
        title: 'ISBN inválido',
        text: 'Introduce un ISBN válido de 10 o 13 dígitos (sin guiones o con guiones).',
        confirmButtonColor: '#007782',
      });
      return;
    }

    this.lookingUpIsbn.set(true);
    try {
      const res = await fetch(
        `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(rawIsbn)}&format=json&jscmd=data`
      );
      const data = await res.json();
      const book = data?.[`ISBN:${rawIsbn}`];

      if (!book) {
        Swal.fire({
          icon: 'info',
          title: 'Libro no encontrado',
          text: 'No hemos encontrado ese ISBN en Open Library. Puedes rellenar los datos manualmente.',
          confirmButtonColor: '#007782',
        });
        return;
      }

      const title = book.title || '';
      const author = Array.isArray(book.authors) ? book.authors.map((a: any) => a.name).join(', ') : '';
      const publisher = Array.isArray(book.publishers) ? book.publishers[0]?.name || '' : '';

      this.setDynamicValue('bookIsbn', rawIsbn);
      if (author) this.setDynamicValue('bookAuthor', author);
      if (publisher) this.setDynamicValue('bookPublisher', publisher);

      const patch: Record<string, any> = {};
      if (title) patch['title'] = title;
      if (publisher) {
        if (this.availableBrandOptions().includes(publisher)) {
          patch['brandName'] = publisher;
        } else {
          patch['brandName'] = '__custom__';
          patch['customBrand'] = publisher;
        }
      }
      this.sellForm.patchValue(patch);

      Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2200,
      }).fire({
        icon: 'success',
        title: 'Datos del libro rellenados desde el ISBN',
      });
    } catch {
      Swal.fire({
        icon: 'error',
        title: 'Error de conexión',
        text: 'No se pudo consultar el ISBN ahora mismo. Puedes introducir los datos manualmente.',
        confirmButtonColor: '#007782',
      });
    } finally {
      this.lookingUpIsbn.set(false);
    }
  }

  selectSize(size: string): void {
    this.sellForm.patchValue({ size });
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    if (event.dataTransfer?.files) {
      this.processFiles(event.dataTransfer.files);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.processFiles(input.files);
    }
  }

  private processFiles(fileList: FileList): void {
    const currentImages = this.images();
    const remainingSlots = 10 - currentImages.length;
    if (remainingSlots <= 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Límite alcanzado',
        text: 'Puedes subir un máximo de 10 fotos por prenda.',
        confirmButtonColor: '#007782'
      });
      return;
    }

    const filesToRead = Array.from(fileList).slice(0, remainingSlots);

    filesToRead.forEach(file => {
      if (!file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = (e: any) => {
        const rawDataUrl = e.target.result as string;

        // Optimizar/comprimir imagen en el navegador antes de enviarla
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 1200;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const optimizedUrl = canvas.toDataURL('image/jpeg', 0.82);

            const newImg: UploadedImage = {
              id: Math.random().toString(36).substring(2, 9),
              url: optimizedUrl,
              name: file.name,
              isCover: this.images().length === 0
            };
            this.images.update(list => [...list, newImg]);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  removeImage(index: number): void {
    this.images.update(list => {
      const updated = list.filter((_, idx) => idx !== index);
      if (updated.length > 0) {
        updated[0].isCover = true;
      }
      return updated;
    });
  }

  onSubmit(): void {
    if (this.sellForm.invalid) {
      this.sellForm.markAllAsTouched();

      const fieldLabels: Record<string, string> = {
        title: 'Título',
        description: 'Descripción',
        categoryId: 'Categoría',
        brandName: 'Marca',
        size: 'Talla',
        condition: 'Estado',
        price: 'Precio',
      };

      const invalidReasons: string[] = [];
      for (const [key, label] of Object.entries(fieldLabels)) {
        const ctrl = this.sellForm.get(key);
        if (ctrl && ctrl.invalid) {
          if (ctrl.errors?.['required']) {
            invalidReasons.push(`${label} (obligatorio)`);
          } else if (ctrl.errors?.['minlength']) {
            const req = ctrl.errors['minlength'].requiredLength;
            invalidReasons.push(`${label} (mínimo ${req} caracteres)`);
          } else if (ctrl.errors?.['maxlength']) {
            const req = ctrl.errors['maxlength'].requiredLength;
            invalidReasons.push(`${label} (máximo ${req} caracteres)`);
          } else if (ctrl.errors?.['min']) {
            invalidReasons.push(`${label} (mínimo ${ctrl.errors['min'].min} €)`);
          } else {
            invalidReasons.push(label);
          }
        }
      }

      Swal.fire({
        icon: 'error',
        title: 'Formulario incompleto',
        text:
          invalidReasons.length > 0
            ? `Revisa los siguientes campos: ${invalidReasons.join(', ')}.`
            : 'Por favor, revisa los campos requeridos marcados en rojo.',
        confirmButtonColor: '#007782'
      });
      return;
    }

    const imgs = this.images();
    if (imgs.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Fotos requeridas',
        text: 'Por favor, sube al menos una foto de la prenda antes de publicarla.',
        confirmButtonColor: '#007782'
      });
      return;
    }

    this.isSubmitting.set(true);

    const formValues = this.sellForm.value;
    const selectedCategory = this.categories().find(c => c.id === formValues.categoryId);
    const resolvedBrandName =
      formValues.brandName === '__custom__'
        ? String(formValues.customBrand || '').trim() || 'Sin marca'
        : String(formValues.brandName || '').trim() || 'Vintage Archive';
    const matchedDbBrand = this.brands().find(
      b => b.name.toLowerCase() === resolvedBrandName.toLowerCase()
    );

    // Adjuntar ficha de especificaciones dinámicas a la descripción
    const profile = this.activeCategoryProfile();
    const dyn = this.dynamicValues();
    const extraSpecs: string[] = [];

    if (profile.hasIsbnLookup && dyn['bookIsbn']) {
      extraSpecs.push(`ISBN: ${dyn['bookIsbn']}`);
    }
    for (const field of profile.fields) {
      const val = dyn[field.key];
      if (field.type === 'checkbox') {
        if (val) extraSpecs.push(`${field.label}: Sí`);
      } else if (val && String(val).trim()) {
        extraSpecs.push(`${field.label}: ${String(val).trim()}`);
      }
    }

    const finalDescription =
      extraSpecs.length > 0
        ? `${formValues.description}\n\n--- Detalles del artículo ---\n${extraSpecs.join('\n')}`
        : formValues.description;

    const payload: any = {
      title: formValues.title,
      description: finalDescription,
      price: Number(formValues.price),
      size: formValues.size,
      color: dyn['color'] ? String(dyn['color']).trim() : undefined,
      condition: formValues.condition,
      categoryId: formValues.categoryId,
      category: selectedCategory?.name || 'Vintage',
      brand: resolvedBrandName,
      image: imgs[0]?.url,
      images: imgs.map(i => i.url)
    };
    if (matchedDbBrand?.id) {
      payload.brandId = matchedDbBrand.id;
    }

    const user = this.authStore.user();
    if (user?.id) {
      payload.sellerId = user.id;
    }

    this.productService.createProduct(payload).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        Swal.fire({
          icon: 'success',
          title: '¡Prenda publicada con éxito!',
          text: 'Tu artículo ya está disponible en el catálogo de Vintod.',
          confirmButtonColor: '#007782'
        }).then(() => {
          const newId = res.data?.id || res.data?._id;
          if (newId) {
            this.router.navigate(['/products', newId]);
          } else {
            this.router.navigate(['/products']);
          }
        });
      },
      error: (err) => {
        this.isSubmitting.set(false);
        console.error('Error al publicar producto:', err);
        Swal.fire({
          icon: 'error',
          title: 'Error al publicar',
          text: err.error?.message || 'No se pudo crear la prenda. Por favor, inténtalo de nuevo.',
          confirmButtonColor: '#007782'
        });
      }
    });
  }
}
