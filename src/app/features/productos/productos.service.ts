import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';

export interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: number;
  activo: boolean;
  imagen: string | null;
}

export interface ProductoApi {
  idProducto: number;
  idCategoria: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  urlImagen: string | null;
  stock: number;
  activo: boolean;
  fechaCreacion: string;
}


export type ProductoForm = Omit<Producto, 'id'>;

export const CATEGORIAS = [
  'Bebida Fria', 'Bebida Caliente', 'Jugo Natural', 'Infusiones', 'Tortas y Pasteles',
  'Sandwiches', 'Panadería', 'Frutas y Yogur', 'Promociones del Día', 'Combos', 'Postres Especiales',
];


@Injectable({ providedIn: 'root' })
export class ProductosService {

private readonly http = inject(HttpClient);

private readonly apiUrl =
  'https://coffee-tec-backend.onrender.com/CoffeeTecBackend/api/productos';

obtenerProductosApi(): Observable<ProductoApi[]> {
  return this.http.get<ProductoApi[]>(this.apiUrl);
}

cargarProductos(): void {
  this.obtenerProductosApi().subscribe({
    next: (datos) => {

      const categorias: Record<number, string> = {
        2: 'Bebidas calientes',
        3: 'Bebidas frias',
        4: 'Postres',
        5: 'Alimentos'
      };

      const productos: Producto[] = datos.map(p => ({
        id: p.idProducto,
        nombre: p.nombre,
        descripcion: p.descripcion ?? '',
        categoria: categorias[p.idCategoria] ?? 'Sin categoria',
        precio: p.precio,
        activo: p.activo,
        imagen: p.urlImagen
      }));

      this._productos.set(productos);
    },

    error: (error) => {
      console.error(
        'Error al cargar productos desde Render:',
        error
      );
    }
  });
}


  private siguienteId = 4;

  private readonly _productos = signal<Producto[]>([
    { id: 1, nombre: 'Capuchino Grande', descripcion: '', categoria: 'Bebida Caliente', precio: 45000, activo: true, imagen: null },
    { id: 2, nombre: 'Panini de Jamón Serrano', descripcion: 'Pan artesanal con jamón serrano', categoria: 'Sandwiches', precio: 75, activo: true, imagen: null },
    { id: 3, nombre: 'Café frío de moka', descripcion: 'Moka con hielo', categoria: 'Bebida Fria', precio: 65, activo: false, imagen: null },
  ]);

  readonly productos = this._productos.asReadonly();

  // Cuando exista el backend, estos métodos cambian a HttpClient (get/post/put/delete)
  // y siguen devolviendo Observable, así que la pantalla no se toca.
  crear(datos: ProductoForm): Observable<Producto> {
    const nuevo: Producto = { id: this.siguienteId++, ...datos };
    this._productos.update(l => [...l, nuevo]);
    return of(nuevo);
  }

  actualizar(id: number, datos: ProductoForm): Observable<Producto> {
    const actualizado: Producto = { id, ...datos };
    this._productos.update(l => l.map(p => (p.id === id ? actualizado : p)));
    return of(actualizado);
  }

  eliminar(id: number): Observable<void> {
    this._productos.update(l => l.filter(p => p.id !== id));
    return of(void 0);
  }
}