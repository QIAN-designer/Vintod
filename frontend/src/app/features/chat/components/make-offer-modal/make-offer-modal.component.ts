import { Component, EventEmitter, Input, OnChanges, Output, signal } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-make-offer-modal',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, FormsModule],
  template: `
    @if (open) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
        (click)="onClose()"
      >
        <div
          class="w-full max-w-md bg-white/95 dark:bg-[#111e21]/95 backdrop-blur-xl border border-white/70 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-5 text-slate-900 dark:text-stone-100"
          (click)="$event.stopPropagation()"
        >
          <!-- Header -->
          <div class="flex items-start justify-between gap-3">
            <div>
              <span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#007782] dark:text-teal-300 bg-[#007782]/10 dark:bg-[#007782]/25 px-2.5 py-0.5 rounded-full">
                <span class="material-symbols-outlined text-[14px]">sell</span>
                <span>{{ title }}</span>
              </span>
              <h3 class="text-lg font-extrabold mt-1.5 line-clamp-1">
                {{ productTitle }}
              </h3>
              <p class="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Precio publicado:
                <strong class="text-slate-800 dark:text-stone-200">
                  {{ originalPrice | currency:'EUR':'symbol':'1.2-2' }}
                </strong>
                · Mínimo permitido: {{ minAllowed | currency:'EUR':'symbol':'1.2-2' }}
              </p>
            </div>
            <button
              type="button"
              (click)="onClose()"
              class="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-stone-400 cursor-pointer"
              aria-label="Cerrar"
            >
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <!-- Sugerencias rápidas -->
          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              (click)="selectPreset(preset10)"
              class="p-3 rounded-2xl border text-left transition-all cursor-pointer"
              [ngClass]="
                amountInput() === preset10
                  ? 'border-[#007782] bg-[#007782]/10 dark:bg-[#007782]/25'
                  : 'border-slate-200 dark:border-white/10 hover:border-[#007782]/50 bg-white/60 dark:bg-[#16262b]/60'
              "
            >
              <span class="block text-[11px] font-bold uppercase text-[#007782] dark:text-teal-300">
                -10% descuento
              </span>
              <span class="block text-base font-black tabular-nums mt-0.5">
                {{ preset10 | currency:'EUR':'symbol':'1.2-2' }}
              </span>
            </button>

            <button
              type="button"
              (click)="selectPreset(preset20)"
              class="p-3 rounded-2xl border text-left transition-all cursor-pointer"
              [ngClass]="
                amountInput() === preset20
                  ? 'border-[#007782] bg-[#007782]/10 dark:bg-[#007782]/25'
                  : 'border-slate-200 dark:border-white/10 hover:border-[#007782]/50 bg-white/60 dark:bg-[#16262b]/60'
              "
            >
              <span class="block text-[11px] font-bold uppercase text-[#007782] dark:text-teal-300">
                -20% descuento
              </span>
              <span class="block text-base font-black tabular-nums mt-0.5">
                {{ preset20 | currency:'EUR':'symbol':'1.2-2' }}
              </span>
            </button>
          </div>

          <!-- Input personalizado -->
          <div class="space-y-1.5">
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300">
              Tu oferta personalizada (€)
            </label>
            <div class="relative">
              <input
                type="number"
                step="0.50"
                [min]="minAllowed"
                [max]="originalPrice - 0.01"
                [ngModel]="amountInput()"
                (ngModelChange)="onAmountChange($event)"
                placeholder="Ej. 8.00"
                class="w-full pl-4 pr-10 py-3 text-lg font-extrabold tabular-nums bg-white dark:bg-[#16262b] border border-slate-200 dark:border-white/15 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#007782]"
              />
              <span class="absolute right-4 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400">
                €
              </span>
            </div>

            @if (validationError()) {
              <p class="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1 pt-0.5">
                <span class="material-symbols-outlined text-[15px]">error</span>
                <span>{{ validationError() }}</span>
              </p>
            }
          </div>

          <!-- Nota opcional -->
          <div class="space-y-1.5">
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300">
              Mensaje opcional
            </label>
            <input
              type="text"
              [ngModel]="note()"
              (ngModelChange)="note.set($event)"
              placeholder="Ej. ¿Te parece bien este precio?"
              maxlength="300"
              class="w-full px-4 py-2.5 text-sm bg-white dark:bg-[#16262b] border border-slate-200 dark:border-white/15 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#007782]"
            />
          </div>

          <!-- Acciones -->
          <div class="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              (click)="onClose()"
              class="px-4 py-2.5 rounded-full text-sm font-semibold text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              (click)="onSubmit()"
              [disabled]="submitting || !!validationError() || !amountInput()"
              class="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#007782] hover:bg-[#005f69] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
            >
              @if (submitting) {
                <svg class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Enviando...</span>
              } @else {
                <span class="material-symbols-outlined text-[18px]">send</span>
                <span>{{ submitLabel }}</span>
              }
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class MakeOfferModalComponent implements OnChanges {
  @Input() open = false;
  @Input() productTitle = '';
  @Input() originalPrice = 0;
  @Input() submitting = false;
  @Input() title = 'Hacer una oferta';
  @Input() submitLabel = 'Enviar oferta';

  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<{ amount: number; content?: string }>();

  amountInput = signal<number | null>(null);
  note = signal<string>('');
  validationError = signal<string | null>(null);

  get minAllowed(): number {
    return Number((this.originalPrice * 0.5).toFixed(2));
  }

  get preset10(): number {
    return Number((this.originalPrice * 0.9).toFixed(2));
  }

  get preset20(): number {
    return Number((this.originalPrice * 0.8).toFixed(2));
  }

  ngOnChanges(): void {
    if (this.open && this.originalPrice > 0) {
      this.amountInput.set(this.preset10);
      this.note.set('');
      this.validate(this.preset10);
    }
  }

  selectPreset(val: number): void {
    this.amountInput.set(val);
    this.validate(val);
  }

  onAmountChange(raw: any): void {
    const num = Number(raw);
    this.amountInput.set(Number.isFinite(num) ? num : null);
    this.validate(num);
  }

  private validate(val: number): void {
    if (!Number.isFinite(val) || val <= 0) {
      this.validationError.set('Introduce un importe válido mayor que 0 €.');
      return;
    }
    if (val >= this.originalPrice) {
      this.validationError.set(
        `La oferta debe ser inferior al precio publicado (${this.originalPrice.toFixed(2)} €).`
      );
      return;
    }
    if (val < this.minAllowed) {
      this.validationError.set(
        `La oferta mínima permitida es el 50% (${this.minAllowed.toFixed(2)} €).`
      );
      return;
    }
    this.validationError.set(null);
  }

  onClose(): void {
    this.closed.emit();
  }

  onSubmit(): void {
    const val = this.amountInput();
    if (val === null) return;
    this.validate(val);
    if (this.validationError()) return;

    this.submitted.emit({
      amount: Number(val.toFixed(2)),
      content: this.note().trim() || undefined,
    });
  }
}
