# MonoManzana — frontend

Aplicación web de MonoManzana, desarrollada con Angular CLI 21.2.30.

## Requisitos

- Node.js y npm instalados.
- Backend disponible en `http://localhost:3000` durante el desarrollo local.

## Instalación y ejecución

Desde la carpeta `monomanzana-frontend`, instala las dependencias:

```bash
npm install
```

Inicia el servidor de desarrollo:

```bash
npm start
```

Abre `http://localhost:4200/` en el navegador. La aplicación se recarga automáticamente al modificar el código. El comando `npm start` también actualiza el índice de imágenes del catálogo.

En desarrollo, el frontend se conecta a `http://localhost:3000/api`. La configuración de producción usa `/api`.

## Compilación

```bash
npm run build
```

Los archivos compilados se guardan en `dist/`. Antes de compilar se actualiza el índice de imágenes del catálogo.

## Pruebas

Ejecuta las pruebas unitarias con Vitest:

```bash
npm test -- --watch=false
```

El proyecto no incluye un ejecutor de pruebas de extremo a extremo (E2E) configurado.

## Generación del índice de imágenes

Las imágenes se buscan en `public/catalogo/`. Para regenerar el índice manualmente:

```bash
npm run imagenes
```

Las imágenes numeradas por producto se guardan en `public/catalogo/productos/<id>/`. El catálogo también tiene ilustraciones de repuestos asociadas por slug en `public/catalogo/repuestos/`.

## Crear componentes

Para generar un componente:

```bash
ng generate component nombre-del-componente
```

Consulta todos los esquemas disponibles con:

```bash
ng generate --help
```

## Rutas de la aplicación

- `/`: portada pública del catálogo; no requiere iniciar sesión.
- `/catalogo`: catálogo con búsqueda y filtros por tipo, como `?tipo=iphone` o `?tipo=repuesto`.
- `/catalogo/producto/:slug`: ficha del producto y sus variantes. También acepta el ID numérico por compatibilidad.
- `/catalogo/servicio-tecnico`: información y consulta pública del servicio técnico.
- `/login`: acceso del personal.
- `/admin`: panel administrativo, protegido por autenticación y permisos de rol.
  - `/admin/productos`, `/admin/categorias`, `/admin/modelos` y `/admin/variantes`: roles `admin` y `almacen`.
  - `/admin/inventario`: roles `admin`, `almacen` y `tecnico`.
  - `/admin/ventas` y `/admin/caja`: roles `admin` y `ventas`.
  - `/admin/clientes` y `/admin/servicio`: roles `admin`, `ventas` y `tecnico`.
  - `/admin/reportes` y `/admin/usuarios`: solo el rol `admin`.

Las antiguas rutas administrativas sin el prefijo `/admin` —por ejemplo, `/productos` o `/ventas`— redirigen a su ruta actual.

## Catálogo público

La portada y el catálogo consultan `GET /api/catalogo/publico`; no requieren iniciar sesión. Las rutas administrativas sí están protegidas.

Los enlaces a WhatsApp usan el número configurado en `src/environments/environment.ts` y `src/environments/environment.production.ts`. Se genera un mensaje prellenado para el producto, la variante o el servicio técnico. El botón para comprar por WhatsApp solo está disponible cuando la variante tiene stock y el número configurado es válido. La compra se coordina con el negocio y luego el personal registra la venta desde el panel; el enlace no registra ventas ni modifica inventario.

Las fichas muestran los datos entregados por la API, como marca, modelo, descripción, compatibilidad, color, almacenamiento, condición, precio y disponibilidad. Las imágenes se cargan desde los recursos locales del catálogo.

## Panel administrativo

- La campana de la barra superior muestra alertas de stock mínimo desde `GET /api/inventario/alertas` y enlaza con inventario.
- Si la sesión expira o el usuario pierde acceso, el inicio de sesión muestra un aviso. Los errores de credenciales se presentan por separado.
- En `/admin/usuarios`, el administrador puede mostrar u ocultar la contraseña inicial mientras la escribe. Cada usuario puede cambiar su contraseña desde la barra superior.
- En `/admin/servicio`, los filtros de estado, prioridad, técnico y fecha se aplican en el backend. La búsqueda por número de orden, cliente o IMEI se realiza sobre los resultados cargados.

## Recursos

- [Documentación de Angular CLI](https://angular.dev/tools/cli)
- [Documentación de Vitest](https://vitest.dev/)
