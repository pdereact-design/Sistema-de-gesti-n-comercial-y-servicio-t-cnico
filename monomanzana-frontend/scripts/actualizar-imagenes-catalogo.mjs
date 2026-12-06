import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';

// Busca fotografías en public/catalogo y genera su índice sin registrar rutas a mano.
const raiz = resolve(import.meta.dirname, '..');
const publicDir = join(raiz, 'public');
const catalogoDir = join(publicDir, 'catalogo');
const destino = join(raiz, 'src', 'app', 'core', 'utils', 'catalogo-imagenes.generated.ts');
const extensiones = new Set(['.avif', '.webp', '.png', '.jpg', '.jpeg', '.svg']);
const ordenar = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

function esImagen(archivo) {
  return extensiones.has(extname(archivo).toLowerCase());
}

function archivos(ruta) {
  return existsSync(ruta)
    ? readdirSync(ruta, { withFileTypes: true }).filter((item) => item.isFile() && esImagen(item.name))
      .map((item) => join(ruta, item.name)).sort(ordenar)
    : [];
}

function url(archivo) {
  return '/' + relative(publicDir, archivo).split(sep).map(encodeURIComponent).join('/');
}

function elegirSeccion(...nombres) {
  const carpetas = [join(catalogoDir, 'secciones'), catalogoDir];
  for (const carpeta of carpetas) {
    const encontrado = archivos(carpeta).find((archivo) => {
      const nombreSinExtension = archivo.slice(0, -extname(archivo).length).split(sep).at(-1)?.toLowerCase();
      return nombres.includes(nombreSinExtension);
    });
    if (encontrado) return url(encontrado);
  }
  return null;
}

function buscarColeccion(tipo) {
  const dir = join(catalogoDir, tipo);
  const mapa = new Map();
  if (!existsSync(dir)) return {};

  // Formato recomendado: productos/17/01.webp, 02.webp y 03.webp.
  for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) => ordenar(a.name, b.name))) {
    if (!item.isDirectory() || !/^[1-9]\d*$/.test(item.name)) continue;
    const id = Number(item.name);
    if (!Number.isSafeInteger(id)) continue;
    mapa.set(id, archivos(join(dir, item.name)).map(url).slice(0, 3));
  }

  // También admite productos/17-1.webp, 17-2.webp y productos/17.webp.
  for (const archivo of archivos(dir)) {
    const nombre = archivo.slice(dir.length + 1);
    const coincide = nombre.match(/^([1-9]\d*)(?:[-_.].*)?\.(?:avif|webp|png|jpe?g)$/i);
    if (!coincide) continue;
    const id = Number(coincide[1]);
    if (!Number.isSafeInteger(id)) continue;
    const fotos = mapa.get(id) ?? [];
    fotos.push(url(archivo));
    mapa.set(id, fotos.slice(0, 3));
  }

  return Object.fromEntries([...mapa.entries()].filter(([, fotos]) => fotos.length));
}

// Las fotos de productos se identifican por slug estable, nunca por ID de BD.
// Los IDs pueden cambiar entre instalaciones o al cargar datos previos.
function buscarProductosPorSlug() {
  const dir = join(catalogoDir, 'productos');
  if (!existsSync(dir)) return {};

  const productos = {};
  for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) => ordenar(a.name, b.name))) {
    if (!item.isDirectory() || /^\d+$/.test(item.name) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.name)) continue;
    const fotos = archivos(join(dir, item.name)).map(url).slice(0, 3);
    if (fotos.length) productos[item.name] = fotos;
  }
  return productos;
}

const secciones = {
  hero: elegirSeccion('hero', 'banner', 'banner-iphone-cobrizo') ?? '/catalogo/banner-iphone-cobrizo.webp',
  iphone: elegirSeccion('iphone', 'categoria-iphone'),
  accesorios: elegirSeccion('accesorios', 'categoria-accesorios'),
  servicio: elegirSeccion('servicio', 'servicio-tecnico', 'categoria-servicio'),
};

// Si todavía no añadieron la foto de iPhone, aprovechamos el recurso gráfico del proyecto.
if (!secciones.iphone && existsSync(join(publicDir, 'image1.png'))) {
  secciones.iphone = '/image1.png';
}

const productos = buscarProductosPorSlug();
const variantes = buscarColeccion('variantes');
const contenido = `// Archivo generado por scripts/actualizar-imagenes-catalogo.mjs. No editar a mano.\nexport const IMAGENES_SECCIONES_GENERADAS: Record<'hero' | 'servicio' | 'iphone' | 'accesorios', string | null> = ${JSON.stringify(secciones, null, 2)};\n\nexport const IMAGENES_PRODUCTOS_GENERADAS: Record<string, readonly string[]> = ${JSON.stringify(productos, null, 2)};\n\nexport const IMAGENES_VARIANTES_GENERADAS: Record<number, readonly string[]> = ${JSON.stringify(variantes, null, 2)};\n`;
mkdirSync(dirname(destino), { recursive: true });
if (!existsSync(destino) || readFileSync(destino, 'utf8') !== contenido) {
  writeFileSync(destino, contenido, 'utf8');
}
console.log(`Imágenes del catálogo: ${Object.keys(productos).length} productos, ${Object.keys(variantes).length} variantes y ${Object.values(secciones).filter(Boolean).length} secciones.`);
