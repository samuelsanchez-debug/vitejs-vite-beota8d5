// Presupuestos de un trabajo: el principal y otros a medida (por ejemplo solo las ventanas).
//
// Todo vive en trabajos.partidas (no en las notas, que llegan al portal del colaborador):
//   · las líneas del principal, tal cual
//   · una fila {tipo:"ajustes"} con el margen general y las condiciones del principal
//   · una fila {tipo:"parcial", lineas:[…]} por cada presupuesto adicional
//
// El principal manda en el importe del trabajo, los cobros y el enlace de aceptación.
// «Guardar» conserva los cambios; solo «Generar PDF» cambia lo que ve el cliente.
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { jsPDF } from "jspdf";
import { leerPresupuesto } from "./lector";

const LOGO_URL = "https://opijkazhbktiikdzbanb.supabase.co/storage/v1/object/public/fotos-demandas/logo-domia.png";
const ESTADOS_PREVIOS_AL_ENVIO = ["Solicitud", "Presupuestando", "Colaborador disponible", "Visita propuesta", "Visita confirmada", "Cliente confirmó", "Presupuesto recibido"];

// ── Utilidades ────────────────────────────────────────────────────────────────
const eur = (n: any) => {
  const partes = Number(n || 0).toFixed(2).split(".");
  partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return partes[0] + (partes[1] === "00" ? "" : "," + partes[1]) + "€";
};
const redondear = (n: number) => Math.round(n * 100) / 100;
const hoy = () => new Date().toISOString().slice(0, 10);
const ahora = () => new Date().toLocaleString("es-ES", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
const fechaCorta = (f: any) => String(f || "").split("-").reverse().join("/");
const historialDe = (t: any): any[] => {
  if (!t?.historial) return [];
  if (typeof t.historial === "string") { try { return JSON.parse(t.historial); } catch { return []; } }
  return t.historial;
};
const trozosNotas = (notas: any): string[] => String(notas || "").split("|").map((n) => n.trim()).filter(Boolean);
const trozo = (notas: any, prefijo: string) => trozosNotas(notas).find((n) => n.startsWith(prefijo))?.slice(prefijo.length).trim() || "";
const paraHistorial = (v: any) => (v == null ? null : typeof v === "object" ? JSON.stringify(v) : String(v));

// ── Líneas y cálculos ─────────────────────────────────────────────────────────
const filas = (partidas: any): any[] => (Array.isArray(partidas) ? partidas : []);
export const lineasPresupuesto = (partidas: any) => filas(partidas).filter((p) => p.tipo !== "parcial" && p.tipo !== "ajustes");
export const otrosPresupuestos = (partidas: any) => filas(partidas).filter((p) => p.tipo === "parcial");
export const ajustesPresupuesto = (partidas: any) => filas(partidas).find((p) => p.tipo === "ajustes") || null;

const esImporte = (l: any) => l.tipo !== "seccion" && l.tipo !== "nota";
const cantidadDe = (l: any) => +l.cantidad || 1;
const margenPorTramo = (coste: number) => (coste >= 15000 ? 20 : coste >= 5000 ? 25 : 30);
const tieneMargenPropio = (l: any) => l.margenLinea !== null && l.margenLinea !== undefined && l.margenLinea !== "";
const costeDe = (lineas: any[]) => lineas.filter(esImporte).reduce((s, l) => s + cantidadDe(l) * (+l.precio || 0), 0);

export function calcular(doc: { lineas: any[]; margen: number | null; iva: number }) {
  const coste = redondear(costeDe(doc.lineas));
  const margen = doc.margen ?? margenPorTramo(coste);
  const unitario = (l: any) => redondear((+l.precio || 0) * (1 + (tieneMargenPropio(l) ? +l.margenLinea : margen) / 100));
  const importe = (l: any) => redondear(unitario(l) * cantidadDe(l));
  const base = redondear(doc.lineas.filter(esImporte).reduce((s, l) => s + importe(l), 0));
  const cuotaIva = redondear(base * doc.iva / 100);
  return { coste, margen, unitario, importe, base, cuotaIva, total: redondear(base + cuotaIva) };
}

// Margen que explica el precio de un PDF anterior: se ofrece cuando no coincide con el del tramo.
function margenDeducido(lineas: any[], precio: number): number | null {
  const importes = lineas.filter(esImporte);
  const conMargen = importes.filter(tieneMargenPropio).reduce((s, l) => s + cantidadDe(l) * (+l.precio || 0) * (1 + +l.margenLinea / 100), 0);
  const sinMargen = costeDe(importes.filter((l) => !tieneMargenPropio(l)));
  if (!(precio > 0) || !(sinMargen > 0)) return null;
  const m = ((precio - conMargen) / sinMargen - 1) * 100;
  if (m < 0 || m > 200) return null;
  const redondeado = Math.abs(m - Math.round(m)) < 0.2 ? Math.round(m) : Math.round(m * 10) / 10;
  return redondeado === margenPorTramo(costeDe(importes)) ? null : redondeado;
}

const pagoAutomatico = (base: number, total: number) => base <= 5000
  ? `Entrega inicial del 50% (${eur(redondear(total * 0.5))}) antes de empezar el trabajo.\nEntrega final del 50% (${eur(redondear(total * 0.5))}) al finalizar.`
  : `Entrega inicial del 40% (${eur(redondear(total * 0.4))}) antes de empezar el trabajo.\nEntrega del 40% (${eur(redondear(total * 0.4))}) a mitad del trabajo.\nEntrega final del 20% (${eur(redondear(total * 0.2))}) al finalizar.`;
const condicionesAutomaticas = (validez: number) => `Este presupuesto tiene una validez de ${validez} días. Todo trabajo no especificado será presupuestado aparte.`;

// ── PDF ───────────────────────────────────────────────────────────────────────
async function crearPDF(d: Doc, nombreCliente: string) {
  const { margen, unitario, base, cuotaIva, total } = calcular(d);
  const validez = +d.validez || 30;
  const doc = new jsPDF();
  try {
    const blob = await (await fetch(LOGO_URL)).blob();
    const logo = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(blob); });
    doc.addImage(logo, "PNG", 75, 10, 60, 45);
  } catch {
    doc.setFontSize(24); doc.setTextColor(30, 58, 95);
    doc.text("DOMIA SERVICES", 105, 25, { align: "center" });
  }
  doc.setFontSize(9); doc.setTextColor(150, 150, 150);
  doc.text("685 917 059 · Elche, Alicante", 105, 60, { align: "center" });
  doc.setFontSize(20); doc.setTextColor(30, 58, 95);
  doc.text("PRESUPUESTO", 105, 75, { align: "center" });
  if (d.nombre.trim()) { doc.setFontSize(11); doc.setTextColor(90, 90, 90); doc.text(d.nombre.trim(), 105, 81, { align: "center" }); }
  doc.setFontSize(10); doc.setTextColor(80, 80, 80);
  doc.text(`Cliente: ${nombreCliente}`, 195, 87, { align: "right" });
  doc.text(new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }), 195, 93, { align: "right" });
  doc.setFillColor(30, 58, 95); doc.rect(15, 102, 180, 8, "F");
  doc.setTextColor(255, 255, 255); doc.setFontSize(10);
  doc.text("Descripción", 18, 107.5);
  doc.text("Cant.", 156, 107.5, { align: "right" });
  doc.text("P. Unit.", 174, 107.5, { align: "right" });
  doc.text("Importe", 192, 107.5, { align: "right" });

  let y = 118;
  const saltar = () => { doc.addPage(); y = 25; };
  // Escribe un texto de varias líneas y pasa de página por donde haga falta
  const escribir = (lineas: string[], x: number) => {
    lineas.forEach((l, i) => { if (i > 0) { y += 4.2; if (y > 275) saltar(); } doc.text(l, x, y); });
  };

  const observaciones: string[][] = [];
  d.lineas.filter((p) => String(p.desc || "").trim()).forEach((p) => {
    doc.setFontSize(10);
    const lineas: string[] = doc.splitTextToSize(String(p.desc), esImporte(p) ? 118 : 175);
    if (p.tipo === "nota") { observaciones.push(lineas); return; }
    const alto = lineas.length * 4.2 + 4.8;
    if (y + alto > 265 && alto < 230) saltar();
    if (p.tipo === "seccion") {
      doc.setFont("helvetica", "bold"); doc.setTextColor(30, 58, 95);
      escribir(lineas, 18);
      doc.setDrawColor(30, 58, 95); doc.setLineWidth(0.5); doc.line(15, y + 2, 195, y + 2); doc.setLineWidth(0.2);
      doc.setFont("helvetica", "normal");
    } else {
      doc.setTextColor(60, 60, 60);
      doc.text(`${cantidadDe(p)}`, 156, y, { align: "right" });
      doc.text(eur(unitario(p)), 174, y, { align: "right" });
      doc.text(eur(redondear(unitario(p) * cantidadDe(p))), 192, y, { align: "right" });
      escribir(lineas, 18);
    }
    y += 9;
  });

  if (y > 235) saltar();
  y += 6;
  doc.setFontSize(10); doc.setTextColor(90, 90, 90);
  doc.text("Base imponible", 150, y, { align: "right" }); doc.text(eur(base), 192, y, { align: "right" });
  y += 7;
  doc.text(`IVA (${d.iva}%)`, 150, y, { align: "right" }); doc.text(eur(cuotaIva), 192, y, { align: "right" });
  y += 4;
  doc.setDrawColor(30, 58, 95); doc.setLineWidth(0.5); doc.line(120, y, 192, y);
  y += 8;
  doc.setFontSize(14); doc.setTextColor(30, 58, 95); doc.setFont("helvetica", "bold");
  doc.text("TOTAL", 150, y, { align: "right" }); doc.text(eur(total), 192, y, { align: "right" });
  doc.setFont("helvetica", "normal");
  y += 6;
  const hasta = new Date(); hasta.setDate(hasta.getDate() + validez);
  doc.setFontSize(8); doc.setTextColor(150, 150, 150);
  doc.text(`Válido hasta el ${hasta.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}`, 192, y, { align: "right" });
  y += 6;

  if (observaciones.length) {
    y += 10;
    if (y > 265) saltar();
    doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 58, 95);
    doc.text("Observaciones", 18, y);
    doc.setDrawColor(30, 58, 95); doc.setLineWidth(0.5); doc.line(15, y + 2, 195, y + 2); doc.setLineWidth(0.2);
    doc.setFont("helvetica", "normal");
    y += 8;
    doc.setFontSize(9); doc.setTextColor(80, 80, 80);
    observaciones.forEach((n) => { if (y > 270) saltar(); escribir(n, 18); y += 7; });
  }

  const pago = d.pago ?? pagoAutomatico(base, total);
  const condiciones = d.condiciones ?? condicionesAutomaticas(validez);
  doc.setFontSize(9);
  const lineasPago: string[] = pago.split("\n").filter((l) => l.trim()).flatMap((l) => doc.splitTextToSize(`• ${l.trim()}`, 172));
  doc.setFontSize(8);
  const lineasCond: string[] = condiciones.trim() ? doc.splitTextToSize(condiciones.trim(), 175) : [];
  const hastaCondiciones = Math.max(30, 12 + lineasPago.length * 6);
  // Se separa del total todo lo posible sin mandar la forma de pago a otra página
  const altoPie = hastaCondiciones + lineasCond.length * 4;
  if (y + 12 + altoPie > 280) saltar(); else y = Math.min(y + 34, 280 - altoPie);
  if (lineasPago.length) {
    doc.setFontSize(10); doc.setTextColor(60, 60, 60); doc.text("Forma de pago:", 15, y);
    doc.setFontSize(9); doc.setTextColor(100, 100, 100);
    lineasPago.forEach((l, i) => doc.text(l, 18, y + 7 + i * 6));
  }
  doc.setFontSize(8); doc.setTextColor(150, 150, 150);
  if (lineasCond.length) doc.text(lineasCond, 15, y + hastaCondiciones);
  doc.text("DOMIA SERVICES · 685 917 059 · Elche, Alicante", 105, 285, { align: "center" });
  const paginas = (doc as any).internal.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p); doc.setFontSize(8); doc.setTextColor(150, 150, 150);
    doc.text(`Página ${p} de ${paginas}`, 105, 292, { align: "center" });
  }
  return { blob: doc.output("blob") as Blob, base, total, margen };
}

