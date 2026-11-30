import {
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AiService, ReviewsSummaryData } from '../../../core/services/ai.service';
import { UserReview } from '../../../core/services/review.service';

@Component({
  selector: 'app-reviews-ai-summary',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative overflow-hidden rounded-3xl border border-[#007782]/25 dark:border-[#4db8c4]/30 bg-gradient-to-br from-white/95 via-[#007782]/[0.04] to-teal-50/60 dark:from-stone-900/95 dark:via-[#007782]/10 dark:to-stone-900/90 backdrop-blur-md p-5 sm:p-6 shadow-sm">
      <!-- Cabecera del Agente IA -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-stone-800">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#007782] to-teal-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <span class="material-symbols-outlined text-[21px]">auto_awesome</span>
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-stone-100">
                Resumen con Agente IA
              </h3>
              <span class="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#007782]/10 dark:bg-[#007782]/25 text-[#007782] dark:text-[#4db8c4]">
                Vintod AI
              </span>
              @if (summaryData(); as data) {
                <span
                  class="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                  [ngClass]="sentimentBadgeClass(data.sentiment)"
                >
                  {{ sentimentLabel(data.sentiment) }}
                </span>
              }
            </div>
            <p class="text-xs text-slate-500 dark:text-stone-400">
              Análisis automático de las valoraciones y comentarios de este perfil.
            </p>
          </div>
        </div>

        @if (reviews.length > 0) {
          <button
            type="button"
            (click)="generateSummary()"
            [disabled]="loading()"
            class="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto px-4 py-2 rounded-full text-xs font-bold bg-[#007782] hover:bg-[#005f69] text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50"
          >
            <span
              class="material-symbols-outlined text-[16px]"
              [class.animate-spin]="loading()"
            >
              {{ loading() ? 'progress_activity' : (summaryData() ? 'refresh' : 'auto_awesome') }}
            </span>
            <span>
              {{ loading() ? 'Analizando...' : (summaryData() ? 'Actualizar resumen' : 'Resumir con IA') }}
            </span>
          </button>
        }
      </div>

      <!-- Cuerpo del resumen -->
      <div class="pt-4">
        @if (reviews.length === 0) {
          <p class="text-xs sm:text-sm text-slate-500 dark:text-stone-400 flex items-center gap-2">
            <span class="material-symbols-outlined text-[18px] text-slate-400">info</span>
            <span>Aún no hay valoraciones suficientes para generar un resumen con IA.</span>
          </p>
        } @else if (loading()) {
          <div class="space-y-3 animate-pulse">
            <div class="h-3.5 bg-slate-200 dark:bg-stone-700 rounded w-full"></div>
            <div class="h-3.5 bg-slate-200 dark:bg-stone-700 rounded w-11/12"></div>
            <div class="h-3.5 bg-slate-200 dark:bg-stone-700 rounded w-3/4"></div>
            <div class="flex flex-wrap gap-2 pt-2">
              <div class="h-6 w-28 bg-slate-200 dark:bg-stone-700 rounded-full"></div>
              <div class="h-6 w-32 bg-slate-200 dark:bg-stone-700 rounded-full"></div>
              <div class="h-6 w-24 bg-slate-200 dark:bg-stone-700 rounded-full"></div>
            </div>
          </div>
        } @else if (error()) {
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50 rounded-2xl p-4 text-xs text-rose-700 dark:text-rose-300">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px]">error_outline</span>
              <span>{{ error() }}</span>
            </div>
            <button
              type="button"
              (click)="generateSummary()"
              class="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer self-start sm:self-auto"
            >
              Reintentar
            </button>
          </div>
        } @else {
          @if (summaryData(); as data) {
          <div class="space-y-4">
            <p class="text-sm text-slate-700 dark:text-stone-200 leading-relaxed">
              {{ data.summary }}
            </p>

            @if (data.highlights.length > 0 || data.improvements.length > 0) {
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                @if (data.highlights.length > 0) {
                  <div class="bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/60 dark:border-emerald-900/40 rounded-2xl p-3.5 space-y-2">
                    <p class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-[15px]">thumb_up</span>
                      <span>Puntos fuertes</span>
                    </p>
                    <ul class="space-y-1.5">
                      @for (item of data.highlights; track $index) {
                        <li class="text-xs text-slate-700 dark:text-stone-200 flex items-start gap-1.5">
                          <span class="material-symbols-outlined text-[14px] text-emerald-500 mt-0.5 shrink-0">check_circle</span>
                          <span>{{ item }}</span>
                        </li>
                      }
                    </ul>
                  </div>
                }

                @if (data.improvements.length > 0) {
                  <div class="bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/60 dark:border-amber-900/40 rounded-2xl p-3.5 space-y-2">
                    <p class="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-[15px]">lightbulb</span>
                      <span>Aspectos a tener en cuenta</span>
                    </p>
                    <ul class="space-y-1.5">
                      @for (item of data.improvements; track $index) {
                        <li class="text-xs text-slate-700 dark:text-stone-200 flex items-start gap-1.5">
                          <span class="material-symbols-outlined text-[14px] text-amber-500 mt-0.5 shrink-0">info</span>
                          <span>{{ item }}</span>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>
            }

            <p class="text-[11px] text-slate-400 dark:text-stone-500 flex items-center gap-1">
              <span class="material-symbols-outlined text-[13px]">verified</span>
              <span>Resumen generado a partir de {{ data.analyzedCount }} {{ data.analyzedCount === 1 ? 'valoración' : 'valoraciones' }}.</span>
            </p>
          </div>
          }
        }
      </div>
    </div>
  `,
})
export class ReviewsAiSummaryComponent implements OnChanges {
  @Input() username?: string;
  @Input() ratingAverage = 0;
  @Input() ratingCount = 0;
  @Input() reviews: UserReview[] = [];

  private aiService = inject(AiService);

  summaryData = signal<ReviewsSummaryData | null>(null);
  loading = signal<boolean>(false);
  error = signal<string | null>(null);

  private lastSignature = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['reviews']) {
      if (!this.reviews || this.reviews.length === 0) {
        this.summaryData.set(null);
        this.error.set(null);
        this.lastSignature = '';
        return;
      }

      const signature = this.reviews.map((r) => `${r.id}:${r.rating}`).join('|');
      if (signature !== this.lastSignature) {
        this.lastSignature = signature;
        this.generateSummary();
      }
    }
  }

  generateSummary(): void {
    if (!this.reviews || this.reviews.length === 0 || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    const payload = {
      username: this.username,
      ratingAverage: this.ratingAverage,
      ratingCount: this.ratingCount || this.reviews.length,
      reviews: this.reviews.map((r) => ({
        rating: r.rating,
        comment: r.comment || '',
        author: r.author?.username,
        createdAt: r.createdAt,
      })),
    };

    this.aiService.summarizeReviews(payload).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.summaryData.set(res.data);
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(
          err?.error?.error?.message ||
            err?.error?.message ||
            'No se pudo generar el resumen con IA en este momento.'
        );
        this.loading.set(false);
      },
    });
  }

  sentimentLabel(sentiment: ReviewsSummaryData['sentiment']): string {
    if (sentiment === 'positivo') return 'Reputación positiva';
    if (sentiment === 'mixto') return 'Opiniones mixtas';
    return 'A mejorar';
  }

  sentimentBadgeClass(sentiment: ReviewsSummaryData['sentiment']): string {
    if (sentiment === 'positivo') {
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    }
    if (sentiment === 'mixto') {
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    }
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
  }
}
