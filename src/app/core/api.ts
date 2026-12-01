import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
export type Row = Record<string, unknown>;
export const API_BASE = ((window as Window & {COFFEE_TEC_API?: string}).COFFEE_TEC_API || 'https://coffee-tec-backend.onrender.com/CoffeeTecBackend/api').replace(/\/+$/, '');
export const ROOT = API_BASE.replace(/\/api$/, '');
export function message(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    const detail = typeof e.error?.error === 'string' ? e.error.error : '';
    if (e.status === 0) return 'No se pudo conectar con Coffee Tec. Revisa la conexión y vuelve a intentar.';
    if (e.status === 401) return detail || 'La sesión venció. Inicia sesión de nuevo.';
    if (e.status === 403) return detail || 'Tu cuenta no tiene permiso para esta operación.';
    if (e.status === 503) return (detail || 'Servicio temporalmente no disponible.') + ' (HTTP 503). Si persiste, informa al administrador.';
    return detail || 'El servidor devolvió un error (' + e.status + ').';
  }
  if (e instanceof Error && e.name === 'TimeoutError') return 'Tiempo de espera agotado. Render puede estar iniciando; vuelve a consultar.';
  return e instanceof Error ? e.message : 'Ocurrió un error inesperado';
}
@Injectable({providedIn:'root'})
export class Api {
  private http = inject(HttpClient);
  token = '';
  onExpired?: () => void;
  async call<T>(method: string, path: string, body?: unknown, auth = true, extraHeaders: Record<string, string> = {}): Promise<T> {
    if (!path.startsWith('/')) throw new Error('Ruta API inválida');
    const token = auth ? this.token : '';
    const headers = new HttpHeaders({...extraHeaders, ...(token ? {Authorization: 'Bearer ' + token} : {})});
    try {
      return await firstValueFrom(this.http.request<T>(method, API_BASE + path, {body, headers}).pipe(timeout(90000)));
    } catch (error) {
      if (token && token === this.token && error instanceof HttpErrorResponse && error.status === 401) this.onExpired?.();
      throw error;
    }
  }
  async get<T>(path:string, auth=true):Promise<T> {return this.call<T>('GET',path,undefined,auth);}
  async ping():Promise<string> {return firstValueFrom(this.http.get(ROOT+'/resources/jakartaee10',{responseType:'text'}).pipe(timeout(90000)));}
}