// ── Documentos del editor ─────────────────────────────────────────────────────
type Doc = {
  key: string; principal: boolean; nombre: string; lineas: any[]; margen: number | null; iva: number;
  validez: any; pago: string | null; condiciones: string | null; cliente: string | null;
  adelanto: string | null; adelantoTipo: string;
  url: string; base: number; total: number; fecha: string; pendiente: boolean; nuevo?: boolean;
};

let contador = 0;
const clave = () => `k${Date.now().toString(36)}${(contador++).toString(36)}`;
const conClave = (lineas: any[]) => lineas.map((l) => ({ ...l, _k: clave() }));
const sinClave = (lineas: any[]) => lineas.map(({ _k, ...l }) => l);
const lineaVacia = (desc = "") => ({ desc, cantidad: 1, precio: 0, margenLinea: null, tipo: "normal", _k: clave() });

function documentosDe(t: any): Doc[] {
  const lineas = lineasPresupuesto(t.partidas);
  const a = ajustesPresupuesto(t.partidas);
  const url = trozo(t.notas, "pdfdomia:");
  const principal: Doc = {
    key: "principal", principal: true, nombre: a?.nombre || "",
    lineas: conClave(lineas.length ? lineas : [{ desc: t.descripcion || "", cantidad: 1, precio: 0, margenLinea: null, tipo: "normal" }]),
    margen: a?.margenAMano ? a.margen : null,
    iva: +(t.iva ?? 21), validez: a?.validez ?? 30, pago: a?.pago ?? null, condiciones: a?.condiciones ?? null, cliente: a?.cliente ?? null,
    // Con PDF ya generado manda el adelanto del trabajo (se puede haber cambiado desde la ficha)
    adelanto: url ? (t.adelanto_valor ? String(t.adelanto_valor) : null) : (a?.adelanto ?? null),
    adelantoTipo: (url ? t.adelanto_tipo : a?.adelantoTipo) || "porcentaje",
    url, base: +(t.precio_cliente || t.precioCliente || 0), total: 0, fecha: "", pendiente: !!a?.pendiente,
  };
  // Los parciales creados antes de este editor no guardaron sus líneas: se conservan, pero no se pueden editar
  const otros: Doc[] = otrosPresupuestos(t.partidas).filter((p) => Array.isArray(p.lineas)).map((p) => ({
    key: p.id, principal: false, nombre: p.nombre || "", lineas: conClave(p.lineas), margen: p.margenAMano ? p.margen : null, iva: +(p.iva ?? 21),
    validez: p.validez ?? 30, pago: p.pago ?? null, condiciones: p.condiciones ?? null, cliente: p.cliente ?? null,
    adelanto: null, adelantoTipo: "porcentaje",
    url: p.url || "", base: +p.base || 0, total: +p.total || 0, fecha: p.fecha || "", pendiente: !!p.pendiente,
  }));
  return [principal, ...otros];
}

