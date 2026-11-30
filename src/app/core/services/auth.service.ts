import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { Rol } from '../config/menu';

interface RespuestaLogin {
  token: string;
  rol: string;
  debeCambiarClave: boolean;
}

interface RespuestaSesion {
  rol: string;
  debeCambiarClave: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly api =
    'https://coffee-tec-backend.onrender.com/CoffeeTecBackend/api/auth';

  private readonly claveToken = 'coffeetec_token';
  private sesionConfirmada = false;

  rol = signal<Rol>('empleado');
  autenticado = signal(false);

  private convertirRol(valor: string): Rol | null {
    const rol = valor?.toLowerCase().trim();

    if (rol === 'administrador' || rol === 'admin') {
      return 'admin';
    }
    if (rol === 'gerente') return 'gerente';
    if (rol === 'empleado') return 'empleado';

    return null;
  }

  private obtenerToken(): string | null {
    try {
      return sessionStorage.getItem(this.claveToken);
    } catch {
      return null;
    }
  }

  private limpiarLocal(): void {
    try {
      sessionStorage.removeItem(this.claveToken);
    } catch {
      // El almacenamiento puede estar deshabilitado.
    }

    this.autenticado.set(false);
    this.sesionConfirmada = false;
    this.rol.set('empleado');
  }

  login(correo: string, contrasena: string): Observable<void> {
    this.limpiarLocal();

    return this.http.post<RespuestaLogin>(
      `${this.api}/login`,
      { correo, contrasena }
    ).pipe(
      map(respuesta => {
        if (respuesta.debeCambiarClave) {
          throw new Error('CAMBIO_CLAVE_PENDIENTE');
        }

        const rol = this.convertirRol(respuesta.rol);

        if (!rol ||
            typeof respuesta.token !== 'string' ||
            !/^[A-Za-z0-9_-]{43}$/.test(respuesta.token)) {
          throw new Error('RESPUESTA_INVALIDA');
        }

        sessionStorage.setItem(
          this.claveToken,
          respuesta.token
        );

        this.rol.set(rol);
        this.autenticado.set(true);
        this.sesionConfirmada = true;
      })
    );
  }

  verificarSesion(): Observable<boolean> {
    const token = this.obtenerToken();

    if (!token) {
      this.limpiarLocal();
      return of(false);
    }

    if (this.sesionConfirmada) {
      return of(true);
    }

    return this.http.get<RespuestaSesion>(
      `${this.api}/me`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    ).pipe(
      map(usuario => {
        const rol = this.convertirRol(usuario.rol);

        if (!rol || usuario.debeCambiarClave) {
          this.limpiarLocal();
          return false;
        }

        this.rol.set(rol);
        this.autenticado.set(true);
        this.sesionConfirmada = true;
        return true;
      }),
      catchError(() => {
        this.limpiarLocal();
        return of(false);
      })
    );
  }

  logout(): void {
    const token = this.obtenerToken();

    this.limpiarLocal();
    void this.router.navigateByUrl('/login');

    if (token) {
      this.http.post<void>(
        `${this.api}/logout`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      ).subscribe({
        error: () => {
          // La sesion local ya fue cerrada.
        }
      });
    }
  }
}