import { Component, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { API_BASE } from '../../../core/config/api';

@Component({
  selector: 'app-usuario-nuevo',
  imports: [FormsModule, RouterLink],
  templateUrl: './usuario-nuevo.html',
  styleUrl: './usuario-nuevo.css',
})
export class UsuarioNuevo {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  enviando = false;
  error = '';
  exito = '';

  datos = {
    nombre: '',
    usuario: '',
    correo: '',
    contrasena: '',
    rol: ''
  };

  guardar(): void {
    if (this.enviando) return;

    this.error = '';
    this.exito = '';

    if (!this.auth.autenticado() ||
        this.auth.rol() !== 'admin') {
      this.error = 'Se requiere una sesion de administrador.';
      return;
    }

    const token = sessionStorage.getItem('coffeetec_token');

    if (!token) {
      this.error = 'Inicia sesion nuevamente.';
      return;
    }

    const cuerpo = {
      nombre: this.datos.nombre.trim(),
      usuario: this.datos.usuario.trim(),
      correo: this.datos.correo.trim().toLowerCase(),
      contrasena: this.datos.contrasena,
      rol: this.datos.rol
    };

    if (Object.values(cuerpo).some(valor => !valor)) {
      this.error = 'Completa todos los campos.';
      return;
    }

    this.enviando = true;

    this.http.post<{ idUsuario: number }>(
      `${API_BASE}/admin/usuarios`,
      cuerpo,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    ).subscribe({
      next: respuesta => {
        this.enviando = false;
        this.exito = `Usuario registrado. ID: ${respuesta.idUsuario}`;

        this.datos = {
          nombre: '',
          usuario: '',
          correo: '',
          contrasena: '',
          rol: ''
        };
      },
      error: (err: HttpErrorResponse) => {
        this.enviando = false;

        if (err.status === 409) {
          this.error = 'Usuario o correo duplicado.';
        } else if (err.status === 401) {
          this.error = 'Sesion expirada.';
        } else if (err.status === 403) {
          this.error = 'Permisos insuficientes.';
        } else if (err.status === 400) {
          this.error = 'Datos invalidos.';
        } else {
          this.error = 'Error al registrar el usuario.';
        }
      }
    });
  }
}