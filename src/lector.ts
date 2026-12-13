// Lector de presupuestos de colaboradores. Todo ocurre DENTRO del navegador (igual que en OLC Leads):
// el documento no se envía a ningún servicio y no hace falta ninguna clave.
//  - PDF con texto: se lee directamente.
//  - PDF escaneado o foto: reconocimiento de texto (OCR) con tesseract.js, servido desde el propio
//    CRM (public/ocr, lo copia vite.config.ts).
// Con las palabras y su posición se reconstruyen los renglones de la tabla y de ahí las partidas.
// Las librerías se cargan solo la primera vez que se lee algo.

export type Palabra = { t: string; x0: number; x1: number };
export type Fila = { y: number; palabras: Palabra[] };
export type LineaLeida = { tipo: "linea" | "seccion" | "nota"; descripcion: string; cantidad: number; precio_unitario: number };
export type Lectura = { lineas: LineaLeida[]; total_documento: number | null; incluye_iva: boolean; avisos: string[]; texto: string; metodo: "texto" | "ocr" };

// ── De palabras a partidas ────────────────────────────────────────────────────
const NUMERO = /^-?(\d{1,3}([.,]\d{3})+|\d+)([.,]\d{1,2})?$/;
const sinMoneda = (t: string) => t.replace(/\s*(€|eur|euros)\.?$/i, "").replace(/(,\d{2})[eé¢]$/i, "$1").replace(/^€/, "");
const conMoneda = (t: string) => /€|\beur/i.test(t) || /,\d{2}[eé¢]?$/i.test(t);
const esNumero = (t: string) => NUMERO.test(sinMoneda(t));
// El último separador seguido de 1 o 2 cifras son los decimales; los demás, miles (vale «1.316,75» y «1,316,75»)
const aNumero = (t: string) => {
  const [, entero, decimales] = sinMoneda(t).match(/^(.*?)(?:[.,](\d{1,2}))?$/)!;
  return Number(`${entero.replace(/[.,]/g, "")}.${decimales || 0}`);
};
const redondear = (n: number) => Math.round(n * 100) / 100;
const centro = (p: Palabra) => (p.x0 + p.x1) / 2;

const CABECERA_CONCEPTO = /^(concepto|descripci[oó]n|detalle|art[ií]culo|trabajos?|partidas?)\b/i;
const CABECERA_PRECIO = /^(precio|importe|total|p\.?\s?u\b|p\.?unit)/i;
const CABECERA_CANTIDAD = /^(cant|uds?\b|unid|und\b|ctd)/i;
const IMPORTE_ESCRITO = /\d[\d.,]*\s*(€|euros?\b)/gi;
const OPCIONAL = /^\W*(opcional|opci[oó]n|nota|observaci|mejora|no incluy)/i;
// Datos del proveedor o del encabezado que nunca deben pasar al presupuesto del cliente
const AJENO = /(\bnif\b|\bcif\b|\btlf|\btel[eé]f|\bm[oó]vil|@|www\.|\biban\b|\bfecha\b|\bcliente\b|domicilio|poblaci[oó]n|presupuesto\s*n|c\/|\bavda|forma de pago|condiciones)/i;

// Junta los renglones de una descripción, deshaciendo las palabras cortadas con guion
const unir = (trozos: string[]) => trozos.reduce((s, t) => (!s ? t : /[a-záéíóúñ]-$/i.test(s) && /^[a-záéíóúñ]/.test(t) ? s.slice(0, -1) + t : `${s} ${t}`), "")
  .replace(/,(?=[a-záéíóúñ])/gi, ", ").replace(/\s+/g, " ").trim();

type Renglon = { y: number; texto: string; cantidad: number | null; unitario: number | null; importe: number | null };
type Bloque = { textos: string[]; cantidad: number | null; unitario: number | null; importe: number | null };

