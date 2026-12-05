-- Migración 011: Slug público para productos
--
-- El catálogo público usa URLs legibles del tipo /catalogo/producto/iphone-15-256gb
-- en lugar de identificadores numéricos. El slug se genera desde el nombre del
-- producto y se mantiene único; en caso de colisión se agrega el id al final.

ALTER TABLE productos
  ADD COLUMN IF NOT EXISTS slug VARCHAR(180);

-- Rellenar slugs para los registros existentes.
-- 1) Normaliza el nombre: minúsculas, sin acentos y con guiones.
-- 2) Si dos productos generan el mismo slug, al segundo y siguientes se les
--    agrega "-<id>" para garantizar unicidad.
WITH base AS (
  SELECT
    id,
    COALESCE(
      NULLIF(
        trim(both '-' FROM regexp_replace(
          translate(lower(nombre), 'áéíóúüñ', 'aeiouun'),
          '[^a-z0-9]+', '-', 'g'
        )),
        ''
      ),
      'producto-' || id::text
    ) AS slug_base
  FROM productos
),
numerados AS (
  SELECT
    id,
    slug_base,
    ROW_NUMBER() OVER (PARTITION BY slug_base ORDER BY id) AS rn
  FROM base
)
UPDATE productos p
SET slug = CASE
  WHEN n.rn = 1 THEN n.slug_base
  ELSE n.slug_base || '-' || p.id::text
END
FROM numerados n
WHERE p.id = n.id
  AND p.slug IS NULL;

-- Cualquier fila que quedara sin slug (p. ej. por datos futuros) recibe uno derivado del id.
UPDATE productos
SET slug = 'producto-' || id::text
WHERE slug IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS productos_slug_key ON productos (slug);
