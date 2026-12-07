import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthStore } from '../../core/auth/auth.store';
import { ProfileService, ProfileApiResponse } from '../../core/services/profile.service';
import { ProductService } from '../../core/services/product.service';
import { ReviewService } from '../../core/services/review.service';
import { BookingService, BookingItem } from '../../core/services/booking.service';
import { Product } from '../../core/models/product.model';
import { ProductCardComponent } from '../products/components/product-card/product-card.component';
import {
  UserReviewsComponent,
  ReviewStatsEvent,
} from '../../shared/components/user-reviews/user-reviews.component';
import { ProfileLocationMapComponent } from '../../shared/components/profile-location-map/profile-location-map.component';

type ProfileTab = 'listings' | 'bookings' | 'reviews';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    ProductCardComponent,
    UserReviewsComponent,
    ProfileLocationMapComponent,
  ],
  template: `
    <div class="max-w-6xl mx-auto py-8 pb-24 px-4 sm:px-6 lg:px-8 space-y-6 text-slate-900 dark:text-stone-100">

      <!-- Encabezado de Perfil -->
      <div class="bg-white/85 dark:bg-stone-900/85 backdrop-blur-md rounded-3xl border border-white/70 dark:border-stone-800 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center md:items-start gap-6">
        <div class="relative shrink-0">
          <img
            [src]="authStore.avatar()"
            [alt]="authStore.username()"
            class="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover ring-4 ring-[#007782]/25 shadow-sm"
          />
          <span class="absolute bottom-1 right-1 w-4 h-4 bg-emerald-500 border-2 border-white dark:border-stone-900 rounded-full"></span>
        </div>

        <div class="flex-1 text-center md:text-left space-y-2.5 w-full">
          <div class="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-stone-100 tracking-tight">
                  &#64;{{ authStore.username() }}
                </h1>
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] uppercase tracking-wider">
                  {{ authStore.userRole() }}
                </span>
              </div>
              <p class="text-sm text-slate-500 dark:text-stone-400 mt-0.5">{{ authStore.user()?.email }}</p>
            </div>

            <!-- Botón desplegable "Editar perfil" -->
            <button
              type="button"
              (click)="toggleEditProfile()"
              [attr.aria-expanded]="isEditingProfile()"
              class="inline-flex items-center justify-center gap-2 self-center md:self-start px-5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer shadow-2xs"
              [ngClass]="
                isEditingProfile()
                  ? 'bg-slate-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-slate-800 dark:hover:bg-stone-200'
                  : 'bg-[#007782] hover:bg-[#005f69] text-white'
              "
            >
              <span class="material-symbols-outlined text-[18px]">
                {{ isEditingProfile() ? 'close' : 'edit' }}
              </span>
              <span>{{ isEditingProfile() ? 'Cerrar edición' : 'Editar perfil' }}</span>
            </button>
          </div>

          <p class="text-sm text-slate-600 dark:text-stone-300 max-w-2xl leading-relaxed">
            {{ currentBio() || 'Sin biografía aún. Pulsa en "Editar perfil" para contar tu estilo y detalles de envío.' }}
          </p>

          <!-- Métricas y ubicación -->
          <div class="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2 text-xs font-semibold text-slate-600 dark:text-stone-300">
            @if (currentCity()) {
              <span class="inline-flex items-center gap-1.5 bg-slate-100/80 dark:bg-stone-800 px-3 py-1.5 rounded-full">
                <span class="material-symbols-outlined text-[15px] text-[#007782] dark:text-[#4db8c4]">location_on</span>
                <span>{{ currentCity() }}@if (currentCountry()) {, {{ currentCountry() }}}</span>
              </span>
            }

            <span class="inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-full">
              <span class="material-symbols-outlined text-[15px] text-amber-500" style="font-variation-settings: 'FILL' 1">star</span>
              @if (ratingCount() > 0) {
                <span><strong>{{ ratingAverage() | number:'1.1-1' }}</strong>/5 ({{ ratingCount() }} {{ ratingCount() === 1 ? 'valoración' : 'valoraciones' }})</span>
              } @else {
                <span>Sin valoraciones aún</span>
              }
            </span>

            <span class="inline-flex items-center gap-1.5 bg-slate-100/80 dark:bg-stone-800 px-3 py-1.5 rounded-full">
              <span class="material-symbols-outlined text-[15px] text-[#007782] dark:text-[#4db8c4]">checkroom</span>
              <span><strong>{{ myProducts().length }}</strong> {{ myProducts().length === 1 ? 'anuncio publicado' : 'anuncios publicados' }}</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Apartado Desplegable de Edición de Perfil -->
      @if (isEditingProfile()) {
        <div class="bg-white/90 dark:bg-stone-900/90 backdrop-blur-md rounded-3xl border border-[#007782]/25 dark:border-[#007782]/40 p-6 sm:p-8 shadow-md transition-all">
          <div class="flex items-center justify-between border-b border-slate-100 dark:border-stone-800 pb-4 mb-6">
            <div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-stone-100">Editar Información Pública</h2>
              <p class="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Estos datos serán visibles por otros compradores y vendedores en el marketplace.
              </p>
            </div>
            <button
              type="button"
              (click)="cancelEditProfile()"
              class="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-stone-800 flex items-center justify-center text-slate-500 dark:text-stone-400 cursor-pointer transition-colors"
              aria-label="Cerrar formulario"
            >
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <form [formGroup]="profileForm" (ngSubmit)="onSubmit()" class="space-y-5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <!-- Username -->
              <div>
                <label for="username" class="block text-xs font-semibold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Nombre de usuario
                </label>
                <input
                  id="username"
                  type="text"
                  formControlName="username"
                  class="block w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#007782] focus:border-[#007782] focus:outline-none transition-colors"
                />
                @if (isFieldInvalid('username')) {
                  <p class="mt-1 text-xs text-rose-600 dark:text-rose-400">El nombre de usuario debe tener al menos 3 caracteres.</p>
                }
              </div>

              <!-- Ciudad -->
              <div>
                <label for="city" class="block text-xs font-semibold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Ciudad
                </label>
                <input
                  id="city"
                  type="text"
                  formControlName="city"
                  placeholder="Madrid, Barcelona, Valencia..."
                  class="block w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#007782] focus:border-[#007782] focus:outline-none transition-colors"
                />
              </div>

              <!-- País -->
              <div>
                <label for="country" class="block text-xs font-semibold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  País
                </label>
                <input
                  id="country"
                  type="text"
                  formControlName="country"
                  placeholder="España"
                  class="block w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#007782] focus:border-[#007782] focus:outline-none transition-colors"
                />
              </div>

              <!-- Código Postal -->
              <div>
                <label for="postalCode" class="block text-xs font-semibold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Código Postal
                </label>
                <input
                  id="postalCode"
                  type="text"
                  formControlName="postalCode"
                  placeholder="28001"
                  class="block w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#007782] focus:border-[#007782] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <!-- URL Avatar -->
            <div>
              <label for="avatarUrl" class="block text-xs font-semibold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                URL Foto de perfil / Avatar
              </label>
              <input
                id="avatarUrl"
                type="url"
                formControlName="avatarUrl"
                placeholder="https://images.unsplash.com/photo-..."
                class="block w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#007782] focus:border-[#007782] focus:outline-none transition-colors"
              />
            </div>

            <!-- Biografía -->
            <div>
              <label for="bio" class="block text-xs font-semibold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Biografía / Sobre ti
              </label>
              <textarea
                id="bio"
                rows="3"
                formControlName="bio"
                placeholder="Describe tu estilo, condiciones de envío o marcas favoritas..."
                class="block w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#007782] focus:border-[#007782] focus:outline-none transition-colors"
              ></textarea>
            </div>

            <!-- Botones de Acción -->
            <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-stone-800">
              <button
                type="button"
                (click)="cancelEditProfile()"
                class="px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-stone-800 rounded-full transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                [disabled]="isLoading() || profileForm.invalid"
                class="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#007782] hover:bg-[#005f69] rounded-full shadow-xs disabled:opacity-50 transition-all cursor-pointer"
              >
                @if (isLoading()) {
                  <svg class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Guardando...</span>
                } @else {
                  <span class="material-symbols-outlined text-[18px]">check</span>
                  <span>Guardar cambios</span>
                }
              </button>
            </div>
          </form>
        </div>
      }

      <!-- Mapa de ubicación aproximada por Código Postal (Leaflet) -->
      <app-profile-location-map
        [postalCode]="currentPostalCode()"
        [city]="currentCity()"
        [country]="currentCountry()"
        [username]="authStore.username()"
      />

      <!-- Navegación por Pestañas: Mis anuncios | Mis reservas | Valoraciones -->
      <div class="flex flex-wrap items-center gap-2 bg-white/75 dark:bg-stone-900/75 backdrop-blur-md p-1.5 rounded-full border border-white/70 dark:border-stone-800 w-fit shadow-2xs">
        <button
          type="button"
          (click)="activeTab.set('listings')"
          class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-all cursor-pointer"
          [ngClass]="
            activeTab() === 'listings'
              ? 'bg-[#007782] text-white shadow-xs'
              : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100'
          "
        >
          <span class="material-symbols-outlined text-[18px]">checkroom</span>
          <span>Mis anuncios</span>
          <span
            class="px-2 py-0.5 rounded-full text-[11px] font-extrabold"
            [ngClass]="activeTab() === 'listings' ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-stone-800 text-slate-700 dark:text-stone-300'"
          >
            {{ myProducts().length }}
          </span>
        </button>

        <button
          type="button"
          (click)="activeTab.set('bookings')"
          class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-all cursor-pointer"
          [ngClass]="
            activeTab() === 'bookings'
              ? 'bg-[#007782] text-white shadow-xs'
              : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100'
          "
        >
          <span class="material-symbols-outlined text-[18px]">event_available</span>
          <span>Mis pedidos</span>
          <span
            class="px-2 py-0.5 rounded-full text-[11px] font-extrabold"
            [ngClass]="activeTab() === 'bookings' ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-stone-800 text-slate-700 dark:text-stone-300'"
          >
            {{ myBookings().length }}
          </span>
        </button>

        <button
          type="button"
          (click)="activeTab.set('reviews')"
          class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-all cursor-pointer"
          [ngClass]="
            activeTab() === 'reviews'
              ? 'bg-[#007782] text-white shadow-xs'
              : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100'
          "
        >
          <span class="material-symbols-outlined text-[18px]">star</span>
          <span>Valoraciones</span>
          <span
            class="px-2 py-0.5 rounded-full text-[11px] font-extrabold"
            [ngClass]="activeTab() === 'reviews' ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-stone-800 text-slate-700 dark:text-stone-300'"
          >
            {{ ratingCount() }}
          </span>
        </button>
      </div>

      <!-- APARTADO 1: MIS ANUNCIOS -->
      @if (activeTab() === 'listings') {
        <section class="space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-xl font-extrabold text-slate-900 dark:text-stone-100">Mis anuncios publicados</h2>
              <p class="text-xs sm:text-sm text-slate-500 dark:text-stone-400">
                Gestiona y revisa todas las prendas que tienes publicadas en Vintod.
              </p>
            </div>
            <a
              routerLink="/products/new"
              class="inline-flex items-center gap-1.5 self-start sm:self-auto bg-[#007782] hover:bg-[#005f69] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-full shadow-xs transition-all"
            >
              <span class="material-symbols-outlined text-[18px]">add</span>
              <span>Publicar prenda</span>
            </a>
          </div>

          @if (loadingProducts()) {
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              @for (item of [1, 2, 3, 4]; track item) {
                <div class="bg-white/80 dark:bg-stone-900/80 border border-white/60 dark:border-stone-800 rounded-3xl overflow-hidden animate-pulse">
                  <div class="aspect-[3/4] bg-slate-200 dark:bg-stone-800"></div>
                  <div class="p-4 space-y-2.5">
                    <div class="h-3 w-1/3 bg-slate-200 dark:bg-stone-700 rounded"></div>
                    <div class="h-4 w-3/4 bg-slate-200 dark:bg-stone-700 rounded"></div>
                    <div class="h-5 w-1/4 bg-slate-200 dark:bg-stone-700 rounded"></div>
                  </div>
                </div>
              }
            </div>
          } @else if (myProducts().length === 0) {
            <div class="bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-white/70 dark:border-stone-800 rounded-3xl p-10 sm:p-14 text-center max-w-lg mx-auto shadow-sm">
              <div class="w-16 h-16 rounded-full bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] mx-auto flex items-center justify-center mb-4">
                <span class="material-symbols-outlined text-3xl">checkroom</span>
              </div>
              <h3 class="text-lg font-bold text-slate-900 dark:text-stone-100">Aún no tienes anuncios publicados</h3>
              <p class="text-sm text-slate-600 dark:text-stone-400 mt-2 mb-6">
                Sube tu primera prenda para empezar a vender en el marketplace.
              </p>
              <a
                routerLink="/products/new"
                class="inline-flex items-center gap-2 bg-[#007782] hover:bg-[#005f69] text-white px-6 py-3 rounded-full text-sm font-semibold shadow-sm transition-all"
              >
                <span class="material-symbols-outlined text-[18px]">add_circle</span>
                <span>Publicar mi primera prenda</span>
              </a>
            </div>
          } @else {
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              @for (product of myProducts(); track product.id || product._id) {
                <div class="relative group/card">
                  <app-product-card [product]="product"></app-product-card>
                  <a
                    [routerLink]="['/products', product.id || product._id, 'edit']"
                    class="absolute top-3 right-3 z-20 inline-flex items-center gap-1 bg-white/90 dark:bg-stone-900/90 hover:bg-[#007782] hover:text-white text-slate-700 dark:text-stone-200 border border-white/80 dark:border-stone-700 px-2.5 py-1 rounded-full text-[11px] font-bold shadow-xs backdrop-blur-md transition-all"
                    title="Editar anuncio"
                  >
                    <span class="material-symbols-outlined text-[14px]">edit</span>
                    <span>Editar</span>
                  </a>
                </div>
              }
            </div>
          }
        </section>
      }

      <!-- APARTADO 2: MIS RESERVAS -->
      @if (activeTab() === 'bookings') {
        <section class="space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-xl font-extrabold text-slate-900 dark:text-stone-100">Mis pedidos y reservas</h2>
              <p class="text-xs sm:text-sm text-slate-500 dark:text-stone-400">
                Historial de prendas que has reservado o pagado a través de tu carrito.
              </p>
            </div>
            <a
              routerLink="/products"
              class="inline-flex items-center gap-1.5 self-start sm:self-auto bg-white/80 dark:bg-stone-900/80 hover:bg-white dark:hover:bg-stone-900 border border-white/70 dark:border-stone-800 text-slate-700 dark:text-stone-200 hover:text-[#007782] dark:hover:text-[#4db8c4] text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-full shadow-2xs transition-all"
            >
              <span class="material-symbols-outlined text-[18px]">storefront</span>
              <span>Explorar catálogo</span>
            </a>
          </div>

          @if (loadingBookings()) {
            <div class="space-y-3 animate-pulse">
              @for (item of [1, 2, 3]; track item) {
                <div class="h-28 bg-white/80 dark:bg-stone-900/80 border border-white/60 dark:border-stone-800 rounded-3xl"></div>
              }
            </div>
          } @else if (myBookings().length === 0) {
            <div class="bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-white/70 dark:border-stone-800 rounded-3xl p-10 sm:p-14 text-center max-w-lg mx-auto shadow-sm">
              <div class="w-16 h-16 rounded-full bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] mx-auto flex items-center justify-center mb-4">
                <span class="material-symbols-outlined text-3xl">event_available</span>
              </div>
              <h3 class="text-lg font-bold text-slate-900 dark:text-stone-100">Aún no tienes reservas</h3>
              <p class="text-sm text-slate-600 dark:text-stone-400 mt-2 mb-6">
                Añade prendas a tu carrito y confirma tu pedido para ver tus reservas aquí.
              </p>
              <a
                routerLink="/products"
                class="inline-flex items-center gap-2 bg-[#007782] hover:bg-[#005f69] text-white px-6 py-3 rounded-full text-sm font-semibold shadow-sm transition-all"
              >
                <span class="material-symbols-outlined text-[18px]">explore</span>
                <span>Explorar prendas</span>
              </a>
            </div>
          } @else {
            <div class="space-y-4">
              @for (booking of myBookings(); track booking.id) {
                <article class="bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-white/70 dark:border-stone-800 rounded-3xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row gap-4 sm:items-center">
                  <a
                    [routerLink]="['/products', booking.product?.slug || booking.product?.id]"
                    class="w-full sm:w-20 h-40 sm:h-24 rounded-2xl overflow-hidden bg-slate-100 dark:bg-stone-800 shrink-0 block"
                  >
                    <img
                      [src]="booking.product?.image || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=400&auto=format&fit=crop&q=80'"
                      [alt]="booking.product?.title || 'Prenda reservada'"
                      class="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </a>

                  <div class="flex-1 min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="min-w-0">
                        <p class="text-[11px] font-bold uppercase tracking-wider text-[#007782] dark:text-[#4db8c4]">
                          {{ booking.product?.brand || 'Vintage' }} · Pedido #{{ booking.orderId.slice(-6).toUpperCase() }}
                        </p>
                        <a
                          [routerLink]="['/products', booking.product?.slug || booking.product?.id]"
                          class="text-base font-bold text-slate-900 dark:text-stone-100 hover:text-[#007782] dark:hover:text-[#4db8c4] line-clamp-1 transition-colors"
                        >
                          {{ booking.product?.title || 'Prenda' }}
                        </a>
                      </div>

                      <span
                        class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold"
                        [ngClass]="
                          booking.order?.status === 'PAID' || booking.status === 'CONFIRMED'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/60'
                            : booking.status === 'PENDING' || booking.order?.status === 'PENDING'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-900/60'
                              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900/60'
                        "
                      >
                        <span
                          class="w-1.5 h-1.5 rounded-full"
                          [ngClass]="
                            booking.order?.status === 'PAID' || booking.status === 'CONFIRMED'
                              ? 'bg-emerald-500'
                              : booking.status === 'PENDING' || booking.order?.status === 'PENDING'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                          "
                        ></span>
                        <span>
                          {{
                            booking.order?.status === 'PAID' || booking.status === 'CONFIRMED'
                              ? 'Pagado'
                              : booking.status === 'PENDING' || booking.order?.status === 'PENDING'
                                ? 'Pendiente de pago'
                                : 'Cancelado'
                          }}
                        </span>
                      </span>
                    </div>

                    <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-stone-400">
                      @if (booking.product?.size) {
                        <span class="bg-slate-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full font-semibold">
                          Talla {{ booking.product?.size }}
                        </span>
                      }
                      <span class="bg-slate-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full font-semibold">
                        Cantidad: {{ booking.quantity }}
                      </span>
                      @if (booking.product?.seller?.username) {
                        <span>Vendedor: &#64;{{ booking.product?.seller?.username }}</span>
                      }
                      <span>· {{ booking.createdAt | date:'dd/MM/yyyy HH:mm' }}</span>
                    </div>
                  </div>

                  <div class="sm:text-right shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-stone-800 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    <div>
                      <span class="text-xs text-slate-500 dark:text-stone-400 sm:block">Importe</span>
                      <p class="text-lg font-black text-slate-900 dark:text-stone-100 tabular-nums">
                        {{ (booking.price * booking.quantity) | currency:'EUR':'symbol':'1.2-2' }}
                      </p>
                    </div>
                    @if ((booking.order?.status === 'PENDING' || booking.status === 'PENDING') && authStore.hasRole('USER')) {
                      <a
                        [routerLink]="['/checkout', booking.orderId]"
                        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#007782] hover:bg-[#005f69] text-white text-xs font-bold shadow-2xs transition-all"
                      >
                        <span class="material-symbols-outlined text-[15px]">credit_card</span>
                        <span>Pagar ahora</span>
                      </a>
                    }
                  </div>
                </article>
              }
            </div>
          }
        </section>
      }

      <!-- APARTADO 3: VALORACIONES (Componente dedicado UserReviewsComponent + Agente IA) -->
      @if (activeTab() === 'reviews') {
        <app-user-reviews
          [useMyEndpoint]="true"
          [allowCreate]="false"
          [showAiSummary]="true"
          [targetUsername]="authStore.username()"
          heading="Valoraciones recibidas"
          subtitle="Opiniones que otros usuarios han dejado sobre tu perfil, media calculada automáticamente y resumen con IA."
          (statsLoaded)="onReviewsStatsLoaded($event)"
        />
      }

    </div>
  `
})
export class ProfilePageComponent implements OnInit {
  authStore = inject(AuthStore);
  private profileService = inject(ProfileService);
  private productService = inject(ProductService);
  private reviewService = inject(ReviewService);
  private bookingService = inject(BookingService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);

