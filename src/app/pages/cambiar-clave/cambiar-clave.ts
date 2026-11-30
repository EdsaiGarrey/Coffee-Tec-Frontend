import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-cambiar-clave',
  imports: [FormsModule, RouterLink],
  templateUrl: './cambiar-clave.html',
  styleUrl: './cambiar-clave.css',
})
export class CambiarClave {
  private readonly auth = inject(AuthService);
  actual = '';
  nueva = '';
  confirmar = '';
  enviando = false;
  exito = false;
  error = '';

  guardar(): void {
    if (this.enviando || this.exito) return;
    this.error = '';
    if (!this.actual || this.nueva.length < 12 || this.nueva !== this.confirmar) {
      this.error = 'Verifica las contraseñas. La nueva debe tener al menos 12 caracteres.';
      return;
    }
    this.enviando = true;
    try {
      this.auth.cambiarClave(this.actual, this.nueva).subscribe({
        next: () => {
          this.enviando = false;
          this.exito = true;
          this.actual = '';
          this.nueva = '';
          this.confirmar = '';
        },
        error: (err: HttpErrorResponse) => {
          this.enviando = false;
          if (err.status === 401) {
            this.error = 'La sesión expiró. Inicia sesión de nuevo.';
          } else if (err.status === 400) {
            this.error = typeof err.error?.error === 'string' ? err.error.error : 'Contraseñas inválidas.';
          } else {
            this.error = 'No se pudo actualizar la contraseña.';
          }
        }
      });
    } catch {
      this.enviando = false;
      this.error = 'Inicia sesión para cambiar tu contraseña.';
    }
  }
}
