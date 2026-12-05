# Respaldo y recuperación — MonoManzana

Documento del procedimiento de respaldo de la base de datos PostgreSQL
(`monomanzana_db`) y de su restauración. Cubre las tareas PB-17 del backlog
(Sprint 3): política de copias, destino, periodicidad y casos de verificación.

## Política de respaldo

| Aspecto | Definición |
|---|---|
| Qué se respalda | Base de datos completa `monomanzana_db` (dump SQL con `pg_dump`) |
| Periodicidad | Copia diaria automática + copia manual antes de cada despliegue o migración relevante |
| Retención | 30 días de copias diarias; conservar además la copia previa a cada cambio estructural |
| Destinos | 1) VPS donde corre PostgreSQL (disco local del servidor) · 2) copia adicional fuera del servidor (equipo del administrador o almacenamiento en la nube) |
| Formato | `monomanzana_db_AAAA-MM-DD_HHMM.sql.gz` (texto SQL comprimido) |

Los archivos `.env`, el código fuente y las imágenes del catálogo
(`monomanzana-frontend/public/`) se respaldan con el control de versiones
del proyecto; la base de datos **no** debe versionarse.

## Crear una copia (respaldo)

Desde cualquier equipo con `pg_dump` instalado y acceso al servidor:

```bash
# Copia completa en formato SQL comprimido
pg_dump -h <DB_HOST> -p <DB_PORT> -U <DB_USER> -d monomanzana_db \
  --no-owner --no-privileges | gzip > monomanzana_db_$(date +%Y-%m-%d_%H%M).sql.gz
```

En Windows (PowerShell), con la contraseña en `DB_PASSWORD` del `.env`:

```powershell
$env:PGPASSWORD = "tu_password"
pg_dump -h localhost -p 5432 -U postgres -d monomanzana_db --no-owner --no-privileges |
  gzip > "monomanzana_db_$(Get-Date -Format 'yyyy-MM-dd_HHmm').sql.gz"
```

Programación diaria sugerida en el VPS (cron de Linux):

```cron
15 2 * * * pg_dump -U postgres monomanzana_db | gzip > /var/backups/monomanzana/monomanzana_db_$(date +\%Y-\%m-\%d).sql.gz
```

## Restaurar una copia

> ⚠️ Restaurar **sobrescribe** los datos actuales. Hacer siempre una copia
> de seguridad previa (`pg_dump` del estado actual) antes de restaurar.

```bash
# 1. Crear la base de datos destino (si no existe)
createdb -h <DB_HOST> -U <DB_ADMIN_USER> monomanzana_db

# 2. Restaurar el dump
zcat monomanzana_db_2026-12-01_0215.sql.gz | \
  psql -h <DB_HOST> -U <DB_USER> -d monomanzana_db
```

En Windows:

```powershell
$env:PGPASSWORD = "tu_password"
cmd /c "gzip -dc monomanzana_db_2026-12-01_0215.sql.gz | psql -h localhost -U postgres -d monomanzana_db"
```

## Casos de verificación de la restauración

Realizar del 1 al 11 de diciembre según el plan del Sprint 3:

1. **Restauración completa**: restaurar el dump más reciente en una base
   limpia y comprobar que `npm run db:migrate` no reporta errores
   (las migraciones ya aplicadas se omiten por la tabla `migraciones`).
2. **Integridad de datos**: verificar conteos en tablas clave —
   `usuarios`, `productos`, `ventas`, `ordenes_servicio`, `auditoria`.
3. **Login**: iniciar sesión con un usuario existente y navegar por el
   panel (`/admin`) y el catálogo público (`/`).
4. **Consistencia de caja**: abrir una sesión de caja de prueba y
   registrar una venta pequeña para confirmar que inventario, caja y
   detalle de venta se actualizan de forma coherente.
5. **Registro de auditoría**: editar un producto y comprobar que la
   tabla `auditoria` registra el cambio con su usuario y fecha.
6. **Tiempo de restauración**: medir cuánto tarda el `psql` de restauración
   y documentar el resultado (RTO estimado).

## Notas

- `pg_dump`/`pg_restore`/`psql` vienen con PostgreSQL; en Windows se
  instalan con el propio servidor o desde el instalador EDB.
- La contraseña nunca se escribe en los comandos de forma permanente;
  usar `PGPASSWORD` solo durante la ejecución o el archivo `.pgpass`.
- Este documento describe el procedimiento; la configuración automática
  (script programado) debe aplicarse en el VPS real antes del piloto.