const filaAjustes = (d: Doc) => ({
  tipo: "ajustes", nombre: d.nombre, margen: d.margen, margenAMano: d.margen !== null, validez: d.validez, pago: d.pago, condiciones: d.condiciones,
  cliente: d.cliente, adelanto: d.adelanto, adelantoTipo: d.adelantoTipo, pendiente: d.pendiente,
});
const filaOtro = (d: Doc) => ({
  tipo: "parcial", id: d.key, nombre: d.nombre.trim() || "Presupuesto", lineas: sinClave(d.lineas), margen: d.margen, margenAMano: d.margen !== null, iva: d.iva,
  validez: d.validez, pago: d.pago, condiciones: d.condiciones, cliente: d.cliente,
  url: d.url, base: d.base, total: d.total, fecha: d.fecha, pendiente: d.pendiente,
});

// Lee lo último guardado, escribe solo los campos indicados y lo anota en el historial de cambios
async function guardarCampos({ supabase, registrarHistorial, setData, t }: any, preparar: (actual: any) => any) {
  const { data: actual, error: errLee } = await supabase.from("trabajos").select("*").eq("id", t.id).single();
  if (errLee || !actual) return null;
  const cambios = preparar(actual);
  const { data: guardadas, error } = await supabase.from("trabajos").update(cambios).eq("id", t.id).select();
  if (error || !guardadas?.[0]) return null;
  const registro = Object.keys(cambios)
    .filter((k) => !["historial", "fecha_ultimo_estado"].includes(k) && paraHistorial(actual[k]) !== paraHistorial(cambios[k]))
    .map((campo) => ({ trabajo_id: t.id, accion: "editado", campo, valor_anterior: paraHistorial(actual[campo]), valor_nuevo: paraHistorial(cambios[campo]), resumen: `${t.tipo || ""} · #${t.id}` }));
  if (registro.length) await registrarHistorial(registro);
  const g = guardadas[0];
  setData((d: any) => ({ ...d, trabajos: d.trabajos.map((x: any) => x.id === t.id ? { ...x, ...g, clienteId: g.cliente_id, colaboradorId: g.colaborador_id, presupuestoColaborador: g.presupuesto_colaborador, precioCliente: g.precio_cliente } : x) }));
  return g;
}
const conHistorial = (actual: any, txt: string, tipo = "presupuesto") => JSON.stringify([...historialDe(actual), { ts: ahora(), txt, tipo }]);

// Las fotos del móvil pesan mucho: se reducen antes de guardarlas en la tarjeta
async function reducirFoto(archivo: File): Promise<File> {
  if (!archivo.type.startsWith("image/") || archivo.size < 1.5 * 1024 * 1024) return archivo;
  try {
    const img = await createImageBitmap(archivo);
    const escala = Math.min(1, 2000 / Math.max(img.width, img.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((res) => lienzo.toBlob(res, "image/jpeg", 0.85));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : archivo;
  } catch { return archivo; }
}

// Cada línea pegada: «2 x Grifo monomando 85». Sin precio al final, es un título de sección.
function lineasDePegado(texto: string) {
  return texto.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = x.match(/^(.*?)[\s:–-]+(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)\s*(?:€|eur|euros)?$/i);
    if (!m) return { desc: x, cantidad: 0, precio: 0, margenLinea: null, tipo: "seccion" };
    let desc = m[1].trim(), cantidad = 1;
    const c = desc.match(/^(\d+)\s*(?:x|uds?\.?)\s+/i);
    if (c) { cantidad = +c[1]; desc = desc.slice(c[0].length); }
    const numero = m[2].includes(",") || /^\d{1,3}(\.\d{3})+$/.test(m[2]) ? m[2].replace(/\./g, "").replace(",", ".") : m[2];
    return { desc, cantidad, precio: +numero, margenLinea: null, tipo: "normal" };
  });
}

// ── Campos ────────────────────────────────────────────────────────────────────
const campo = "border border-gray-200 rounded-lg bg-white px-2 py-1.5 text-sm text-gray-900 placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]";
const boton = "border border-gray-200 rounded-lg bg-white px-3 py-1.5 text-[13px] text-gray-700 hover:border-[#1E3A5F] hover:text-[#1E3A5F] disabled:opacity-40 disabled:pointer-events-none transition whitespace-nowrap";
const botonPrincipal = "rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-[13px] text-white hover:bg-[#152d4a] disabled:opacity-40 disabled:pointer-events-none transition whitespace-nowrap";

// Cuadro de texto que crece con lo que se escribe
function Area({ value, onChange, className = "", ...resto }: any) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const ajustar = () => { const a = ref.current; if (a) { a.style.height = "auto"; a.style.height = `${a.scrollHeight + 2}px`; } };
  useLayoutEffect(ajustar, [value]);
  useEffect(() => { const id = setTimeout(ajustar, 150); window.addEventListener("resize", ajustar); return () => { clearTimeout(id); window.removeEventListener("resize", ajustar); }; }, []);
  return <textarea ref={ref} rows={1} value={value} onChange={onChange} className={`${campo} w-full resize-none overflow-hidden leading-relaxed ${className}`} {...resto} />;
}

