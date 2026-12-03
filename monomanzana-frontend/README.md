# MonomanzanaFrontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.30.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.


## Catálogo público

El catálogo está disponible en `/catalogo` y consulta `GET /api/catalogo/publico`.
No requiere iniciar sesión. Las rutas administrativas mantienen su protección actual.

Para habilitar los enlaces directos de WhatsApp, configura `whatsappNumber` en
`src/environments/environment.ts` y `src/environments/environment.production.ts`,
usando el número del negocio con código de país y solo dígitos. Mientras el número
esté vacío, la interfaz indicará que WhatsApp está pendiente de configuración.

## Catálogo público: catálogo completo y fichas de producto

La portada sigue disponible en `/catalogo` y muestra una vista previa de los productos.

- `/catalogo/productos`: catálogo completo, búsqueda y filtros por tipo.
- `/catalogo/productos?tipo=iphone`: catálogo filtrado por iPhone.
- `/catalogo/productos?tipo=accesorio`: catálogo filtrado por accesorios.
- `/catalogo/producto/:id`: ficha individual y variantes.

Las fichas muestran únicamente los datos proporcionados por `GET /api/catalogo/publico`:
marca, modelo, descripción, compatibilidad, color, almacenamiento, condición, precio
publicado y disponibilidad. El backend actual no entrega fotografías ni atributos técnicos
adicionales, por lo que no se inventan especificaciones.

El botón **Comprar por WhatsApp** solo se habilita si la variante está disponible y
`whatsappNumber` contiene un número internacional válido en los archivos
`src/environments/environment.ts` y `src/environments/environment.production.ts`.
No registra una venta ni descuenta stock: la compra se coordina con el negocio y luego
el personal la registra desde el módulo administrativo.

**Importante:** no se modificaron el backend, la base de datos, las migraciones ni
los módulos administrativos.
