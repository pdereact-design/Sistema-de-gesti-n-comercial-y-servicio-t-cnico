-- Normaliza los productos iPhone existentes y evita registrar otra marca.
UPDATE productos
SET marca = 'Apple'
WHERE tipo = 'iphone'
  AND marca IS DISTINCT FROM 'Apple';

ALTER TABLE productos
  ADD CONSTRAINT chk_productos_iphone_marca_apple
  CHECK (tipo <> 'iphone' OR marca = 'Apple');