// ── Editor a pantalla completa ────────────────────────────────────────────────
export function EditorPresupuesto({ t, cl, co, setData, onClose, toast, supabase, registrarHistorial, enlaceAceptar }: any) {
  const [docs, setDocs] = useState<Doc[]>(() => {
    const lista = documentosDe(t);
    if ((window as any).__docPresupuesto === "nuevo") {
      const p = lista[0];
      lista.push({ ...p, key: clave(), principal: false, nombre: "Parcial", lineas: conClave(sinClave(p.lineas)), url: "", base: 0, total: 0, fecha: "", pendiente: false, nuevo: true });
    }
    return lista;
  });
  const [activo, setActivo] = useState<string>(() => {
    const pedido = (window as any).__docPresupuesto;
    if (pedido === "nuevo") return docs[docs.length - 1].key;
    return docs.some((d) => d.key === pedido) ? pedido : "principal";
  });
  const [cambiados, setCambiados] = useState<string[]>(() => docs.filter((d) => d.nuevo).map((d) => d.key));
  const [ocupado, setOcupado] = useState("");
  const [aviso, setAviso] = useState("");
  const [menu, setMenu] = useState("");
  const [pegando, setPegando] = useState<string | null>(null);
  const [lectura, setLectura] = useState<any>(null);
  const [quitarIva, setQuitarIva] = useState(false);
  const [errorLectura, setErrorLectura] = useState("");
  const [progreso, setProgreso] = useState("");
  const foco = useRef("");
  const sucio = cambiados.length > 0;
  const d = docs.find((x) => x.key === activo) || docs[0];
  const c = calcular(d);
  const contexto = { supabase, registrarHistorial, setData, t };
  const telefono = (cl?.telefono || "").replace(/\s/g, "");
  // Si el colaborador lo ha subido más de una vez, vale el último
  const adjunto = trozosNotas(t.notas).filter((n) => n.startsWith("presup:")).pop()?.slice(7).trim() || "";

  useEffect(() => { (window as any).__docPresupuesto = null; }, []);
  useEffect(() => {
    if (!foco.current) return;
    document.querySelector<HTMLTextAreaElement>(`[data-linea="${foco.current}"] textarea`)?.focus();
    foco.current = "";
  });
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => { if (sucio) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  const marcar = (key: string) => { setAviso(""); setCambiados((x) => x.includes(key) ? x : [...x, key]); };
  const cambiar = (cambio: Partial<Doc>) => { setDocs((ds) => ds.map((x) => x.key === d.key ? { ...x, ...cambio } : x)); marcar(d.key); };
  const cambiarLinea = (k: string, cambio: any) => cambiar({ lineas: d.lineas.map((l) => l._k === k ? { ...l, ...cambio } : l) });
  const mover = (i: number, paso: number) => {
    const j = i + paso;
    if (j < 0 || j >= d.lineas.length) return;
    const lineas = [...d.lineas];
    [lineas[i], lineas[j]] = [lineas[j], lineas[i]];
    cambiar({ lineas });
  };
  const insertar = (posicion: number, tipo: string) => {
    const nueva = { ...lineaVacia(), tipo };
    const lineas = [...d.lineas];
    lineas.splice(posicion, 0, nueva);
    foco.current = nueva._k;
    cambiar({ lineas }); setMenu("");
  };
  // Al añadir varias de golpe, las líneas en blanco sobran
  const anadirVarias = (nuevas: any[]) => {
    const actuales = d.lineas.filter((l) => !(esImporte(l) && !+l.precio && (!String(l.desc || "").trim() || (l.desc === t.descripcion && d.lineas.length === 1))));
    cambiar({ lineas: [...actuales, ...conClave(nuevas)] });
  };

  // La lectura se hace en el propio navegador: el documento no sale a ningún servicio
  const interpretarArchivo = async (archivo: Blob, nombre: string) => {
    setOcupado("leyendo"); setErrorLectura(""); setLectura(null); setProgreso("Leyendo el documento…");
    try {
      const r = await leerPresupuesto(archivo, nombre, setProgreso);
      if (r.lineas.some((l) => l.tipo === "linea")) { setQuitarIva(r.incluye_iva); setLectura(r); }
      else if (r.texto.trim()) {
        setPegando(r.texto);
        setErrorLectura("No he reconocido las partidas. Te dejo el texto leído: deja una por renglón con el precio al final y pulsa «Añadir estas líneas».");
      } else setErrorLectura("No se ha podido leer texto en el documento");
    } catch (e: any) { console.error(e); setErrorLectura(e?.message?.startsWith("Formato") ? e.message : "No se pudo leer el documento"); }
    setOcupado("");
  };
  const leer = async (url: string) => {
    setOcupado("leyendo"); setErrorLectura(""); setProgreso("Abriendo el documento…");
    const archivo = await fetch(url).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    if (!archivo) { setErrorLectura("No se pudo abrir el documento adjunto"); setOcupado(""); return; }
    await interpretarArchivo(archivo, url.split("?")[0]);
  };
  const subirYLeer = async (original: File | undefined) => {
    if (!original) return;
    // Si el trabajo no tenía el presupuesto del colaborador, queda guardado en la tarjeta
    if (!adjunto && /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(original.type)) {
      setOcupado("leyendo"); setProgreso("Guardando el documento…");
      const archivo = await reducirFoto(original);
      const ext = archivo.type === "application/pdf" ? "pdf" : archivo.type.split("/")[1].replace("jpeg", "jpg");
      const nombre = `presup_${t.id}_${Date.now()}.${ext}`;
      const { data: subido } = await supabase.storage.from("fotos-demandas").upload(nombre, archivo, { contentType: archivo.type, upsert: false });
      if (subido) {
        const url = supabase.storage.from("fotos-demandas").getPublicUrl(nombre).data.publicUrl;
        await guardarCampos(contexto, (actual) => ({ notas: [...trozosNotas(actual.notas), `presup:${url}`].join(" | "), historial: conHistorial(actual, "Presupuesto del colaborador subido") }));
      } else toast("No se pudo guardar el archivo en la tarjeta");
    }
    await interpretarArchivo(original, original.name);
  };

  const factorIva = quitarIva ? 1.21 : 1;
  const leidas = (lectura?.lineas || []).map((l: any) => ({
    desc: l.descripcion, tipo: l.tipo === "linea" ? "normal" : l.tipo, cantidad: l.tipo === "linea" ? l.cantidad || 1 : 0,
    precio: l.tipo === "linea" ? redondear(l.precio_unitario / factorIva) : 0, margenLinea: null,
  }));
  const sumaLeida = redondear(leidas.filter(esImporte).reduce((s: number, l: any) => s + cantidadDe(l) * l.precio, 0));
  const totalLeido = lectura?.total_documento != null ? redondear(lectura.total_documento / factorIva) : null;
  const descuadre = totalLeido !== null && Math.abs(totalLeido - sumaLeida) > 1;
  const usarLectura = (sustituir: boolean) => {
    if (sustituir) cambiar({ lineas: conClave(leidas) }); else anadirVarias(leidas);
    setLectura(null);
  };

  const nuevoDocumento = (copiar: boolean) => {
    const key = clave();
    const nuevo: Doc = copiar
      ? { ...d, key, principal: false, nombre: d.principal ? "Parcial" : `${d.nombre} (copia)`, lineas: conClave(sinClave(d.lineas)), url: "", base: 0, total: 0, fecha: "", pendiente: false, nuevo: true }
      : { key, principal: false, nombre: "Nuevo presupuesto", lineas: [lineaVacia()], margen: null, iva: d.iva, validez: 30, pago: null, condiciones: null, cliente: d.cliente, adelanto: null, adelantoTipo: "porcentaje", url: "", base: 0, total: 0, fecha: "", pendiente: false, nuevo: true };
    setDocs((ds) => [...ds, nuevo]);
    setActivo(key); setLectura(null); marcar(key);
  };

  // Cambios guardados sin PDF nuevo: el documento que ve el cliente queda atrasado
  const conPendientes = (lista: Doc[], tocados: string[]) => lista.map((x) => {
    const calculo = calcular(x);
    const base = x.principal ? x.base : calculo.base;
    const total = x.principal ? x.total : calculo.total;
    return { ...x, base, total, nuevo: false, pendiente: x.pendiente || (tocados.includes(x.key) && !!x.url) };
  });
  const partidasDe = (lista: Doc[], actual: any) => {
    const principal = lista.find((x) => x.principal)!;
    const antiguos = otrosPresupuestos(actual.partidas).filter((p) => !Array.isArray(p.lineas));
    return [...sinClave(principal.lineas), filaAjustes(principal), ...antiguos, ...lista.filter((x) => !x.principal).map(filaOtro)];
  };

  const guardar = async (lista = docs, mensaje = "Presupuesto guardado") => {
    setOcupado("guardar");
    const listos = conPendientes(lista, cambiados);
    const ok = await guardarCampos(contexto, (actual) => ({ partidas: partidasDe(listos, actual) }));
    setOcupado("");
    if (!ok) { toast("No se pudo guardar. Revisa la conexión."); return false; }
    setDocs(listos); setCambiados([]); setAviso("Guardado"); toast(mensaje);
    return true;
  };

  const generar = async (lista = docs, key = d.key) => {
    const doc = lista.find((x) => x.key === key)!;
    const calculo = calcular(doc);
    if (!doc.lineas.some((l) => esImporte(l) && String(l.desc || "").trim())) { toast("Añade al menos una línea con descripción"); return; }
    setOcupado("pdf");
    try {
      const pdf = await crearPDF(doc, doc.cliente ?? (cl?.nombre || ""));
      window.open(URL.createObjectURL(pdf.blob), "_blank");
      const archivo = `domia_presupuesto_${doc.principal ? "" : "parcial_"}${t.id}_${Date.now()}.pdf`;
      const { data: subido } = await supabase.storage.from("fotos-demandas").upload(archivo, pdf.blob, { contentType: "application/pdf", upsert: false });
      if (!subido) { toast("No se pudo guardar el PDF"); return; }
      const url = supabase.storage.from("fotos-demandas").getPublicUrl(archivo).data.publicUrl;
      const tocados = cambiados.filter((k) => k !== key);
      const listos = conPendientes(lista, tocados).map((x) => x.key === key ? { ...x, url, base: calculo.base, total: calculo.total, fecha: hoy(), pendiente: false } : x);
      const adelantoFijado = doc.adelanto !== null && doc.adelanto !== "";
      const adelantoValor = adelantoFijado ? +doc.adelanto! : (calculo.base > 5000 ? 40 : 50);
      const adelantoTipo = adelantoFijado ? doc.adelantoTipo : "porcentaje";
      const ok = await guardarCampos(contexto, (actual) => {
        const cambios: any = { partidas: partidasDe(listos, actual) };
        if (!doc.principal) return { ...cambios, historial: conHistorial(actual, `Presupuesto «${doc.nombre.trim() || "Presupuesto"}» generado (${eur(calculo.total)} con IVA)`) };
        const anterior = trozo(actual.notas, "pdfdomia:");
        const notas = [...trozosNotas(actual.notas).filter((n) => !n.startsWith("pdfdomia:")), ...(anterior ? [`pdfhist:${anterior}`] : []), `pdfdomia:${url}`].join(" | ");
        return { ...cambios, notas, precio_cliente: calculo.base, iva: doc.iva, adelanto_valor: adelantoValor, adelanto_tipo: adelantoTipo, historial: conHistorial(actual, `PDF Domia generado: ${eur(calculo.base)}`) };
      });
      if (!ok) { toast("El PDF se ha creado, pero no se pudo guardar en la tarjeta"); return; }
      setDocs(listos.map((x) => x.key === key && x.principal ? { ...x, adelanto: String(adelantoValor), adelantoTipo } : x));
      setCambiados([]); setAviso("PDF generado y guardado"); toast("✅ PDF generado y guardado en la tarjeta");
    } finally { setOcupado(""); }
  };

  const hacerPrincipal = async () => {
    const actual = docs.find((x) => x.principal)!;
    if (!window.confirm(`«${d.nombre}» pasará a ser el presupuesto principal (${eur(c.total)} con IVA) y se generará su PDF. El principal actual se conserva como «Principal anterior».`)) return;
    const calculoActual = calcular(actual);
    const antiguo: Doc = { ...actual, key: clave(), principal: false, nombre: "Principal anterior", adelanto: null, adelantoTipo: "porcentaje", base: actual.url ? actual.base : calculoActual.base, total: actual.url ? redondear(actual.base * (1 + actual.iva / 100)) : calculoActual.total, fecha: hoy(), pendiente: false };
    const nuevo: Doc = { ...d, key: "principal", principal: true, nombre: "", adelanto: null, adelantoTipo: "porcentaje", url: actual.url, base: actual.base, total: 0 };
    const lista = [nuevo, antiguo, ...docs.filter((x) => !x.principal && x.key !== d.key)];
    setDocs(lista); setActivo("principal"); marcar("principal");
    await generar(lista, "principal");
  };

  const borrar = async () => {
    if (!window.confirm(`¿Borrar el presupuesto «${d.nombre}»?`)) return;
    const lista = docs.filter((x) => x.key !== d.key);
    const eraNuevo = !!d.nuevo;
    setDocs(lista); setActivo("principal");
    setCambiados((x) => x.filter((k) => k !== d.key));
    if (!eraNuevo) await guardar(lista, "Presupuesto borrado");
  };

  const marcarEnviado = async () => {
    setOcupado("enviado");
    const ok = await guardarCampos(contexto, (actual) => ({ estado: "Presupuesto enviado", fecha_ultimo_estado: new Date().toISOString(), historial: conHistorial(actual, `Presupuesto Domia enviado: ${eur(actual.precio_cliente)}`, "cliente") }));
    setOcupado("");
    if (!ok) { toast("No se pudo guardar"); return; }
    toast("✅ Marcado como enviado"); onClose();
  };

  const whatsapp = () => {
    const nombre = cl?.nombre?.split(" ")[0] || "";
    const texto = d.principal
      ? `Hola ${nombre} 😊\n\nTu presupuesto de *Domia Services* ya está listo.\n\n📄 Verlo y aceptarlo aquí:\n${enlaceAceptar}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`
      : `Hola ${nombre} 😊\n\nTe paso el presupuesto de *${d.nombre}* de *Domia Services*:\n\n📄 ${d.url}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`;
    window.open(`https://wa.me/${telefono.replace("+", "")}?text=${encodeURIComponent(texto)}`, "_blank");
  };

  const cerrar = () => { if (sucio && !window.confirm("Hay cambios sin guardar. ¿Salir y descartarlos?")) return; onClose(); };

  const publicado = !!d.url && !d.pendiente && !cambiados.includes(d.key);
  const estadoTexto = ocupado === "pdf" ? "Generando PDF…" : ocupado === "guardar" ? "Guardando…" : sucio ? "Cambios sin guardar" : aviso || (d.url ? (d.pendiente ? "El PDF no incluye los últimos cambios" : "PDF al día") : "Sin PDF todavía");
  const etiqueta = (x: Doc) => x.principal ? "Principal" : x.nombre.trim() || "Sin nombre";
  const pagoVisible = d.pago ?? pagoAutomatico(c.base, c.total);
  const condicionesVisibles = d.condiciones ?? condicionesAutomaticas(+d.validez || 30);
  const tramo = margenPorTramo(c.coste);
  // El PDF ya generado pudo llevar un margen puesto a mano que no quedó guardado
  const precioDistinto = d.principal && !!d.url && !cambiados.includes(d.key) && d.margen === null && d.base > 0 && Math.abs(d.base - c.base) > 1;
  const margenEnviado = precioDistinto ? margenDeducido(d.lineas, d.base) : null;
  const subtotal = (i: number) => {
    let s = 0;
    for (let k = i + 1; k < d.lineas.length && d.lineas[k].tipo !== "seccion"; k++) if (esImporte(d.lineas[k])) s += c.importe(d.lineas[k]);
    return redondear(s);
  };
  const siguiente = (e: any, i: number) => { if (e.key === "Enter") { e.preventDefault(); insertar(i + 1, "normal"); } };
  const num = "!px-1.5 text-right";

  return createPortal(
    <div className="fixed inset-0 z-[60] bg-[#F0F2F5] overflow-y-auto" role="dialog" aria-modal="true" aria-label="Presupuesto" style={{ fontFamily: "'Inter',system-ui,sans-serif" }}>
      <header className="sm:sticky sm:top-0 z-10 bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2 space-y-2">
          <div className="flex items-center gap-2">
            <button type="button" className={boton} onClick={cerrar} aria-label="Volver">←</button>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-medium text-gray-900 truncate">{cl?.nombre || "Sin cliente"}</div>
              <div className={`text-[11.5px] truncate ${sucio || d.pendiente ? "text-amber-600" : "text-gray-400"}`}>{estadoTexto}</div>
            </div>
            <button type="button" className={boton} disabled={!!ocupado || !sucio} onClick={() => guardar()}>Guardar</button>
            <button type="button" className={botonPrincipal} disabled={!!ocupado} onClick={() => generar()}>Generar PDF</button>
          </div>
          <div className="flex gap-1.5 overflow-x-auto">
            <select className={`${campo} !py-1 !text-[13px] max-w-[190px]`} aria-label="Presupuesto" value={d.key} onChange={(e) => { const v = e.target.value; if (v === "__copia") nuevoDocumento(true); else if (v === "__blanco") nuevoDocumento(false); else { setActivo(v); setAviso(""); setLectura(null); } }}>
              {docs.map((x) => <option key={x.key} value={x.key}>{etiqueta(x)}</option>)}
              <option value="__copia">+ Copia de este</option>
              <option value="__blanco">+ En blanco</option>
            </select>
            {publicado && <a className={`${boton} min-w-max`} href={d.url} target="_blank">Abrir PDF</a>}
            {publicado && telefono && <button type="button" className={`${boton} min-w-max`} onClick={whatsapp}>WhatsApp</button>}
            {publicado && d.principal && ESTADOS_PREVIOS_AL_ENVIO.includes(t.estado) && <button type="button" className={`${boton} min-w-max`} disabled={!!ocupado} onClick={marcarEnviado}>Marcar como enviado</button>}
          </div>
          <div className="flex items-end gap-x-4 gap-y-1 flex-wrap bg-gray-50 rounded-xl px-3 py-2 text-[11px] text-gray-500">
            <div>Colaborador<div className="text-[15px] font-medium text-gray-900 tabular-nums">{eur(c.coste)}</div></div>
            <label>{d.margen === null ? "Margen (tramo)" : "Margen (a mano)"}
              <span className="flex items-center gap-1"><input type="number" inputMode="decimal" className={`${campo} ${num} !py-0.5 w-14`} value={d.margen ?? ""} placeholder={String(tramo)} onChange={(e) => cambiar({ margen: e.target.value === "" ? null : +e.target.value })} aria-label="Margen general" />%</span>
            </label>
            <div>Base cliente<div className="text-[15px] font-medium text-gray-900 tabular-nums">{eur(c.base)}</div></div>
            <label>IVA<select className={`${campo} block !py-0.5`} value={d.iva} onChange={(e) => cambiar({ iva: +e.target.value })}>{[21, 10, 0].map((v) => <option key={v} value={v}>{v} %</option>)}</select></label>
            <div className="ml-auto text-right">Total con IVA<div className="text-[21px] leading-tight font-medium text-[#1E3A5F] tabular-nums">{eur(c.total)}</div></div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-3 sm:px-4 py-3 space-y-3">
        <div className="text-[11.5px] text-gray-400">Tramos según el coste: {[[30, "30 % hasta 5.000 €"], [25, "25 % desde 5.000 €"], [20, "20 % desde 15.000 €"]].map(([v, texto], i) => <span key={v}>{i ? " · " : ""}<span className={d.margen === null && tramo === v ? "text-[#1E3A5F] font-medium" : ""}>{texto}</span></span>)}</div>
        {precioDistinto && <div className="text-[12.5px] text-amber-700 bg-amber-50 rounded-lg px-3 py-2">El PDF actual tiene una base de {eur(d.base)} y con el margen por tramo sale {eur(c.base)}.
          {margenEnviado !== null && <button type="button" className="underline ml-1" onClick={() => cambiar({ margen: margenEnviado })}>Usar el margen {margenEnviado} %</button>}
        </div>}

        <section className="bg-white border border-gray-200 rounded-xl p-3 space-y-3">
          <div className="flex gap-1.5 flex-wrap items-center">
            {adjunto && <button type="button" className={botonPrincipal} disabled={!!ocupado} onClick={() => leer(adjunto)}>Leer presupuesto del colaborador</button>}
            <label className={`${adjunto ? boton : botonPrincipal} cursor-pointer ${ocupado ? "opacity-40 pointer-events-none" : ""}`}>{adjunto ? "Leer otro archivo" : "Subir presupuesto y leerlo"}
              <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { subirYLeer(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <button type="button" className={boton} onClick={() => setPegando(pegando === null ? "" : null)}>Pegar lista</button>
            {adjunto && <a href={adjunto} target="_blank" className="text-[12.5px] text-[#1E3A5F] underline sm:ml-auto">Ver adjunto{co ? ` de ${co.nombre}` : ""}</a>}
          </div>
          {ocupado === "leyendo" && <div className="text-[12.5px] text-gray-500" role="status">{progreso}</div>}
          {errorLectura && <div className="text-[12.5px] text-red-600" role="alert">{errorLectura}</div>}
          {pegando !== null && <div className="space-y-1.5">
            <Area value={pegando} onChange={(e: any) => setPegando(e.target.value)} aria-label="Lista del colaborador" placeholder={"Fontanería\nCambio de tuberías 950\n2 x Grifo monomando 85"} />
            <button type="button" className={boton} disabled={!pegando.trim()} onClick={() => { anadirVarias(lineasDePegado(pegando)); setPegando(null); }}>Añadir estas líneas</button>
          </div>}
          {lectura && <div className="border border-[#1E3A5F]/30 rounded-lg p-3 space-y-2">
            <div className="text-[13px] font-medium text-gray-900">Leído del documento. Revísalo antes de añadir.</div>
            {lectura.metodo === "ocr" && <div className="text-[12px] text-amber-700">Es una foto o un escaneo: comprueba bien los números.</div>}
            {leidas.map((l: any, i: number) => <div key={i} className={`flex gap-2 text-[12.5px] border-b border-gray-100 pb-1 ${l.tipo === "seccion" ? "text-[#1E3A5F] font-medium" : l.tipo === "nota" ? "italic text-gray-500" : "text-gray-700"}`}>
              <span className="flex-1 min-w-0 break-words">{l.tipo === "nota" ? "Nota: " : ""}{l.desc}</span>
              {esImporte(l) && <span className="whitespace-nowrap tabular-nums">{cantidadDe(l)} × {eur(l.precio)}</span>}
            </div>)}
            <div className={`text-[12.5px] ${descuadre ? "text-amber-700" : "text-gray-500"}`}>
              Suma de las líneas: {eur(sumaLeida)}{totalLeido === null ? "" : descuadre ? ` · el documento dice ${eur(totalLeido)}, revisa` : " · coincide con el total del documento"}
            </div>
            {(lectura.avisos || []).map((a: string) => <div key={a} className="text-[12px] text-amber-700">{a}</div>)}
            {lectura.incluye_iva && <label className="flex gap-2 items-center text-[12.5px] text-gray-700"><input type="checkbox" checked={quitarIva} onChange={(e) => setQuitarIva(e.target.checked)} />Los precios del documento llevan IVA: quitar el 21 %</label>}
            <div className="flex gap-1.5 flex-wrap">
              <button type="button" className={botonPrincipal} onClick={() => usarLectura(false)}>Añadir al presupuesto</button>
              <button type="button" className={boton} onClick={() => usarLectura(true)}>Sustituir las líneas actuales</button>
              <button type="button" className={boton} onClick={() => setLectura(null)}>Descartar</button>
            </div>
          </div>}
        </section>

        <section className="bg-white border border-gray-200 rounded-xl px-2.5 sm:px-3 py-2">
          <div className="hidden sm:flex gap-1.5 text-[11px] text-gray-400 py-1">
            <span className="flex-1">Descripción</span><span className="w-12 text-right">Cant.</span><span className="w-24 text-right">Colab. €</span><span className="w-14 text-right">%</span><span className="w-24 text-right">Cliente</span><span className="w-[62px]" />
          </div>
          {d.lineas.map((l, i) => <div key={l._k} data-linea={l._k} className="flex flex-wrap items-start gap-1.5 py-1.5 border-b border-gray-100">
            <div className="basis-full sm:basis-0 sm:flex-1 min-w-0">
              <Area value={l.desc || ""} onChange={(e: any) => cambiarLinea(l._k, { desc: e.target.value })} aria-label="Descripción" placeholder={l.tipo === "seccion" ? "Título de la sección" : l.tipo === "nota" ? "Nota u observación" : "Descripción del trabajo"} className={l.tipo === "seccion" ? "!bg-[#E7EDF5] !text-[#1E3A5F] font-medium" : l.tipo === "nota" ? "italic !text-gray-500" : ""} />
            </div>
            {esImporte(l) && <>
              <input type="number" inputMode="decimal" className={`${campo} ${num} w-11 sm:w-12`} value={l.cantidad ?? ""} onChange={(e) => cambiarLinea(l._k, { cantidad: e.target.value })} onKeyDown={(e) => siguiente(e, i)} placeholder="1" aria-label="Cantidad" />
              <input type="number" inputMode="decimal" className={`${campo} ${num} w-[72px] sm:w-24`} value={l.precio || ""} onChange={(e) => cambiarLinea(l._k, { precio: e.target.value })} onKeyDown={(e) => siguiente(e, i)} placeholder="Colab. €" aria-label="Precio del colaborador" />
              <input type="number" inputMode="decimal" className={`${campo} ${num} w-12 sm:w-14`} value={l.margenLinea ?? ""} onChange={(e) => cambiarLinea(l._k, { margenLinea: e.target.value === "" ? null : +e.target.value })} onKeyDown={(e) => siguiente(e, i)} placeholder={String(c.margen)} aria-label="Margen de la línea" />
            </>}
            <span className={`ml-auto sm:ml-0 sm:w-24 text-right text-sm leading-[34px] tabular-nums whitespace-nowrap ${l.tipo === "seccion" ? "text-[#1E3A5F]" : "text-gray-900 font-medium"}`}>{esImporte(l) ? eur(c.importe(l)) : l.tipo === "seccion" ? eur(subtotal(i)) : ""}</span>
            <button type="button" className={`${boton} !px-0 w-7 h-[34px]`} onClick={() => setMenu(menu === l._k ? "" : l._k)} aria-label="Insertar o mover" aria-expanded={menu === l._k}>⊕</button>
            <button type="button" className={`${boton} !px-0 w-7 h-[34px]`} onClick={() => cambiar({ lineas: d.lineas.filter((x) => x._k !== l._k) })} aria-label="Borrar línea">×</button>
            {menu === l._k && <div className="basis-full flex gap-1.5 flex-wrap justify-end">
              <button type="button" className={boton} onClick={() => insertar(i + 1, "normal")}>Línea debajo</button>
              <button type="button" className={boton} onClick={() => insertar(i + 1, "seccion")}>Sección debajo</button>
              <button type="button" className={boton} onClick={() => insertar(i + 1, "nota")}>Nota debajo</button>
              <button type="button" className={boton} disabled={i === 0} onClick={() => mover(i, -1)}>↑ Subir</button>
              <button type="button" className={boton} disabled={i === d.lineas.length - 1} onClick={() => mover(i, 1)}>↓ Bajar</button>
            </div>}
          </div>)}
          <div className="flex gap-1.5 flex-wrap items-center pt-2 pb-1">
            <button type="button" className={boton} onClick={() => insertar(d.lineas.length, "normal")}>+ Línea</button>
            <button type="button" className={boton} onClick={() => insertar(d.lineas.length, "seccion")}>+ Sección</button>
            <button type="button" className={boton} onClick={() => insertar(d.lineas.length, "nota")}>+ Nota</button>
            <span className="ml-auto text-[12px] text-gray-400">Beneficio {eur(redondear(c.base - c.coste))}</span>
          </div>
        </section>

        <details className="bg-white border border-gray-200 rounded-xl p-3">
          <summary className="text-[13px] text-gray-600 cursor-pointer">Condiciones y datos del PDF</summary>
          <div className="space-y-3 pt-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-[11.5px] text-gray-500">{d.principal ? "Título en el PDF (opcional)" : "Nombre del presupuesto"}
                <input type="text" className={`${campo} w-full mt-0.5`} value={d.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} placeholder={d.principal ? "Ej: Reforma de baño" : "Ej: Ventanas"} />
              </label>
              <label className="text-[11.5px] text-gray-500">A nombre de
                <input type="text" className={`${campo} w-full mt-0.5`} value={d.cliente ?? (cl?.nombre || "")} onChange={(e) => cambiar({ cliente: e.target.value === (cl?.nombre || "") ? null : e.target.value })} />
              </label>
              <label className="text-[11.5px] text-gray-500">Validez (días)<input type="number" className={`${campo} block w-24 mt-0.5`} value={d.validez} onChange={(e) => cambiar({ validez: e.target.value })} placeholder="30" /></label>
              {d.principal && <label className="text-[11.5px] text-gray-500">Adelanto
                <span className="flex gap-1 mt-0.5">
                  <input type="number" className={`${campo} w-20`} value={d.adelanto ?? ""} onChange={(e) => cambiar({ adelanto: e.target.value === "" ? null : e.target.value })} placeholder={String(c.base > 5000 ? 40 : 50)} />
                  <select className={`${campo} w-16`} value={d.adelantoTipo} onChange={(e) => cambiar({ adelantoTipo: e.target.value, adelanto: d.adelanto ?? String(c.base > 5000 ? 40 : 50) })} aria-label="Tipo de adelanto"><option value="porcentaje">%</option><option value="fijo">€</option></select>
                </span>
              </label>}
            </div>
            <div className="text-[11.5px] text-gray-500">
              <div className="flex justify-between gap-2"><span>Forma de pago (una por línea)</span>{d.pago !== null && <button type="button" className="underline" onClick={() => cambiar({ pago: null })}>Volver al texto automático</button>}</div>
              <Area value={pagoVisible} onChange={(e: any) => cambiar({ pago: e.target.value })} aria-label="Forma de pago" />
            </div>
            <div className="text-[11.5px] text-gray-500">
              <div className="flex justify-between gap-2"><span>Condiciones</span>{d.condiciones !== null && <button type="button" className="underline" onClick={() => cambiar({ condiciones: null })}>Volver al texto automático</button>}</div>
              <Area value={condicionesVisibles} onChange={(e: any) => cambiar({ condiciones: e.target.value })} aria-label="Condiciones" />
            </div>
          </div>
        </details>

        {!d.principal && <div className="flex gap-2 flex-wrap">
          <button type="button" className={boton} disabled={!!ocupado} onClick={hacerPrincipal}>Hacer principal</button>
          <button type="button" className={`${boton} text-red-500`} disabled={!!ocupado} onClick={borrar}>Borrar este presupuesto</button>
        </div>}
      </main>
    </div>,
    document.body,
  );
}

// ── Lista en la ficha del trabajo ─────────────────────────────────────────────
export function ListaPresupuestos({ t, cl, setData, toast, supabase, registrarHistorial, abrir }: any) {
  const otros = otrosPresupuestos(t.partidas);
  const hayLineas = lineasPresupuesto(t.partidas).some((l) => esImporte(l) && +l.precio > 0);
  if (!otros.length && !hayLineas) return null;
  const telefono = (cl?.telefono || "").replace(/\s/g, "");
  const enviar = (x: any) => window.open(`https://wa.me/${telefono.replace("+", "")}?text=${encodeURIComponent(`Hola ${cl?.nombre?.split(" ")[0] || ""} 😊\n\nTe paso el presupuesto de *${x.nombre}* de *Domia Services*:\n\n📄 ${x.url}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`)}`, "_blank");
  const quitar = async (x: any) => {
    if (!window.confirm(`¿Quitar el presupuesto «${x.nombre}»?`)) return;
    const mismo = (p: any) => p.tipo === "parcial" && (x.id ? p.id === x.id : p.url === x.url);
    const ok = await guardarCampos({ supabase, registrarHistorial, setData, t }, (actual) => ({ partidas: filas(actual.partidas).filter((p) => !mismo(p)), historial: conHistorial(actual, `Presupuesto «${x.nombre}» quitado`) }));
    toast(ok ? "Presupuesto quitado" : "No se pudo quitar");
  };
  return <section className="ui-card ui-pp-sec" aria-label="Otros presupuestos">
    <div className="ui-pp-sh">
      <div className="t"><b>Otros presupuestos</b><small>A medida o alternativos. No cambian el principal.</small></div>
      <button type="button" className="ui-sbtn" onClick={() => abrir("nuevo")}>Nuevo</button>
    </div>
    {otros.slice().reverse().map((x) => <div key={x.id || x.url} className="ui-pp-row">
      <a href={x.url || undefined} target="_blank" title={x.url ? "Abrir el PDF" : undefined} style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 150, textDecoration: "none", color: "inherit" }}>
        <span className="ui-pp-fico">{x.url ? "PDF" : "—"}</span>
        <span className="x"><b>{x.nombre}</b><small>{eur(x.total)} con IVA · {x.url ? (x.pendiente ? "PDF sin actualizar" : fechaCorta(x.fecha)) : "Sin PDF"}</small></span>
      </a>
      {Array.isArray(x.lineas) && <button type="button" className="ui-sbtn" onClick={() => abrir(x.id)}>Editar</button>}
      {x.url && !x.pendiente && telefono && <button type="button" className="ui-sbtn wa" onClick={() => enviar(x)}>WhatsApp</button>}
      <button type="button" className="ui-sbtn" onClick={() => quitar(x)}>Quitar</button>
    </div>)}
  </section>;
}
