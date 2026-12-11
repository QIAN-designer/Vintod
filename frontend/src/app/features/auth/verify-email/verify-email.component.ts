import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="min-h-screen flex items-center justify-center bg-[#f8f3ed] dark:bg-[#0b1316] px-4 py-12 text-slate-900 dark:text-stone-100">
      <div class="w-full max-w-md bg-white/90 dark:bg-[#111e21]/90 backdrop-blur-md border border-white/70 dark:border-white/10 rounded-3xl p-8 shadow-xl text-center space-y-5">
        <a routerLink="/" class="inline-block text-2xl font-black tracking-tight text-[#007782] dark:text-teal-300">
          Vintod
        </a>

        @if (state() === 'loading') {
          <div class="py-6 space-y-3">
            <div class="w-12 h-12 rounded-full border-4 border-[#007782]/25 border-t-[#007782] animate-spin mx-auto"></div>
            <h1 class="text-xl font-extrabold">Verificando tu correo...</h1>
            <p class="text-sm text-slate-500 dark:text-stone-400">
              Estamos comprobando tu enlace de activación.
            </p>
          </div>
        } @else if (state() === 'success') {
          <div class="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
            <span class="material-symbols-outlined text-4xl">verified</span>
          </div>
          <h1 class="text-2xl font-extrabold">¡Cuenta verificada!</h1>
          <p class="text-sm text-slate-600 dark:text-stone-300 leading-relaxed">
            {{ message() }}
          </p>
          <a
            routerLink="/login"
            class="inline-flex items-center justify-center gap-2 w-full py-3 px-6 rounded-full bg-[#007782] hover:bg-[#005f69] text-white font-bold text-sm shadow-sm transition-all"
          >
            <span class="material-symbols-outlined text-[18px]">login</span>
            <span>Iniciar sesión</span>
          </a>
        } @else {
          <div class="w-16 h-16 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
            <span class="material-symbols-outlined text-4xl">mark_email_unread</span>
          </div>
          <h1 class="text-2xl font-extrabold">No se pudo verificar</h1>
          <p class="text-sm text-slate-600 dark:text-stone-300 leading-relaxed">
            {{ message() }}
          </p>

          <!-- Reenviar correo -->
          <div class="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-3 text-left">
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Solicitar nuevo enlace de verificación
            </label>
            <input
              type="email"
              [ngModel]="resendEmail()"
              (ngModelChange)="resendEmail.set($event)"
              placeholder="tu@correo.com"
              class="w-full px-4 py-2.5 text-sm bg-white dark:bg-[#16262b] border border-slate-200 dark:border-white/15 rounded-full focus:outline-none focus:ring-2 focus:ring-[#007782]"
            />
            <button
              type="button"
              (click)="onResend()"
              [disabled]="resending() || !resendEmail().trim()"
              class="w-full py-2.5 px-5 rounded-full bg-[#007782] hover:bg-[#005f69] disabled:opacity-50 text-white text-sm font-bold transition-all cursor-pointer"
            >
              {{ resending() ? 'Enviando...' : 'Reenviar correo de verificación' }}
            </button>
            @if (resendFeedback()) {
              <p class="text-xs font-semibold text-emerald-600 dark:text-emerald-400 text-center">
                {{ resendFeedback() }}
              </p>
            }
          </div>

          <a
            routerLink="/login"
            class="inline-block text-xs font-bold text-[#007782] dark:text-teal-300 hover:underline pt-1"
          >
            Volver al inicio de sesión
          </a>
        }
      </div>
    </div>
  `,
})
export class VerifyEmailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);

  state = signal<'loading' | 'success' | 'error'>('loading');
  message = signal<string>('');
  resendEmail = signal<string>('');
  resending = signal<boolean>(false);
  resendFeedback = signal<string>('');

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token') || '';
    if (!token) {
      this.state.set('error');
      this.message.set('El enlace de verificación no contiene ningún token válido.');
      return;
    }

    this.authService.verifyEmail(token).subscribe({
      next: (res) => {
        this.state.set('success');
        this.message.set(
          res?.message || '¡Tu correo electrónico ha sido verificado! Ya puedes iniciar sesión.'
        );
      },
      error: (err) => {
        this.state.set('error');
        this.message.set(
          err?.error?.error?.message ||
            err?.error?.message ||
            'El enlace de verificación es inválido o ha caducado.'
        );
      },
    });
  }

  onResend(): void {
    const email = this.resendEmail().trim();
    if (!email || this.resending()) return;
    this.resending.set(true);
    this.resendFeedback.set('');

    this.authService.resendVerificationEmail(email).subscribe({
      next: (res) => {
        this.resending.set(false);
        this.resendFeedback.set(
          res?.message || 'Hemos enviado un nuevo enlace de verificación a tu correo.'
        );
      },
      error: () => {
        this.resending.set(false);
        this.resendFeedback.set('No se pudo reenviar el correo. Inténtalo de nuevo en unos minutos.');
      },
    });
  }
}
