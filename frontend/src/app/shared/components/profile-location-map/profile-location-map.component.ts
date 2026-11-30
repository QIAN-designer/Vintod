import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';

@Component({
  selector: 'app-profile-location-map',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="bg-white/85 dark:bg-stone-900/85 backdrop-blur-md rounded-3xl border border-white/70 dark:border-stone-800 p-5 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-2xl bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4] flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[20px]">map</span>
          </div>
          <div>
            <h2 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-stone-100">
              Ubicación aproximada
            </h2>
            <p class="text-xs text-slate-500 dark:text-stone-400">
              @if (postalCode) {
                <span>Zona del código postal <strong>{{ postalCode }}</strong>@if (city) { · {{ city }}}@if (country) {, {{ country }}}</span>
              } @else if (city) {
                <span>{{ city }}@if (country) {, {{ country }}}</span>
              } @else {
                <span>Añade tu código postal en "Editar perfil" para mostrar tu zona en el mapa.</span>
              }
            </p>
          </div>
        </div>

        @if (resolvedLabel()) {
          <span class="inline-flex items-center gap-1 self-start sm:self-auto px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-stone-800 text-slate-600 dark:text-stone-300">
            <span class="material-symbols-outlined text-[14px] text-[#007782] dark:text-[#4db8c4]">location_on</span>
            <span class="max-w-[240px] truncate">{{ resolvedLabel() }}</span>
          </span>
        }
      </div>

      @if (!postalCode && !city) {
        <div class="h-44 rounded-2xl border border-dashed border-slate-200 dark:border-stone-700 bg-slate-50/70 dark:bg-stone-800/40 flex flex-col items-center justify-center text-center px-4">
          <span class="material-symbols-outlined text-3xl text-slate-400 dark:text-stone-500 mb-2">add_location_alt</span>
          <p class="text-sm font-semibold text-slate-700 dark:text-stone-300">Sin código postal configurado</p>
          <p class="text-xs text-slate-500 dark:text-stone-400 mt-1">
            Introduce tu CP en el apartado de Editar perfil para centrar el mapa en tu zona.
          </p>
        </div>
      } @else {
        <div class="relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-stone-700/80 h-64 sm:h-72 z-0">
          <div #mapContainer class="w-full h-full"></div>

          @if (loading()) {
            <div class="absolute inset-0 bg-white/70 dark:bg-stone-900/70 backdrop-blur-xs flex items-center justify-center z-[500]">
              <div class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-stone-800 shadow-sm text-xs font-bold text-slate-700 dark:text-stone-200">
                <span class="material-symbols-outlined text-[16px] animate-spin text-[#007782]">progress_activity</span>
                <span>Localizando CP {{ postalCode || city }}...</span>
              </div>
            </div>
          }

          @if (error()) {
            <div class="absolute bottom-3 left-3 right-3 bg-amber-50/95 dark:bg-amber-950/90 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-medium px-3 py-2 rounded-xl z-[500]">
              {{ error() }}
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ProfileLocationMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() postalCode = '';
  @Input() city = '';
  @Input() country = 'España';
  @Input() username = '';

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  loading = signal<boolean>(false);
  error = signal<string | null>(null);
  resolvedLabel = signal<string>('');

  private map: L.Map | null = null;
  private areaCircle: L.Circle | null = null;
  private centerMarker: L.CircleMarker | null = null;
  private viewReady = false;
  private lastQueryKey = '';

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.syncMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      this.viewReady &&
      (changes['postalCode'] || changes['city'] || changes['country'] || changes['username'])
    ) {
      // Esperar al ciclo de render si el contenedor pasó de oculto a visible
      setTimeout(() => this.syncMap(), 0);
    }
  }

  ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  private initMapIfNeeded(): boolean {
    if (this.map) return true;
    const el = this.mapContainer?.nativeElement;
    if (!el) return false;

    this.map = L.map(el, {
      center: [40.4168, -3.7038], // Madrid por defecto mientras geocodifica
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.map);

    return true;
  }

  private async syncMap(): Promise<void> {
    const cp = (this.postalCode || '').trim();
    const city = (this.city || '').trim();
    const country = (this.country || 'España').trim();

    if (!cp && !city) {
      if (this.map) {
        this.map.remove();
        this.map = null;
      }
      this.resolvedLabel.set('');
      this.error.set(null);
      this.lastQueryKey = '';
      return;
    }

    if (!this.initMapIfNeeded()) return;

    const queryKey = `${cp}|${city}|${country}`;
    if (queryKey === this.lastQueryKey) return;
    this.lastQueryKey = queryKey;

    this.loading.set(true);
    this.error.set(null);

    try {
      let result: any = null;

      // 1. Buscar prioritariamente por Código Postal + País
      if (cp) {
        const url = `https://nominatim.openstreetmap.org/search?format=json&postalcode=${encodeURIComponent(
          cp
        )}&country=${encodeURIComponent(country)}&limit=1`;
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          result = data[0];
        }
      }

      // 2. Fallback por texto libre (CP + Ciudad + País)
      if (!result) {
        const q = [cp, city, country].filter(Boolean).join(', ');
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          q
        )}&limit=1`;
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          result = data[0];
        }
      }

      if (!result || !this.map) {
        this.error.set(`No se pudo localizar el código postal "${cp || city}". Comprueba que sea correcto.`);
        this.loading.set(false);
        return;
      }

      const lat = parseFloat(result.lat);
      const lon = parseFloat(result.lon);
      this.resolvedLabel.set(result.display_name?.split(',').slice(0, 3).join(',') || `${cp} ${city}`.trim());

      this.map.setView([lat, lon], cp ? 13 : 12);
      setTimeout(() => this.map?.invalidateSize(), 100);

      if (this.areaCircle) this.areaCircle.remove();
      if (this.centerMarker) this.centerMarker.remove();

      // Círculo de zona aproximada por privacidad (estilo Vinted)
      this.areaCircle = L.circle([lat, lon], {
        radius: 1200,
        color: '#007782',
        weight: 2,
        fillColor: '#007782',
        fillOpacity: 0.18,
      }).addTo(this.map);

      this.centerMarker = L.circleMarker([lat, lon], {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: '#007782',
        fillOpacity: 1,
      })
        .addTo(this.map)
        .bindPopup(
          `<strong>${this.username ? '@' + this.username : 'Usuario'}</strong><br/>CP: ${cp || 'N/A'}${city ? ' · ' + city : ''}`
        );
    } catch {
      this.error.set('No se pudo conectar con el servicio de mapas en este momento.');
    } finally {
      this.loading.set(false);
    }
  }
}
