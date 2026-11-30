# Coffee Tec — Frontend con diseño original

Versión 1.1.0. Reconstrucción del frontend integrado anterior usando como referencia visual **Mockup.pdf** (33 páginas) y los estilos reales de `EdsaiGarrey/Coffee-Tec-Frontend`, rama `feat/pantalla-productos`. Se conserva Angular 22 y la integración REST. No es un clon íntegro del repositorio: la descarga directa de GitHub no estuvo disponible; se consultaron archivos de la rama mediante la conexión a GitHub y se reutilizó el proyecto integrado que ya arrancó en el equipo del usuario. No se modificó el backend ni se publicaron commits.

## Ejecutar en Windows

Extraer el ZIP, abrir la carpeta `CoffeeTec-Frontend-DisenoOriginal` que contiene `package.json` y ejecutar en PowerShell:

```powershell
node -v
npm -v
npm install
npm test
npm run build
npm start
```

Usa Node.js compatible con Angular 22 (por ejemplo Node 24 LTS actualizado, según los requisitos de las dependencias). La instalación requiere internet. El proyecto no incluye `node_modules` ni lockfile; tras instalar, conserva el `package-lock.json` generado.

Abre http://localhost:4200. Por defecto usa el backend publicado en Render, por lo que no es necesario iniciar Tomcat local. Usa `localhost` y puerto 4200, no 127.0.0.1 ni otro puerto: el backend revisado permite ese origen concreto y el de Cloudflare Pages.

## Diseño recuperado

- `public/logo-coffeetec.png`: logotipo extraído del PDF, con canal alfa original.
- `public/login-bg.jpg`: fotografía del café extraída del PDF.
- `src/styles.css`: colores originales del repositorio (#84501f café y #f7f0e9 crema), tipografías Lora/Inter, barra lateral de 225 px y encabezado café de 130 px, adaptación móvil, tablas, botones y modales. Fuente de respaldo Georgia/Arial si Google Fonts no carga.
- Menús del mockup por rol: administrador (Panel Principal, Usuarios, Categorías, Productos, Pedidos, Inventario, Caja); gerente (Panel Principal, Productos, Pedidos, Caja); empleado (Panel de Control, Ventas, Pedidos, Caja).
- Login con fotografía, logo y formulario original; recordar guarda únicamente el correo, nunca la contraseña. Recuperación muestra aviso explícito porque no existe API de recuperación.
- Dashboard con gráfica semanal y dona de ventas por categoría calculadas a partir de ventas pagadas y sus partidas relacionadas; no usa montos de ejemplo. Para empleados, accesos y pedidos recientes.
- Usuarios: listado, filtros, cuatro indicadores, formulario de creación y roles existentes. Productos: catálogo, categorías, tabla, modales y confirmación de borrado. La imagen de producto utiliza URL HTTP(S), no carga de archivos: el backend no tiene endpoint de subida.
- Pedidos: tabla de folio, cliente, servicio, estado, total, hora y responsable. Si las APIs relacionadas no responden, se muestran identificadores o guiones, no valores inventados.
- Inventario y Caja: vistas de resumen inspiradas en el PDF y calculadas sobre datos reales. Los insumos se filtran por nombre/unidad porque su modelo no tiene categoría. Los movimientos de caja se relacionan con detalles de pago cuando están disponibles.
- Los 18 módulos CRUD tienen rutas HTTP y pantallas de consulta; los módulos adicionales se encuentran al pie de la interfaz para respetar el menú del mockup. El CRUD general de usuarios es solo lectura de campos no sensibles; creación segura por `/api/admin/usuarios`.
- Las operaciones de eliminación de pedidos, ventas, pagos, cajas y movimientos se omiten en la interfaz por seguridad e integridad de registros. No se inventan procesos transaccionales de venta, cobro o cierre de caja. Los formularios CRUD no sustituyen tales procesos.
- `docs/CoffeeTec-Coleccion-Completa.postman_collection.json` conserva la colección anterior de pruebas. La pantalla `/diagnostico` solo realiza lecturas.

## Configuración del backend

`public/config.js` contiene:

```js
window.COFFEE_TEC_API = 'https://coffee-tec-backend.onrender.com/CoffeeTecBackend/api';
```

Para Tomcat local sustituye por `http://localhost:8080/CoffeeTecBackend/api` o por el contexto real de tu WAR. No cambies rutas individuales. No hay credenciales incluidas. La aplicación guarda el token en sessionStorage y los permisos reales siguen a cargo del servidor.

## Bloqueo confirmado por el usuario

Las pruebas del 30 de noviembre de 2026 devolvieron 200 para GET productos (12 registros), 403 para categorías/clientes y 403 para OPTIONS de categorías. Esto explica estados 0 en Angular por preflight rechazado. No es una falla del diseño. La nueva interfaz conserva las peticiones reales, muestra los errores y no intenta saltarse CORS ni las restricciones de `PublicReadOnlyFilter.java` y `CrudServlet.java`. No se garantiza disponibilidad de los demás módulos hasta autorizar y probar el backend.

## Validación realizada

Se ejecutaron pruebas unitarias independientes de Angular para contratos y rutas, y se comprobó la sintaxis TypeScript con el compilador global. No se pudo instalar Angular en el entorno de preparación por ausencia de acceso a npm/GitHub directo; `npm run build` y una prueba visual de la aplicación Angular ejecutada quedan pendientes en el equipo del usuario. No se certifica fidelidad pixel a pixel, ni todas las APIs en producción. El diseño sigue los recursos visuales y estilos originales, con adaptaciones necesarias para datos reales, errores, formularios y móvil.

## Publicar en GitHub sin perder la rama actual

Primero comprueba `npm test`, `npm run build` y `npm start`. Después, en un clon original y limpio de tu frontend, crea una rama nueva desde la rama visual original `feat/pantalla-productos`. Copia los archivos de esta entrega con cuidado: reemplaza el árbol `src` con el de esta versión en la nueva rama (no mezcles componentes de las dos arquitecturas), conserva el directorio `.git` y los demás recursos originales necesarios; revisa `git diff` y `git status`. No copies `node_modules`, `dist`, `.angular` ni credenciales. El ZIP no contiene historial Git.

```powershell
git status
git switch feat/pantalla-productos
git pull --ff-only
git switch -c feat/frontend-diseno-original-api
# Copiar archivos de la entrega y verificar el proyecto antes del commit
npm install
npm test
npm run build
git status
git add -A
git commit -m "feat: restaurar diseño original e integrar APIs"
git push -u origin feat/frontend-diseno-original-api
```

Revisa el pull request antes de fusionar; no reemplaces main ni la rama de despliegue sin verificar. Para Cloudflare Pages, el build genera `dist/coffee-tec-frontend/browser` y conserva `_redirects` para navegación SPA.