export function interpretar(filas: Fila[], ancho: number): Omit<Lectura, "metodo" | "texto"> {
  const limpias = filas
    .map((f) => ({ y: f.y, palabras: [...f.palabras].sort((a, b) => a.x0 - b.x0).map((p) => ({ ...p, t: p.t.replace(/[|\[\]{}]/g, "") })).filter((p) => p.t).filter((p) => !/^[|\[\]{}_~·.\-—=]+$/.test(p.t)) }))
    // El símbolo € suelto se pega al número que lleva delante
    .map((f) => ({ y: f.y, palabras: f.palabras.reduce((l: Palabra[], p) => { const a = l[l.length - 1]; if (/^(€|eur|euros)$/i.test(p.t) && a && esNumero(a.t)) l[l.length - 1] = { t: `${a.t}€`, x0: a.x0, x1: p.x1 }; else l.push(p); return l; }, []) }))
    .filter((f) => f.palabras.length);

  // Cabecera de la tabla: marca dónde está cada columna
  const iCab = limpias.findIndex((f) => f.palabras.some((p) => CABECERA_CONCEPTO.test(p.t)) && f.palabras.some((p) => CABECERA_PRECIO.test(p.t)));
  const cab = iCab >= 0 ? limpias[iCab].palabras : [];
  const colConcepto = cab.find((p) => CABECERA_CONCEPTO.test(p.t));
  const colsPrecio = cab.filter((p) => CABECERA_PRECIO.test(p.t));
  const colCantidad = cab.find((p) => CABECERA_CANTIDAD.test(p.t));
  const colUnit = colsPrecio[0], colImporte = colsPrecio[colsPrecio.length - 1];
  const zonaPrecio = colUnit ? colUnit.x0 - ancho * 0.04 : 0;

  const avisos: string[] = [];
  let totalFinal: number | null = null, base: number | null = null, iva: number | null = null, cerrado = false;
  const renglones: Renglon[] = [];

  for (const fila of limpias.slice(iCab + 1)) {
    const palabras = [...fila.palabras];
    let importes: Palabra[] = [];
    if (colUnit) {
      importes = palabras.filter((p) => p.x0 >= zonaPrecio && esNumero(p.t));
    } else {
      // Sin cabecera solo vale lo que lleva moneda al final del renglón
      for (let i = palabras.length - 1; i >= 0 && esNumero(palabras[i].t) && conMoneda(palabras[i].t); i--) importes.unshift(palabras[i]);
    }
    let resto = palabras.filter((p) => !importes.includes(p));
    const etiqueta = resto.map((p) => p.t).join(" ").toLowerCase().replace(/[:.]/g, "").replace(/\s+/g, " ").trim();
    const valor = importes.length ? aNumero(importes[importes.length - 1].t) : null;

    // Pie: totales e IVA
    if (/^(sub-?total|base|base imponible|suma|total sin iva)$/.test(etiqueta) && valor !== null) { base = valor; cerrado = true; continue; }
    if (/^(\+ ?)?i ?v ?a\b/.test(etiqueta) && valor !== null) { iva = valor; cerrado = true; continue; }
    if (/^(total|importe total|total presupuesto|total con iva|total iva incluido)( ?€)?$/.test(etiqueta) && valor !== null) { totalFinal = valor; cerrado = true; continue; }
    if (cerrado) continue;
    if (!colUnit && AJENO.test(etiqueta)) continue;

    let cantidad: number | null = null;
    if (colCantidad && colConcepto) {
      const q = colCantidad.x0 < colConcepto.x0
        ? (resto[0] && resto[0].x0 <= colCantidad.x1 && esNumero(resto[0].t) ? resto[0] : undefined)
        : resto.find((p) => esNumero(p.t) && Math.abs(centro(p) - centro(colCantidad)) < ancho * 0.06);
      if (q) { cantidad = aNumero(q.t); resto = resto.filter((p) => p !== q); }
    }
    if (cantidad === null) {
      const inicio = resto.map((p) => p.t).join(" ").match(/^(\d{1,3})\s*(x|uds?\.?|unidades)\s+/i);
      if (inicio) { cantidad = +inicio[1]; resto = resto.slice(/^\d{1,3}(x|uds?\.?|unidades)$/i.test(resto[0].t) ? 1 : 2); }
    }

    let unitario: number | null = null, importe: number | null = null;
    if (importes.length >= 2) { unitario = aNumero(importes[0].t); importe = valor; }
    else if (importes.length === 1) {
      const p = importes[0];
      if (colUnit && colUnit !== colImporte && Math.abs(centro(p) - centro(colUnit)) < Math.abs(centro(p) - centro(colImporte))) unitario = valor;
      else importe = valor;
    }
    renglones.push({ y: fila.y, texto: resto.map((p) => p.t).join(" "), cantidad, unitario, importe });
  }

  // Un hueco mayor que el interlineado normal separa una partida de otra
  const huecos = renglones.slice(1).map((r, i) => r.y - renglones[i].y).filter((h) => h > 0).sort((a, b) => a - b);
  const umbral = huecos.length ? huecos[Math.floor(huecos.length / 4)] * 1.6 : Infinity;
  const bloques: Bloque[] = [];
  let yAnterior = 0;
  for (const r of renglones) {
    const actual = bloques[bloques.length - 1];
    const hayPrecio = r.unitario !== null || r.importe !== null;
    const nuevo = !actual || r.cantidad !== null || r.y - yAnterior > umbral || (hayPrecio && (actual.unitario !== null || actual.importe !== null));
    const b = nuevo ? { textos: [], cantidad: null, unitario: null, importe: null } as Bloque : actual;
    if (nuevo) bloques.push(b);
    if (r.texto) b.textos.push(r.texto);
    b.cantidad ??= r.cantidad; b.unitario ??= r.unitario; b.importe ??= r.importe;
    yAnterior = r.y;
  }

  const lineas: LineaLeida[] = [];
  let pendientes: { cantidad: number; texto: string }[] = [];
  const sinPrecio = () => {
    pendientes.forEach((p) => lineas.push({ tipo: "linea", descripcion: p.texto, cantidad: p.cantidad, precio_unitario: 0 }));
    if (pendientes.length) avisos.push("Hay partidas sin precio en el documento: complétalo tú.");
    pendientes = [];
  };
  // Las notas y títulos pasan tal cual al PDF del cliente: no pueden llevar los precios del colaborador
  const sinPreciosAjenos = (t: string) => {
    const precios = t.match(IMPORTE_ESCRITO);
    if (!precios) return t;
    avisos.push(`He quitado de una nota los precios del colaborador (${precios.join(", ")}). Si quieres ofrecerlo, escribe el tuyo.`);
    const limpio = t.replace(/[\s,;:.(–-]*\b(con un |un )?(incremento|suplemento|sobrecoste|precio|coste|importe)\b[^€]*?\d[\d.,]*\s*(€|euros?\b).*$/i, "")
      .replace(IMPORTE_ESCRITO, "").replace(/\(\s*\)/g, "").replace(/\s+\b(por|de|sobre)\b\s*(?=[,.)]|$)/gi, "").trim();
    return limpio ? `${limpio} (consultar precio)` : "Opcional: consultar precio";
  };
  const texto = (tipo: "seccion" | "nota", descripcion: string) => lineas.push({ tipo, descripcion: sinPreciosAjenos(descripcion), cantidad: 0, precio_unitario: 0 });

  for (const b of bloques) {
    const descripcion = unir(b.textos);
    const precio = b.importe ?? b.unitario;
    if (OPCIONAL.test(descripcion)) { texto("nota", precio === null ? descripcion : `${descripcion} (${precio} €)`); continue; }
    if (precio === null) {
      if (b.cantidad !== null) { pendientes.push({ cantidad: b.cantidad, texto: descripcion }); continue; }
      if (!colUnit || !descripcion) continue;
      if (b.textos.length === 1 && descripcion.length <= 60 && !descripcion.endsWith(".")) { sinPrecio(); texto("seccion", descripcion); }
      else texto("nota", descripcion);
      continue;
    }
    if (pendientes.length && b.cantidad === null) {
      // Un precio para varios artículos: van juntos en una sola línea
      lineas.push({ tipo: "linea", descripcion: pendientes.map((p) => `${p.cantidad} × ${p.texto.replace(/\.$/, "")}`).join(". "), cantidad: 1, precio_unitario: precio });
      avisos.push("Varios artículos comparten un precio: van en una sola línea.");
      pendientes = [];
      continue;
    }
    sinPrecio();
    if (!descripcion) continue;
    const cantidad = b.cantidad || 1;
    // Si cantidad × precio no da el importe (error del documento o de la lectura), manda el importe: es lo que suma el total
    const noCuadra = b.unitario !== null && b.importe !== null && Math.abs(b.unitario * cantidad - b.importe) > 0.05;
    const unitario = b.unitario !== null && !noCuadra ? b.unitario : redondear(precio / cantidad);
    if (noCuadra) avisos.push(`Revisa «${descripcion.slice(0, 40)}»: cantidad × precio no daba el importe; he usado el importe.`);
    lineas.push({ tipo: "linea", descripcion, cantidad, precio_unitario: unitario });
  }
  sinPrecio();

  const incluyeIva = filas.some((f) => /i\.?v\.?a\.? incluid/i.test(f.palabras.map((p) => p.t).join(" ")));
  const totalDocumento = base ?? (iva !== null && totalFinal !== null ? redondear(totalFinal - iva) : totalFinal);
  return { lineas, total_documento: totalDocumento, incluye_iva: incluyeIva, avisos: [...new Set(avisos)] };
}

