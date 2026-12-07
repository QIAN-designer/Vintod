import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthStore } from './auth.store';

/**
 * Functional Guard que restringe el acceso de checkout/pago exclusivamente a usuarios con rol 'USER'.
 */
export const userRoleGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  if (authStore.hasRole('USER')) {
    return true;
  }

  Swal.fire({
    icon: 'warning',
    title: 'Acceso restringido',
    text: 'Solo las cuentas de comprador (rol USER) pueden acceder a la pasarela de pago.',
    confirmButtonColor: '#007782',
    confirmButtonText: 'Entendido',
  });

  return router.createUrlTree(['/products']);
};
