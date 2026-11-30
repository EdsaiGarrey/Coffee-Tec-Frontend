import { inject } from '@angular/core';
import {
  CanActivateChildFn,
  CanActivateFn,
  Router
} from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { Rol } from '../config/menu';

export const sessionGuard: CanActivateChildFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.verificarSesion().pipe(
    map(valida =>
      valida ? true : router.parseUrl('/login')
    )
  );
};

export const roleGuard = (permitidos: Rol[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.verificarSesion().pipe(
    map(valida => {
      if (!valida) return router.parseUrl('/login');

      return permitidos.includes(auth.rol())
        ? true
        : router.parseUrl('/dashboard');
    })
  );
};