// ── Del archivo a palabras ────────────────────────────────────────────────────
// Agrupa en renglones las palabras sueltas que quedan a la misma altura
export function enFilas(palabras: (Palabra & { y: number; alto: number })[]): Fila[] {
  const orden = [...palabras].sort((a, b) => a.y - b.y);
  const filas: (Fila & { alto: number })[] = [];
  for (const p of orden) {
    const f = filas[filas.length - 1];
    if (f && Math.abs(p.y - f.y) <= Math.max(f.alto, p.alto) * 0.45) f.palabras.push(p);
    else filas.push({ y: p.y, alto: p.alto, palabras: [p] });
  }
  return filas;
}

// Un trozo de PDF puede traer varias palabras: se reparten según su posición dentro del trozo
export function palabrasDeTrozo(str: string, x: number, ancho: number, y: number, alto: number) {
  return [...str.matchAll(/\S+/g)].map((m) => ({ t: m[0], x0: x + (ancho * m.index!) / str.length, x1: x + (ancho * (m.index! + m[0].length)) / str.length, y, alto }));
}

let ocr: Promise<any> | null = null;
function lectorOcr() {
  ocr ??= import("tesseract.js").then(({ createWorker }) =>
    createWorker("spa", 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr/core", langPath: "/ocr/lang", gzip: true }));
  ocr.catch(() => { ocr = null; }); // si falla la carga, se puede volver a intentar
  return ocr;
}

// Ningún ajuste lee bien todas las fotos: se prueban por orden hasta que la lectura cuadra con el total
const AJUSTES = [
  { lado: 1800, modo: "3", contraste: true },
  { lado: 1800, modo: "6", contraste: false },
  { lado: 2400, modo: "11", contraste: true },
];
type Ajuste = (typeof AJUSTES)[number];

// Imagen preparada para el OCR: girada, a buen tamaño, en grises y, si se pide, con más contraste
async function preparar(fuente: Blob | HTMLCanvasElement, giro: number, { lado, contraste }: Ajuste): Promise<HTMLCanvasElement> {
  const img: any = fuente instanceof Blob ? await createImageBitmap(fuente, { imageOrientation: "from-image" }) : fuente;
  const escala = Math.min(4, lado / Math.max(img.width, img.height));
  const w = Math.round(img.width * escala), h = Math.round(img.height * escala);
  const lienzo = document.createElement("canvas");
  lienzo.width = giro % 180 ? h : w;
  lienzo.height = giro % 180 ? w : h;
  const g = lienzo.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.translate(lienzo.width / 2, lienzo.height / 2);
  g.rotate((giro * Math.PI) / 180);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  if (!contraste) return lienzo;
  const datos = g.getImageData(0, 0, lienzo.width, lienzo.height);
  const p = datos.data;
  const histo = new Array(256).fill(0);
  for (let i = 0; i < p.length; i += 4) { const y = Math.round(0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]); p[i] = y; histo[y]++; }
  const corte = (p.length / 4) * 0.02;
  let bajo = 0, alto = 255;
  for (let v = 0, s = 0; v < 256; v++) { s += histo[v]; if (s > corte) { bajo = v; break; } }
  for (let v = 255, s = 0; v >= 0; v--) { s += histo[v]; if (s > corte) { alto = v; break; } }
  const rango = Math.max(1, alto - bajo);
  for (let i = 0; i < p.length; i += 4) { const y = Math.max(0, Math.min(255, ((p[i] - bajo) * 255) / rango)); p[i] = p[i + 1] = p[i + 2] = y; }
  g.putImageData(datos, 0, 0);
  return lienzo;
}

// OCR de una imagen. La primera vez, si no sale con buena confianza, se prueba girada (fotos de lado o del revés)
async function ocrPalabras(fuente: Blob | HTMLCanvasElement, ajuste: Ajuste, giros: number[]) {
  const lector = await lectorOcr();
  await lector.setParameters({ tessedit_pageseg_mode: ajuste.modo });
  let mejor: any = null;
  for (const giro of giros) {
    const lienzo = await preparar(fuente, giro, ajuste);
    const { data } = await lector.recognize(lienzo, {}, { blocks: true, text: true });
    const renglones = (data.blocks || []).flatMap((b: any) => b.paragraphs.flatMap((q: any) => q.lines));
    // El OCR entiende el texto aunque esté de lado: se mira hacia dónde van los renglones
    const deLado = renglones.filter((l: any) => Math.abs(l.baseline.y1 - l.baseline.y0) > Math.abs(l.baseline.x1 - l.baseline.x0)).length > renglones.length / 2;
    const nota = data.confidence - (deLado ? 50 : 0);
    if (!mejor || nota > mejor.nota) mejor = { renglones, ancho: lienzo.width, giro, nota };
    if (nota >= 70 && data.text.replace(/\s/g, "").length > 40) break;
  }
  // Foto torcida: la inclinación típica de los renglones largos se descuenta de la altura de cada palabra
  const pendientes = mejor.renglones.map((l: any) => l.baseline).filter((b: any) => b.x1 - b.x0 > mejor.ancho * 0.15)
    .map((b: any) => (b.y1 - b.y0) / (b.x1 - b.x0)).sort((a: number, b: number) => a - b);
  const pendiente = pendientes.length ? pendientes[Math.floor(pendientes.length / 2)] : 0;
  const palabras = mejor.renglones.flatMap((l: any) => l.words)
    .map((w: any) => ({ t: w.text.trim(), x0: w.bbox.x0, x1: w.bbox.x1, y: (w.bbox.y0 + w.bbox.y1) / 2 - (pendiente * (w.bbox.x0 + w.bbox.x1)) / 2, alto: w.bbox.y1 - w.bbox.y0 }))
    .filter((w: any) => w.t);
  return { palabras, ancho: mejor.ancho as number, giro: mejor.giro as number };
}

type Pagina = { palabras: any[]; ancho: number };
const enRenglones = (paginas: Pagina[]) => {
  const ancho = paginas[0]?.ancho || 0;
  // Cada página va a continuación de la anterior, para que no se mezclen los renglones
  const filas = paginas.flatMap(({ palabras, ancho: a }, n) => enFilas(palabras.map((p) => ({ ...p, x0: (p.x0 * ancho) / a, x1: (p.x1 * ancho) / a, y: (p.y * ancho) / a + n * 100000, alto: (p.alto * ancho) / a }))));
  return { ...interpretar(filas, ancho), texto: filas.map((f) => [...f.palabras].sort((a, b) => a.x0 - b.x0).map((p) => p.t).join(" ")).join("\n") };
};

// Cuánto se aleja una lectura de su propio total: 0 es que cuadra y no hay nada que revisar
export function desvio(r: { lineas: LineaLeida[]; total_documento: number | null; avisos: string[] }) {
  const partidas = r.lineas.filter((l) => l.tipo === "linea");
  if (!partidas.length) return Infinity;
  const dudas = (r.avisos.filter((a) => a.startsWith("Revisa")).length + partidas.filter((l) => !l.precio_unitario).length) * 0.001;
  // Sin total no se puede comprobar: gana la lectura con más partidas
  if (r.total_documento === null) return 1 - partidas.length * 0.001 + dudas;
  const diferencia = Math.abs(partidas.reduce((s, l) => s + l.cantidad * l.precio_unitario, 0) - r.total_documento);
  return (diferencia <= 1 ? 0 : diferencia / r.total_documento + 0.01) + dudas;
}

async function leerImagenes(fuentes: (Blob | HTMLCanvasElement)[], progreso: (texto: string) => void) {
  let mejor: ReturnType<typeof enRenglones> | null = null;
  const giros: number[] = [];
  for (const [intento, ajuste] of AJUSTES.entries()) {
    const paginas: Pagina[] = [];
    for (const [n, fuente] of fuentes.entries()) {
      progreso(`${intento ? "Comprobando los números" : "Reconociendo el texto"}${fuentes.length > 1 ? `, página ${n + 1} de ${fuentes.length}` : ""}…`);
      const r = await ocrPalabras(fuente, ajuste, intento ? [giros[n]] : fuente instanceof Blob ? [0, 90, 270, 180] : [0]);
      giros[n] ??= r.giro;
      paginas.push(r);
    }
    const lectura = enRenglones(paginas);
    if (!mejor || desvio(lectura) < desvio(mejor)) mejor = lectura;
    if (desvio(mejor) === 0) break;
  }
  return mejor!;
}

export async function leerPresupuesto(archivo: Blob, nombre: string, progreso: (texto: string) => void = () => {}): Promise<Lectura> {
  const esPdf = archivo.type === "application/pdf" || /\.pdf$/i.test(nombre);
  const esImagen = /^image\/(jpeg|png|webp|bmp|gif)$/.test(archivo.type) || /\.(jpe?g|png|webp|bmp)$/i.test(nombre);
  if (esImagen) return { ...(await leerImagenes([archivo], progreso)), metodo: "ocr" };
  if (!esPdf) throw new Error("Formato no admitido: usa PDF, JPG o PNG");

  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const pdf = await lib.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) }).promise;
  const total = Math.min(pdf.numPages, 8);
  const paginas: Pagina[] = [];
  for (let i = 1; i <= total; i++) {
    const pagina = await pdf.getPage(i);
    const vista = pagina.getViewport({ scale: 1 });
    const contenido = await pagina.getTextContent();
    paginas.push({ ancho: vista.width, palabras: contenido.items.flatMap((it: any) => (it.str?.trim() ? palabrasDeTrozo(it.str, it.transform[4], it.width, vista.height - it.transform[5], it.height || 10) : [])) });
  }
  if (paginas.reduce((s, p) => s + p.palabras.reduce((n: number, w: any) => n + w.t.length, 0), 0) >= 60) return { ...enRenglones(paginas), metodo: "texto" };

  // Sin texto: es un escaneo
  const lienzos: HTMLCanvasElement[] = [];
  for (let i = 1; i <= Math.min(total, 4); i++) {
    const pagina = await pdf.getPage(i);
    const vista = pagina.getViewport({ scale: 2.5 });
    const lienzo = document.createElement("canvas");
    lienzo.width = vista.width;
    lienzo.height = vista.height;
    await pagina.render({ canvas: lienzo, canvasContext: lienzo.getContext("2d")!, viewport: vista }).promise;
    lienzos.push(lienzo);
  }
  return { ...(await leerImagenes(lienzos, progreso)), metodo: "ocr" };
}
