import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = signal('');
  contrasena = signal('');
  cargando = signal(false);
  mensajeError = signal('');

  entrar(): void {
    if (this.cargando()) return;

    const correo = this.email().trim();
    const clave = this.contrasena();

    if (!correo || !clave) {
      this.mensajeError.set(
        'Ingresa tu correo y contraseña.'
      );
      return;
    }

    this.cargando.set(true);
    this.mensajeError.set('');

    this.auth.login(correo, clave).subscribe({
      next: () => {
        this.cargando.set(false);
        void this.router.navigateByUrl('/dashboard');
      },
      error: (error: unknown) => {
        this.cargando.set(false);

        if (error instanceof HttpErrorResponse) {
          if (error.status === 401) {
            this.mensajeError.set('Credenciales incorrectas.');
          } else if (error.status === 429) {
            this.mensajeError.set(
              'Demasiados intentos. Intenta más tarde.'
            );
          } else {
            this.mensajeError.set(
              'No se pudo conectar con el servidor.'
            );
          }
        } else if (
          error instanceof Error &&
          error.message === 'CAMBIO_CLAVE_PENDIENTE'
        ) {
          this.mensajeError.set(
            'Debes cambiar tu contraseña antes de acceder.'
          );
        } else {
          this.mensajeError.set(
            'No se pudo validar la respuesta del servidor.'
          );
        }
      }
    });
  }
}