  activeTab = signal<ProfileTab>('listings');
  isEditingProfile = signal<boolean>(false);
  isLoading = signal<boolean>(false);

  // Datos de perfil
  private lastSavedProfile: any = null;
  currentBio = signal('');
  currentCity = signal('');
  currentCountry = signal('España');
  currentPostalCode = signal('');

  // Mis anuncios
  myProducts = signal<Product[]>([]);
  loadingProducts = signal<boolean>(true);

  // Mis reservas
  myBookings = signal<BookingItem[]>([]);
  loadingBookings = signal<boolean>(true);

  // Resumen de valoraciones para la cabecera y el contador de la pestaña
  ratingAverage = signal<number>(0);
  ratingCount = signal<number>(0);

  profileForm: FormGroup = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    city: [''],
    country: ['España'],
    postalCode: [''],
    avatarUrl: [''],
    bio: ['']
  });

  ngOnInit(): void {
    const user = this.authStore.user();
    if (user?.profile) {
      this.populateForm(user.profile);
    }

    this.profileService.getMyProfile().subscribe({
      next: (res: ProfileApiResponse) => {
        if (res.success && res.data) {
          this.populateForm(res.data);
        }
      },
      error: () => {}
    });

    if (user?.id) {
      this.loadMyProducts(user.id);
    } else {
      this.loadingProducts.set(false);
    }

    const initialTab = this.route.snapshot.queryParamMap.get('tab');
    if (initialTab === 'bookings' || initialTab === 'orders') {
      this.activeTab.set('bookings');
    } else if (initialTab === 'reviews' || initialTab === 'listings') {
      this.activeTab.set(initialTab);
    }

    this.bookingService.getMyBookings().subscribe({
      next: (bookings) => {
        this.myBookings.set(bookings || []);
        this.loadingBookings.set(false);
      },
      error: () => {
        this.loadingBookings.set(false);
      }
    });

    this.reviewService.getMyReviews().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.ratingAverage.set(res.data.ratingAverage ?? 0);
          this.ratingCount.set(res.data.ratingCount ?? 0);
        }
      },
      error: () => {}
    });
  }

  onReviewsStatsLoaded(stats: ReviewStatsEvent): void {
    this.ratingAverage.set(stats.ratingAverage);
    this.ratingCount.set(stats.ratingCount);
  }

  toggleEditProfile(): void {
    if (this.isEditingProfile()) {
      this.cancelEditProfile();
    } else {
      if (this.lastSavedProfile) {
        this.populateForm(this.lastSavedProfile);
      }
      this.isEditingProfile.set(true);
    }
  }

  cancelEditProfile(): void {
    if (this.lastSavedProfile) {
      this.populateForm(this.lastSavedProfile);
    }
    this.isEditingProfile.set(false);
  }

  private loadMyProducts(userId: string): void {
    this.loadingProducts.set(true);
    this.productService.getProducts({ sellerId: userId, limit: 100 }).subscribe({
      next: (res) => {
        this.myProducts.set(res.data || []);
        this.loadingProducts.set(false);
      },
      error: () => {
        this.loadingProducts.set(false);
      }
    });
  }

  private populateForm(p: any): void {
    this.lastSavedProfile = p;
    this.profileForm.patchValue({
      username: p.username || '',
      city: p.city || '',
      country: p.country || 'España',
      postalCode: p.postalCode || '',
      avatarUrl: p.avatarUrl || '',
      bio: p.bio || ''
    });
    this.currentBio.set(p.bio || '');
    this.currentCity.set(p.city || '');
    this.currentCountry.set(p.country || 'España');
    this.currentPostalCode.set(p.postalCode || '');
  }

  isFieldInvalid(field: string): boolean {
    const control = this.profileForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const userId = this.authStore.user()?.id;
    if (!userId) return;

    this.isLoading.set(true);
    const data = this.profileForm.value;

    this.profileService.updateProfile(userId, data).subscribe({
      next: (res: ProfileApiResponse) => {
        this.isLoading.set(false);
        if (res.success && res.data) {
          const current = this.authStore.user();
          if (current) {
            this.authStore.updateUser({
              ...current,
              profile: {
                ...current.profile,
                ...res.data
              }
            });
          }

          this.populateForm(res.data);
          this.isEditingProfile.set(false);

          Swal.fire({
            icon: 'success',
            title: 'Perfil actualizado',
            text: 'Tus datos se han guardado correctamente.',
            timer: 1800,
            showConfirmButton: false
          });
        }
      },
      error: (err: any) => {
        this.isLoading.set(false);
        const errorMsg = err.error?.error?.message || err.error?.message || 'Error al actualizar el perfil';
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: errorMsg,
          confirmButtonColor: '#007782'
        });
      }
    });
  }
}
