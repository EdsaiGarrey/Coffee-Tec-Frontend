# Coffee Tec Frontend

Angular 22 para el punto de venta y la administración de Coffee Tec. La rama de integración parte de [main](https://github.com/EdsaiGarrey/Coffee-Tec-Frontend/tree/main) y conserva los recursos, la navegación por rol y la distribución del diseño aprobado.

## Ejecutar

Con Node.js 24 LTS actualizado, desde la raíz del repositorio:

    npm ci
    npm test
    npm run build

Para desarrollar con Tomcat local, configura window.COFFEE_TEC_API en public/config.js con http://localhost:8080/CoffeeTecBackend/api y luego ejecuta:

    npm start

Abre http://localhost:4200. El nombre y puerto coinciden con la política CORS del backend. El archivo público de configuración del repositorio apunta a Render. Cloudflare Pages publica dist/coffee-tec-frontend/browser, con la regla SPA de public/_redirects.

## Operación

- Los tres perfiles pueden registrar pedidos, cobrar desde una caja propia, imprimir un comprobante y revisar turnos. Los empleados consultan sus pedidos, ventas y movimientos.
- El gerente administra productos, proveedores, insumos y recetas. También puede supervisar caja, cancelar pedidos y consultar reportes.
- El administrador puede gestionar además categorías, clientes, empleados, cuentas y cajas físicas.
- El historial financiero se consulta mediante las lecturas autorizadas. Las escrituras usan los comandos de /api/operacion.
- Los métodos distintos al efectivo registran la referencia del cobro efectuado en el medio externo. El comprobante es operativo.

Consulta [la colección Postman](docs/CoffeeTec-Coleccion-Completa.postman_collection.json) y [el backend](https://github.com/EdsaiGarrey/Coffee-Tec-Backend) para probar con PostgreSQL aislado.
