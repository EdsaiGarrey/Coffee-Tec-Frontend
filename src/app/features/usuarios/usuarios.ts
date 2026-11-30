import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { API_BASE } from '../../core/config/api';

interface Usuario {
  idUsuario: number;
  nombre: string;
  usuario: string;
  correo: string;
  rol: string;
  fecha: string;
  activo: boolean;
  debeCambiarClave: boolean;
}

@Component({
  selector: 'app-usuarios',
  imports: [RouterLink, FormsModule],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class Usuarios implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  usuarios: Usuario[] = [];
  busqueda = '';
  filtroRol = '';
  cargando = false;
  error = '';

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    let token: string | null = null;
    try {
      token = sessionStorage.getItem('coffeetec_token');
    } catch {
      token = null;
    }
    if (!token) {
      this.error = 'Sesión no disponible.';
      return;
    }
    this.cargando = true;
    this.error = '';
    this.http.get<Usuario[]>(`${API_BASE}/admin/usuarios`, {
      headers: { Authorization: `Bearer ${token}` }
    }).subscribe({
      next: respuesta => {
        this.usuarios = respuesta;
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        this.cargando = false;
        this.error = err.status === 403
          ? 'Sin permisos para consultar usuarios.'
          : 'No se pudo cargar la lista de usuarios.';
        this.cdr.markForCheck();
      }
    });
  }

  get usuariosFiltrados(): Usuario[] {
    const texto = this.busqueda.toLocaleLowerCase().trim();
    return this.usuarios.filter(u =>
      (!this.filtroRol || u.rol === this.filtroRol) &&
      (!texto || `${u.nombre} ${u.usuario} ${u.correo}`.toLocaleLowerCase().includes(texto))
    );
  }

  contar(rol: string): number {
    return this.usuarios.filter(u => u.rol === rol).length;
  }

  rolTexto(rol: string): string {
    if (rol === 'administrador') return 'Administrador';
    if (rol === 'gerente') return 'Gerente';
    return rol === 'empleado' ? 'Empleado' : rol;
  }

  fechaTexto(fecha: string): string {
    const d = new Date(fecha);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-MX');
  }
}
