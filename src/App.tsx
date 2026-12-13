import React, { useState, useEffect } from "react";
import { createClient } from '@supabase/supabase-js';
import { jsPDF } from 'jspdf';
import AltaColaborador from "./alta-colaborador";
import PanelInicio from "./panel-inicio";
import {UiStyles,PageHeader,Boton,Tabs,KpiRow,Tarjeta,Controles,SeccionEtiqueta,Buscador,Selector,Segmentado,Avatar,EstadoActivo,UiIcon,useEstrecho} from "./ui";
const supabase = createClient('https://opijkazhbktiikdzbanb.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9waWprYXpoYmt0aWlrZHpiYW5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNDcyNjIsImV4cCI6MjA5NzcyMzI2Mn0.HmTXEO848sPMhi2NxNxvshLxntk1EDI6D4NCMAdUINI');

const TIPOS = ["Fontanería","Electricidad","Albañilería","Carpintería","Pintura","Cerrajería","Climatización","Mantenimiento","Jardinería","Limpieza","Otros"];
const PRIORIDADES = ["Alta","Media","Baja"];
const DIAS = ["L","M","X","J","V","S","D"];
const FLUJO = ["Solicitud","Presupuestando","Colaborador disponible","Visita propuesta","Cliente confirmó","Presupuesto recibido","Presupuesto enviado","Aceptado","En curso","Completado","Cancelado"];
const ORIGENES = [
  {id:"web",label:"Web",icon:"🌐",color:"bg-blue-50 text-blue-700 border-blue-200"},
  {id:"instagram",label:"Instagram",icon:"📸",color:"bg-pink-50 text-pink-700 border-pink-200"},
  {id:"facebook",label:"Facebook",icon:"👤",color:"bg-indigo-50 text-indigo-700 border-indigo-200"},
  {id:"google",label:"Google Ads",icon:"🔍",color:"bg-yellow-50 text-yellow-700 border-yellow-200"},
  {id:"whatsapp",label:"WhatsApp",icon:"💬",color:"bg-green-50 text-green-700 border-green-200"},
  {id:"telefono",label:"Llamada",icon:"📞",color:"bg-gray-50 text-gray-700 border-gray-200"},
  {id:"referido",label:"Referido",icon:"🤝",color:"bg-purple-50 text-purple-700 border-purple-200"},
  {id:"otros",label:"Otros",icon:"📌",color:"bg-orange-50 text-orange-700 border-orange-200"},
];
const ICONO_TIPO = {
  "Fontanería":"🔧","Electricidad":"⚡","Albañilería":"🧱","Carpintería":"🪚",
  "Pintura":"🎨","Cerrajería":"🔑","Climatización":"❄️","Mantenimiento":"🛠️",
  "Jardinería":"🌿","Limpieza":"🧽","Otros":"📋"
};
const ESTADO_CFG = {
  "Solicitud":{bg:"bg-slate-100",text:"text-slate-600",dot:"bg-slate-400"},
  "Presupuestando":{bg:"bg-amber-100",text:"text-amber-700",dot:"bg-amber-400"},
  "Colaborador disponible":{bg:"bg-teal-100",text:"text-teal-700",dot:"bg-teal-500"},
  "Visita propuesta":{bg:"bg-cyan-100",text:"text-cyan-700",dot:"bg-cyan-500"},
  "Cliente confirmó":{bg:"bg-green-100",text:"text-green-700",dot:"bg-green-500"},
  "Presupuesto recibido":{bg:"bg-purple-100",text:"text-purple-700",dot:"bg-purple-500"},
  "Presupuesto enviado":{bg:"bg-blue-100",text:"text-blue-700",dot:"bg-blue-500"},
  "Aceptado":{bg:"bg-violet-100",text:"text-violet-700",dot:"bg-violet-500"},
  "En curso":{bg:"bg-orange-100",text:"text-orange-700",dot:"bg-orange-500"},
  "Completado":{bg:"bg-emerald-100",text:"text-emerald-700",dot:"bg-emerald-500"},
  "Cancelado":{bg:"bg-red-100",text:"text-red-400",dot:"bg-red-300"},
};
const PRIO_CFG = {
  "Alta":{icon:"🔴",text:"text-red-600"},
  "Media":{icon:"🟡",text:"text-amber-500"},
  "Baja":{icon:"⚪",text:"text-gray-400"},
};

const fmt = d=>d?new Date(d+"T00:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit"}):"—";
const eur = n=>{const num=Number(n||0);const partes=num.toFixed(2).split(".");partes[0]=partes[0].replace(/\B(?=(\d{3})+(?!\d))/g,".");const dec=partes[1]==="00"?"":","+partes[1];return partes[0]+dec+"€";};
const hoy = ()=>new Date().toISOString().slice(0,10);
const now = ()=>new Date().toLocaleString("es-ES",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});
const orCfg = id=>ORIGENES.find(o=>o.id===id)||ORIGENES[ORIGENES.length-1];
const calc = (c,m)=>c?Math.round(c*(1+m/100)):null;
const getClienteId = t => t.clienteId || t.cliente_id;
const getColabId = t => t.colaboradorId || t.colaborador_id;
const getPresupColab = t => t.presupuestoColaborador || t.presupuesto_colaborador;
const getPrecioCliente = t => t.precioCliente || t.precio_cliente;
const getNotas = t => t.notas || '';
const getHistorial = t => {
  if (!t.historial) return [];
  if (typeof t.historial === 'string') { try { return JSON.parse(t.historial); } catch { return []; } }
  return t.historial;
};

const sugerirColab = (tipo,colabs,trabajos)=>{
  const aptos=colabs.filter(c=>c.activo&&c.especialidades?.includes(tipo));
  if(!aptos.length)return null;
  return aptos.sort((a,b)=>
    trabajos.filter(t=>getColabId(t)===a.id&&["Aceptado","En curso"].includes(t.estado)).length-
    trabajos.filter(t=>getColabId(t)===b.id&&["Aceptado","En curso"].includes(t.estado)).length
  )[0];
};

const BASE_URL = 'https://domia-crm-two.vercel.app';
// Fondo de la zona de contenido del CRM (la barra superior y el menú lateral son blancos).
const FONDO_CRM = '#1E3A5F';

// Enlaces públicos: usan un código aleatorio por trabajo (token) y, si aún no existe, el id numérico antiguo.
type RolPortal='cliente'|'colaborador';
const refTrabajo=(t:any,rol:RolPortal)=>String((rol==='cliente'?t?.token:t?.token_colab)||t?.id);
const esRefToken=(ref:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
// Las funciones seguras de Supabase pueden no estar instaladas todavía: en ese caso se mantiene el acceso directo anterior.
const faltaRpc=(error:any)=>!!error&&(error.code==='PGRST202'||error.status===404||/Could not find the function/i.test(error.message||''));
const portalGet=async(ref:string,rol:RolPortal):Promise<{trabajo:any,cliente:any,colaborador:any,incidencias:any[]}|null>=>{
  const{data,error}=await supabase.rpc('portal_get',{p_ref:ref,p_rol:rol});
  if(!error)return data?.trabajo?{trabajo:data.trabajo,cliente:data.cliente||null,colaborador:data.colaborador||null,incidencias:data.incidencias||[]}:null;
  if(!faltaRpc(error)||esRefToken(ref))return null;
  const{data:t}=await supabase.from('trabajos').select('*').eq('id',ref).single();
  if(!t)return null;
  const{data:c}=await supabase.from('clientes').select('*').eq('id',t.cliente_id).single();
  let colaborador=null;
  if(rol==='colaborador'&&t.colaborador_id){const{data:co}=await supabase.from('colaboradores').select('*').eq('id',t.colaborador_id).single();colaborador=co;}
  let incidencias:any[]=[];
  if(rol==='colaborador'){const{data:incs}=await supabase.from('incidencias').select('*').eq('trabajo_id',ref).order('id',{ascending:false});incidencias=incs||[];}
  return{trabajo:t,cliente:c||null,colaborador,incidencias};
};
const portalUpdate=async(ref:string,rol:RolPortal,patch:any):Promise<boolean>=>{
  const{data,error}=await supabase.rpc('portal_update',{p_ref:ref,p_rol:rol,p_patch:patch});
  if(!error)return data===true;
  if(!faltaRpc(error)||esRefToken(ref))return false;
  const{error:e2}=await supabase.from('trabajos').update(patch).eq('id',ref);
  return !e2;
};
const portalUpdateIncidencia=async(ref:string,incId:number,patch:any):Promise<boolean>=>{
  const{data,error}=await supabase.rpc('portal_update_incidencia',{p_ref:ref,p_inc_id:incId,p_patch:patch});
  if(!error)return data===true;
  if(!faltaRpc(error)||esRefToken(ref))return false;
  const{error:e2}=await supabase.from('incidencias').update(patch).eq('id',incId);
  return !e2;
};
const nombreArchivoSeguro=(archivo:File,prefijo:string)=>{
  const ext=(archivo.name.split('.').pop()||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,5)||'bin';
  return `${prefijo}_${crypto.randomUUID()}.${ext}`;
};

const buildWA=(colab,trabajo,cliente)=>{
  const enlace=`${BASE_URL}/trabajo/${refTrabajo(trabajo,'colaborador')}`;
  const instr=trabajo.instrucciones_colaborador?`\n\n📋 *Instrucciones:* ${trabajo.instrucciones_colaborador}`:"";
  const msg=`Hola ${colab.nombre.split(" ")[0]} 👋\n\nTenemos un trabajo de *${trabajo.tipo}* en ${cliente.direccion}.\n\n📝 ${trabajo.descripcion}${instr}\n\n¿Puedes encargarte? Indícanos tu disponibilidad aquí:\n👉 ${enlace}\n\nGracias 🙏`;
  return `https://wa.me/${colab.whatsapp?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const buildWAVisitaCliente=(cliente,trabajo,colab)=>{
  const nombre=cliente.nombre.split(" ")[0];
  const enlace=`${BASE_URL}/cliente/${refTrabajo(trabajo,'cliente')}`;
  const msg=`Hola ${nombre} 😊\n\nSoy Samuel de *Domia Services*.\n\nTe escribo porque hemos organizado una visita de nuestro técnico para revisar el trabajo de *${trabajo.tipo}*.\n\n📅 *${fmt(trabajo.fecha)} a las ${trabajo.hora}*\n\n👇 Confirma aquí si te viene bien (solo un clic):\n${enlace}\n\nSi necesitas cambiar la fecha, también puedes indicarlo ahí. Cualquier duda estamos en el 685 917 059 🙏\n\n— Samuel · Domia Services`;
  return `https://wa.me/${cliente.telefono?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const buildWAIncidenciaCliente=(cliente,trabajo,incidencia,fechaFmt,hora)=>{
  const nombre=cliente.nombre.split(" ")[0];
  const msg=`Hola ${nombre} 😊\n\nSoy de *Domia Services*. Sobre la incidencia que nos comentaste del trabajo de *${trabajo.tipo}*:\n\n✅ Ya lo tenemos organizado. Nuestro técnico pasará a resolverlo:\n\n📅 *${fechaFmt} a las ${hora}*\n\nCualquier cosa estamos en el 685 917 059. ¡Gracias por tu paciencia!\n\n— Domia Services`;
  return `https://wa.me/${cliente.telefono?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const buildWAIncidencia=(colab,trabajo,cliente,incidencia)=>{
  const enlace=`${BASE_URL}/trabajo/${refTrabajo(trabajo,'colaborador')}`;
  const msg=`Hola ${colab.nombre.split(" ")[0]} 👋\n\n⚠️ Hay una incidencia en un trabajo que hiciste:\n\n📍 ${cliente?.direccion||""}\n🔧 ${trabajo.tipo} · ${cliente?.nombre||""}\n\n📋 *${incidencia.tipo}:* ${incidencia.descripcion||"(sin detalles)"}\n\n¿Puedes pasarte a revisarlo? Los datos del trabajo aquí:\n👉 ${enlace}\n\nGracias 🙏`;
  return `https://wa.me/${colab.whatsapp?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const buildWACambioFecha=(colab,trabajo,cliente)=>{
  const enlace=`${BASE_URL}/trabajo/${refTrabajo(trabajo,'colaborador')}`;
  const msg=`Hola ${colab.nombre.split(" ")[0]} 👋\n\nEl cliente del trabajo de *${trabajo.tipo}* pide cambiar la fecha de la visita:\n\n📅 *Nueva fecha: ${fmt(trabajo.fecha)} a las ${trabajo.hora}*\n📍 ${cliente?.direccion||""}\n\n¿Te viene bien? Confírmalo aquí:\n👉 ${enlace}\n\nGracias 🙏`;
  return `https://wa.me/${colab.whatsapp?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const buildWAConfirmacionColab=(colab,trabajo,cliente)=>{
  const msg=`Hola ${colab.nombre.split(" ")[0]} 👋\n\n✅ El cliente ha confirmado la visita.\n\n📍 ${cliente.direccion}\n📅 *${fmt(trabajo.fecha)} a las ${trabajo.hora}*\n👤 ${cliente.nombre} · ${cliente.telefono}\n\nTras la visita, sube el presupuesto aquí:\n${BASE_URL}/trabajo/${refTrabajo(trabajo,'colaborador')}\n\nGracias 🙏`;
  return `https://wa.me/${colab.whatsapp?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};

const buildWAVerificarTrabajo=(cliente,trabajo)=>{
  const nombre=cliente.nombre.split(" ")[0];
  const enlace=`${BASE_URL}/verificar/${refTrabajo(trabajo,'cliente')}`;
  const msg=`Hola ${nombre} 😊\n\nSoy de *Domia Services*. Nuestro técnico nos indica que ha terminado el trabajo de *${trabajo.tipo}*.\n\n¿Puedes confirmarnos que todo está correcto?\n👉 ${enlace}\n\nGracias 🙏\n\n— Domia Services`;
  return `https://wa.me/${cliente.telefono?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const buildWACobroFinal=(cliente,trabajo)=>{
  const nombre=cliente.nombre.split(" ")[0];
  const total=trabajo.precio_cliente||trabajo.precioCliente||0;
  const iva=trabajo.iva||21;
  const totalConIva=Math.round(total*(1+iva/100));
  const adelanto=trabajo.adelanto_tipo==='fijo'?trabajo.adelanto_valor:Math.round(totalConIva*(trabajo.adelanto_valor||30)/100);
  const resto=totalConIva-adelanto;
  const msg=`Hola ${nombre} 😊\n\n¡Trabajo terminado! Queda pendiente el cobro final:\n\n💶 *${resto}€*\n🏦 ES43 2100 5129 4102 0005 0515\n\nConcepto: ${trabajo.tipo} #${trabajo.id}\n\nGracias por confiar en Domia Services 🙏`;
  return `https://wa.me/${cliente.telefono?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const buildWARechazoVerificacion=(colab,trabajo,cliente,motivo)=>{
  const enlace=`${BASE_URL}/trabajo/${refTrabajo(trabajo,'colaborador')}`;
  const msg=`Hola ${colab.nombre.split(" ")[0]} 👋\n\nEl cliente revisó el trabajo de *${trabajo.tipo}* y indica que falta algo:\n\n📝 "${motivo}"\n\n¿Puedes pasarte a solucionarlo? Cuando esté, vuelve a marcarlo como terminado aquí:\n👉 ${enlace}\n\nGracias 🙏`;
  return `https://wa.me/${colab.whatsapp?.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`;
};
const dbSaveCliente = async(cliente) => { const {data} = await supabase.from('clientes').upsert(cliente).select(); return data?.[0]; };
const HISTORIAL_CAMPOS_IGNORADOS = ['historial','fecha_ultimo_estado'];
const valorParaHistorial = v => v==null?null:typeof v==='object'?JSON.stringify(v):String(v);
const registrarHistorial = async (entries) => {
  const {data:{user}} = await supabase.auth.getUser();
  const usuario_email = user?.email||null;
  await supabase.from('historial_trabajos').insert(entries.map(e=>({usuario_email,...e})));
};
const dbSaveTrabajo = async(trabajo) => {
  const row = {
    cliente_id: trabajo.clienteId||trabajo.cliente_id,
    colaborador_id: trabajo.colaboradorId||trabajo.colaborador_id||null,
    tipo: trabajo.tipo, descripcion: trabajo.descripcion, origen: trabajo.origen,
    prioridad: trabajo.prioridad, estado: trabajo.estado, fecha: trabajo.fecha, hora: trabajo.hora,
    presupuesto_colaborador: trabajo.presupuestoColaborador||trabajo.presupuesto_colaborador||null,
    margen: trabajo.margen||30,
    precio_cliente: trabajo.precioCliente||trabajo.precio_cliente||null,
   notas: trabajo.notas||'',
    historial: JSON.stringify(trabajo.historial||[]),
   partidas: trabajo.partidas||null,
    iva: trabajo.iva||21,
    adelanto_tipo: trabajo.adelanto_tipo||'porcentaje',
    adelanto_valor: trabajo.adelanto_valor||30,
       atendido: trabajo.atendido||false,
    ultima_novedad: trabajo.ultima_novedad||null,
        instrucciones_colaborador: trabajo.instrucciones_colaborador||'',
    notas_internas: trabajo.notas_internas||'',
       archivado: trabajo.archivado||false,
    trabajo_terminado: trabajo.trabajo_terminado||false,
    cliente_verificado: trabajo.cliente_verificado||false,
    verificacion_rechazo: trabajo.verificacion_rechazo||null,
  };
  if (trabajo.id) {
    const {data:actual}=await supabase.from('trabajos').select('*').eq('id',trabajo.id).single();
    if(actual&&actual.estado!==trabajo.estado){row.fecha_ultimo_estado=new Date().toISOString();}
    const {data} = await supabase.from('trabajos').update(row).eq('id',trabajo.id).select();
    if(actual){
      const resumen=`${row.tipo||actual.tipo||''} · #${trabajo.id}`;
      const cambios=Object.keys(row).filter(k=>!HISTORIAL_CAMPOS_IGNORADOS.includes(k)&&valorParaHistorial(actual[k])!==valorParaHistorial(row[k]));
      if(cambios.length){
        await registrarHistorial(cambios.map(campo=>({trabajo_id:trabajo.id,accion:'editado',campo,valor_anterior:valorParaHistorial(actual[campo]),valor_nuevo:valorParaHistorial(row[campo]),resumen})));
      }
    }
    return data?.[0];
  }
  else {
    row.fecha_ultimo_estado=new Date().toISOString();
    const {data} = await supabase.from('trabajos').insert(row).select();
    const saved=data?.[0];
    if(saved){await registrarHistorial([{trabajo_id:saved.id,accion:'creado',resumen:`${row.tipo||''} · #${saved.id}`}]);}
    return saved;
  }
};
const dbDeleteTrabajo = async(id) => {
  const {data:actual}=await supabase.from('trabajos').select('*').eq('id',id).single();
  if(actual){await registrarHistorial([{trabajo_id:id,accion:'eliminado',resumen:`${actual.tipo||''} · #${id}`}]);}
  return await supabase.from('trabajos').delete().eq('id',id);
};
const dbSaveColab = async(colab) => {
const row = { nombre:colab.nombre, especialidades:colab.especialidades, telefono:colab.telefono, whatsapp:colab.whatsapp, email:colab.email, activo:colab.activo, zona:colab.zona, disponibilidad:colab.disponibilidad, valoracion:colab.valoracion||5, trabajos_completados:colab.trabajosCompletados||colab.trabajos_completados||0 };  if (colab.id) { const {data} = await supabase.from('colaboradores').update(row).eq('id',colab.id).select(); return data?.[0]; }
  else { const {data} = await supabase.from('colaboradores').insert(row).select(); return data?.[0]; }
};

const S="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] transition";
function Fld({label,children}){return<div className="mb-3"><label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{label}</label>{children}</div>;}
function Badge({text}){const c=ESTADO_CFG[text]||{bg:"bg-gray-100",text:"text-gray-500",dot:"bg-gray-300"};return<span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${c.bg} ${c.text}`}><span className={`w-1.5 h-1.5 rounded-full ${c.dot}`}/>{text}</span>;}
function OrigenTag({id}){const o=orCfg(id);return<span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${o.color}`}>{o.icon} {o.label}</span>;}
// Al mandar un trabajo a un colaborador se sugiere añadir instrucciones (el mensaje y su enlace las incluyen)
function ModalInstruccionesColab({colab,onEnviar,onCerrar}:{colab:any,onEnviar:(texto:string)=>void,onCerrar:()=>void}){
  const[txt,setTxt]=useState("");
  const nombre=(colab?.nombre||"el colaborador").split(" ")[0];
  const hay=txt.trim().length>0;
  return<Modal title={`Enviar trabajo a ${nombre}`} onClose={onCerrar} wide={false} xwide={false}>
    <div className="space-y-3">
      <div className="text-sm text-gray-600">¿Quieres mandarle instrucciones? Las verá en el mensaje de WhatsApp y en su enlace del trabajo.</div>
      <textarea autoFocus value={txt} onChange={e=>setTxt(e.target.value)} rows={4} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none" placeholder="Ej: El cliente pone su material. Llama antes de ir."/>
      <div className="flex gap-2">
        <button type="button" onClick={onCerrar} className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 text-sm font-semibold hover:border-gray-400">Cancelar</button>
        <button type="button" onClick={()=>onEnviar(txt.trim())} className="flex-1 bg-green-500 hover:bg-green-600 text-white py-2.5 rounded-xl font-bold text-sm transition">📱 {hay?"Enviar con instrucciones":"Enviar sin instrucciones"}</button>
      </div>
    </div>
  </Modal>;
}
function Modal({title,onClose,wide,xwide,children}){return<div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"><div className={`bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full ${xwide?"max-w-5xl":wide?"max-w-2xl":"max-w-lg"} max-h-[93vh] overflow-y-auto`}><div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10"><h2 className="font-bold text-gray-800 text-base">{title}</h2><button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 text-xl">&times;</button></div><div className="px-4 sm:px-5 py-5">{children}</div></div></div>;}
function Back({title,onBack,right}){return<div className="flex items-center gap-3 mb-5"><button onClick={onBack} className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-500 hover:border-[#1E3A5F] hover:text-[#1E3A5F] transition text-xl shadow-sm">‹</button><h2 className="font-black text-white text-lg flex-1 leading-tight">{title}</h2>{right?<div className="bg-white rounded-xl p-1 shadow-sm flex items-center gap-1">{right}</div>:null}</div>;}
function Toast({msg,clear}){useEffect(()=>{const t=setTimeout(clear,2800);return()=>clearTimeout(t);},[]);return<div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] bg-gray-900 text-white text-sm px-5 py-3 rounded-2xl shadow-2xl whitespace-nowrap">{msg}</div>;}
function Pill({label,active,onClick}){return<button onClick={onClick} className={`whitespace-nowrap text-xs px-3 py-1.5 rounded-full border font-semibold transition ${active?"bg-[#1E3A5F] text-white border-[#1E3A5F]":"bg-white text-gray-500 border-gray-200 hover:border-[#1E3A5F]"}`}>{label}</button>;}

function PresBox({colab,margen,onChange}){
  const precio=calc(colab,margen);
  return<div className="bg-gray-900 rounded-xl p-4 text-white mb-3">
    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Presupuesto y margen</div>
    <div className="grid grid-cols-3 gap-3 mb-3">
      <div><div className="text-[10px] text-gray-400 mb-1">Precio colaborador</div><input type="number" value={colab||""} onChange={e=>onChange("presupuestoColaborador",+e.target.value||null)} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-2 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-orange-400" placeholder="€"/></div>
      <div><div className="text-[10px] text-gray-400 mb-1">Tu margen %</div><input type="number" value={margen||""} onChange={e=>onChange("margen",+e.target.value||30)} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-2 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-orange-400" placeholder="30"/></div>
      <div><div className="text-[10px] text-gray-400 mb-1">Precio cliente</div><div className="bg-gray-700 border border-gray-600 rounded-lg px-2 py-2 text-sm font-bold text-emerald-400">{precio?`${precio}€`:"Auto"}</div></div>
    </div>
    {precio&&<div className="flex justify-between bg-gray-800 rounded-lg px-3 py-2 text-xs"><span className="text-gray-400">Beneficio estimado</span><span className="text-emerald-400 font-black">+{precio-(colab||0)}€</span></div>}
  </div>;
}

function FormTrabajo({data,setData,inicial,onClose,toast}){
  const esNuevo=!inicial;
  const[f,setF]=useState(inicial?{...inicial,clienteId:getClienteId(inicial),colaboradorId:getColabId(inicial),presupuestoColaborador:getPresupColab(inicial),precioCliente:getPrecioCliente(inicial)}:{clienteId:"",tipo:TIPOS[0],origen:"telefono",prioridad:"Media",estado:"Solicitud",fecha:hoy(),hora:"09:00",presupuestoColaborador:null,margen:30,precioCliente:null,colaboradorId:null,descripcion:"",notas:"",historial:[]});
  const set=(k,v)=>setF(x=>({...x,[k]:v}));
  const[showNuevoCliente,setShowNuevoCliente]=useState(false);
  const[nc,setNc]=useState({nombre:"",telefono:"",direccion:""});
  const sugerido=sugerirColab(f.tipo,data.colaboradores,data.trabajos);
  const precioAuto=calc(f.presupuestoColaborador,f.margen);
  const save=async()=>{
    if(!f.descripcion?.trim()||!f.clienteId)return;
    const colab=f.colaboradorId?data.colaboradores.find(c=>c.id===+f.colaboradorId):null;
    const cliente=data.clientes.find(c=>c.id===+f.clienteId);
    const o=orCfg(f.origen);
    const precio=precioAuto||f.precioCliente||null;
    const historial=esNuevo?[{ts:now(),txt:`Solicitud recibida por ${o.label}`,tipo:"entrada"},...(colab?[{ts:now(),txt:`Asignado a ${colab.nombre}`,tipo:"sistema"},{ts:now(),txt:"Presupuesto solicitado por WhatsApp",tipo:"wa"}]:[])]:[...(getHistorial(inicial)),{ts:now(),txt:"Trabajo actualizado",tipo:"sistema"}];
const estadoFinal=esNuevo?(colab?"Presupuestando":"Solicitud"):(f.estado==="Solicitud"&&colab?"Presupuestando":f.estado);
    const trabajo={...f,clienteId:+f.clienteId,colaboradorId:f.colaboradorId?+f.colaboradorId:null,presupuestoColaborador:f.presupuestoColaborador||null,margen:+f.margen||30,precioCliente:precio,estado:estadoFinal,historial};
    const saved=await dbSaveTrabajo(trabajo);
    if(saved){
      if(esNuevo){setData(d=>({...d,trabajos:[...d.trabajos,{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}]}));if(colab){toast("✅ Registrado — abriendo WhatsApp");setTimeout(()=>window.open(buildWA(colab,trabajo,cliente),"_blank"),400);}else toast("✅ Solicitud registrada");}
      else{setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===f.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("✅ Guardado");}
    }
    onClose();
  };
  return<div>
<Fld label="Cliente *">
      <div className="flex gap-2">
        <select className={S} value={f.clienteId} onChange={e=>set("clienteId",e.target.value)}><option value="">— Seleccionar —</option>{data.clientes.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        <button type="button" onClick={()=>setShowNuevoCliente(!showNuevoCliente)} className="bg-[#1E3A5F] text-white px-3 rounded-xl text-sm font-bold whitespace-nowrap">+ Nuevo</button>
      </div>
    </Fld>
    {showNuevoCliente&&<div className="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-3 space-y-2">
      <div className="text-xs font-bold text-blue-800">Nuevo cliente</div>
      <input className={S} placeholder="Nombre *" value={nc.nombre} onChange={e=>setNc(x=>({...x,nombre:e.target.value}))}/>
      <input className={S} placeholder="Teléfono" value={nc.telefono} onChange={e=>setNc(x=>({...x,telefono:e.target.value}))}/>
      <input className={S} placeholder="Dirección" value={nc.direccion} onChange={e=>setNc(x=>({...x,direccion:e.target.value}))}/>
      <button type="button" onClick={async()=>{
        if(!nc.nombre.trim())return;
        const saved=await dbSaveCliente({...nc,creado:hoy()});
        if(saved){setData(d=>({...d,clientes:[...d.clientes,saved]}));set("clienteId",saved.id);setShowNuevoCliente(false);setNc({nombre:"",telefono:"",direccion:""});toast("✅ Cliente creado");}
      }} className="w-full bg-[#1E3A5F] text-white py-2 rounded-xl text-sm font-bold">Guardar cliente</button>
    </div>}
    <div className="grid grid-cols-2 gap-3">
      <Fld label="Tipo"><select className={S} value={f.tipo} onChange={e=>set("tipo",e.target.value)}>{TIPOS.map(t=><option key={t}>{t}</option>)}</select></Fld>
      <Fld label="Canal"><select className={S} value={f.origen} onChange={e=>set("origen",e.target.value)}>{ORIGENES.map(o=><option key={o.id} value={o.id}>{o.icon} {o.label}</option>)}</select></Fld>
      <Fld label="Prioridad"><select className={S} value={f.prioridad} onChange={e=>set("prioridad",e.target.value)}>{PRIORIDADES.map(p=><option key={p}>{p}</option>)}</select></Fld>
      <Fld label="Estado"><select className={S} value={f.estado} onChange={e=>set("estado",e.target.value)}>{FLUJO.map(e=><option key={e}>{e}</option>)}</select></Fld>
      <Fld label="Fecha"><input type="date" className={S} value={f.fecha||""} onChange={e=>set("fecha",e.target.value)}/></Fld>
      <Fld label="Hora"><input type="time" className={S} value={f.hora||""} onChange={e=>set("hora",e.target.value)}/></Fld>
    </div>
    <Fld label="Descripción *"><textarea className={S} rows={3} value={f.descripcion||""} onChange={e=>set("descripcion",e.target.value)} placeholder="Describe el trabajo..."/></Fld>
    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-3">
      <div className="text-xs font-bold text-blue-800 mb-1.5">👷 Colaborador</div>
      {sugerido&&<div className="text-xs text-blue-700 mb-2">💡 Recomendado: <strong>{sugerido.nombre}</strong></div>}
      <select className={S} value={f.colaboradorId||""} onChange={e=>set("colaboradorId",e.target.value)}><option value="">— Sin asignar —</option>{data.colaboradores.filter(c=>c.activo).map(c=><option key={c.id} value={c.id}>{c.nombre} ({c.especialidades?.[0]}){sugerido?.id===c.id?" ★":""}</option>)}</select>
      {f.colaboradorId&&<p className="text-[10px] text-blue-600 mt-1.5">✓ Se pedirá presupuesto por WhatsApp al guardar</p>}
      {f.colaboradorId&&esNuevo&&<div className="mt-2"><div className="text-[10px] font-bold text-blue-800 uppercase tracking-wider mb-1">Instrucciones para el colaborador <span className="normal-case tracking-normal font-medium text-blue-400">· opcional, las verá en el mensaje</span></div><textarea className={S} rows={2} value={f.instrucciones_colaborador||""} onChange={e=>set("instrucciones_colaborador",e.target.value)} placeholder="Ej: El cliente pone su material. Llama antes de ir."/></div>}
    </div>
    <PresBox colab={f.presupuestoColaborador} margen={f.margen} onChange={set}/>
    <Fld label="Notas"><textarea className={S} rows={2} value={f.notas||""} onChange={e=>set("notas",e.target.value)}/></Fld>
    <button onClick={save} className="w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-3 rounded-xl font-bold text-sm transition mt-1">{esNuevo?(f.colaboradorId?"Registrar y pedir presupuesto 📱":"Registrar solicitud"):"Guardar cambios"}</button>
  </div>;
}

function Home({data,setData,go,setTid,toast,verEconomico}:{data:any,setData:any,go:any,setTid:any,toast:any,verEconomico:boolean}){
const proximas=[...data.trabajos].filter(t=>["Aceptado","En curso"].includes(t.estado)&&t.fecha>=hoy()).sort((a,b)=>a.fecha.localeCompare(b.fecha)).slice(0,4);
  return<div className="space-y-4">
    <PanelInicio data={data} setData={setData} go={go} setTid={setTid} toast={toast} verEconomico={verEconomico} supabase={supabase}/>

    {proximas.length>0&&<div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3"><div className="text-xs font-semibold text-gray-500 uppercase tracking-widest">Próximas visitas</div><button onClick={()=>go("demandas")} className="text-xs text-gray-400 hover:text-gray-600">Ver todo →</button></div>
      <div className="space-y-2">{proximas.map(t=>{const cl=data.clientes.find(c=>c.id===getClienteId(t));const co=data.colaboradores.find(c=>c.id===getColabId(t));return<div key={t.id} onClick={()=>setTid(t.id)} className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 rounded-xl px-2 py-2 transition"><div className="text-center min-w-[36px]"><div className="text-lg font-bold text-[#1E3A5F] leading-none">{new Date(t.fecha+"T00:00:00").getDate()}</div><div className="text-[9px] text-gray-400 uppercase">{new Date(t.fecha+"T00:00:00").toLocaleDateString("es-ES",{month:"short"})}</div></div><div className="flex-1 min-w-0"><div className="font-medium text-sm text-gray-800 truncate">{t.tipo} — {cl?.nombre}</div><div className="text-xs text-gray-400">{t.hora} · {co?.nombre||"Sin asignar"}</div></div><Badge text={t.estado}/></div>;})}
      </div>
    </div>}
  </div>;
}
function NuevasDemandas({data,setData,onBack,toast,onVer}){
  const[busca,setBusca]=useState("");
  const[fil,setFil]=useState("Todas");
  const[envio,setEnvio]=useState<any>(null);
  // WhatsApp se abre en el mismo gesto del clic (si no, el móvil lo bloquea) y después se guarda
  const asignarYAvisar=async(t:any,sg:any,cl:any,texto:string)=>{
    const tr={...t,instrucciones_colaborador:texto};
    window.open(buildWA(sg,tr,cl),"_blank");
    setEnvio(null);
    const updated={...tr,colaboradorId:sg.id,estado:"Presupuestando",historial:[...getHistorial(t),{ts:now(),txt:`Asignado a ${sg.nombre}`,tipo:"sistema"},{ts:now(),txt:texto?"Presupuesto solicitado WA con instrucciones":"Presupuesto solicitado WA",tipo:"wa"}]};
    const saved=await dbSaveTrabajo(updated);
    if(saved){setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Abriendo WhatsApp...");}
  };
  const nuevas=data.trabajos.filter((t:any)=>t.estado==="Solicitud");
  const altas=nuevas.filter((t:any)=>t.prioridad==="Alta").length;
  const web=nuevas.filter((t:any)=>t.origen==="web").length;
  const lista=nuevas.filter((t:any)=>{
    if(fil==="Alta prioridad"&&t.prioridad!=="Alta")return false;
    if(fil==="Desde la web"&&t.origen!=="web")return false;
    if(busca.trim()){
      const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
      return `${t.tipo} ${t.descripcion||""} ${cl?.nombre||""} ${cl?.telefono||""}`.toLowerCase().includes(busca.trim().toLowerCase());
    }
    return true;
  });
  const tonoPrio:Record<string,string>={"Alta":"r","Media":"w","Baja":"i"};
  return<div className="ui-page"><UiStyles/>
    <PageHeader titulo="Nuevas demandas" subtitulo={nuevas.length===0?"Todo gestionado":`${nuevas.length} ${nuevas.length===1?"demanda sin asignar":"demandas sin asignar"}${lista.length!==nuevas.length?` · mostrando ${lista.length}`:""}`} onBack={onBack}/>
    <KpiRow items={[{icono:"bell",valor:nuevas.length,etiqueta:"sin asignar"},{icono:"warn",valor:altas,etiqueta:"con prioridad alta"},{icono:"link",valor:web,etiqueta:"llegadas desde la web"}]}/>
    {nuevas.length>0&&<Controles>
      <Buscador value={busca} onChange={setBusca} placeholder="Buscar por cliente, servicio o teléfono"/>
      <Segmentado etiqueta="Filtrar demandas" value={fil} onChange={setFil} opciones={[{id:"Todas",label:"Todas"},{id:"Alta prioridad",label:"Alta prioridad"},{id:"Desde la web",label:"Desde la web"}]}/>
    </Controles>}
    {nuevas.length===0&&<Tarjeta className="mt-4"><div className="ui-empty"><div style={{display:"flex",justifyContent:"center",color:"#10B981",marginBottom:8}}><UiIcon n="check" s={34}/></div>Todo gestionado. No hay demandas sin asignar.</div></Tarjeta>}
    {nuevas.length>0&&lista.length===0&&<Tarjeta className="mt-4"><div className="ui-empty">Ninguna demanda coincide con el filtro.</div></Tarjeta>}
    {envio&&<ModalInstruccionesColab colab={envio.sg} onCerrar={()=>setEnvio(null)} onEnviar={(txt:string)=>asignarYAvisar(envio.t,envio.sg,envio.cl,txt)}/>}
    <div className="ui-cards">{lista.map((t:any)=>{
      const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
      const sg=sugerirColab(t.tipo,data.colaboradores,data.trabajos);
      const notas=getNotas(t);
      const fotoUrl=notas.startsWith('foto:')?notas.replace('foto:','').split('||')[0]:null;
      return<Tarjeta key={t.id} className="ui-inc">
        <div className="ui-inc-h" onClick={()=>onVer(t.id)} style={{cursor:"pointer"}}>
          <span className="ui-tile" style={{background:"#E8EEF5",color:"#1E3A5F"}}><IconoTipoPipeline tipo={t.tipo}/></span>
          <div className="x"><b>{t.tipo}</b><small>#{t.id} · {diasDesde(t.fecha)}</small></div>
          <span className={`ui-st ${tonoPrio[t.prioridad]||"i"}`}><i/>{t.prioridad||"Media"}</span>
        </div>
        <div onClick={()=>onVer(t.id)} style={{cursor:"pointer",display:"flex",flexDirection:"column",gap:10}}>
          {t.descripcion&&<div className="ui-box">{t.descripcion}</div>}
          {fotoUrl&&<img src={fotoUrl} alt="Foto de la demanda" style={{width:"100%",height:128,objectFit:"cover",borderRadius:12}}/>}
          <div className="ui-cli">
            <div className="n"><UiIcon n="user" s={14}/>{cl?.nombre||"Sin cliente"}<span style={{marginLeft:"auto"}}><OrigenTag id={t.origen}/></span></div>
            {cl?.telefono&&<div className="r"><UiIcon n="phone" s={13}/>{cl.telefono}</div>}
            {cl?.direccion&&<div className="r"><UiIcon n="pin" s={13}/><span>{cl.direccion}</span></div>}
            <div className="r"><UiIcon n="calendar" s={13}/>{fmt(t.fecha)} · {t.hora}</div>
          </div>
        </div>
        {sg?<div className="ui-sug" onClick={e=>e.stopPropagation()}>
          <div className="t"><UiIcon n="user" s={14}/>Sugerido: <b>{sg.nombre}</b>{sg.especialidades?.[0]?` (${sg.especialidades[0]})`:""}</div>
          <div className="a">
            <button type="button" className="ui-sbtn pri" onClick={async(e)=>{e.stopPropagation();const updated={...t,colaboradorId:sg.id,estado:"Presupuestando",atendido:false,historial:[...getHistorial(t),{ts:now(),txt:`Asignado a ${sg.nombre}`,tipo:"sistema"}]};const saved=await dbSaveTrabajo(updated);if(saved){setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Colaborador asignado");}}}>Asignar</button>
            <button type="button" className="ui-sbtn wa" onClick={e=>{e.stopPropagation();if(!t.instrucciones_colaborador){setEnvio({t,sg,cl});return;}asignarYAvisar(t,sg,cl,t.instrucciones_colaborador);}}><UiIcon n="phone" s={13}/>Asignar y avisar</button>
            <button type="button" className="ui-sbtn" onClick={e=>{e.stopPropagation();onVer(t.id);}}>Ver</button>
          </div>
        </div>:<button type="button" className="ui-sbtn ui-dash" onClick={e=>{e.stopPropagation();onVer(t.id);}}>Asignar manualmente<UiIcon n="chev" s={13}/></button>}
      </Tarjeta>;
    })}</div>
  </div>;
}

const ESTADO_DOT_PIPELINE = {
  "Solicitud":"bg-indigo-400","Colaborador disponible":"bg-indigo-400","Cliente confirmó":"bg-indigo-400","Presupuesto recibido":"bg-indigo-400","Aceptado":"bg-indigo-400",
  "Presupuestando":"bg-amber-400",
  "Visita propuesta":"bg-cyan-500","Presupuesto enviado":"bg-cyan-500",
  "En curso":"bg-orange-500",
  "Completado":"bg-emerald-500",
  "Cancelado":"bg-gray-300",
};
const PRIO_HEX:Record<string,string> = {"Alta":"#F87171","Media":"#FBBF24","Baja":"#CBD2DC"};
const ESTADO_HEX:Record<string,string> = {"Solicitud":"#818CF8","Cliente confirmó":"#818CF8","Presupuesto recibido":"#818CF8","Visita propuesta":"#22D3EE","Presupuestando":"#F59E0B","Colaborador disponible":"#22D3EE","Presupuesto enviado":"#A78BFA","Aceptado":"#FB923C","En curso":"#F97316","Completado":"#10B981"};
const COLUMNAS_MATRIZ = [
  {key:"gestion",titulo:"Requiere tu atención",estados:["Solicitud","Cliente confirmó","Presupuesto recibido","Visita propuesta"],c:"#F59E0B",to:"Solicitud"},
  {key:"presupuestando",titulo:"Presupuestando",estados:["Presupuestando"],c:"#F59E0B",to:"Presupuestando"},
  {key:"colabdisp",titulo:"Colaborador disp.",estados:["Colaborador disponible"],c:"#22D3EE",to:"Colaborador disponible"},
  {key:"presupenv",titulo:"Presupuesto enviado",estados:["Presupuesto enviado"],c:"#A78BFA",to:"Presupuesto enviado"},
  {key:"aceptados",titulo:"Aceptados",estados:["Aceptado","En curso"],c:"#FB923C",to:"Aceptado"},
  {key:"completados",titulo:"Completados",estados:["Completado"],c:"#34D399",to:"Completado"},
];
// Importe en formato español: 30.427 €, 24.165,75 €
const fmEur = (n:number)=>{
  const [e,d]=(Math.round(n*100)/100).toFixed(2).replace(/\.00$/,"").split(".");
  return e.replace(/\B(?=(\d{3})+(?!\d))/g,".")+(d?","+d:"")+" €";
};
const diasDesde = f=>{
  if(!f)return"—";
  const d=Math.round((new Date(hoy()+"T00:00:00")-new Date(f+"T00:00:00"))/86400000);
  if(d<=0)return"hoy";
  if(d===1)return"hace 1 día";
  return`hace ${d} días`;
};

function IconoTipoPipeline({tipo}){
  const p={width:18,height:18,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
  switch(tipo){
    case "Fontanería": return <svg {...p}><path d="M12 3C12 3 6 10.5 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 10.5 12 3 12 3Z"/></svg>;
    case "Electricidad": return <svg {...p}><path d="M13 2 5 13h6l-1 9 9-11h-6l1-9Z"/></svg>;
    case "Albañilería": return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="1.5"/><line x1="4" y1="9.5" x2="20" y2="9.5"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="12" y1="4" x2="12" y2="9.5"/><line x1="8" y1="9.5" x2="8" y2="15"/><line x1="16" y1="9.5" x2="16" y2="15"/><line x1="12" y1="15" x2="12" y2="20"/></svg>;
    case "Carpintería": return <svg {...p}><path d="M4 20 20 20 4 4Z"/><line x1="7" y1="20" x2="7" y2="17"/><line x1="10" y1="20" x2="10" y2="17"/><line x1="13" y1="20" x2="13" y2="17"/></svg>;
    case "Pintura": return <svg {...p}><rect x="7" y="4" width="10" height="5" rx="1"/><line x1="12" y1="9" x2="12" y2="14"/><path d="M9 14h6v4a3 3 0 01-6 0v-4z"/></svg>;
    case "Cerrajería": return <svg {...p}><circle cx="8" cy="8" r="4"/><line x1="11" y1="11" x2="20" y2="20"/><line x1="16.5" y1="16.5" x2="19" y2="14"/></svg>;
    case "Climatización": return <svg {...p}><line x1="12" y1="4" x2="12" y2="20"/><line x1="12" y1="4" x2="12" y2="20" transform="rotate(60 12 12)"/><line x1="12" y1="4" x2="12" y2="20" transform="rotate(120 12 12)"/></svg>;
    case "Mantenimiento": return <svg {...p}><path d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.1 2.1-2-2 2.1-2.1z"/></svg>;
    case "Jardinería": return <svg {...p}><path d="M6 20C6 12 12 5 20 4c1 8-6 14-14 16z"/><path d="M6 20c2-4 5-7 9-9"/></svg>;
    case "Limpieza": return <svg {...p}><path d="M12 3v8"/><path d="M8 21l4-10 4 10"/><path d="M7 21h10"/></svg>;
    default: return <svg {...p}><path d="M6 4h8l5 5v11H6z"/><path d="M14 4v5h5"/></svg>;
  }
}

// Acciones de un trabajo según su estado (las mismas que ya existían), reutilizadas en el panel de detalle y en la lista móvil
function accionesDeTrabajo(t:any,{data,setData,toast,onVer}:{data:any,setData:any,toast:any,onVer:any}){
  const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
  const co=data.colaboradores.find((c:any)=>c.id===getColabId(t));
  const notas=getNotas(t);
  const disponibilidad=notas.includes('disponibilidad:')?notas.split('disponibilidad:')[1]?.split('|')[0]?.trim():null;
  const partes=notas.split('|').map((n:string)=>n.trim());
  const fotoCliente=partes.find((p:string)=>p.startsWith('foto:'))?.replace('foto:','');
  const presupUrl=partes.find((p:string)=>p.startsWith('presup:'))?.replace('presup:','');
  const pdfDomiaUrl=partes.find((p:string)=>p.startsWith('pdfdomia:'))?.replace('pdfdomia:','');
  const comentCliente=partes.find((p:string)=>p.startsWith('cliente:'))?.replace('cliente:','');

  const refrescar=(saved:any)=>setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));
  const avanzar=async(nuevoEstado:string,txtHistorial:string)=>{
    const hist=[...getHistorial(t),{ts:now(),txt:txtHistorial,tipo:"sistema"}];
    const saved=await dbSaveTrabajo({...t,estado:nuevoEstado,historial:hist});
    if(saved){refrescar(saved);toast(`→ ${nuevoEstado}`);}
  };
  const marcarAtendido=async()=>{
    await supabase.from('trabajos').update({atendido:true}).eq('id',t.id);
    setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===t.id?{...x,atendido:true}:x)}));
    toast("✓ Marcado como atendido");
  };
  const abrirPresupuesto=()=>{(window as any).__abrirPresupuesto=true;onVer(t.id);};
  const reenviarPresupuesto=()=>{
    const msg=`Hola ${cl.nombre.split(" ")[0]} 😊\n\nTe paso el presupuesto de *Domia Services*.\n\n💶 Total: *${getPrecioCliente(t)}€* (sin IVA)\n\n📄 Verlo y aceptarlo aquí:\nhttps://domia-crm-two.vercel.app/aceptar/${refTrabajo(t,'cliente')}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`;
    window.open(`https://wa.me/${cl.telefono.replace(/\s/g,"")}?text=${encodeURIComponent(msg)}`,"_blank");
    toast("📱 Reenviado");
  };
  const marcarTerminado=async()=>{
    const hist=[...getHistorial(t),{ts:now(),txt:"🔧 Trabajo marcado como terminado — pendiente verificación del cliente",tipo:"sistema"}];
    const saved=await dbSaveTrabajo({...t,trabajo_terminado:true,verificacion_rechazo:null,historial:hist});
    if(saved){refrescar(saved);if(cl?.telefono)window.open(buildWAVerificarTrabajo(cl,t),"_blank");toast("✅ Marcado — pidiendo verificación al cliente");}
  };

  type Accion={txt:string,onClick:()=>void,tono?:string};
  const acciones:Accion[]=[];
  if(t.estado==="Solicitud")acciones.push({txt:"Asignar colaborador",onClick:()=>onVer(t.id)});
  if(t.estado==="Presupuestando"&&co)acciones.push({txt:`Reenviar WhatsApp a ${co.nombre.split(" ")[0]}`,tono:"wa",onClick:()=>{window.open(buildWA(co,t,cl),"_blank");toast("📱 WhatsApp...");}});
  if(t.estado==="Colaborador disponible"&&cl?.telefono)acciones.push({txt:"Proponer fecha al cliente",tono:"wa",onClick:async()=>{window.open(buildWAVisitaCliente(cl,t,co),"_blank");await avanzar("Visita propuesta","Fecha propuesta al cliente por WhatsApp");}});
  if(t.estado==="Cliente confirmó"&&co)acciones.push({txt:"Avisar al colaborador: visita programada",tono:"wa",onClick:async()=>{window.open(buildWAConfirmacionColab(co,t,cl),"_blank");await avanzar("En curso","Visita programada — colaborador avisado");}});
  acciones.push({txt:"Generar presupuesto Domia",onClick:abrirPresupuesto});
  if(t.estado==="Presupuesto enviado"){
    if(pdfDomiaUrl&&cl?.telefono)acciones.push({txt:"Reenviar presupuesto al cliente",tono:"wa",onClick:reenviarPresupuesto});
    acciones.push({txt:"Cliente aceptó",tono:"ok",onClick:()=>avanzar("Aceptado","Cliente aceptó el presupuesto")});
  }
  if(t.estado==="Aceptado")acciones.push({txt:"Marcar en curso",onClick:()=>avanzar("En curso","Trabajo iniciado")});
  if(t.estado==="En curso"&&!t.trabajo_terminado)acciones.push({txt:"Marcar trabajo terminado",onClick:marcarTerminado});
  if(t.estado==="En curso"&&t.trabajo_terminado&&!t.cliente_verificado&&!t.verificacion_rechazo&&cl?.telefono)acciones.push({txt:"Pedir verificación al cliente",tono:"wa",onClick:()=>window.open(buildWAVerificarTrabajo(cl,t),"_blank")});
  if(t.estado==="En curso"&&t.verificacion_rechazo&&co)acciones.push({txt:"Reenviar al colaborador con motivo",tono:"wa",onClick:()=>window.open(buildWARechazoVerificacion(co,t,cl,t.verificacion_rechazo),"_blank")});
  if(t.estado==="En curso"&&t.cliente_verificado&&cl?.telefono)acciones.push({txt:"Reclamar cobro",tono:"ok",onClick:()=>window.open(buildWACobroFinal(cl,t),"_blank")});

  // El siguiente paso natural del trabajo (el que se ve sin abrir el detalle)
  const principal=acciones.find(a=>t.estado==="Presupuesto recibido"?a.txt==="Generar presupuesto Domia":a.txt!=="Generar presupuesto Domia")||null;
  return {cl,co,acciones,principal,marcarAtendido,abrirPresupuesto,disponibilidad,fotoCliente,presupUrl,pdfDomiaUrl,comentCliente};
}

const quitarEmoji=(s:string)=>String(s).replace(/^[^\p{L}\p{N}¿¡"]+/u,"");
const conAvisoPendiente=(t:any)=>!!t.ultima_novedad&&!t.atendido;
// Los trabajos con un aviso sin atender saltan a la primera columna, sea cual sea su estado
const columnaDe=(t:any,saltar:boolean)=>{
  const primera=COLUMNAS_MATRIZ[0];
  if(saltar&&conAvisoPendiente(t))return primera;
  return COLUMNAS_MATRIZ.find(c=>c.estados.includes(t.estado))||primera;
};
const motivoAtencion=(t:any)=>{
  if(conAvisoPendiente(t))return quitarEmoji(t.ultima_novedad);
  if(t.estado==="Solicitud")return getColabId(t)?"Solicitud nueva, pendiente de gestionar":"Solicitud nueva, sin colaborador";
  if(t.estado==="Cliente confirmó")return "El cliente ha confirmado";
  if(t.estado==="Presupuesto recibido")return "Presupuesto del colaborador recibido";
  if(t.estado==="Visita propuesta")return "Visita propuesta, pendiente de confirmar";
  return t.estado;
};

function MiniTarjeta({t,data,onAbrir,onAtender,enAtencion,arrastrable,onArrastrar,onSoltar,arrastrando}:{t:any,data:any,onAbrir:any,onAtender:any,enAtencion:boolean,arrastrable:boolean,onArrastrar:any,onSoltar:any,arrastrando:boolean}){
  const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
  const co=data.colaboradores.find((c:any)=>c.id===getColabId(t));
  const hay=!!t.ultima_novedad&&!t.atendido;
  return <div className={`ui-mc${hay?" hay":""}${arrastrando?" arr":""}`} style={{["--p" as any]:PRIO_HEX[t.prioridad]||"#CBD2DC"}} tabIndex={0} draggable={arrastrable}
    onDragStart={e=>{e.dataTransfer.effectAllowed="move";try{e.dataTransfer.setData("text/plain",String(t.id));}catch(err){}onArrastrar(t.id);}} onDragEnd={onSoltar}
    onClick={()=>onAbrir(t.id)} onKeyDown={e=>{if(e.key==="Enter")onAbrir(t.id);}}>
    <div className="t"><span className="tl"><IconoTipoPipeline tipo={t.tipo}/></span>{t.tipo}<span className="id">#{t.id}</span></div>
    <div className="cl">{cl?.nombre}</div>
    {cl?.direccion&&<div className="dr">{cl.direccion}</div>}
    <div className={`co${co?"":" sin"}`}><UiIcon n="user" s={11}/>{co?co.nombre:"Sin asignar"}</div>
    <div className="f"><b>{getPrecioCliente(t)?eur(getPrecioCliente(t)):"—"}</b><span>{diasDesde(t.fecha)}</span></div>
    {enAtencion&&<>
      <div className="nv"><UiIcon n={hay?"bell":"clock"} s={12}/><span>{motivoAtencion(t)}</span></div>
      <div className="ba">
        <span className="ui-st i"><i style={{background:ESTADO_HEX[t.estado]||"#CBD2DC"}}/>{t.estado}</span>
        {hay&&<button type="button" className="ui-sbtn ok" draggable={false} onClick={e=>{e.stopPropagation();onAtender(t);}}><UiIcon n="tick" s={12}/>Atendido</button>}
      </div>
    </>}
  </div>;
}

function FilaLista({t,data,setData,toast,onVer,onAbrir}:{t:any,data:any,setData:any,toast:any,onVer:any,onAbrir:any}){
  const {cl,co,principal,marcarAtendido}=accionesDeTrabajo(t,{data,setData,toast,onVer});
  const hay=!!t.ultima_novedad&&!t.atendido;
  return <div className="ui-lc" onClick={()=>onAbrir(t.id)}>
    <div className="a">
      <span className="ui-tile" style={{background:"#E8EEF5",color:"#1E3A5F"}}><IconoTipoPipeline tipo={t.tipo}/></span>
      <div className="x"><b className="n">{cl?.nombre||"Sin cliente"}</b><small>{t.tipo} · #{t.id} · {co?.nombre||"Sin asignar"}</small></div>
      <b style={{fontSize:13,color:"#111827"}}>{getPrecioCliente(t)?eur(getPrecioCliente(t)):"—"}</b>
    </div>
    {hay&&<div className="ui-nov"><UiIcon n="bell" s={12}/>{quitarEmoji(t.ultima_novedad)}</div>}
    <div className="m">
      <span className="ui-st i"><i style={{background:ESTADO_HEX[t.estado]||"#CBD2DC"}}/>{t.estado}</span>
      <span className="d">{diasDesde(t.fecha)}</span>
      {hay&&<button type="button" className="ui-sbtn ok" style={{marginLeft:"auto"}} onClick={e=>{e.stopPropagation();marcarAtendido();}}><UiIcon n="tick" s={13}/>Atendido</button>}
      <button type="button" className={`ui-sbtn ${principal?.tono==="wa"?"wa":principal?.tono==="ok"?"ok":"pri"}`} style={hay?undefined:{marginLeft:"auto"}} onClick={e=>{e.stopPropagation();if(principal)principal.onClick();else onAbrir(t.id);}}>{principal?principal.txt:"Ver detalle"}</button>
    </div>
  </div>;
}

function EstadoDemandas({data,setData,onBack,toast,onVer}:{data:any,setData:any,onBack:any,toast:any,onVer:any}){
  const estrecho=useEstrecho(700);
  const[busca,setBusca]=useState("");
  const[fColab,setFColab]=useState("Todos");
  const[fTipo,setFTipo]=useState("Todos");
  const[fZona,setFZona]=useState("Todas");
  const[soloAviso,setSoloAviso]=useState(false);
  const[verArchivados,setVerArchivados]=useState(false);
  const[agrupar,setAgrupar]=useState("estado");
  const[cerrados,setCerrados]=useState<Record<string,boolean>>({});
  const[arrastrando,setArrastrando]=useState<any>(null);
  const[sobre,setSobre]=useState<string|null>(null);
  const[deshacer,setDeshacer]=useState<any>(null);
  const activosBase=data.trabajos.filter((t:any)=>!t.archivado);
  let base=[...data.trabajos].filter((t:any)=>verArchivados?t.archivado:!t.archivado);
  if(fColab!=="Todos")base=base.filter((t:any)=>String(getColabId(t))===fColab);
  if(fTipo!=="Todos")base=base.filter((t:any)=>t.tipo===fTipo);
  if(fZona!=="Todas")base=base.filter((t:any)=>{const co=data.colaboradores.find((c:any)=>c.id===getColabId(t));return co?.zona===fZona;});
  if(busca.trim()){const q=busca.toLowerCase();base=base.filter((t:any)=>{const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));return t.descripcion?.toLowerCase().includes(q)||cl?.nombre.toLowerCase().includes(q)||t.tipo?.toLowerCase().includes(q);});}
  const conAviso=(t:any)=>!!t.ultima_novedad&&!t.atendido;
  const nAvisos=base.filter(conAviso).length;
  const items=soloAviso?base.filter(conAviso):base;
  const hayFiltros=fColab!=="Todos"||fTipo!=="Todos"||fZona!=="Todas"||busca.trim()!==""||soloAviso;
  const limpiarFiltros=()=>{setFColab("Todos");setFTipo("Todos");setFZona("Todas");setBusca("");setSoloAviso(false);};

  const zonas=["Todas",...new Set(data.colaboradores.map((c:any)=>c.zona).filter(Boolean))] as string[];
  const statValor=activosBase.reduce((s:number,t:any)=>s+(getPrecioCliente(t)||0),0);
  const nArch=data.trabajos.filter((t:any)=>t.archivado).length;
  const atender=async(t:any)=>{
    await supabase.from('trabajos').update({atendido:true}).eq('id',t.id);
    setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===t.id?{...x,atendido:true}:x)}));
    toast("✓ Marcado como atendido");
  };

  // Arrastrar un trabajo a otra columna cambia su estado (igual que el desplegable de la ficha) y se puede deshacer
  const refrescar=(saved:any)=>setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===saved.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));
  const cambiarEstado=async(t:any,nuevo:string,texto:string,extra:any={})=>{
    const hist=[...getHistorial(t),{ts:now(),txt:texto,tipo:"sistema"}];
    const saved=await dbSaveTrabajo({...t,...extra,estado:nuevo,historial:hist});
    if(saved)refrescar(saved);
    return saved;
  };
  const soltarEn=async(col:any)=>{
    const t=data.trabajos.find((x:any)=>x.id===arrastrando);
    setArrastrando(null);setSobre(null);
    if(!t)return;
    if(col.key===COLUMNAS_MATRIZ[0].key){toast("Esta columna se llena sola. Para sacar un aviso de aquí, pulsa «Atendido»");return;}
    if(columnaDe(t,false).key===col.key&&!conAvisoPendiente(t))return;
    const prev=t.estado;
    const avisoAtendido=conAvisoPendiente(t);
    const saved=await cambiarEstado(t,col.to,`Estado cambiado de «${prev}» a «${col.to}» desde el Pipeline`,avisoAtendido?{atendido:true}:{});
    if(saved){toast(`→ ${col.to}`);setDeshacer({id:t.id,prev,nuevo:col.to,avisoAtendido});window.setTimeout(()=>setDeshacer((d:any)=>d&&d.id===t.id&&d.nuevo===col.to?null:d),7000);}
  };
  const deshacerCambio=async()=>{
    const u=deshacer;if(!u)return;
    setDeshacer(null);
    const t=data.trabajos.find((x:any)=>x.id===u.id);
    if(!t)return;
    const saved=await cambiarEstado(t,u.prev,`Cambio de estado deshecho: vuelve a «${u.prev}»`,u.avisoAtendido?{atendido:false}:{});
    if(saved)toast(`↩ Vuelve a ${u.prev}`);
  };

  // Lista para móvil: agrupada
  const grupos=(()=>{
    const m=new Map<string,any[]>();
    const clave=(t:any)=>agrupar==="estado"?columnaDe(t,!verArchivados).titulo:agrupar==="colab"?(data.colaboradores.find((c:any)=>c.id===getColabId(t))?.nombre||"Sin asignar"):agrupar==="prio"?(t.prioridad||"Media"):"Todos";
    items.forEach((t:any)=>{const k=clave(t);m.set(k,[...(m.get(k)||[]),t]);});
    let arr=[...m.entries()].map(([k,v])=>({k,items:v}));
    if(agrupar==="estado")arr.sort((a,b)=>COLUMNAS_MATRIZ.findIndex(c=>c.titulo===a.k)-COLUMNAS_MATRIZ.findIndex(c=>c.titulo===b.k));
    else if(agrupar==="prio")arr.sort((a,b)=>["Alta","Media","Baja"].indexOf(a.k)-["Alta","Media","Baja"].indexOf(b.k));
    else if(agrupar==="colab")arr.sort((a,b)=>a.k==="Sin asignar"?1:b.k==="Sin asignar"?-1:b.items.length-a.items.length);
    return arr;
  })();

  return<div className="ui-page"><UiStyles/>
    <PageHeader titulo="Pipeline" subtitulo={`${activosBase.length} ${activosBase.length===1?"oportunidad":"oportunidades"} · ${eur(statValor)} en juego${items.length!==data.trabajos.filter((t:any)=>verArchivados?t.archivado:!t.archivado).length?` · mostrando ${items.length}`:""}`} onBack={onBack}/>
    <KpiRow items={[
      {valor:activosBase.length,etiqueta:"Oportunidades"},
      {valor:eur(statValor),etiqueta:"Valor total"},
      {valor:activosBase.filter((t:any)=>t.estado==="Presupuestando").length,etiqueta:"En presupuestando"},
      {valor:activosBase.filter((t:any)=>t.estado==="Aceptado").length,etiqueta:"Aceptados"},
      {valor:activosBase.filter((t:any)=>t.estado==="Completado").length,etiqueta:"Cerrados"},
    ]}/>
    <Controles>
      <Buscador value={busca} onChange={setBusca} placeholder="Buscar cliente, tipo o descripción"/>
      <Selector etiqueta="Colaborador" value={fColab} onChange={setFColab}>
        <option value="Todos">Todos los colaboradores</option>
        {data.colaboradores.map((c:any)=><option key={c.id} value={String(c.id)}>{c.nombre}</option>)}
      </Selector>
      <Selector etiqueta="Tipo de trabajo" value={fTipo} onChange={setFTipo}>
        <option value="Todos">Todos los tipos</option>
        {TIPOS.map(t=><option key={t} value={t}>{t}</option>)}
      </Selector>
      {zonas.length>1&&<Selector etiqueta="Zona" value={fZona} onChange={setFZona}>
        {zonas.map(z=><option key={z} value={z}>{z==="Todas"?"Todas las zonas":z}</option>)}
      </Selector>}
      <button type="button" className="ui-chipb avs" aria-pressed={soloAviso} onClick={()=>setSoloAviso(v=>!v)}><i/>Con aviso ({nAvisos})</button>
      <button type="button" className="ui-chipb" aria-pressed={verArchivados} onClick={()=>setVerArchivados(v=>!v)}>Archivados ({nArch})</button>
      {hayFiltros&&<button type="button" className="ui-link" onClick={limpiarFiltros}>Limpiar filtros</button>}
    </Controles>

    {items.length===0?<Tarjeta className="mt-4"><div className="ui-empty">{soloAviso&&nAvisos===0?"No hay ningún aviso pendiente.":`Sin demandas${hayFiltros?" con esos filtros":""}.`}</div></Tarjeta>
    :estrecho?
      <Tarjeta className="ui-ls">
        <div className="ui-gtools">Agrupar por <Segmentado etiqueta="Agrupar por" value={agrupar} onChange={setAgrupar} opciones={[{id:"estado",label:"Estado"},{id:"colab",label:"Colaborador"},{id:"prio",label:"Prioridad"},{id:"nada",label:"Sin agrupar"}]}/></div>
        {grupos.map(g=><div key={g.k}>
          {agrupar!=="nada"&&<div className="ui-gh" onClick={()=>setCerrados(p=>({...p,[g.k]:!p[g.k]}))}>{cerrados[g.k]?"▸":"▾"} {g.k}<span>({g.items.length})</span></div>}
          {!cerrados[g.k]&&g.items.map((t:any)=><FilaLista key={t.id} t={t} data={data} setData={setData} toast={toast} onVer={onVer} onAbrir={onVer}/>)}
        </div>)}
      </Tarjeta>
    :
      <div className="ui-kb">
        {COLUMNAS_MATRIZ.map(col=>{
          const its=items.filter((t:any)=>columnaDe(t,!verArchivados).key===col.key);
          const valor=its.reduce((s:number,t:any)=>s+(getPrecioCliente(t)||0),0);
          const esAtn=col.key===COLUMNAS_MATRIZ[0].key;
          return <div key={col.key} className={`ui-kcol${esAtn?" atn":""}${sobre===col.key?" over":""}`}
            onDragOver={e=>{if(arrastrando!=null){e.preventDefault();if(sobre!==col.key)setSobre(col.key);}}}
            onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setSobre(s=>s===col.key?null:s);}}
            onDrop={e=>{e.preventDefault();soltarEn(col);}}>
            <div className="ui-col-h"><i style={{background:col.c}}/>{col.titulo}<span className="v">{eur(valor)}</span><span className="c">{its.length}</span></div>
            {its.length?its.map((t:any)=><MiniTarjeta key={t.id} t={t} data={data} onAbrir={onVer} onAtender={atender} enAtencion={esAtn} arrastrable={!verArchivados} onArrastrar={setArrastrando} onSoltar={()=>{setArrastrando(null);setSobre(null);}} arrastrando={arrastrando===t.id}/>):<div className="ui-vac">{esAtn?"Todo al día":"Suelta aquí un trabajo"}</div>}
          </div>;
        })}
      </div>
    }

    {deshacer&&<div className="ui-undo" role="status"><span>Pasado a «{deshacer.nuevo}»</span><button type="button" onClick={deshacerCambio}>Deshacer</button></div>}
  </div>;
}

const HISTORIAL_CAMPO_LABEL = {
  cliente_id:"Cliente", colaborador_id:"Colaborador", tipo:"Tipo de trabajo", descripcion:"Descripción",
  origen:"Origen", prioridad:"Prioridad", estado:"Estado", fecha:"Fecha", hora:"Hora",
  presupuesto_colaborador:"Presupuesto colaborador", margen:"Margen", precio_cliente:"Precio cliente",
  notas:"Notas", partidas:"Partidas", iva:"IVA", adelanto_tipo:"Tipo de adelanto", adelanto_valor:"Adelanto",
  atendido:"Atendido", ultima_novedad:"Última novedad", instrucciones_colaborador:"Instrucciones colaborador",
  notas_internas:"Notas internas", archivado:"Archivado", trabajo_terminado:"Trabajo terminado",
  cliente_verificado:"Cliente verificado", verificacion_rechazo:"Motivo de rechazo",
};
const HISTORIAL_ACCION_CFG = {
  creado:{icon:"✨",label:"Creado",cls:"text-emerald-600 bg-emerald-50"},
  editado:{icon:"✏️",label:"Editado",cls:"text-blue-600 bg-blue-50"},
  eliminado:{icon:"🗑️",label:"Eliminado",cls:"text-red-600 bg-red-50"},
};
function Historial({data,onBack}){
  const[items,setItems]=useState([]);
  const[cargando,setCargando]=useState(true);
  const[fAccion,setFAccion]=useState("Todas");
  const[fUsuario,setFUsuario]=useState("Todos");
  useEffect(()=>{
    supabase.from('historial_trabajos').select('*').order('created_at',{ascending:false}).limit(400).then(({data})=>{setItems(data||[]);setCargando(false);});
  },[]);
  const usuarios=["Todos",...new Set(items.map(i=>i.usuario_email).filter(Boolean))];
  let list=items;
  if(fAccion!=="Todas")list=list.filter(i=>i.accion===fAccion);
  if(fUsuario!=="Todos")list=list.filter(i=>i.usuario_email===fUsuario);

  const formatearValor=(campo,valor)=>{
    if(valor==null||valor==="")return "—";
    if(campo==="cliente_id"){const c=data.clientes.find(c=>String(c.id)===String(valor));return c?c.nombre:valor;}
    if(campo==="colaborador_id"){const c=data.colaboradores.find(c=>String(c.id)===String(valor));return c?c.nombre:"Sin asignar";}
    if(["precio_cliente","presupuesto_colaborador"].includes(campo))return eur(Number(valor));
    if(valor==="true")return "Sí";
    if(valor==="false")return "No";
    return valor.length>70?valor.slice(0,70)+"…":valor;
  };

  const grupos=[];
  for(const it of list){
    const ultimo=grupos[grupos.length-1];
    if(ultimo&&ultimo.trabajo_id===it.trabajo_id&&ultimo.created_at===it.created_at&&ultimo.accion===it.accion){ultimo.campos.push(it);}
    else{grupos.push({trabajo_id:it.trabajo_id,created_at:it.created_at,accion:it.accion,usuario_email:it.usuario_email,resumen:it.resumen,campos:[it]});}
  }

  return<div>
    <Back title="Historial" onBack={onBack}/>
    <div className="flex gap-1.5 flex-wrap mb-3">
      {["Todas","creado","editado","eliminado"].map(a=><Pill key={a} label={a==="Todas"?"Todas":HISTORIAL_ACCION_CFG[a].label} active={fAccion===a} onClick={()=>setFAccion(a)}/>)}
    </div>
    {usuarios.length>2&&<select className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white text-gray-600 mb-4" value={fUsuario} onChange={e=>setFUsuario(e.target.value)}>
      {usuarios.map(u=><option key={u} value={u}>{u==="Todos"?"Todos los usuarios":u}</option>)}
    </select>}
    {cargando&&<div className="text-center py-16 text-gray-400 text-sm">Cargando…</div>}
    {!cargando&&grupos.length===0&&<div className="text-center py-16 text-gray-400 text-sm">Sin movimientos registrados</div>}
    <div className="space-y-2">
      {grupos.map((g,i)=>{
        const cfg=HISTORIAL_ACCION_CFG[g.accion]||{icon:"•",label:g.accion,cls:"text-gray-600 bg-gray-100"};
        return<div key={i} className="bg-white border border-gray-100 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${cfg.cls}`}>{cfg.icon} {cfg.label}</span>
            <span className="text-[13px] font-semibold text-gray-800 truncate">{g.resumen}</span>
          </div>
          {g.accion==="editado"&&<div className="space-y-1 mb-2">
            {g.campos.map((c,j)=><div key={j} className="text-[12px] text-gray-600">
              <span className="font-semibold text-gray-500">{HISTORIAL_CAMPO_LABEL[c.campo]||c.campo}:</span>{" "}
              <span className="text-gray-400">{formatearValor(c.campo,c.valor_anterior)}</span>
              <span className="mx-1 text-gray-300">→</span>
              <span className="font-medium text-gray-800">{formatearValor(c.campo,c.valor_nuevo)}</span>
            </div>)}
          </div>}
          <div className="text-[11px] text-gray-400 flex items-center gap-1.5">
            <span>{g.usuario_email||"Desconocido"}</span>
            <span>·</span>
            <span>{new Date(g.created_at).toLocaleString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})}</span>
          </div>
        </div>;
      })}
    </div>
  </div>;
}
function Clientes({data,setData,onBack,toast}){
  const[cid,setCid]=useState(null);
  const[editando,setEditando]=useState(false);
  const[form,setForm]=useState({});
  const[showNew,setShowNew]=useState(false);
  const[busca,setBusca]=useState("");
  const[fAct,setFAct]=useState("Todos");
  const[orden,setOrden]=useState({campo:"nombre",dir:1});
  if(!cid){
    let list=[...data.clientes];
    if(busca.trim()){const q=busca.toLowerCase();list=list.filter(c=>c.nombre.toLowerCase().includes(q)||c.telefono?.includes(busca));}
    if(fAct==="Con activos")list=list.filter(c=>data.trabajos.some(t=>getClienteId(t)===c.id&&!["Completado","Cancelado"].includes(t.estado)));
    if(fAct==="Sin trabajos")list=list.filter(c=>!data.trabajos.some(t=>getClienteId(t)===c.id));
    const filas=list.map(c=>{
      const ts=data.trabajos.filter(t=>getClienteId(t)===c.id);
      const act=ts.filter(t=>!["Completado","Cancelado"].includes(t.estado)).length;
      const ing=ts.filter(t=>t.estado==="Completado").reduce((s,t)=>s+(getPrecioCliente(t)||0),0);
      return{...c,_trabajos:ts.length,_activos:act,_facturado:ing};
    });
    const ordenar=campo=>setOrden(o=>({campo,dir:o.campo===campo?-o.dir:1}));
    filas.sort((a,b)=>orden.campo==="facturado"?(a._facturado-b._facturado)*orden.dir:a.nombre.localeCompare(b.nombre)*orden.dir);
    const Flecha=({campo})=>orden.campo===campo?<span className="ml-1 text-gray-400">{orden.dir===1?"▾":"▴"}</span>:null;
    const conActivos=data.clientes.filter((c:any)=>data.trabajos.some((t:any)=>getClienteId(t)===c.id&&!["Completado","Cancelado"].includes(t.estado))).length;
    const factTotal=data.trabajos.filter((t:any)=>t.estado==="Completado").reduce((s:number,t:any)=>s+(getPrecioCliente(t)||0),0);
    return<div className="ui-page"><UiStyles/>
      <PageHeader titulo="Clientes" subtitulo={`${data.clientes.length} clientes · ${conActivos} con trabajos activos${filas.length!==data.clientes.length?` · mostrando ${filas.length}`:""}`} onBack={onBack}>
        <Boton variante="pri" icono="plus" onClick={()=>setShowNew(true)}>Nuevo cliente</Boton>
      </PageHeader>
      <KpiRow items={[{icono:"user",valor:data.clientes.length,etiqueta:"clientes en total"},{icono:"tool",valor:conActivos,etiqueta:"con trabajos activos"},{icono:"eur",valor:`${factTotal} €`,etiqueta:"facturado en total (sin IVA)"}]}/>
      <Controles>
        <Buscador value={busca} onChange={setBusca} placeholder="Buscar por nombre o teléfono"/>
        <Segmentado etiqueta="Filtrar clientes" value={fAct} onChange={setFAct} opciones={[{id:"Todos",label:"Todos"},{id:"Con activos",label:"Con activos"},{id:"Sin trabajos",label:"Sin trabajos"}]}/>
      </Controles>
      <Tarjeta className="ui-tbl"><div className="ui-scroll"><table className="ui-t">
        <thead><tr>
          <th className="sort" onClick={()=>ordenar("nombre")}>Cliente<Flecha campo="nombre"/></th>
          <th>Teléfono</th><th>Dirección</th><th className="r">Trabajos</th><th>Estado</th>
          <th className="r sort" onClick={()=>ordenar("facturado")}>Facturado<Flecha campo="facturado"/></th><th></th>
        </tr></thead>
        <tbody>
          {filas.map(c=><tr key={c.id} tabIndex={0} onClick={()=>setCid(c.id)} onKeyDown={e=>{if(e.key==="Enter")setCid(c.id);}}>
            <td><div className="ui-who"><Avatar nombre={c.nombre}/><div><b>{c.nombre}</b>{c.email&&<div className="text-[11px] text-gray-400 mt-0.5">{c.email}</div>}</div></div></td>
            <td className="whitespace-nowrap">{c.telefono||"—"}</td>
            <td className="max-w-[240px] truncate">{c.direccion||"—"}</td>
            <td className="r ui-num">{c._trabajos}</td>
            <td>{c._activos>0?<span className="ui-st w"><i/>{c._activos} activo{c._activos>1?"s":""}</span>:<span className="ui-st i">Sin activos</span>}</td>
            <td className="r">{c._facturado>0?<span className="ui-num">{c._facturado} €</span>:<span className="ui-mut">—</span>}</td>
            <td className="ui-go"><UiIcon n="chev" s={14}/></td>
          </tr>)}
        </tbody>
      </table></div>
      {filas.length===0&&<div className="ui-empty">Ningún cliente coincide con la búsqueda.</div>}</Tarjeta>
      {showNew&&<Modal title="Nuevo cliente" onClose={()=>setShowNew(false)}>
        {(()=>{const[f,setF]=useState({nombre:"",telefono:"",email:"",direccion:"",notas:""});return<><Fld label="Nombre *"><input className={S} value={f.nombre} onChange={e=>setF(x=>({...x,nombre:e.target.value}))}/></Fld><Fld label="Teléfono"><input className={S} value={f.telefono} onChange={e=>setF(x=>({...x,telefono:e.target.value}))}/></Fld><Fld label="Email"><input className={S} value={f.email} onChange={e=>setF(x=>({...x,email:e.target.value}))}/></Fld><Fld label="Dirección"><input className={S} value={f.direccion} onChange={e=>setF(x=>({...x,direccion:e.target.value}))}/></Fld><Fld label="Notas"><textarea className={S} rows={2} value={f.notas} onChange={e=>setF(x=>({...x,notas:e.target.value}))}/></Fld><button onClick={async()=>{if(!f.nombre.trim())return;const saved=await dbSaveCliente({...f,creado:hoy()});if(saved){setData(d=>({...d,clientes:[...d.clientes,saved]}));setShowNew(false);toast("✅ Cliente creado");}}} className="w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-2.5 rounded-xl font-bold text-sm transition">Guardar</button></>;})()}
      </Modal>}
    </div>;
  }
  const cl=data.clientes.find(c=>c.id===cid);
  const hist=data.trabajos.filter(t=>getClienteId(t)===cid).sort((a,b)=>b.id-a.id);
  const ing=hist.filter(t=>t.estado==="Completado").reduce((s,t)=>s+(getPrecioCliente(t)||0),0);
  const act=hist.filter(t=>!["Completado","Cancelado"].includes(t.estado)).length;
  if(editando)return<div className="ui-page"><UiStyles/>
    <PageHeader titulo={`Editar — ${cl?.nombre}`} onBack={()=>setEditando(false)}/>
    <Tarjeta className="ui-pad mt-4">
    <Fld label="Nombre *"><input className={S} value={form.nombre||""} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))}/></Fld>
    <Fld label="Teléfono"><input className={S} value={form.telefono||""} onChange={e=>setForm(f=>({...f,telefono:e.target.value}))}/></Fld>
    <Fld label="Email"><input className={S} value={form.email||""} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/></Fld>
    <Fld label="Dirección"><input className={S} value={form.direccion||""} onChange={e=>setForm(f=>({...f,direccion:e.target.value}))}/></Fld>
    <Fld label="Notas"><textarea className={S} rows={3} value={form.notas||""} onChange={e=>setForm(f=>({...f,notas:e.target.value}))}/></Fld>
    <div className="flex gap-2">
      <button onClick={async()=>{const saved=await dbSaveCliente(form);if(saved){setData(d=>({...d,clientes:d.clientes.map(c=>c.id===cid?saved:c)}));setEditando(false);toast("✅ Guardado");}}} className="flex-1 bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-2.5 rounded-xl font-bold text-sm transition">Guardar</button>
      <button onClick={async()=>{if(!confirm(`¿Eliminar a ${cl?.nombre}?`))return;await supabase.from('clientes').delete().eq('id',cid);setData(d=>({...d,clientes:d.clientes.filter(c=>c.id!==cid)}));setCid(null);}} className="bg-red-50 text-red-500 px-4 py-2.5 rounded-xl text-sm">Eliminar</button>
    </div>
    </Tarjeta>
  </div>;
  return<div className="ui-page"><UiStyles/>
    <PageHeader titulo={cl?.nombre} subtitulo={`${act} ${act===1?"trabajo activo":"trabajos activos"} · ${hist.length} en total`} onBack={()=>setCid(null)}>
      <Boton onClick={()=>{setForm({...cl});setEditando(true);}}>Editar</Boton>
    </PageHeader>
    <div className="ui-card p-4 mt-4 mb-2">
      <div className="grid grid-cols-2 gap-3 text-sm mb-3"><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Teléfono</div><div className="font-semibold">{cl?.telefono||"—"}</div></div><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Email</div><div className="font-semibold text-xs break-all">{cl?.email||"—"}</div></div></div>
      {cl?.direccion&&<div className="text-xs text-gray-500 mb-2">📍 {cl.direccion}</div>}
      {cl?.notas&&<div className="text-xs text-gray-400 bg-gray-50 rounded-lg p-2 mb-3">📝 {cl.notas}</div>}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-amber-50 rounded-xl p-2 text-center"><div className="font-black text-amber-700">{act}</div><div className="text-[10px] text-amber-600">Activos</div></div>
        <div className="bg-emerald-50 rounded-xl p-2 text-center"><div className="font-black text-emerald-700">{ing}€</div><div className="text-[10px] text-emerald-600">Facturado</div></div>
        <div className="bg-blue-50 rounded-xl p-2 text-center"><div className="font-black text-blue-700">{hist.length}</div><div className="text-[10px] text-blue-600">Total</div></div>
      </div>
    </div>
    <SeccionEtiqueta>Historial de trabajos</SeccionEtiqueta>
    {hist.length===0&&<p className="text-sm text-blue-200 text-center py-8">Sin trabajos registrados</p>}
    <div className="space-y-2">{hist.map(t=><div key={t.id} className="bg-white border border-gray-100 rounded-2xl p-3 shadow-sm"><div className="flex items-start justify-between gap-2 mb-1"><div><div className="font-semibold text-sm text-gray-800">{t.tipo}</div><div className="text-xs text-gray-500 truncate">{t.descripcion}</div></div><Badge text={t.estado}/></div><div className="flex items-center gap-2"><OrigenTag id={t.origen}/><span className="text-[10px] text-gray-400">📅 {fmt(t.fecha)}</span>{getPrecioCliente(t)&&<span className="text-xs font-bold text-emerald-700 ml-auto">{getPrecioCliente(t)}€</span>}</div></div>)}</div>
  </div>;
}

function Colaboradores({data,setData,onBack,toast}){
  const[coid,setCoid]=useState(null);
  const[editando,setEditando]=useState(false);
  const[form,setForm]=useState({});
  const[showNew,setShowNew]=useState(false);
  const[busca,setBusca]=useState("");
  const[fEsp,setFEsp]=useState("Todas");
  const[fEst,setFEst]=useState("Todos");
  const[fZona,setFZona]=useState("Todas");
 const[tab,setTab]=useState("activos");
  const[solicitudes,setSolicitudes]=useState([]);
  const[filtroSol,setFiltroSol]=useState("Pendiente");
  useEffect(()=>{
    supabase.from('solicitudes_colaborador').select('*').order('creado',{ascending:false}).then(({data})=>setSolicitudes(data||[]));
  },[]);
  const pendientes=solicitudes.filter(s=>s.estado==="Pendiente").length;
  const zonas=["Todas",...[...new Set(data.colaboradores.map(c=>c.zona).filter(Boolean))]];
  const FormColab=({ini,onSave,onCancel})=>{
    const[f,setF]=useState(ini||{nombre:"",especialidades:[TIPOS[0]],telefono:"",whatsapp:"",activo:true,zona:"",disponibilidad:[0,1,2,3,4],valoracion:5,trabajosCompletados:0});
    const tE=t=>setF(x=>({...x,especialidades:x.especialidades?.includes(t)?x.especialidades.filter(e=>e!==t):[...(x.especialidades||[]),t]}));
    const tD=i=>setF(x=>({...x,disponibilidad:x.disponibilidad?.includes(i)?x.disponibilidad.filter(d=>d!==i):[...(x.disponibilidad||[]),i]}));
    return<div>
      <Fld label="Nombre *"><input className={S} value={f.nombre||""} onChange={e=>setF(x=>({...x,nombre:e.target.value}))}/></Fld>
<Fld label="Teléfono"><input className={S} value={f.whatsapp||""} onChange={e=>setF(x=>({...x,whatsapp:e.target.value,telefono:e.target.value}))} placeholder="34666..."/></Fld>
      <Fld label="Email *"><input className={S} type="email" value={f.email||""} onChange={e=>setF(x=>({...x,email:e.target.value}))} placeholder="colaborador@email.com"/></Fld>
      <Fld label="Zona"><input className={S} value={f.zona||""} onChange={e=>setF(x=>({...x,zona:e.target.value}))}/></Fld>
      <Fld label="Especialidades"><div className="flex flex-wrap gap-1.5">{TIPOS.map(t=><button key={t} type="button" onClick={()=>tE(t)} className={`text-xs px-2.5 py-1 rounded-full border transition ${f.especialidades?.includes(t)?"bg-[#1E3A5F] text-white border-[#1E3A5F]":"bg-white text-gray-500 border-gray-200 hover:border-[#1E3A5F]"}`}>{t}</button>)}</div></Fld>
      <Fld label="Disponibilidad"><div className="flex gap-1.5">{DIAS.map((d,i)=><button key={i} type="button" onClick={()=>tD(i)} className={`flex-1 text-[10px] py-2 rounded-lg font-bold transition ${f.disponibilidad?.includes(i)?"bg-emerald-500 text-white":"bg-gray-100 text-gray-400"}`}>{d}</button>)}</div></Fld>
      <Fld label="Estado"><label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!f.activo} onChange={e=>setF(x=>({...x,activo:e.target.checked}))} className="accent-[#1E3A5F] w-4 h-4"/><span className="text-sm text-gray-700">Colaborador activo</span></label></Fld>
      <div className="flex gap-2"><button onClick={()=>onSave(f)} className="flex-1 bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-2.5 rounded-xl font-bold text-sm transition">Guardar</button>{onCancel&&<button onClick={onCancel} className="px-4 py-2.5 border border-gray-200 text-gray-500 rounded-xl text-sm">Cancelar</button>}</div>
    </div>;
  };
  if(!coid){
    let list=[...data.colaboradores];
    if(busca.trim()){const q=busca.toLowerCase();list=list.filter(c=>c.nombre.toLowerCase().includes(q)||c.zona?.toLowerCase().includes(q)||c.telefono?.includes(busca)||c.whatsapp?.includes(busca));}
    if(fEsp!=="Todas")list=list.filter(c=>c.especialidades?.includes(fEsp));
    if(fEst==="Activo")list=list.filter(c=>c.activo);
    if(fEst==="Inactivo")list=list.filter(c=>!c.activo);
    if(fZona!=="Todas")list=list.filter(c=>c.zona===fZona);
    const filas=list.map(c=>{
      const act=data.trabajos.filter(t=>getColabId(t)===c.id&&["Presupuestando","Aceptado","En curso"].includes(t.estado)).length;
      const pag=data.trabajos.filter(t=>getColabId(t)===c.id&&t.estado==="Completado").reduce((s,t)=>s+(getPresupColab(t)||0),0);
      return{...c,_act:act,_pag:pag};
    });
    const totalAct=data.colaboradores.filter((c:any)=>c.activo).length;
    const totalCurso=data.trabajos.filter((t:any)=>getColabId(t)&&["Presupuestando","Aceptado","En curso"].includes(t.estado)).length;
    const totalPag=data.trabajos.filter((t:any)=>getColabId(t)&&t.estado==="Completado").reduce((s:number,t:any)=>s+(getPresupColab(t)||0),0);
    return<div className="ui-page"><UiStyles/>
      <PageHeader titulo="Colaboradores" subtitulo={`${data.colaboradores.length} colaboradores · ${totalAct} activos${filas.length!==data.colaboradores.length?` · mostrando ${filas.length}`:""}`} onBack={onBack}>
        <Boton icono="link" onClick={()=>{navigator.clipboard.writeText("https://domia-crm-two.vercel.app/alta-colaborador").then(()=>toast("📋 Enlace de alta copiado"));}}>Copiar enlace de alta</Boton>
        <Boton variante="pri" icono="plus" onClick={()=>setShowNew(true)}>Nuevo colaborador</Boton>
      </PageHeader>
      <Tabs tabs={[{id:"activos",label:"Colaboradores",count:data.colaboradores.length},{id:"solicitudes",label:"Solicitudes",count:pendientes}]} value={tab} onChange={setTab}/>
      <KpiRow items={[{icono:"user",valor:totalAct,etiqueta:"colaboradores activos"},{icono:"tool",valor:totalCurso,etiqueta:"trabajos en curso"},{icono:"eur",valor:`${totalPag} €`,etiqueta:"pagado en total"}]}/>
      {tab==="solicitudes"&&<div className="space-y-2">
        <Controles><Segmentado etiqueta="Estado de la solicitud" value={filtroSol} onChange={setFiltroSol} opciones={[{id:"Pendiente",label:"Pendientes"},{id:"Validado",label:"Validadas"},{id:"Rechazado",label:"Rechazadas"},{id:"Todas",label:"Todas"}]}/></Controles>
        {solicitudes.filter(s=>filtroSol==="Todas"||s.estado===filtroSol).length===0&&<Tarjeta><div className="ui-empty">Sin solicitudes</div></Tarjeta>}
        {solicitudes.filter(s=>filtroSol==="Todas"||s.estado===filtroSol).map(s=><div key={s.id} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
          <div className="flex items-start justify-between mb-2">
            <div><div className="font-bold text-gray-800">{s.nombre}</div><div className="text-xs text-gray-500">{s.telefono} · {s.email}</div></div>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${s.estado==="Pendiente"?"bg-amber-100 text-amber-700":s.estado==="Validado"?"bg-emerald-100 text-emerald-700":"bg-gray-100 text-gray-400"}`}>{s.estado}</span>
          </div>
          <div className="text-xs text-gray-600 mb-1">🔧 {s.especialidades}</div>
          {s.zona&&<div className="text-xs text-gray-400">📍 {s.zona}</div>}
          {s.experiencia&&<div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-2 mt-2">{s.experiencia}</div>}
          {s.estado==="Pendiente"&&<div className="flex gap-2 mt-3">
            <button onClick={async()=>{
const existe=data.colaboradores.find(c=>c.email&&s.email&&c.email.toLowerCase().trim()===s.email.toLowerCase().trim());
              if(existe){
                if(!confirm(`Ya existe un colaborador con el email ${s.email} (${existe.nombre}). ¿Marcar esta solicitud como validada sin crear un duplicado?`)){return;}
                await supabase.from('solicitudes_colaborador').update({estado:"Validado"}).eq('id',s.id);
                setSolicitudes(prev=>prev.map(x=>x.id===s.id?{...x,estado:"Validado"}:x));
                toast("✅ Solicitud validada (colaborador ya existía)");
                return;
              }
              const nuevoColab={nombre:s.nombre,telefono:s.telefono,whatsapp:s.telefono.replace('+',''),email:s.email,especialidades:s.especialidades.split(", "),activo:true,zona:s.zona,disponibilidad:[0,1,2,3,4],valoracion:5,trabajosCompletados:0};      const saved=await dbSaveColab(nuevoColab);
              if(saved){
                setData(d=>({...d,colaboradores:[...d.colaboradores,saved]}));
                await supabase.from('solicitudes_colaborador').update({estado:"Validado"}).eq('id',s.id);
                setSolicitudes(prev=>prev.map(x=>x.id===s.id?{...x,estado:"Validado"}:x));
                try{
                  await fetch("https://opijkazhbktiikdzbanb.supabase.co/functions/v1/invitar-colaborador",{
                    method:"POST",
                    headers:{"Content-Type":"application/json"},
                    body:JSON.stringify({email:s.email,nombre:s.nombre}),
                  });
                  toast("✅ Colaborador creado e invitado por email");
                }catch(err){
                  toast("✅ Colaborador creado (fallo al enviar invitación)");
                }
              }
            }} className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold py-2 rounded-xl transition">✅ Validar y crear colaborador</button>
            <button onClick={async()=>{await supabase.from('solicitudes_colaborador').update({estado:"Rechazado"}).eq('id',s.id);setSolicitudes(prev=>prev.map(x=>x.id===s.id?{...x,estado:"Rechazado"}:x));}} className="bg-red-50 text-red-500 text-xs font-bold px-3 rounded-xl">Rechazar</button>
          </div>}
        </div>)}
      </div>}
      {tab==="activos"&&<>
      <Controles>
        <Buscador value={busca} onChange={setBusca} placeholder="Nombre, zona o teléfono"/>
        <Selector etiqueta="Especialidad" value={fEsp} onChange={setFEsp}><option value="Todas">Todas las especialidades</option>{TIPOS.map(t=><option key={t} value={t}>{t}</option>)}</Selector>
        {zonas.length>1&&<Selector etiqueta="Zona" value={fZona} onChange={setFZona}>{zonas.map(z=><option key={String(z)} value={String(z)}>{z==="Todas"?"Todas las zonas":String(z)}</option>)}</Selector>}
        <Segmentado etiqueta="Estado" value={fEst} onChange={setFEst} opciones={[{id:"Todos",label:"Todos"},{id:"Activo",label:"Activos"},{id:"Inactivo",label:"Inactivos"}]}/>
      </Controles>
      <Tarjeta className="ui-tbl"><div className="ui-scroll"><table className="ui-t">
        <thead><tr><th>Colaborador</th><th>Teléfono</th><th>Zona</th><th>Disponibilidad</th><th className="r">En curso</th><th className="r">Pagado</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          {filas.map(c=><tr key={c.id} tabIndex={0} onClick={()=>setCoid(c.id)} onKeyDown={e=>{if(e.key==="Enter")setCoid(c.id);}} className={c.activo?"":"off"}>
            <td><div className="ui-who"><Avatar nombre={c.nombre}/><div><b>{c.nombre}</b>{c.especialidades?.length>0&&<div className="ui-chips">{c.especialidades.map(e=><span key={e} className="ui-chip">{e}</span>)}</div>}</div></div></td>
            <td>{c.telefono||c.whatsapp||"—"}</td>
            <td>{c.zona||"—"}</td>
            <td><span className="ui-days">{DIAS.map((d,i)=><span key={i} className={`ui-d${c.disponibilidad?.includes(i)?" on":""}`}>{d}</span>)}</span></td>
            <td className="r ui-num">{c._act}</td>
            <td className="r">{c._pag>0?<span className="ui-num">{c._pag} €</span>:<span className="ui-mut">—</span>}</td>
            <td><EstadoActivo activo={!!c.activo}/></td>
            <td className="ui-go"><UiIcon n="chev" s={14}/></td>
          </tr>)}
        </tbody>
      </table></div>
      {filas.length===0&&<div className="ui-empty">Ningún colaborador coincide con la búsqueda.</div>}</Tarjeta>
{showNew&&<Modal title="Nuevo colaborador" onClose={()=>setShowNew(false)}><FormColab onSave={async f=>{if(!f.nombre.trim())return;if(!f.email||!f.email.trim()){alert("El email es obligatorio");return;}const dup=data.colaboradores.find(c=>c.email&&c.email.toLowerCase().trim()===f.email.toLowerCase().trim());if(dup){alert(`Ya existe un colaborador con ese email: ${dup.nombre}`);return;}const saved=await dbSaveColab(f);if(saved){setData(d=>({...d,colaboradores:[...d.colaboradores,saved]}));setShowNew(false);toast("✅ Colaborador creado");}}} onCancel={()=>setShowNew(false)}/></Modal>}      </>}
    </div>;
  }
  const co=data.colaboradores.find(x=>x.id===coid);
  const ts=data.trabajos.filter(t=>getColabId(t)===coid).sort((a,b)=>b.id-a.id);
  const act=ts.filter(t=>["Presupuestando","Aceptado","En curso"].includes(t.estado)).length;
  const done=ts.filter(t=>t.estado==="Completado").length;
  const pag=ts.filter(t=>t.estado==="Completado").reduce((s,t)=>s+(getPresupColab(t)||0),0);
  if(editando)return<div className="ui-page"><UiStyles/>
    <PageHeader titulo={`Editar — ${co?.nombre}`} onBack={()=>setEditando(false)}/>
    <Tarjeta className="ui-pad mt-4">
    <FormColab ini={form} onSave={async f=>{const saved=await dbSaveColab({...f,id:coid});if(saved){setData(d=>({...d,colaboradores:d.colaboradores.map(x=>x.id===coid?saved:x)}));setEditando(false);toast("✅ Guardado");}}} onCancel={()=>setEditando(false)}/>
<button onClick={async()=>{const trabajosAsignados=data.trabajos.filter(t=>getColabId(t)===coid);const activos=trabajosAsignados.filter(t=>!["Completado","Cancelado"].includes(t.estado));if(activos.length>0){if(!confirm(`⚠️ ATENCIÓN: ${co?.nombre} tiene ${activos.length} trabajo(s) activo(s) asignado(s). Si lo eliminas, esos trabajos quedarán SIN colaborador.\n\n¿Seguro que quieres eliminarlo?`))return;}else if(trabajosAsignados.length>0){if(!confirm(`${co?.nombre} tiene ${trabajosAsignados.length} trabajo(s) en su historial (ya completados). ¿Eliminar de todas formas?`))return;}else{if(!confirm(`¿Eliminar a ${co?.nombre}?`))return;}await supabase.from('colaboradores').delete().eq('id',coid);setData(d=>({...d,colaboradores:d.colaboradores.filter(x=>x.id!==coid)}));setCoid(null);toast("Colaborador eliminado");}} className="w-full mt-2 bg-red-50 text-red-500 py-2.5 rounded-xl text-sm hover:bg-red-100 transition">Eliminar colaborador</button>
    </Tarjeta>
  </div>;
  return<div className="ui-page"><UiStyles/>
    <PageHeader titulo={co?.nombre} subtitulo={`${co?.activo?"Activo":"Inactivo"}${co?.zona?` · ${co.zona}`:""}`} onBack={()=>setCoid(null)}>
      <Boton onClick={()=>{setForm({...co});setEditando(true);}}>Editar</Boton>
    </PageHeader>
    <div className="ui-card p-4 mt-4 mb-2">
      <div className="flex flex-wrap items-center gap-2 mb-3"><span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${co?.activo?"bg-emerald-100 text-emerald-700":"bg-gray-100 text-gray-400"}`}>{co?.activo?"Activo":"Inactivo"}</span>{co?.especialidades?.map(e=><span key={e} className="text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-semibold border border-blue-100">{e}</span>)}</div>
      <div className="grid grid-cols-2 gap-3 text-sm mb-3"><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Teléfono</div><div className="font-semibold">{co?.telefono||co?.whatsapp||"—"}</div></div><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Zona</div><div className="font-semibold">{co?.zona||"—"}</div></div></div>
      <div className="text-[10px] text-gray-400 font-bold uppercase mb-1.5">Disponibilidad</div>
      <div className="flex gap-1 mb-3">{DIAS.map((d,i)=><span key={i} className={`flex-1 text-[10px] py-1.5 flex items-center justify-center rounded-lg font-bold ${co?.disponibilidad?.includes(i)?"bg-emerald-100 text-emerald-600":"bg-gray-100 text-gray-300"}`}>{d}</span>)}</div>
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-violet-50 rounded-xl p-2 text-center"><div className="font-black text-violet-700">{act}</div><div className="text-[10px] text-violet-600">Activos</div></div>
        <div className="bg-emerald-50 rounded-xl p-2 text-center"><div className="font-black text-emerald-700">{done}</div><div className="text-[10px] text-emerald-600">Completados</div></div>
        <div className="bg-red-50 rounded-xl p-2 text-center"><div className="font-black text-red-600">{pag}€</div><div className="text-[10px] text-red-500">Pagado</div></div>
      </div>
{co?.whatsapp&&<button onClick={()=>window.open(`https://wa.me/${co.whatsapp.replace(/\s/g,'')}`,"_blank")} className="w-full mt-3 bg-green-500 hover:bg-green-600 text-white text-sm font-bold py-2.5 rounded-xl transition">📱 Abrir WhatsApp</button>}
      {co?.email&&<button onClick={async()=>{if(!confirm(`¿Enviar acceso al portal a ${co.email}?`))return;try{const r=await fetch("https://opijkazhbktiikdzbanb.supabase.co/functions/v1/invitar-colaborador",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:co.email,nombre:co.nombre})});if(r.ok)toast("📧 Acceso enviado por email");else toast("Error al enviar el acceso");}catch(err){toast("Error al enviar el acceso");}}} className="w-full mt-2 bg-[#1E3A5F] hover:bg-[#152d4a] text-white text-sm font-bold py-2.5 rounded-xl transition">📧 Enviar acceso al portal</button>}
    </div>
    <SeccionEtiqueta>Trabajos asignados</SeccionEtiqueta>
    {ts.length===0&&<p className="text-sm text-blue-200 text-center py-6">Sin trabajos asignados</p>}
    <div className="space-y-2">{ts.map(t=>{const cl=data.clientes.find(c=>c.id===getClienteId(t));return<div key={t.id} className="bg-white border border-gray-100 rounded-xl p-3 shadow-sm flex items-center gap-2"><div className="flex-1 min-w-0"><div className="font-semibold text-sm text-gray-800">{t.tipo}</div><div className="text-xs text-gray-500 truncate">{cl?.nombre} · {fmt(t.fecha)}</div></div><div className="flex items-center gap-2">{getPresupColab(t)&&<span className="text-xs font-bold text-red-500">{getPresupColab(t)}€</span>}<Badge text={t.estado}/></div></div>;})}</div>
  </div>;
}
// Las partidas guardan las líneas del presupuesto principal y, aparte, los presupuestos parciales (tipo "parcial").
// Van en este campo y no en las notas porque las notas llegan al portal del colaborador.
const lineasPresupuesto=(partidas:any):any[]=>(Array.isArray(partidas)?partidas:[]).filter((p:any)=>p.tipo!=="parcial");
const presupuestosParciales=(partidas:any):any[]=>(Array.isArray(partidas)?partidas:[]).filter((p:any)=>p.tipo==="parcial");
const margenPorTramo=(totalColab:number)=>totalColab>=15000?20:totalColab>=5000?25:30;
const margenDeLinea=(p:any,margen:number)=>p.margenLinea!==null&&p.margenLinea!==undefined?+p.margenLinea:margen;

async function crearPDFDomia({partidas,margen,iva,clienteNombre,titulo=""}:{partidas:any[],margen:number,iva:number,clienteNombre:string,titulo?:string}){
    const fecha=new Date().toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});
    const doc=new jsPDF();
    const azul="#1E3A5F";

    try{
      const logoResp=await fetch('https://opijkazhbktiikdzbanb.supabase.co/storage/v1/object/public/fotos-demandas/logo-domia.png');
      const logoBlob=await logoResp.blob();
      const logoBase64=await new Promise<string>((res)=>{const r=new FileReader();r.onload=()=>res(r.result as string);r.readAsDataURL(logoBlob);});
      doc.addImage(logoBase64,'PNG',75,10,60,45);
    }catch(e){
      doc.setFontSize(24);
      doc.setTextColor(30,58,95);
      doc.text("DOMIA SERVICES",105,25,{align:"center"});
    }
    doc.setFontSize(9);
    doc.setTextColor(150,150,150);
    doc.text("685 917 059 · Elche, Alicante",105,60,{align:"center"});

   doc.setFontSize(20);
    doc.setTextColor(30,58,95);
    doc.text("PRESUPUESTO",105,75,{align:"center"});
    if(titulo){doc.setFontSize(11);doc.setTextColor(90,90,90);doc.text(titulo,105,81,{align:"center"});}

    doc.setFontSize(10);
    doc.setTextColor(80,80,80);
    doc.text(`Cliente: ${clienteNombre}`,195,87,{align:"right"});
    doc.text(fecha,195,93,{align:"right"});

    doc.setFillColor(30,58,95);
    doc.rect(15,102,180,8,"F");
    doc.setTextColor(255,255,255);
    doc.setFontSize(10);
    doc.text("Descripción",18,107.5);
  doc.text("Cant.",156,107.5,{align:"right"});
    doc.text("P. Unit.",174,107.5,{align:"right"});
    doc.text("Importe",192,107.5,{align:"right"});
   let y=118;
    doc.setTextColor(60,60,60);
    doc.setFontSize(10);
    const notas_pdf:any[]=[];
    partidas.filter(p=>p.desc).forEach(p=>{
const lineas=doc.splitTextToSize(p.desc,p.tipo==="normal"||!p.tipo?118:175);
      const alturaNecesaria=lineas.length*5+4;
      if(y+alturaNecesaria>260){doc.addPage();y=25;doc.setFontSize(10);}
      if(p.tipo==="seccion"){
        
       doc.setFontSize(10);
        doc.setFont(undefined,"bold");
        doc.setTextColor(30,58,95);
        doc.text(lineas,18,y);
        doc.setDrawColor(30,58,95);
        doc.setLineWidth(0.5);
        doc.line(15,y+2,195,y+2);
        doc.setLineWidth(0.2);
        doc.setFont(undefined,"normal");
        y+=alturaNecesaria;
      } else if(p.tipo==="nota"){
        notas_pdf.push(lineas);
      } else {
        const ml=p.margenLinea!==null&&p.margenLinea!==undefined?+p.margenLinea:margen;
        doc.setTextColor(60,60,60);
        doc.text(lineas,18,y);
        const cant=+p.cantidad||1;
        const prec=+p.precio||0;
const importeLinea=Math.round(prec*(1+ml/100)*100)/100*cant;
        const precioUnitCliente=Math.round(prec*(1+ml/100)*100)/100;
        doc.text(`${cant}`,156,y,{align:"right"});
        doc.text(eur(precioUnitCliente),174,y,{align:"right"});
        doc.text(eur(importeLinea),192,y,{align:"right"});
        y+=alturaNecesaria;
        
      }
    });
    if(y>235){doc.addPage();y=25;}

   const base=partidas.reduce((s,p)=>{if(p.tipo==="seccion"||p.tipo==="nota")return s;const ml=p.margenLinea!==null&&p.margenLinea!==undefined?+p.margenLinea:margen;const cant=+p.cantidad||1;const prec=+p.precio||0;return s+Math.round(prec*(1+ml/100)*100)/100*cant;},0);
    const importeIva=Math.round(base*iva/100*100)/100;
    const totalConIva=Math.round((base+importeIva)*100)/100;
    y+=6;
    doc.setFontSize(10);
    doc.setTextColor(90,90,90);
   doc.text("Base imponible",150,y,{align:"right"});
    doc.text(eur(base),192,y,{align:"right"});
    y+=7;
    doc.text(`IVA (${iva}%)`,150,y,{align:"right"});
    doc.text(eur(importeIva),192,y,{align:"right"});
    y+=4;
    doc.setDrawColor(30,58,95);
    doc.setLineWidth(0.5);
    doc.line(120,y,192,y);
    y+=8;
    doc.setFontSize(14);
    doc.setTextColor(30,58,95);
    doc.setFont(undefined,"bold");
    doc.text("TOTAL",150,y,{align:"right"});
    doc.text(eur(totalConIva),192,y,{align:"right"});
    doc.setFont(undefined,"normal");
    y+=6;
    const validez=new Date();validez.setDate(validez.getDate()+30);
    doc.setFontSize(8);
    doc.setTextColor(150,150,150);
    doc.text(`Válido hasta el ${validez.toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"})}`,192,y,{align:"right"});
    y+=6;
   if(notas_pdf.length>0){
      y+=10;
      doc.setFontSize(10);
      doc.setFont(undefined,"bold");
      doc.setTextColor(30,58,95);
      doc.text("Observaciones",18,y);
      doc.setDrawColor(30,58,95);
      doc.setLineWidth(0.5);
      doc.line(15,y+2,195,y+2);
      doc.setLineWidth(0.2);
      doc.setFont(undefined,"normal");
      y+=8;
      doc.setFontSize(9);
      doc.setTextColor(80,80,80);
      notas_pdf.forEach(n=>{
        if(y>270){doc.addPage();y=25;}
        doc.text(n,18,y);
        y+=n.length*5+2;
      });
    }
    y+=34;
    doc.setFontSize(10);
    doc.setTextColor(60,60,60);
   doc.text("Forma de pago:",15,y);
    doc.setFontSize(9);
    doc.setTextColor(100,100,100);
    if(base<=5000){
      doc.text(`• Entrega inicial del 50% (${eur(Math.round(totalConIva*0.5*100)/100)}) antes de empezar el trabajo.`,18,y+7);
      doc.text(`• Entrega final del 50% (${eur(Math.round(totalConIva*0.5*100)/100)}) al finalizar.`,18,y+13);
    }else{
      doc.text(`• Entrega inicial del 40% (${eur(Math.round(totalConIva*0.4*100)/100)}) antes de empezar el trabajo.`,18,y+7);
      doc.text(`• Entrega del 40% (${eur(Math.round(totalConIva*0.4*100)/100)}) a mitad del trabajo.`,18,y+13);
      doc.text(`• Entrega final del 20% (${eur(Math.round(totalConIva*0.2*100)/100)}) al finalizar.`,18,y+19);
    }

    y+=30;
    doc.setFontSize(8);
    doc.setTextColor(150,150,150);
    const cond=doc.splitTextToSize("Este presupuesto tiene una validez de 30 días. Todo trabajo no especificado será presupuestado a parte.",175);
    doc.text(cond,15,y);

    doc.setFontSize(8);
    doc.setTextColor(150,150,150);
    doc.text("DOMIA SERVICES · 685 917 059 · Elche, Alicante",105,285,{align:"center"});

    const totalPaginas=doc.internal.getNumberOfPages();
    for(let p=1;p<=totalPaginas;p++){
      doc.setPage(p);
      doc.setFontSize(8);
      doc.setTextColor(150,150,150);
      doc.text(`Página ${p} de ${totalPaginas}`,105,292,{align:"center"});
    }
    return{doc,base,totalConIva};
}

// Presupuesto de solo algunas partidas. No cambia el presupuesto principal, ni el precio, el estado o el plan de cobro.
function PresupuestoParcial({t,cl,setData,toast}:any){
  const lineas=lineasPresupuesto(t.partidas);
  const parciales=presupuestosParciales(t.partidas);
  const[abierto,setAbierto]=useState(false);
  const[nombre,setNombre]=useState("");
  const[marcadas,setMarcadas]=useState<number[]>([]);
  const[margenEscrito,setMargenEscrito]=useState<string|null>(null);
  const[ocupado,setOcupado]=useState(false);
  const esLinea=(p:any)=>p.tipo!=="seccion"&&p.tipo!=="nota"&&!!p.desc;
  if(!parciales.length&&!lineas.some((p:any)=>esLinea(p)&&+p.precio>0))return null;

  // Margen del principal: se deduce de su precio, porque el margen general escrito a mano no se guarda aparte
  const coste=(p:any)=>(+p.cantidad||1)*(+p.precio||0);
  const tramo=margenPorTramo(lineas.reduce((s:number,p:any)=>s+Math.round(coste(p)),0));
  const propio=(p:any)=>p.margenLinea!==null&&p.margenLinea!==undefined;
  const conMargen=lineas.filter(propio).reduce((s:number,p:any)=>s+coste(p)*(1+margenDeLinea(p,0)/100),0);
  const sinMargen=lineas.filter((p:any)=>!propio(p)).reduce((s:number,p:any)=>s+coste(p),0);
  const deducido=sinMargen>0&&+getPrecioCliente(t)>0?((+getPrecioCliente(t)-conMargen)/sinMargen-1)*100:-1;
  const margenPrincipal=deducido>=0&&deducido<=200?(Math.abs(deducido-Math.round(deducido))<0.2?Math.round(deducido):Math.round(deducido*10)/10):tramo;
  const margen=margenEscrito!==null&&margenEscrito!==""?+margenEscrito:margenPrincipal;
  const iva=t.iva??21;
  const importe=(p:any)=>Math.round((+p.precio||0)*(1+margenDeLinea(p,margen)/100)*100)/100*(+p.cantidad||1);
  const base=marcadas.reduce((s,i)=>s+(lineas[i]&&esLinea(lineas[i])?importe(lineas[i]):0),0);
  const total=Math.round((base+Math.round(base*iva/100*100)/100)*100)/100;

  // Líneas de una sección: las que van detrás de ella hasta la siguiente
  const deSeccion=(i:number)=>{const r:number[]=[];for(let k=i+1;k<lineas.length&&lineas[k].tipo!=="seccion";k++)if(esLinea(lineas[k])&&lineas[k].tipo!=="nota")r.push(k);return r;};
  const marcar=(ids:number[],si:boolean)=>setMarcadas(m=>si?[...m.filter(x=>!ids.includes(x)),...ids]:m.filter(x=>!ids.includes(x)));
  const hayLineas=marcadas.some(i=>lineas[i]&&esLinea(lineas[i]));

  // Solo se tocan partidas e historial, leyendo antes lo último guardado
  const guardar=async(cambiar:(partidas:any[])=>any[],texto:string)=>{
    const{data:actual,error:errLee}=await supabase.from('trabajos').select('partidas,historial').eq('id',t.id).single();
    if(errLee||!actual){toast("No se pudo guardar");return false;}
    const partidas=cambiar(Array.isArray(actual.partidas)?actual.partidas:[]);
    const historial=JSON.stringify([...getHistorial(actual),{ts:now(),txt:texto,tipo:"presupuesto"}]);
    const{data:filas,error}=await supabase.from('trabajos').update({partidas,historial}).eq('id',t.id).select();
    if(error||!filas?.[0]){toast("No se pudo guardar");return false;}
    await registrarHistorial([{trabajo_id:t.id,accion:'editado',campo:'partidas',valor_anterior:valorParaHistorial(actual.partidas),valor_nuevo:valorParaHistorial(partidas),resumen:`${t.tipo||''} · #${t.id}`}]);
    setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===t.id?{...x,partidas:filas[0].partidas,historial:filas[0].historial}:x)}));
    return true;
  };

  const generar=async()=>{
    if(!hayLineas){toast("Marca al menos una partida");return;}
    setOcupado(true);
    try{
      const titulo=nombre.trim()||"Parcial";
      // Las secciones entran solas si llevan alguna línea marcada
      const elegidas=lineas.filter((p:any,i:number)=>p.tipo==="seccion"?deSeccion(i).some(k=>marcadas.includes(k)):marcadas.includes(i));
      const{doc,base,totalConIva}=await crearPDFDomia({partidas:elegidas,margen,iva,clienteNombre:cl?.nombre||"",titulo});
      const blob=doc.output("blob");
      window.open(URL.createObjectURL(blob),"_blank");
      const archivo=`domia_presupuesto_parcial_${t.id}_${Date.now()}.pdf`;
      const{data:up}=await supabase.storage.from('fotos-demandas').upload(archivo,blob,{contentType:'application/pdf',upsert:false});
      if(!up){toast("No se pudo guardar el PDF");return;}
      const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(archivo);
      const nuevo={tipo:"parcial",nombre:titulo,url:pub.publicUrl,base,total:totalConIva,fecha:hoy()};
      if(await guardar(ps=>[...ps,nuevo],`Presupuesto parcial generado: ${titulo} (${eur(totalConIva)} con IVA)`)){
        setAbierto(false);setNombre("");setMarcadas([]);setMargenEscrito(null);toast("✅ Presupuesto parcial guardado");
      }
    }finally{setOcupado(false);}
  };

  const quitar=async(x:any)=>{
    if(!window.confirm(`¿Quitar el presupuesto parcial "${x.nombre}"?`))return;
    if(await guardar(ps=>ps.filter((p:any)=>!(p.tipo==="parcial"&&p.url===x.url)),`Presupuesto parcial quitado: ${x.nombre}`))toast("Parcial quitado");
  };

  const tel=(cl?.telefono||"").replace(/\s/g,'');
  const enviar=(x:any)=>window.open(`https://wa.me/${tel.replace('+','')}?text=${encodeURIComponent(`Hola ${cl?.nombre?.split(" ")[0]||""} 😊\n\nTe paso el presupuesto de *${x.nombre}* de *Domia Services*:\n\n📄 ${x.url}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`)}`,"_blank");
  const fila:any={display:"flex",alignItems:"flex-start",gap:8,fontSize:13,color:"#374151",cursor:"pointer"};

  return<section className="ui-card ui-pp-sec" aria-label="Presupuesto parcial">
    <div className="ui-pp-sh">
      <div className="t"><b>Presupuesto parcial</b><small>Solo algunas partidas. El presupuesto principal no cambia.</small></div>
      <button type="button" className="ui-sbtn" onClick={()=>setAbierto(!abierto)}>{abierto?"Cerrar":"Nuevo parcial"}</button>
    </div>
    {abierto&&<>
      <input className={S} value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Nombre, por ejemplo: Ventanas" aria-label="Nombre del presupuesto parcial"/>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {lineas.map((p:any,i:number)=>{
          if(!p.desc)return null;
          if(p.tipo==="seccion"){const ids=deSeccion(i);return<label key={i} style={{...fila,fontWeight:500,color:"#1E3A5F",borderBottom:"1px solid #EEF0F3",paddingBottom:4}}><input type="checkbox" checked={ids.length>0&&ids.every(k=>marcadas.includes(k))} disabled={!ids.length} onChange={e=>marcar(ids,e.target.checked)}/>{p.desc}</label>;}
          return<label key={i} style={fila}>
            <input type="checkbox" checked={marcadas.includes(i)} onChange={e=>marcar([i],e.target.checked)} style={{marginTop:3}}/>
            <span style={{flex:1,minWidth:0,overflowWrap:"anywhere",...(p.tipo==="nota"?{fontStyle:"italic",color:"#6B7280"}:{})}}>{p.tipo==="nota"?"Nota: ":""}{p.desc}</span>
            {p.tipo!=="nota"&&<span style={{whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums"}}>{fmEur(importe(p))}</span>}
          </label>;
        })}
      </div>
      <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",borderTop:"1px solid #EEF0F3",paddingTop:10}}>
        <div style={{flex:1,minWidth:140}}>
          <div style={{fontSize:18,fontWeight:500,color:"#1E3A5F"}}>{fmEur(total)}</div>
          <div className="ui-pp-hint">Base {fmEur(base)} · IVA {iva} %</div>
        </div>
        <label className="ui-pp-hint" style={{display:"flex",alignItems:"center",gap:4}}>Margen <input type="number" min={0} value={margenEscrito??margenPrincipal} onChange={e=>setMargenEscrito(e.target.value)} style={{width:60,border:"1px solid #E5E7EB",borderRadius:8,padding:"3px 6px",textAlign:"right"}}/> %</label>
        <button type="button" className="ui-sbtn pri" disabled={ocupado||!hayLineas} style={ocupado||!hayLineas?{opacity:.5}:undefined} onClick={generar}>{ocupado?"Generando…":"Generar PDF parcial"}</button>
      </div>
    </>}
    {parciales.slice().reverse().map((x:any)=><div key={x.url} className="ui-pp-row">
      <a href={x.url} target="_blank" title="Abrir el PDF" style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:150,textDecoration:"none",color:"inherit"}}>
        <span className="ui-pp-fico">PDF</span>
        <span className="x"><b>{x.nombre}</b><small>{fmEur(+x.total||0)} con IVA · {String(x.fecha||"").split("-").reverse().join("/")}</small></span>
      </a>
      {tel&&<button type="button" className="ui-sbtn wa" onClick={()=>enviar(x)}>WhatsApp</button>}
      <button type="button" className="ui-sbtn" onClick={()=>quitar(x)}>Quitar</button>
    </div>)}
  </section>;
}

function EditorPresupuesto({t,cl,co,data,setData,onClose,toast}){
const[partidas,setPartidas]=useState(()=>{const l=lineasPresupuesto(t.partidas);return l.length?l:[{desc:t.descripcion||"",cantidad:1,precio:0,margenLinea:null}];});
  const[margenManual,setMargenManual]=useState(null);
  const[iva,setIva]=useState(t.iva||21);
  const[adelantoTipo,setAdelantoTipo]=useState(t.adelanto_tipo||"porcentaje");
const[adelantoManual,setAdelantoManual]=useState(null);
  const adelantoValor=adelantoManual;
  const totalColab=partidas.reduce((s,p)=>s+Math.round((+p.cantidad||1)*(+p.precio||0)),0);
  const margenTramo=totalColab>=15000?20:totalColab>=5000?25:30;
  const margen=margenManual!==null?margenManual:margenTramo;
  const setMargen=(v)=>setMargenManual(v);
const totalCliente=Math.round(partidas.reduce((s,p)=>{const ml=p.margenLinea!==null&&p.margenLinea!==undefined?+p.margenLinea:margen;return s+Math.round((+p.cantidad||1)*(+p.precio||0)*(1+ml/100)*100)/100;},0)*100)/100;
const adelantoEfectivo=adelantoManual!==null?adelantoManual:(totalCliente>5000?40:50);
  const addPartida=(tipo="normal")=>setPartidas(p=>[...p,{desc:"",cantidad:1,precio:0,margenLinea:null,tipo}]);
  const updPartida=(i,k,v)=>setPartidas(p=>p.map((x,idx)=>idx===i?{...x,[k]:v}:x));
  const delPartida=(i)=>setPartidas(p=>p.filter((_,idx)=>idx!==i));
const[menuAbierto,setMenuAbierto]=useState<number|null>(null);
  const[generando,setGenerando]=useState(false);
  const[pdfUrl,setPdfUrl]=useState<string|null>(null);
  const generarPDF=async()=>{
    setGenerando(true);
    const{doc}=await crearPDFDomia({partidas,margen,iva,clienteNombre:cl?.nombre||""});
    const blob=doc.output("blob");
    const nombre=`domia_presupuesto_${t.id}_${Date.now()}.pdf`;
    window.open(URL.createObjectURL(blob),"_blank");
    const{data:up}=await supabase.storage.from('fotos-demandas').upload(nombre,blob,{contentType:'application/pdf',upsert:true});
    if(up){
      const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(nombre);
      setPdfUrl(pub.publicUrl);
const pdfViejo=getNotas(t).split('|').map(n=>n.trim()).find(n=>n.startsWith('pdfdomia:'))?.replace('pdfdomia:','');
      const notasActuales=getNotas(t).split('|').filter(n=>!n.trim().startsWith('pdfdomia:')).map(n=>n.trim()).join(' | ')+(pdfViejo?` | pdfhist:${pdfViejo}`:'');
      const hist=[...getHistorial(t),{ts:now(),txt:`PDF Domia generado: ${totalCliente}€`,tipo:"presupuesto"}];
const saved=await dbSaveTrabajo({...t,precioCliente:totalCliente,historial:hist,partidas:[...partidas,...presupuestosParciales(t.partidas)],iva,adelanto_tipo:adelantoTipo,adelanto_valor:adelantoValor,notas:(notasActuales?notasActuales+' | ':'')+`pdfdomia:${pub.publicUrl}`});      if(saved)setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));
      toast("✅ PDF generado y guardado en la tarjeta");
    }
    setGenerando(false);
  };
  const notas=getNotas(t);
  const fotoUrl=notas.startsWith('presup:')?notas.replace('presup:',''):null;
  return<div className="space-y-4">
    {fotoUrl&&<div className="bg-purple-50 border border-purple-200 rounded-xl p-3">
      <div className="text-xs font-bold text-purple-700 mb-2">📄 Presupuesto del colaborador</div>
      <a href={fotoUrl} target="_blank" className="text-purple-600 text-sm font-semibold hover:underline">Ver PDF del colaborador →</a>
    </div>}
    <div className="bg-gray-900 rounded-xl p-3 text-white">
      <div className="flex items-center justify-between mb-2">
        <div className="text-[10px] font-bold text-gray-400 uppercase">Tu margen %</div>
        <input type="number" value={margen} onChange={e=>setMargen(+e.target.value||30)} className="w-20 bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-sm text-white text-right focus:outline-none"/>
      </div>
      <div className="flex items-center justify-between mb-2">
        <div className="text-[10px] font-bold text-gray-400 uppercase">IVA aplicado</div>
        <div className="flex gap-1">
          {[21,10,0].map(v=><button key={v} onClick={()=>setIva(v)} className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${iva===v?"bg-emerald-500 text-white":"bg-gray-800 text-gray-400"}`}>{v}%</button>)}
        </div>
      </div>
     <div className="grid grid-cols-3 gap-2 text-center mt-2">
        <div><div className="text-lg font-black text-red-400">{totalColab}€</div><div className="text-[10px] text-gray-400">Colab.</div></div>
        <div><div className="text-lg font-black text-blue-400">{margen}%</div><div className="text-[10px] text-gray-400">Margen</div></div>
        <div><div className="text-lg font-black text-emerald-400">{totalCliente}€</div><div className="text-[10px] text-gray-400">Base</div></div>
      </div>
      <div className="border-t border-gray-700 mt-3 pt-3">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] font-bold text-gray-400 uppercase">Adelanto cliente</div>
          <div className="flex gap-1">
            <button onClick={()=>setAdelantoTipo("porcentaje")} className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${adelantoTipo==="porcentaje"?"bg-amber-500 text-white":"bg-gray-800 text-gray-400"}`}>%</button>
            <button onClick={()=>setAdelantoTipo("fijo")} className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${adelantoTipo==="fijo"?"bg-amber-500 text-white":"bg-gray-800 text-gray-400"}`}>€ fijo</button>
          </div>
        </div>
        <div className="flex items-center gap-2">
<input type="number" value={adelantoEfectivo} onChange={e=>setAdelantoManual(+e.target.value||0)} className="w-24 bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-sm text-white text-right focus:outline-none"/>
          <span className="text-gray-400 text-sm">{adelantoTipo==="porcentaje"?"% del total":"€ fijos"}</span>
        </div>
      </div>
    </div>
    <div>
      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Partidas del presupuesto</div>
      <div className="space-y-2">
<div className="grid grid-cols-[1fr_36px_52px_36px_16px] gap-1 text-[10px] text-gray-400 font-bold uppercase px-1">
        <span>Descripción</span><span className="text-center">Cant.</span><span className="text-center">Precio</span><span className="text-center">%</span><span/>
        </div>
        {partidas.map((p,i)=>{
          const ml=p.margenLinea!==null&&p.margenLinea!==undefined?+p.margenLinea:margen;
          const totalLinea=Math.round((+p.cantidad||1)*(+p.precio||0)*(1+ml/100));
          const insertar=(tipo="normal")=>{const n=[...partidas];n.splice(i+1,0,{desc:"",cantidad:1,precio:0,margenLinea:null,tipo});setPartidas(n);};
          const btnMenu=<div className="relative"><button onClick={(e)=>{e.stopPropagation();setMenuAbierto(menuAbierto===i?null:i);}} className="text-gray-300 hover:text-[#1E3A5F] text-lg font-bold">⊕</button>{menuAbierto===i&&<div className="absolute right-0 top-7 flex flex-col bg-white border border-gray-200 rounded-xl shadow-lg z-20 text-xs overflow-hidden"><button onClick={()=>{insertar("normal");setMenuAbierto(null);}} className="px-3 py-2 hover:bg-gray-50 text-left whitespace-nowrap">+ Línea</button><button onClick={()=>{insertar("seccion");setMenuAbierto(null);}} className="px-3 py-2 hover:bg-gray-50 text-left whitespace-nowrap">📌 Sección</button><button onClick={()=>{insertar("nota");setMenuAbierto(null);}} className="px-3 py-2 hover:bg-gray-50 text-left whitespace-nowrap">💬 Nota</button></div>}</div>;
          if(p.tipo==="seccion")return<div key={i} className="flex items-center gap-2 mt-2">
            <input value={p.desc} onChange={e=>updPartida(i,"desc",e.target.value)} className="flex-1 border-b-2 border-[#1E3A5F] bg-transparent px-1 py-1 text-sm font-bold text-[#1E3A5F] focus:outline-none" placeholder="Título de sección..."/>
            {btnMenu}
            <button onClick={()=>delPartida(i)} className="text-red-400 hover:text-red-600 text-lg font-bold">×</button>
          </div>;
          if(p.tipo==="nota")return<div key={i} className="flex items-center gap-2">
            <input value={p.desc} onChange={e=>updPartida(i,"desc",e.target.value)} className="flex-1 border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-gray-400 italic focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" placeholder="Nota u observación..."/>
            {btnMenu}
            <button onClick={()=>delPartida(i)} className="text-red-400 hover:text-red-600 text-lg font-bold">×</button>
          </div>;
          return<div key={i} className="space-y-1">
<div className="grid grid-cols-[1fr_36px_52px_36px_20px_16px] gap-1 items-center">
            <input value={p.desc} onChange={e=>updPartida(i,"desc",e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" placeholder="Descripción"/>
              <input type="number" value={p.cantidad||""} onChange={e=>updPartida(i,"cantidad",e.target.value)} className="border border-gray-200 rounded-lg px-1 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" placeholder="1"/>
              <input type="number" value={p.precio||""} onChange={e=>updPartida(i,"precio",e.target.value)} className="border border-gray-200 rounded-lg px-1 py-1.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" placeholder="€"/>
              <input type="number" value={p.margenLinea!==null&&p.margenLinea!==undefined?p.margenLinea:""} onChange={e=>updPartida(i,"margenLinea",e.target.value===""?null:+e.target.value)} className="border border-gray-200 rounded-lg px-1 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" placeholder={`${margen}`}/>
              {btnMenu}
              <button onClick={()=>delPartida(i)} className="text-red-400 hover:text-red-600 text-lg font-bold">×</button>
            </div>
            {(p.cantidad>1||p.precio>0)&&<div className="text-right text-xs text-gray-400 pr-6">{+p.cantidad||1} × {+p.precio||0}€ × {ml}% = <span className="font-bold text-gray-700">{totalLinea}€</span></div>}
          </div>;
        })}
      </div>
      <div className="flex gap-2 mt-2">
        <button onClick={()=>addPartida("normal")} className="flex-1 border-2 border-dashed border-gray-200 text-gray-400 py-2 rounded-xl text-sm hover:border-[#1E3A5F] hover:text-[#1E3A5F] transition">+ Línea</button>
        <button onClick={()=>addPartida("seccion")} className="border-2 border-dashed border-blue-200 text-blue-400 py-2 px-3 rounded-xl text-sm hover:border-[#1E3A5F] hover:text-[#1E3A5F] transition">📌 Sección</button>
        <button onClick={()=>addPartida("nota")} className="border-2 border-dashed border-gray-200 text-gray-400 py-2 px-3 rounded-xl text-sm hover:border-[#1E3A5F] hover:text-[#1E3A5F] transition">💬 Nota</button>
      </div>
    </div>
    <button onClick={generarPDF} className="w-full bg-purple-600 hover:bg-purple-700 text-white py-3 rounded-xl font-bold text-sm transition">📄 Generar PDF Domia ({totalCliente}€)</button>
       {pdfUrl&&<button onClick={async()=>{
      const hist=[...getHistorial(t),{ts:now(),txt:`Presupuesto Domia generado: ${totalCliente}€`,tipo:"cliente"}];
      const saved=await dbSaveTrabajo({...t,estado:"Presupuesto enviado",precioCliente:totalCliente,adelanto_valor:adelantoEfectivo,adelanto_tipo:'porcentaje',iva:iva,historial:hist,notas:getNotas(t)+` | pdfdomia:${pdfUrl}`});
    if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("✅ Presupuesto guardado");onClose();}
    }} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold text-sm transition">✅ Guardar presupuesto</button>}
    <button onClick={onClose} className="w-full border border-gray-200 text-gray-500 py-2.5 rounded-xl text-sm">Cancelar</button>
  </div>;
}
function SelectorColaborador({data,valorActual,onSeleccionar,onCerrar}){
  const[busca,setBusca]=useState("");
  const[fOficio,setFOficio]=useState("Todos");
  const activos=data.colaboradores.filter(c=>c.activo);
  const oficioDe=c=>(c.especialidades&&c.especialidades[0])||"Otros";
  const todosOficios=[...new Set(activos.map(oficioDe))].sort();
  const filtrados=(busca.trim()?activos.filter(c=>c.nombre.toLowerCase().includes(busca.toLowerCase())||c.especialidades?.some(e=>e.toLowerCase().includes(busca.toLowerCase()))||c.zona?.toLowerCase().includes(busca.toLowerCase())):activos).filter(c=>fOficio==="Todos"||oficioDe(c)===fOficio);
  const porOficio={};
  filtrados.forEach(c=>{const e=oficioDe(c);if(!porOficio[e])porOficio[e]=[];porOficio[e].push(c);});
  const oficios=Object.keys(porOficio).sort();
  return<Modal title="Seleccionar colaborador" onClose={onCerrar} wide>
    <div className="relative mb-3">
      <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input className={S+" pl-9"} placeholder="Buscar por nombre o zona..." value={busca} onChange={e=>setBusca(e.target.value)} autoFocus/>
    </div>
    <div className="flex gap-1.5 overflow-x-auto pb-2.5">
      {["Todos",...todosOficios].map(o=><button key={o} onClick={()=>setFOficio(o)} className={`text-[11.5px] font-semibold px-3 py-1.5 rounded-full border whitespace-nowrap transition ${fOficio===o?"bg-[#1E3A5F] text-white border-[#1E3A5F]":"bg-white text-gray-500 border-gray-200 hover:border-gray-400"}`}>{o}</button>)}
    </div>
    <div className="border border-gray-200 rounded-xl overflow-hidden max-h-[55vh] overflow-y-auto">
      <button onClick={()=>onSeleccionar("")} className={`w-full flex items-center gap-2.5 text-left px-3 py-2 text-[12.5px] font-semibold transition ${!valorActual?"bg-[#E7EDF5] text-[#1E3A5F]":"text-gray-500 hover:bg-gray-50"}`}>
        <span className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${!valorActual?"bg-[#1E3A5F] text-white":"bg-gray-100 text-gray-400"}`}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg></span>
        Sin colaborador
        {!valorActual&&<svg className="ml-auto" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
      </button>
      {oficios.length===0&&<div className="text-center py-8 text-sm text-gray-400 border-t border-gray-100">Sin colaboradores</div>}
      {oficios.map(oficio=><div key={oficio}>
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 border-t border-gray-100 text-[10px] font-bold uppercase tracking-wider text-gray-400">
          {oficio}<span className="ml-auto">{porOficio[oficio].length}</span>
        </div>
        {porOficio[oficio].map(c=>{
          const activos=data.trabajos.filter(t=>getColabId(t)===c.id&&["Presupuestando","Aceptado","En curso"].includes(t.estado)).length;
          const sel=String(valorActual)===String(c.id);
          const iniciales=c.nombre.split(" ").filter(Boolean).map(n=>n[0]).slice(0,2).join("").toUpperCase();
          return<button key={c.id} onClick={()=>onSeleccionar(c.id)} className={`w-full flex items-center gap-2.5 text-left px-3 py-2 border-t border-gray-100 transition ${sel?"bg-[#E7EDF5]":"hover:bg-gray-50"}`}>
            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${sel?"bg-[#1E3A5F] text-white":"bg-gray-100 text-gray-500"}`}>{iniciales}</span>
            <span className="flex-1 min-w-0 text-[13px] font-semibold text-gray-800 truncate">{c.nombre}</span>
            {c.zona&&<span className="text-[11px] text-gray-400 whitespace-nowrap truncate max-w-[40%]">{c.zona}</span>}
            <span className="flex items-center justify-end gap-1 w-7 text-[10.5px] font-semibold text-gray-500 flex-shrink-0"><span className={`w-1.5 h-1.5 rounded-full ${activos>0?"bg-orange-500":"bg-emerald-500"}`}/>{activos}</span>
            <span className="w-4 flex-shrink-0 text-[#1E3A5F]">{sel&&<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}</span>
          </button>;
        })}
      </div>)}
    </div>
  </Modal>;
}
function IcoResumen({n}:{n:"cal"|"eur"|"nota"|"doc"}){
  const p={cal:<><rect x="3" y="5" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/></>,eur:<><path d="M17 6.5A6 6 0 1 0 17 17.5"/><line x1="4" y1="10" x2="13" y2="10"/><line x1="4" y1="14" x2="13" y2="14"/></>,nota:<path d="M4 5h16v11H9l-5 4z"/>,doc:<><path d="M6 3h9l4 4v14H6z"/><polyline points="14 3 14 8 19 8"/></>}[n];
  return<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-[3px]">{p}</svg>;
}
function FichaTrabajo({t,cl,co,data,setData,onClose,toast,setModo,setSec,setFocoFinanzas}){
const[tab,setTab]=useState("resumen");
const[editColab,setEditColab]=useState(false);
const[selectorColab,setSelectorColab]=useState(false);
const[accionesAbiertas,setAccionesAbiertas]=useState(false);
const[modalRechazo,setModalRechazo]=useState(false);
const[modalEnvio,setModalEnvio]=useState(false);
const[motivoRechazo,setMotivoRechazo]=useState("");const[cobrosTrabajo,setCobrosTrabajo]=useState([]);
useEffect(()=>{supabase.from('cobros_cliente').select('*').eq('trabajo_id',t.id).then(({data})=>setCobrosTrabajo(data||[]));},[t.id]);
  const[guardando,setGuardando]=useState(false);
  const[notaOk,setNotaOk]=useState("");
  const notas=getNotas(t);
  const partes=notas.split('|').map(n=>n.trim());
  const pres=partes.find(p=>p.startsWith('presup:'))?.replace('presup:','');
  const pdfD=partes.find(p=>p.startsWith('pdfdomia:'))?.replace('pdfdomia:','');
  const disp=partes.find(p=>p.startsWith('disponibilidad:'))?.replace('disponibilidad:','').trim();
const comentCli=partes.find(p=>p.startsWith('cliente:'))?.replace('cliente:','').trim();
const notaColab=partes.find(p=>p.startsWith('notacolab:'))?.replace('notacolab:','').trim();
  const precio=getPrecioCliente(t)||0;
  const colab=getPresupColab(t)||0;
  const margen=precio-colab;
  const iva=t.iva||21;
  const totalIva=Math.round(precio*(1+iva/100));
  const adelanto=t.adelanto_tipo==='fijo'?(t.adelanto_valor||0):Math.round(totalIva*(t.adelanto_valor||30)/100);
  const linkAceptar=`https://domia-crm-two.vercel.app/aceptar/${refTrabajo(t,'cliente')}`;
  const tel=(cl?.telefono||"").replace(/\s/g,'');
  const colabEnvio=data.colaboradores.find((c:any)=>c.id===getColabId(t));
  // Primer envío del trabajo al colaborador: WhatsApp se abre en el mismo gesto del clic y después se guarda
  const enviarTrabajoColab=async(texto:string)=>{
    if(!colabEnvio||!cl)return;
    const tr={...t,instrucciones_colaborador:texto};
    window.open(buildWA(colabEnvio,tr,cl),"_blank");
    setModalEnvio(false);
    const hist=[...getHistorial(t),{ts:now(),txt:texto?"Trabajo enviado al colaborador con instrucciones":"Trabajo enviado al colaborador",tipo:"sistema"}];
    const saved=await dbSaveTrabajo({...tr,estado:"Presupuestando",historial:hist});
    if(saved){setData((d:any)=>({...d,trabajos:d.trabajos.map((x:any)=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("✅ Presupuestando");}
  };

const subirFoto=async(archivo:File|undefined)=>{
    if(!archivo)return;
    if(!archivo.type.startsWith('image/')){alert("Solo se admiten imágenes.");return;}
    if(archivo.size>15*1024*1024){alert("La foto es demasiado grande (máximo 15 MB).");return;}
    const nombre=nombreArchivoSeguro(archivo,`foto_${t.id}`);
    const{data:up,error:errUp}=await supabase.storage.from('fotos-demandas').upload(nombre,archivo,{upsert:false});
    if(errUp||!up){toast("No se pudo subir la foto");return;}
    const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(nombre);
    const actuales=getNotas(t).split('|').map((n:string)=>n.trim()).filter(Boolean).join(' | ');
    const saved=await dbSaveTrabajo({...t,notas:(actuales?actuales+' | ':'')+`foto:${pub.publicUrl}`});
    if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Foto añadida");}
  };
  const subirPresupuestoColab=async(archivo:File|undefined)=>{
    if(!archivo)return;
    if(archivo.size>15*1024*1024){alert("El archivo es demasiado grande (máximo 15 MB).");return;}
    const nombre=nombreArchivoSeguro(archivo,`presup_${t.id}`);
    const{data:up,error:errUp}=await supabase.storage.from('fotos-demandas').upload(nombre,archivo,{upsert:false});
    if(errUp||!up){toast("No se pudo subir el archivo");return;}
    const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(nombre);
    const hist=[...getHistorial(t),{ts:now(),txt:pres?"Presupuesto del colaborador reemplazado":"Presupuesto del colaborador subido manualmente",tipo:"presupuesto"}];
    const resto=getNotas(t).split('|').map((n:string)=>n.trim()).filter((n:string)=>n&&!n.startsWith('presup:')).join(' | ');
    // Solo pasa a «Presupuesto recibido» si el trabajo aún está en las primeras etapas
    const nuevoEstado=["Solicitud","Presupuestando","Colaborador disponible","Visita propuesta","Cliente confirmó"].includes(t.estado)?"Presupuesto recibido":t.estado;
    const saved=await dbSaveTrabajo({...t,estado:nuevoEstado,notas:(resto?resto+' | ':'')+'presup:'+pub.publicUrl,historial:hist});
    if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("✅ Presupuesto del colaborador subido");}
  };
return<div className="space-y-3">
    {selectorColab&&<SelectorColaborador data={data} valorActual={t.colaboradorId} onCerrar={()=>setSelectorColab(false)} onSeleccionar={async(id)=>{const saved=await dbSaveTrabajo({...t,colaboradorId:id||null});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Colaborador actualizado");}setSelectorColab(false);}}/>}  
   <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
  <div className="p-4">
    <div className="flex items-center gap-3">
      <div className="w-11 h-11 rounded-full bg-[#1E3A5F] text-white flex items-center justify-center font-bold flex-shrink-0">{cl?.nombre?.[0]||"?"}</div>
      <div className="min-w-0"><div className="font-bold text-gray-800 text-[14.5px] truncate">{cl?.nombre}</div><div className="text-xs text-gray-400">{cl?.telefono}</div></div>
    </div>
    {cl?.direccion&&<div className="flex items-center gap-2 pt-3 mt-3 border-t border-gray-100">
      <div className="w-[26px] h-[26px] rounded-lg bg-gray-50 text-gray-400 flex items-center justify-center flex-shrink-0"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.4"/></svg></div>
      <div className="text-[11px] text-gray-400">Dirección</div>
      <div className="ml-auto text-[12.5px] font-semibold text-gray-700 text-right">{cl.direccion}</div>
    </div>}
    <div className="flex gap-1.5 mt-3">
      {tel&&<a href={`https://wa.me/${tel.replace('+','')}`} target="_blank" className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 transition"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15L2 22l5.2-1.4A10 10 0 1012 2Z"/></svg><span className="text-[9px] font-semibold">WhatsApp</span></a>}
      {tel&&<a href={`tel:${tel}`} className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 transition"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2Z"/></svg><span className="text-[9px] font-semibold">Llamar</span></a>}
      {cl?.email&&<a href={`mailto:${cl.email}`} className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 transition"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span className="text-[9px] font-semibold">Email</span></a>}
      {cl?.direccion&&<a href={`https://maps.google.com/?q=${encodeURIComponent(cl.direccion)}`} target="_blank" className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 transition"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.4"/></svg><span className="text-[9px] font-semibold">Mapa</span></a>}
    </div>
  </div>
</div>
<div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
  <div className="bg-[#E7EDF5] px-4 py-2.5 flex items-center gap-2">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1E3A5F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    <span className="text-[10px] font-bold text-[#1E3A5F] uppercase tracking-widest flex-1">Siguiente paso</span>
  </div>
  <div className="p-4 space-y-2">
    {(()=>{
      const co2=data.colaboradores.find(c=>c.id===getColabId(t));
const waColab=(co2&&cl)?buildWA(co2,t,cl):null;
  const avanzar=async(nuevoEstado,msg)=>{const hist=[...getHistorial(t),{ts:now(),txt:msg||`Estado: ${nuevoEstado}`,tipo:"sistema"}];const saved=await dbSaveTrabajo({...t,estado:nuevoEstado,historial:hist});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast(`✅ ${nuevoEstado}`);}};
      const Guia=({texto})=><div className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2 mb-1">{texto}</div>;
      const Btn=({onClick,children,ghost=false})=>ghost?<button onClick={onClick} className="w-full bg-white border border-gray-200 text-gray-600 py-2.5 rounded-xl font-semibold text-sm transition hover:border-gray-400">{children}</button>:<button onClick={onClick} className="w-full bg-[#1E3A5F] text-white py-2.5 rounded-xl font-bold text-sm transition hover:bg-[#152d4a]">{children}</button>;

            const recomendacion={
        "Solicitud":getColabId(t)?"Ya tienes colaborador asignado. Avísale del trabajo.":"Asigna un colaborador para este trabajo.",
        "Presupuestando":"Esperando presupuesto del colaborador. Puedes reenviarle el aviso.",
        "Colaborador disponible":"Propón fecha de visita al cliente.",
        "Visita propuesta":"Esperando que el cliente confirme la fecha.",
        "Cliente confirmó":"Avisa al colaborador de la visita confirmada.",
        "Presupuesto recibido":"Genera el presupuesto de Domia para el cliente.",
        "Presupuesto enviado":"Esperando que el cliente acepte. Puedes reenviarle el enlace.",
        "Aceptado":"El cliente aceptó. Cobra el adelanto, avisa al colaborador e inicia el trabajo.",
        "En curso":"Trabajo en marcha. Márcalo completado cuando termine.",
        "Completado":"Trabajo terminado. Cobra el resto pendiente si lo hay.",
      }[t.estado]||"Gestiona este trabajo con las acciones de abajo.";
           return<>
        <Guia texto={recomendacion}/>
        {t.estado==="Solicitud"&&!getColabId(t)&&<Btn onClick={()=>setSelectorColab(true)}>👷 Asignar colaborador</Btn>}
{t.estado==="Solicitud"&&getColabId(t)&&co2&&cl&&<Btn onClick={async()=>{if(!t.instrucciones_colaborador){setModalEnvio(true);return;}window.open(buildWA(co2,t,cl),"_blank");await avanzar("Presupuestando","Trabajo enviado al colaborador");}}>📱 Enviar trabajo al colaborador</Btn>}
             {t.estado==="Presupuestando"&&co2&&cl&&<Btn onClick={()=>window.open(buildWA(co2,t,cl),"_blank")}>📱 Reenviar WhatsApp a {co2.nombre.split(" ")[0]}</Btn>}
        {t.estado==="Colaborador disponible"&&t.ultima_novedad&&t.ultima_novedad.includes("Cliente propone")&&co2&&<Btn onClick={()=>window.open(buildWACambioFecha(co2,t,cl),"_blank")}>📱 Consultar cambio de fecha con {co2.nombre.split(" ")[0]}</Btn>}
             {t.estado==="Colaborador disponible"&&cl?.telefono&&<Btn onClick={async()=>{window.open(buildWAVisitaCliente(cl,t,co2),"_blank");await avanzar("Visita propuesta","Fecha propuesta al cliente por WhatsApp");}}>📱 Proponer fecha al cliente</Btn>}
             {t.estado==="Cliente confirmó"&&co2&&<Btn onClick={async()=>{window.open(buildWAConfirmacionColab(co2,t,cl),"_blank");await avanzar("En curso","Visita programada — colaborador avisado");}}>✅ Avisar colaborador — visita programada</Btn>}
        {t.estado==="Presupuesto recibido"&&<Btn onClick={()=>setModo("presupuesto")}>📄 Generar presupuesto Domia</Btn>}
        {t.estado==="Presupuesto enviado"&&pdfD&&tel&&<Btn onClick={()=>window.open(`https://wa.me/${tel.replace('+','')}?text=${encodeURIComponent(`Hola ${cl?.nombre?.split(" ")[0]||""} 😊\n\nTu presupuesto de *Domia Services* ya está listo.\n\n📄 Verlo y aceptarlo aquí:\nhttps://domia-crm-two.vercel.app/aceptar/${refTrabajo(t,'cliente')}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`)}`,"_blank")}>📱 Reenviar presupuesto al cliente</Btn>}
        {t.estado==="Presupuesto enviado"&&<Btn onClick={()=>avanzar("Aceptado","Cliente aceptó el presupuesto")}>🤝 Cliente aceptó</Btn>}
        {t.estado==="Aceptado"&&<Btn onClick={()=>avanzar("En curso","Trabajo iniciado")}>🔧 Marcar en curso</Btn>}
        {t.estado==="En curso"&&!t.trabajo_terminado&&<Btn onClick={async()=>{const hist=[...getHistorial(t),{ts:now(),txt:"🔧 Trabajo marcado como terminado — pendiente verificación del cliente",tipo:"sistema"}];const saved=await dbSaveTrabajo({...t,trabajo_terminado:true,verificacion_rechazo:null,historial:hist});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));if(cl?.telefono)window.open(buildWAVerificarTrabajo(cl,t),"_blank");toast("✅ Marcado — pidiendo verificación al cliente");}}}>✅ Marcar trabajo terminado</Btn>}
        {t.estado==="En curso"&&t.trabajo_terminado&&!t.cliente_verificado&&!t.verificacion_rechazo&&cl?.telefono&&<Btn onClick={()=>window.open(buildWAVerificarTrabajo(cl,t),"_blank")}>📱 Pedir verificación al cliente</Btn>}
        {t.estado==="En curso"&&t.verificacion_rechazo&&<div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700 mb-1"><strong>El cliente indica que falta algo:</strong><br/>{t.verificacion_rechazo}</div>}
        {t.estado==="En curso"&&t.verificacion_rechazo&&co2&&<Btn onClick={()=>window.open(buildWARechazoVerificacion(co2,t,cl,t.verificacion_rechazo),"_blank")}>🔁 Reenviar al colaborador con motivo</Btn>}
        {t.estado==="En curso"&&t.cliente_verificado&&cl?.telefono&&<Btn onClick={()=>window.open(buildWACobroFinal(cl,t),"_blank")}>💰 Reclamar cobro</Btn>}
             <button onClick={()=>setAccionesAbiertas(v=>!v)} className="w-full text-[11px] font-bold text-gray-400 uppercase tracking-widest py-1.5 flex items-center justify-center gap-1 hover:text-gray-600">{accionesAbiertas?"▲ Ocultar acciones":"▼ Todas las acciones"}</button>
        {accionesAbiertas&&<div className="space-y-2">
          {getColabId(t)?<Btn onClick={()=>setSelectorColab(true)} ghost>👷 Cambiar colaborador</Btn>:<Btn onClick={()=>setSelectorColab(true)} ghost>👷 Asignar colaborador</Btn>}
          {co2&&cl&&<Btn onClick={async()=>{if(t.estado==="Solicitud"&&!t.instrucciones_colaborador){setModalEnvio(true);return;}window.open(buildWA(co2,t,cl),"_blank");if(t.estado==="Solicitud")await avanzar("Presupuestando","Trabajo enviado al colaborador");}} ghost>📱 Enviar trabajo al colaborador</Btn>}
          {cl&&<Btn onClick={async()=>{window.open(buildWAVisitaCliente(cl,t,co2),"_blank");await avanzar("Visita propuesta","Visita propuesta al cliente");}} ghost>📱 Proponer visita al cliente</Btn>}
          {co2&&cl&&<Btn onClick={async()=>{window.open(buildWAConfirmacionColab(co2,t,cl),"_blank");await avanzar("En curso","Visita confirmada — colaborador avisado");}} ghost>📱 Avisar al colaborador (visita confirmada)</Btn>}
          <Btn onClick={()=>setModo("presupuesto")} ghost>📄 Generar / editar presupuesto</Btn>
          {pdfD&&tel&&<Btn onClick={()=>window.open(`https://wa.me/${tel.replace('+','')}?text=${encodeURIComponent(`Hola ${cl?.nombre?.split(" ")[0]||""} 😊\n\nTu presupuesto de *Domia Services* ya está listo.\n\n📄 Verlo y aceptarlo aquí:\nhttps://domia-crm-two.vercel.app/aceptar/${refTrabajo(t,'cliente')}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`)}`,"_blank")} ghost>📱 Enviar presupuesto al cliente</Btn>}
          {setSec&&<Btn onClick={()=>{setFocoFinanzas&&setFocoFinanzas(t.id);onClose();setSec("finanzas");}} ghost>💶 Ver este trabajo en Finanzas</Btn>}
                    <div className="pt-2 border-t border-gray-100">
            <div className="text-[10px] text-gray-400 font-bold uppercase mb-1.5">Cambiar estado</div>
            <select value={t.estado} onChange={e=>avanzar(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm">
              {["Solicitud","Presupuestando","Colaborador disponible","Visita propuesta","Cliente confirmó","Presupuesto recibido","Presupuesto enviado","Aceptado","En curso","Completado"].map(e=><option key={e}>{e}</option>)}
            </select>
          </div>
          <button onClick={()=>setModalRechazo(true)} className="w-full bg-red-50 border border-red-200 text-red-600 py-2.5 rounded-xl font-bold text-sm hover:bg-red-100 transition mt-2">❌ Rechazado</button>
          {t.archivado?<button onClick={async()=>{const saved=await dbSaveTrabajo({...t,archivado:false});setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...x,archivado:false}:x)}));onClose();toast("📤 Trabajo desarchivado");}} className="w-full bg-blue-50 border border-blue-200 text-blue-600 py-2.5 rounded-xl font-bold text-sm hover:bg-blue-100 transition mt-2">📤 Desarchivar trabajo</button>:<button onClick={async()=>{const saved=await dbSaveTrabajo({...t,archivado:true});setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...x,archivado:true}:x)}));onClose();toast("📦 Trabajo archivado");}} className="w-full bg-gray-50 border border-gray-200 text-gray-600 py-2.5 rounded-xl font-bold text-sm hover:bg-gray-100 transition mt-2">📦 Archivar trabajo</button>}
                   <button onClick={async()=>{if(!confirm("¿Eliminar este trabajo? Esta acción no se puede deshacer."))return;await dbDeleteTrabajo(t.id);setData(d=>({...d,trabajos:d.trabajos.filter(x=>x.id!==t.id)}));onClose();toast("Trabajo eliminado");}} className="w-full bg-red-50 border border-red-200 text-red-500 py-2.5 rounded-xl font-bold text-sm hover:bg-red-100 transition mt-2">🗑 Eliminar trabajo</button>
        </div>}
      </>;
    })()}
  </div>
  {modalEnvio&&colabEnvio&&cl&&<ModalInstruccionesColab colab={colabEnvio} onCerrar={()=>setModalEnvio(false)} onEnviar={enviarTrabajoColab}/>}
  {modalRechazo&&<Modal title="Rechazar trabajo" onClose={()=>setModalRechazo(false)}>
    <div className="space-y-3">
      <div className="text-sm text-gray-600">Indica el motivo del rechazo. El trabajo se marcará como cancelado y se archivará.</div>
      <textarea value={motivoRechazo} onChange={e=>setMotivoRechazo(e.target.value)} rows={3} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none" placeholder="Ej: precio demasiado alto, cliente eligió otra empresa, ya no lo necesita..."/>
      <button onClick={async()=>{const hist=[...getHistorial(t),{ts:now(),txt:`❌ Rechazado${motivoRechazo?': '+motivoRechazo:''}`,tipo:"sistema"}];const saved=await dbSaveTrabajo({...t,estado:"Cancelado",archivado:true,historial:hist});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));}setModalRechazo(false);onClose();toast("❌ Trabajo rechazado y archivado");}} disabled={!motivoRechazo.trim()} className="w-full bg-red-500 hover:bg-red-600 text-white py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-50">Rechazar y archivar</button>
    </div>
  </Modal>}
</div>
    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
  <div className="p-4">
    <div className="flex items-center gap-3 mb-3">
      <div className="w-10 h-10 rounded-xl bg-[#EAF0F7] text-[#1E3A5F] flex items-center justify-center flex-shrink-0"><IconoTipoPipeline tipo={t.tipo}/></div>
      <div className="font-bold text-gray-800 text-[15px]">{t.tipo}</div>
    </div>
    <div className="flex flex-col items-start gap-2 pt-3 border-t border-gray-100">
    <div className="flex items-center gap-2">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0"><circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/></svg>
      <span className="w-[84px] flex-shrink-0 text-[10px] font-bold uppercase tracking-wide text-gray-400">Estado</span>
      <div className="relative bg-amber-50 border border-amber-100 rounded-lg" style={{width:`calc(${(t.estado.length*1.05).toFixed(1)}ch + 46px)`}}>
        <span className={`absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full pointer-events-none ${ESTADO_DOT_PIPELINE[t.estado]||"bg-gray-300"}`}/>
        <select value={t.estado} disabled={guardando} onChange={async(e)=>{setGuardando(true);const saved=await dbSaveTrabajo({...t,estado:e.target.value});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Estado actualizado");}setGuardando(false);}} className="w-full appearance-none bg-transparent text-[12.5px] font-semibold text-gray-800 pl-4 pr-6 py-0.5 cursor-pointer rounded-md hover:bg-amber-100/70 focus:outline-none focus:ring-1 focus:ring-[#1E3A5F] transition disabled:opacity-50">
          {(t.estado==="Cancelado"?["Cancelado"]:[]).concat(["Solicitud","Presupuestando","Colaborador disponible","Visita propuesta","Cliente confirmó","Presupuesto recibido","Presupuesto enviado","Aceptado","En curso","Completado"]).map(e=><option key={e} value={e}>{e}</option>)}
        </select>
        <svg className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none text-amber-600" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
    </div>
    <div className="flex items-center gap-2">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2" className="flex-shrink-0"><rect x="3" y="5" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/></svg>
      <span className="w-[84px] flex-shrink-0 text-[10px] font-bold uppercase tracking-wide text-gray-400">Fecha</span>
      <div className="inline-flex items-center bg-amber-50 border border-amber-100 rounded-lg px-1 py-0.5">
      <input type="date" defaultValue={t.fecha} onBlur={async e=>{if(e.target.value===t.fecha)return;const hist=[...getHistorial(t),{ts:now(),txt:`Fecha actualizada: ${e.target.value}`,tipo:"sistema"}];const saved=await dbSaveTrabajo({...t,fecha:e.target.value,historial:hist});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Fecha actualizada");}}} className="border-0 bg-transparent text-[12.5px] font-semibold text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#1E3A5F] rounded-md px-1"/>
      <input type="time" defaultValue={t.hora} onBlur={async e=>{if(e.target.value===t.hora)return;const hist=[...getHistorial(t),{ts:now(),txt:`Hora actualizada: ${e.target.value}`,tipo:"sistema"}];const saved=await dbSaveTrabajo({...t,hora:e.target.value,historial:hist});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Hora actualizada");}}} className="border-0 bg-transparent text-[12.5px] font-semibold text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#1E3A5F] rounded-md px-1"/>
      </div>
    </div>
    <div className="flex items-center gap-2 cursor-pointer" onClick={()=>setSelectorColab(true)}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2" className="flex-shrink-0"><circle cx="9" cy="8" r="3"/><path d="M3.5 20c0-3.6 2.6-6.2 6-6.2 2.9 0 5.2 1.9 5.8 4.5"/></svg>
      <span className="w-[84px] flex-shrink-0 text-[10px] font-bold uppercase tracking-wide text-gray-400">Colaborador</span>
      <span className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100/70 border border-amber-100 rounded-lg pl-2 pr-1.5 py-1 transition">
        <span className="text-[12.5px] font-semibold text-gray-800">{co?.nombre||"Sin asignar"}</span>
        <svg className="text-amber-600 flex-shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </span>
    </div>
    </div>
  </div>
  <div className="flex border-t border-gray-200 overflow-x-auto" style={{scrollbarWidth:"none"}}>
{[["resumen","Resumen"],["presupuesto","Presupuesto"],["archivos","Archivos"],["notas","Notas"],["historial","Historial"]].map(([k,label])=>(
    <button key={k} onClick={()=>setTab(k)} className={`flex-1 min-w-max px-2.5 py-2.5 text-[13px] font-semibold whitespace-nowrap transition border-b-2 -mb-px ${tab===k?"border-[#1E3A5F] text-[#1E3A5F]":"border-transparent text-gray-400 hover:text-gray-600"}`}>{label}</button>
        ))}
      </div>

      {tab==="resumen"&&<div className="space-y-3">
        {t.ultima_novedad&&t.ultima_novedad.includes("Cliente propone")&&!t.atendido&&<div className="flex gap-2.5 bg-amber-50 border border-amber-200 border-l-[3px] border-l-amber-500 rounded-xl px-3.5 py-3">
          <svg className="flex-shrink-0 mt-0.5 text-amber-600" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 2 20h20z"/><line x1="12" y1="10" x2="12" y2="14"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/></svg>
          <div><div className="text-[13px] font-semibold text-amber-800">El cliente propone otra fecha</div><div className="text-[15px] font-semibold text-gray-900 mt-0.5 tabular-nums">{fmt(t.fecha)} · {t.hora}</div><div className="text-xs text-amber-800 mt-0.5">Consulta con el colaborador si le viene bien.</div></div>
        </div>}
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4">
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">Descripción del cliente</div>
            <div className="text-sm text-gray-700 leading-relaxed">{t.descripcion}</div>
            {comentCli&&<div className="mt-3 pl-3 border-l-2 border-gray-200"><div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Comentario del cliente</div><div className="text-[13px] text-gray-600">{comentCli}</div></div>}
          </div>
          <div className="p-4 border-t border-gray-100">
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">Instrucciones para el colaborador <span className="normal-case tracking-normal font-medium text-gray-300">· las verá el colaborador</span></div>
            <textarea defaultValue={t.instrucciones_colaborador||""} onBlur={async e=>{const v=e.target.value;await supabase.from('trabajos').update({instrucciones_colaborador:v}).eq('id',t.id);setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...x,instrucciones_colaborador:v}:x)}));toast("Instrucciones guardadas");}} rows={2} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none" placeholder="Ej: El cliente pone su material."/>
          </div>
          <div className="p-4 border-t border-gray-100">
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">Respuesta del colaborador</div>
            {!disp&&!(getPresupColab(t)>0)&&!notaColab&&!pres&&<div className="text-[13px] text-gray-400">Todavía no ha respondido.</div>}
            {disp&&<div className="flex items-start gap-2 py-1"><IcoResumen n="cal"/><span className="w-[84px] flex-shrink-0 text-[10px] font-bold uppercase tracking-wide text-gray-400 pt-0.5">Disponible</span><span className="text-[13px] font-semibold text-gray-900">{disp}</span></div>}
            {getPresupColab(t)>0&&<div className="flex items-start gap-2 py-1"><IcoResumen n="eur"/><span className="w-[84px] flex-shrink-0 text-[10px] font-bold uppercase tracking-wide text-gray-400 pt-0.5">Su precio</span><span className="text-[13px] font-semibold text-gray-900 tabular-nums">{getPresupColab(t)} €</span></div>}
            {notaColab&&<div className="flex items-start gap-2 py-1"><IcoResumen n="nota"/><span className="w-[84px] flex-shrink-0 text-[10px] font-bold uppercase tracking-wide text-gray-400 pt-0.5">Nota</span><span className="text-[13px] text-gray-700">{notaColab}</span></div>}
            {pres&&<div className="flex items-start gap-2 py-1"><IcoResumen n="doc"/><span className="w-[84px] flex-shrink-0 text-[10px] font-bold uppercase tracking-wide text-gray-400 pt-0.5">Presupuesto</span><a href={pres} target="_blank" className="text-[13px] font-semibold text-[#1E3A5F] hover:underline">Ver el del colaborador →</a></div>}
          </div>
        </div>
      </div>}

     {tab==="presupuesto"&&<div className="ui-page" style={{gap:10}}><UiStyles/>
        <div className="ui-card pp2-sum" aria-live="polite">
          <div><small>Colaborador</small><b>{colab>0?fmEur(colab):"—"}</b></div>
          <div><small>Cliente</small><b>{precio>0?fmEur(precio):"—"}</b></div>
          <div><small>Margen</small><b>{precio>0&&colab>0?fmEur(margen):"—"}{precio>0&&colab>0&&<span className="pp2-pct">{Math.round(margen/colab*100)} %</span>}</b></div>
        </div>

        <section className="ui-card pp2" aria-label="Presupuesto del colaborador">
          <div className="pp2-h col">
            <b>Colaborador</b><small>{co?co.nombre:"Sin colaborador asignado"}</small>
            <span className={`pp2-st ${pres?"ok":colab>0?"w":""}`}><i/>{pres?"Recibido":colab>0?"Falta el archivo":"Pendiente"}</span>
          </div>
          <div className="pp2-imp">
            <label htmlFor={`imp-colab-${t.id}`}>Importe</label>
            <div className="pp2-inp"><input id={`imp-colab-${t.id}`} key={colab} type="number" inputMode="decimal" min={0} defaultValue={colab>0?colab:""} placeholder="0" onBlur={async e=>{const v=+e.target.value||null;if(v===(colab||null))return;const saved=await dbSaveTrabajo({...t,presupuestoColaborador:v});if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("Precio colaborador actualizado");}}}/><span>€</span></div>
            <span className="ui-pp-hint">se guarda al salir del campo</span>
          </div>
          {pres?<div className="pp2-row">
            <a className="pp2-open" href={pres} target="_blank" title="Abrir el presupuesto del colaborador">
              <span className="pp2-fico">{/\.pdf($|\?)/i.test(pres)?"PDF":"IMG"}</span>
              <span className="x">Presupuesto adjunto</span>
            </a>
            <label className="ui-sbtn" style={{cursor:"pointer"}}>Reemplazar<input type="file" accept="image/*,application/pdf" className="hidden" onChange={e=>{subirPresupuestoColab(e.target.files?.[0]);e.target.value="";}}/></label>
          </div>:<>
            <label className="ui-pp-drop"><UiIcon n="upload" s={22}/>Subir presupuesto del colaborador<small>Foto o PDF</small><input type="file" accept="image/*,application/pdf" className="hidden" onChange={e=>{subirPresupuestoColab(e.target.files?.[0]);e.target.value="";}}/></label>
            {co&&cl&&<div><button type="button" className="ui-sbtn wa" onClick={()=>{window.open(buildWA(co,t,cl),"_blank");toast("📱 WhatsApp...");}}><UiIcon n="phone" s={13}/>Pedírselo por WhatsApp</button></div>}
          </>}
          {notaColab&&<blockquote className="ui-pp-quote"><b>Nota del colaborador</b>{notaColab}</blockquote>}
        </section>

        <section className="ui-card pp2" aria-label="Presupuesto Domia">
          <div className="pp2-h dom">
            <b>Domia</b><small>{cl?.nombre||"Sin cliente"}</small>
            <span className={`pp2-st ${pdfD?"ok":""}`}><i/>{pdfD?"Generado":"Sin generar"}</span>
          </div>
          {pdfD?<>
            <div className="pp2-row">
              <a className="pp2-open" href={pdfD} target="_blank" title="Abrir el presupuesto de Domia">
                <span className="pp2-fico">PDF</span>
                <span className="x">{partes.filter(p=>p.startsWith('pdfhist:')).length>0?`Versión ${partes.filter(p=>p.startsWith('pdfhist:')).length+1}`:"Primera versión"}</span>
              </a>
              <button type="button" className="ui-sbtn" onClick={()=>setModo("presupuesto")}>Editar</button>
            </div>
            {(()=>{
              const totalCobrado=cobrosTrabajo.reduce((s:number,c:any)=>s+(+c.importe||0),0);
              const pct=totalIva>0?Math.min(100,Math.round(totalCobrado/totalIva*100)):0;
              const pendiente=Math.max(0,totalIva-totalCobrado);
              // Plan de cobro: el primer tramo es el adelanto fijado en el presupuesto y el resto se reparte a partes iguales
              const ad=Math.min(Math.max(adelanto,0),totalIva);
              const restoPlan=totalIva-ad;
              const restantes=(totalIva>5000?3:2)-1;
              let tramos:{lbl:string,p:number,imp:number}[]=[];
              if(totalIva>0){
                if(ad<=0||restoPlan<=0)tramos=[{lbl:ad<=0?"Pago único":"Adelanto",p:100,imp:totalIva}];
                else{
                  const parte=Math.round(restoPlan/restantes);
                  tramos=[{lbl:"Adelanto",p:0,imp:ad}];
                  for(let k=0;k<restantes;k++){const ultimo=k===restantes-1;tramos.push({lbl:ultimo?"Final":"2º pago",p:0,imp:ultimo?restoPlan-parte*(restantes-1):parte});}
                  tramos=tramos.map(tr=>({...tr,p:Math.round(tr.imp/totalIva*100)}));
                }
              }
              let acum=0;
              const tipo=t.adelanto_tipo==='fijo'?'fijo':'porcentaje';
              const cambiarTipo=async(nuevo:string)=>{if(nuevo===tipo)return;await supabase.from('trabajos').update({adelanto_tipo:nuevo}).eq('id',t.id);setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...x,adelanto_tipo:nuevo}:x)}));toast(`Adelanto en ${nuevo==='fijo'?'€ fijo':'%'}`);};
              return<>
                <div className="pp2-tot"><span className="big">{fmEur(totalIva)}</span><small>total con IVA</small><small>Base {fmEur(precio)} · IVA {iva} % {fmEur(totalIva-precio)}</small></div>
                <div>
                  <div className="ui-prog" role="progressbar" aria-label="Cobrado del total" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{height:4}}><i style={{width:`${pct}%`}}/></div>
                  <div className="pp2-cob"><span>{fmEur(totalCobrado)} cobrado</span><span>{fmEur(pendiente)} pendiente</span></div>
                </div>
                <div className="pp2-steps">{tramos.map((tr,i)=>{
                  const antes=acum;acum+=tr.imp;
                  const cubierto=Math.max(0,Math.min(tr.imp,totalCobrado-antes));
                  const pagado=totalCobrado>=acum-1;
                  return<div key={i} className={`pp2-step${pagado?" ok":cubierto>0?" part":""}`}>
                    <small>{i+1} · {tr.lbl} · {tr.p} %</small>
                    <b>{fmEur(tr.imp)}</b>
                    <em>{pagado?"Cobrado":cubierto>0?`Parcial · ${fmEur(cubierto)}`:"Pendiente"}</em>
                  </div>;
                })}</div>
                <div className="pp2-pay">
                  <span>Adelanto</span>
                  <input type="number" min={0} defaultValue={t.adelanto_valor||30} aria-label="Valor del adelanto" onBlur={async e=>{const v=+e.target.value||0;await supabase.from('trabajos').update({adelanto_valor:v}).eq('id',t.id);setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...x,adelanto_valor:v}:x)}));toast("Adelanto actualizado");}}/>
                  <div className="ui-seg" role="group" aria-label="Tipo de adelanto">
                    <button type="button" aria-pressed={tipo==='porcentaje'} onClick={()=>cambiarTipo('porcentaje')}>%</button>
                    <button type="button" aria-pressed={tipo==='fijo'} onClick={()=>cambiarTipo('fijo')}>€ fijo</button>
                  </div>
                  <span>= {fmEur(adelanto)}</span>
                </div>
              </>;
            })()}
            <div className="ui-pp-acts">
              {tel&&<button type="button" className="ui-sbtn wa" onClick={()=>window.open(`https://wa.me/${tel.replace('+','')}?text=${encodeURIComponent(`Hola ${cl?.nombre?.split(" ")[0]||""} 😊\n\nTu presupuesto de *Domia Services* ya está listo.\n\n📄 Verlo y aceptarlo aquí:\n${linkAceptar}\n\nCualquier duda me dices. ¡Gracias!\n\n— Samuel · Domia Services · 685 917 059`)}`,"_blank")}><UiIcon n="phone" s={13}/>Enviar al cliente por WhatsApp</button>}
              <button type="button" className="ui-sbtn" onClick={()=>{navigator.clipboard.writeText(linkAceptar).then(()=>toast("📋 Enlace de aceptación copiado"));}}><UiIcon n="link" s={13}/>Copiar enlace de aceptación</button>
            </div>
            {(()=>{const historicos=partes.filter(p=>p.startsWith('pdfhist:')).map(p=>p.replace('pdfhist:',''));return historicos.length>0?<details className="ui-pp-v">
              <summary>Versiones anteriores ({historicos.length})</summary>
              {historicos.slice().reverse().map((url,i)=><a key={i} href={url} target="_blank">Versión {historicos.length-i} →</a>)}
            </details>:null;})()}
          </>:<div className="pp2-row" style={{flexDirection:"column",alignItems:"flex-start",gap:8}}>
            <div className="x"><b style={{fontWeight:500}}>Todavía no hay presupuesto para el cliente</b><small>{colab>0?`Con el importe del colaborador y un ${colab>=15000?20:colab>=5000?25:30} % de margen saldrían ${Math.round(colab*(1+(colab>=15000?20:colab>=5000?25:30)/100))} € sin IVA.`:"Escribe antes el importe del colaborador para tener una referencia."}</small></div>
            <button type="button" className="ui-sbtn pri" onClick={()=>setModo("presupuesto")}>Generar presupuesto Domia</button>
          </div>}
        </section>
        <PresupuestoParcial key={t.id} t={t} cl={cl} setData={setData} toast={toast}/>
      </div>}

      {tab==="archivos"&&<div className="ui-page" style={{gap:12}}><UiStyles/>
        {(()=>{
          const fotos:string[]=partes.filter((p:any)=>p.startsWith('foto:')).map((p:any)=>p.replace('foto:','').trim()).filter(Boolean);
          const justificantes:string[]=partes.filter((p:any)=>p.startsWith('justificante:')).map((p:any)=>p.replace('justificante:','').trim()).filter(Boolean);
          const historicos:string[]=partes.filter((p:any)=>p.startsWith('pdfhist:')).map((p:any)=>p.replace('pdfhist:','').trim()).filter(Boolean);
          const tipoArchivo=(u:string)=>/\.pdf($|\?)/i.test(u)?"PDF":"IMG";
          const hayDocs=!!pres||!!pdfD||justificantes.length>0;
          return<>
            <section className="ui-card ui-pp-sec" aria-label="Fotos del trabajo">
              <div className="ui-pp-sh">
                <span className="ui-pp-ic" style={{background:"#4F7FB8"}}><UiIcon n="image" s={17}/></span>
                <div className="t"><b>Fotos del trabajo</b><small>{fotos.length>0?`${fotos.length} ${fotos.length===1?"foto":"fotos"}`:"Todavía no hay fotos"}</small></div>
              </div>
              {fotos.length>0&&<div className="ui-fotos">{fotos.map((u,i)=><a key={u+i} href={u} target="_blank" aria-label={`Abrir foto ${i+1}`}><img src={u} alt={`Foto ${i+1} del trabajo`} loading="lazy"/></a>)}</div>}
              <label className="ui-pp-drop"><UiIcon n="upload" s={22}/>Añadir foto<small>{fotos.length>0?"Se suma a las que ya hay":"Foto del problema o del trabajo"}</small><input type="file" accept="image/*" className="hidden" onChange={e=>{subirFoto(e.target.files?.[0]);e.target.value="";}}/></label>
            </section>

            <section className="ui-card ui-pp-sec" aria-label="Documentos">
              <div className="ui-pp-sh">
                <span className="ui-pp-ic" style={{background:"#1E3A5F"}}><UiIcon n="doc" s={17}/></span>
                <div className="t"><b>Documentos</b><small>Presupuestos y justificantes de pago</small></div>
              </div>
              {!hayDocs&&<div className="ui-empty" style={{padding:"18px 8px"}}>Todavía no hay documentos.</div>}
              {pres&&<div className="ui-pp-row"><span className="ui-pp-fico">{tipoArchivo(pres)}</span><div className="x"><b>Presupuesto del colaborador</b><small>{co?co.nombre:"Colaborador"}</small></div><a className="ui-sbtn" href={pres} target="_blank">Ver</a><button type="button" className="ui-sbtn" onClick={()=>setTab("presupuesto")}>Gestionar</button></div>}
              {pdfD&&<div className="ui-pp-row"><span className="ui-pp-fico">PDF</span><div className="x"><b>Presupuesto Domia</b><small>{historicos.length>0?`Versión ${historicos.length+1}`:"Primera versión"}</small></div><a className="ui-sbtn" href={pdfD} target="_blank">Ver</a><button type="button" className="ui-sbtn" onClick={()=>setModo("presupuesto")}>Editar</button></div>}
              {justificantes.map((u,i)=><div key={u+i} className="ui-pp-row"><span className="ui-pp-fico" style={{background:"#DDF6EC",color:"#047857"}}>{tipoArchivo(u)}</span><div className="x"><b>Justificante de pago{justificantes.length>1?` ${i+1}`:""}</b><small>Enviado por el cliente</small></div><a className="ui-sbtn" href={u} target="_blank">Ver</a></div>)}
            </section>
          </>;
        })()}
      </div>}

      {tab==="notas"&&<div className="ui-page" style={{gap:12}}><UiStyles/>
        <section className="ui-card ui-pp-sec" aria-label="Notas internas">
          <div className="ui-pp-sh">
            <span className="ui-pp-ic" style={{background:"#F59E0B"}}><UiIcon n="lock" s={17}/></span>
            <div className="t"><b>Notas internas</b><small>Solo las ves tú y tu equipo. Nunca el cliente ni el colaborador.</small></div>
            {notaOk&&<span className="ui-st a"><i/>{notaOk}</span>}
          </div>
          <textarea className="ui-nota" defaultValue={t.notas_internas||""} rows={8} aria-label="Notas internas" placeholder="Escribe aquí lo que quieras recordar de este trabajo: accesos, llaves, particularidades del cliente, acuerdos de palabra…" onFocus={()=>setNotaOk("")} onBlur={async e=>{const v=e.target.value;if(v===(t.notas_internas||""))return;await supabase.from('trabajos').update({notas_internas:v}).eq('id',t.id);setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...x,notas_internas:v}:x)}));toast("Nota guardada");setNotaOk(`Guardada a las ${new Date().toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"})}`);}}/>
          <span className="ui-pp-hint">Se guarda sola al salir del cuadro.</span>
        </section>
      </div>}

      {tab==="historial"&&<div className="ui-page" style={{gap:12}}><UiStyles/>
        {(()=>{
          const hist:any[]=Array.isArray(getHistorial(t))?getHistorial(t):[];
          const tono:Record<string,string>={entrada:"#818CF8",wa:"#22C55E",presupuesto:"#8B7FC7",cliente:"#3B82F6",ok:"#10B981",sistema:"#9CA3AF"};
          return<section className="ui-card ui-pp-sec" aria-label="Historial del trabajo">
            <div className="ui-pp-sh">
              <span className="ui-pp-ic" style={{background:"#7A8CA5"}}><UiIcon n="clock" s={17}/></span>
              <div className="t"><b>Historial</b><small>{hist.length>0?`${hist.length} ${hist.length===1?"movimiento":"movimientos"}, del más reciente al más antiguo`:"Todavía no hay movimientos"}</small></div>
            </div>
            {hist.length===0?<div className="ui-empty" style={{padding:"18px 8px"}}>Sin historial</div>
            :<ol className="ui-tl">{hist.slice().reverse().map((h:any,i:number)=><li key={i}><i style={{background:tono[h.tipo]||tono.sistema}}/><div><b>{h.txt}</b><small>{h.ts}</small></div></li>)}</ol>}
          </section>;
        })()}
      </div>}
    </div>

  </div>;
}
function TrabajoModal({tid,data,setData,onClose,toast,setSec,setFocoFinanzas}){
const t=data.trabajos.find(x=>x.id===tid||x.id===+tid);
const[modo,setModo]=useState<"ver"|"editar"|"presupuesto">(window.__abrirPresupuesto?"presupuesto":"ver");
  useEffect(()=>{if(window.__abrirPresupuesto)window.__abrirPresupuesto=false;},[]);  if(!t)return null;
  const cl=data.clientes.find(c=>c.id===getClienteId(t));
  const co=data.colaboradores.find(c=>c.id===getColabId(t));
  const historial=getHistorial(t);
  const notas=getNotas(t);
  const fotoUrl=notas.startsWith('foto:')?notas.replace('foto:',''):null;
  const iconH=tipo=>({entrada:"🟢",wa:"💬",presupuesto:"💶",cliente:"📤",ok:"✅",sistema:"·"}[tipo]||"·");
return<Modal title={`${t.tipo} #${t.id}`} onClose={onClose} wide={modo!=="ver"} xwide={modo==="ver"}>{modo==="ver"?(
<FichaTrabajo t={t} cl={cl} co={co} data={data} setData={setData} onClose={onClose} toast={toast} setModo={setModo} setSec={setSec} setFocoFinanzas={setFocoFinanzas}/>
):false?(    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5"><Badge text={t.estado}/><OrigenTag id={t.origen}/><span className={`text-xs font-bold ${PRIO_CFG[t.prioridad]?.text}`}>{PRIO_CFG[t.prioridad]?.icon} {t.prioridad}</span></div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Cliente</div><div className="font-semibold">{cl?.nombre}</div><div className="text-xs text-gray-400">{cl?.telefono}</div></div>
        <div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Colaborador</div><div className="font-semibold">{co?.nombre||"Sin asignar"}</div><div className="text-xs text-gray-400">{co?.telefono||co?.whatsapp}</div></div>
        <div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Fecha / Hora</div><div>{fmt(t.fecha)} · {t.hora}</div></div>
      </div>
      <div className="bg-gray-50 rounded-xl p-3 text-sm text-gray-700">{t.descripcion}</div>
      {fotoUrl&&<div className="bg-gray-50 border border-gray-100 rounded-xl p-3"><div className="text-[10px] font-bold text-gray-400 uppercase mb-2">📎 Archivos adjuntos</div><img src={fotoUrl} alt="Foto del problema" className="w-full rounded-xl object-cover max-h-64 cursor-pointer" onClick={()=>window.open(fotoUrl,"_blank")}/><div className="text-xs text-gray-400 mt-1 text-center">Toca para ver en tamaño completo</div></div>}
{notas&&(()=>{
  const partes=notas.split('|').map(n=>n.trim());
  const foto=partes.find(p=>p.startsWith('foto:'))?.replace('foto:','');
  const pres=partes.find(p=>p.startsWith('presup:'))?.replace('presup:','');
  const pdfD=partes.find(p=>p.startsWith('pdfdomia:'))?.replace('pdfdomia:','');
  const disp=partes.find(p=>p.startsWith('disponibilidad:'))?.replace('disponibilidad:','').trim();
  const notaColab=partes.find(p=>p.startsWith('nota-colab:'))?.replace('nota-colab:','').trim();
  const comentCli=partes.find(p=>p.startsWith('cliente:'))?.replace('cliente:','').trim();
  return<div className="space-y-2">
    {pres&&<a href={pres} target="_blank" className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-xl p-3 text-sm text-purple-700 font-semibold hover:bg-purple-100 transition">📄 Ver presupuesto del colaborador →</a>}
    {pdfD&&<a href={pdfD} target="_blank" className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-sm text-emerald-700 font-semibold hover:bg-emerald-100 transition">📄 Ver presupuesto Domia →</a>}
    {disp&&<div className="bg-teal-50 border border-teal-100 rounded-xl p-3 text-sm text-teal-700">📅 Disponibilidad: {disp}</div>}
    {comentCli&&<div className="bg-yellow-50 border border-yellow-100 rounded-xl p-3 text-sm text-gray-700">💬 Cliente: {comentCli}</div>}
    {notaColab&&<div className="bg-gray-50 border border-gray-100 rounded-xl p-3 text-sm text-gray-600">🔧 Colaborador: {notaColab}</div>}
  </div>;
})()}
      <div className="bg-gray-900 rounded-xl p-4 text-white">
        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-3">Financiero</div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div><div className="text-xl font-black text-red-400">{getPresupColab(t)?`${getPresupColab(t)}€`:"—"}</div><div className="text-[10px] text-gray-400">Colab.</div></div>
          <div><div className="text-xl font-black text-blue-400">{t.margen||0}%</div><div className="text-[10px] text-gray-400">Margen</div></div>
          <div><div className="text-xl font-black text-emerald-400">{getPrecioCliente(t)?`${getPrecioCliente(t)}€`:"—"}</div><div className="text-[10px] text-gray-400">Cliente</div></div>
        </div>
        {getPresupColab(t)&&getPrecioCliente(t)&&<div className="mt-3 bg-gray-800 rounded-lg px-3 py-2 flex justify-between text-xs"><span className="text-gray-400">Beneficio</span><span className="text-emerald-400 font-black">+{getPrecioCliente(t)-getPresupColab(t)}€</span></div>}
      </div>
      <div className="space-y-2">
        {co&&t.estado==="Presupuestando"&&<button onClick={()=>{window.open(buildWA(co,t,cl),"_blank");toast("📱 WhatsApp a colaborador...");}} className="w-full bg-green-500 hover:bg-green-600 text-white py-2.5 rounded-xl font-bold text-sm transition">📱 Pedir visita a {co.nombre.split(" ")[0]}</button>}
        {t.estado==="Visita confirmada"&&cl?.telefono&&<button onClick={()=>{window.open(buildWAVisitaCliente(cl,t,co),"_blank");toast("📱 Propuesta enviada al cliente");}} className="w-full bg-cyan-500 hover:bg-cyan-600 text-white py-2.5 rounded-xl font-bold text-sm transition">📱 Proponer visita al cliente</button>}
        {t.estado==="Visita confirmada"&&co&&<button onClick={async()=>{const hist=[...getHistorial(t),{ts:now(),txt:"Cliente confirmó la visita",tipo:"ok"}];await dbSaveTrabajo({...t,estado:"En curso",historial:hist});setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...x,estado:"En curso"}:x)}));window.open(buildWAConfirmacionColab(co,t,cl),"_blank");toast("✅ Confirmado — avisando a colaborador");onClose();}} className="w-full bg-teal-500 hover:bg-teal-600 text-white py-2.5 rounded-xl font-bold text-sm transition">✅ Cliente confirmó — avisar a {co.nombre.split(" ")[0]}</button>}
<button onClick={()=>setModo("presupuesto")} className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2.5 rounded-xl font-bold text-sm transition">📄 Generar presupuesto Domia</button>{!["Completado","Cancelado"].includes(t.estado)&&<label className="w-full cursor-pointer">
       <div className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-2.5 rounded-xl font-bold text-sm transition text-center">📎 Subir presupuesto colaborador</div>
          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={async(e)=>{
            const archivo=e.target.files?.[0];
            if(!archivo)return;
            const ext=archivo.name.split('.').pop();
            const nombre=`presup_${t.id}_${Date.now()}.${ext}`;
            const{data:up}=await supabase.storage.from('fotos-demandas').upload(nombre,archivo,{upsert:true});
            if(up){
              const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(nombre);
              const hist=[...getHistorial(t),{ts:now(),txt:"Presupuesto subido manualmente",tipo:"presupuesto"}];
              const saved=await dbSaveTrabajo({...t,estado:"Presupuesto recibido",notas:(getNotas(t)?getNotas(t)+' | ':'')+'presup:'+pub.publicUrl,historial:hist});
              if(saved){setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===t.id?{...saved,clienteId:saved.cliente_id,colaboradorId:saved.colaborador_id}:x)}));toast("✅ Presupuesto subido");}
            }
          }}/>
        </label>}
      </div>
      <div>
        <div className="text-[10px] font-bold text-gray-400 uppercase mb-2">Historial</div>
        <div className="space-y-1.5 max-h-44 overflow-y-auto">{historial.map((h,i)=><div key={i} className="flex items-start gap-2 text-xs"><span className="text-base leading-none flex-shrink-0">{iconH(h.tipo)}</span><span className="text-gray-400 flex-shrink-0">{h.ts} ·</span><span className="text-gray-700">{h.txt}</span></div>)}</div>
      </div>
      <div className="flex gap-2 pt-2 border-t border-gray-100">
        <button onClick={()=>setModo("editar")} className="flex-1 bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-2.5 rounded-xl text-sm font-bold transition">Editar</button>
        <button onClick={async()=>{if(!confirm("¿Eliminar?"))return;await dbDeleteTrabajo(t.id);setData(d=>({...d,trabajos:d.trabajos.filter(x=>x.id!==t.id)}));onClose();}} className="bg-red-50 hover:bg-red-100 text-red-500 px-4 py-2.5 rounded-xl text-sm transition">Eliminar</button>
      </div>
    </div>
    ):modo==="presupuesto"?(
    <EditorPresupuesto t={t} cl={cl} co={co} data={data} setData={setData} onClose={()=>setModo("ver")} toast={toast}/>
    ):(
    <FormTrabajo data={data} setData={setData} inicial={t} onClose={()=>{setModo("ver");onClose();}} toast={toast}/>
    )}
  </Modal>;
}
function DisponibilidadSelector({onConfirmar}:{onConfirmar:(dia:string,hora:string,importe:string,archivo:File|null,nota:string)=>void}){
  const[dia,setDia]=useState("");
  const[hora,setHora]=useState("09:00");
  const[importe,setImporte]=useState("");
  const[archivo,setArchivo]=useState<File|null>(null);
  const[nota,setNota]=useState("");
  return<div className="space-y-3">
    <div className="flex gap-2">
      <input type="date" value={dia} onChange={e=>setDia(e.target.value)} className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
      <input type="time" value={hora} onChange={e=>setHora(e.target.value)} className="w-28 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
    </div>
    <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 space-y-2">
      <div className="text-[10px] text-blue-700 font-bold uppercase">¿Trabajo sencillo? Puedes presupuestar ya (opcional)</div>
      <input type="number" value={importe} onChange={e=>setImporte(e.target.value)} placeholder="Importe €" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
            <input type="file" accept="image/*,application/pdf" onChange={e=>setArchivo(e.target.files?.[0]||null)} className="w-full text-xs text-gray-500 file:mr-2 file:py-1.5 file:px-2 file:rounded-lg file:border-0 file:bg-[#1E3A5F] file:text-white file:text-xs file:font-bold"/>
    </div>
    <textarea value={nota} onChange={e=>setNota(e.target.value)} rows={2} placeholder="¿Quieres añadir alguna nota? (opcional) Ej: a falta de medir la pared" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none"/>
<button onClick={()=>{if(dia||importe)onConfirmar(dia,hora,importe,archivo,nota);}} disabled={!dia&&!importe} className="w-full bg-green-500 hover:bg-green-600 text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">✅ Enviar respuesta</button>
  </div>;
}
function DisponibilidadIncidencia({onConfirmar}:{onConfirmar:(dia:string,hora:string,importe:string,archivo:File|null,nota:string)=>void}){
  const[dia,setDia]=useState("");
  const[hora,setHora]=useState("09:00");
  const[nota,setNota]=useState("");
  return<div className="space-y-3">
    <div className="flex gap-2">
      <input type="date" value={dia} onChange={e=>setDia(e.target.value)} className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
      <input type="time" value={hora} onChange={e=>setHora(e.target.value)} className="w-28 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
    </div>
    <textarea value={nota} onChange={e=>setNota(e.target.value)} rows={2} placeholder="¿Alguna nota? (opcional)" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none"/>
    <button onClick={()=>{if(dia)onConfirmar(dia,hora,"",null,nota);}} disabled={!dia} className="w-full bg-green-500 hover:bg-green-600 text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">✅ Enviar disponibilidad</button>
  </div>;
}
function LoginScreen({onLogin}:{onLogin:()=>void}){
  const[email,setEmail]=useState("");
  const[pass,setPass]=useState("");
  const[error,setError]=useState("");
  const[cargando,setCargando]=useState(false);
  const entrar=async()=>{
    setCargando(true);setError("");
    const{error:err}=await supabase.auth.signInWithPassword({email,password:pass});
    if(err){setError("Email o contraseña incorrectos");setCargando(false);return;}
    onLogin();
  };
  return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 w-full max-w-sm">
      <div className="text-center mb-6">
        <img src="/logo-domia.png" alt="Domia" className="w-24 mx-auto mb-3"/>
        <div className="font-black text-gray-800 text-lg">Domia CRM</div>
        <div className="text-xs text-gray-400 mt-1">Acceso privado</div>
      </div>
      <div className="space-y-3">
        <input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
        <input type="password" placeholder="Contraseña" value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={e=>e.key==="Enter"&&entrar()} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
        {error&&<div className="text-red-500 text-xs text-center">{error}</div>}
        <button onClick={entrar} disabled={cargando} className="w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">{cargando?"Entrando...":"Entrar"}</button>
      </div>
    </div>
  </div>;
}
function PortalColaboradorApp(){
  const[sesion,setSesion]=useState(null);
  const[cargando,setCargando]=useState(true);
  const[email,setEmail]=useState("");
  const[pass,setPass]=useState("");
  const[error,setError]=useState("");
  const[colab,setColab]=useState(null);
  const[trabajos,setTrabajos]=useState([]);
const[pagos,setPagos]=useState([]);
  const[incidencias,setIncidencias]=useState([]);
  const[tab,setTab]=useState("trabajos");

 const[modoPass,setModoPass]=useState(false);
  useEffect(()=>{
    const hash=window.location.hash;
    if(hash.includes("type=invite")||hash.includes("type=recovery")){
      setModoPass(true);
    }
    supabase.auth.getSession().then(({data})=>{setSesion(data.session);setCargando(false);});
    const{data:sub}=supabase.auth.onAuthStateChange((_e,s)=>setSesion(s));
    return()=>sub.subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    if(!sesion?.user?.email)return;
    (async()=>{
      const{data:col}=await supabase.from('colaboradores').select('*').eq('email',sesion.user.email).single();
      setColab(col);
      if(col){
        const{data:tr}=await supabase.from('trabajos').select('*').eq('colaborador_id',col.id).order('id',{ascending:false});
        setTrabajos(tr||[]);
               const{data:pg}=await supabase.from('pagos_colaborador').select('*').eq('colaborador_id',col.id).order('fecha',{ascending:false});
        setPagos(pg||[]);
        const{data:inc}=await supabase.from('incidencias').select('*').eq('colaborador_id',col.id).order('id',{ascending:false});
        setIncidencias(inc||[]);
      }
    })();
  },[sesion]);

  const entrar=async()=>{
    setError("");
    const{error:err}=await supabase.auth.signInWithPassword({email,password:pass});
    if(err)setError("Email o contraseña incorrectos");
  };
  const salir=async()=>{await supabase.auth.signOut();setColab(null);setTrabajos([]);};

  if(cargando)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-4xl">⚙️</div></div>;
if(modoPass&&sesion)return<CrearPassword onListo={()=>{setModoPass(false);window.location.hash="";}}/>;
  if(!sesion)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 w-full max-w-sm">
      <div className="text-center mb-6">
        <img src="/logo-domia.png" alt="Domia" className="w-24 mx-auto mb-3"/>
        <div className="font-black text-gray-800 text-lg">Portal Colaborador</div>
        <div className="text-xs text-gray-400 mt-1">Accede con tu cuenta</div>
      </div>
      <div className="space-y-3">
        <input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
        <input type="password" placeholder="Contraseña" value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={e=>e.key==="Enter"&&entrar()} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
        {error&&<div className="text-red-500 text-xs text-center">{error}</div>}
        <button onClick={entrar} className="w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-3 rounded-xl font-bold text-sm transition">Entrar</button>
        <button onClick={async()=>{
          if(!email){setError("Escribe tu email primero");return;}
          const{error:err}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:"https://domia-crm-two.vercel.app/portal"});
          if(err)setError(err.message);else setError("📧 Te hemos enviado un email para restablecer tu contraseña");
        }} className="w-full text-xs text-gray-400 hover:text-gray-600 mt-1">¿Olvidaste tu contraseña?</button>
      </div>
    </div>
  </div>;

  if(!colab)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4 text-center">
    <div>
      <div className="text-4xl mb-3">🔍</div>
      <div className="font-bold text-gray-700 mb-1">Cuenta sin vincular</div>
      <div className="text-sm text-gray-400 mb-4">Tu email no está asociado a ningún colaborador.</div>
      <button onClick={salir} className="text-xs text-gray-500 underline">Cerrar sesión</button>
    </div>
  </div>;

  const pendientes=trabajos.filter(t=>["Presupuestando","Colaborador disponible","Visita propuesta","Cliente confirmó","Aceptado","En curso"].includes(t.estado));
  const realizados=trabajos.filter(t=>t.estado==="Completado");
  const totalCobrado=realizados.reduce((s,t)=>s+(t.presupuesto_colaborador||0),0);

  return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-[#1E3A5F] px-5 py-5 text-white flex items-center justify-between">
      <div>
        <div className="text-[10px] text-blue-300 font-bold uppercase tracking-widest">Portal Colaborador</div>
        <div className="text-lg font-black">Hola, {colab.nombre.split(" ")[0]} 👋</div>
      </div>
      <button onClick={salir} className="text-xs text-blue-200 border border-blue-400 rounded-lg px-3 py-1.5">Salir</button>
    </div>

    <div className="flex gap-1 px-4 pt-4 max-w-lg mx-auto">
      {[["trabajos","Trabajos"],["cobros","Cobros"],["incidencias","Incidencias"],["calc","Calculadora"]].map(([k,label])=>(
      <button key={k} onClick={()=>setTab(k)} className={`flex-1 py-2 rounded-xl text-sm font-bold transition ${tab===k?"bg-[#1E3A5F] text-white":"bg-white text-gray-500 border border-gray-200"}`}>{label}</button>
      ))}
    </div>

    <div className="px-4 py-4 max-w-lg mx-auto space-y-4">
      {tab==="trabajos"&&<>
        <div className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">Pendientes ({pendientes.length})</div>
        {pendientes.length===0&&<div className="text-center py-6 text-sm text-gray-400">Sin trabajos pendientes</div>}
        {pendientes.map(t=><div key={t.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start"><div className="font-bold text-gray-800">{t.tipo}</div><span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-semibold">{t.estado}</span></div>
          <div className="text-sm text-gray-500 mt-1">{t.descripcion}</div>
          {t.fecha&&<div className="text-xs text-gray-400 mt-2">📅 {fmt(t.fecha)} {t.hora&&`· ${t.hora}`}</div>}
        </div>)}

        <div className="text-[11px] font-bold text-gray-400 uppercase tracking-widest pt-2">Realizados ({realizados.length})</div>
        {realizados.map(t=><div key={t.id} className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm flex justify-between items-center">
          <div><div className="font-semibold text-gray-700 text-sm">{t.tipo}</div><div className="text-xs text-gray-400">{fmt(t.fecha)}</div></div>
          {t.presupuesto_colaborador&&<div className="text-sm font-bold text-emerald-600">{t.presupuesto_colaborador}€</div>}
        </div>)}
      </>}
      {tab==="incidencias"&&<>
        <div className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">Incidencias asignadas ({incidencias.length})</div>
        {incidencias.length===0&&<div className="text-center py-8 text-sm text-gray-400">No tienes incidencias</div>}
        {incidencias.map(inc=>{
          const t=trabajos.find(x=>x.id===inc.trabajo_id);
          const cfgEstado={"Abierta":"bg-red-100 text-red-700","En proceso":"bg-amber-100 text-amber-700","Resuelta":"bg-emerald-100 text-emerald-700"};
          return<div key={inc.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
            <div className="flex justify-between items-start mb-1">
              <div className="font-bold text-gray-800">⚠️ {inc.tipo}{t?` · ${t.tipo}`:""}</div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${cfgEstado[inc.estado]||"bg-gray-100 text-gray-500"}`}>{inc.estado}</span>
            </div>
            {inc.descripcion&&<div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-2 mb-2">{inc.descripcion}</div>}
            {inc.fecha_propuesta&&<div className="text-xs text-teal-700">📅 Propuesto: {fmt(inc.fecha_propuesta)} a las {inc.hora_propuesta}</div>}
            {inc.estado!=="Resuelta"&&<a href={`/trabajo/${refTrabajo((trabajos as any[]).find(x=>x.id===(inc as any).trabajo_id)||{id:(inc as any).trabajo_id},'colaborador')}`} target="_blank" className="block text-center mt-2 bg-[#1E3A5F] text-white text-sm font-bold py-2 rounded-xl">Ver y responder →</a>}
          </div>;
        })}
      </>}
     {tab==="cobros"&&(()=>{
const totalGanado=trabajos.filter(t=>(t.presupuesto_colaborador||0)>0).reduce((s,t)=>s+(t.presupuesto_colaborador||0),0);        const totalCobradoReal=pagos.reduce((s,p)=>s+(+p.importe||0),0);
        const pendienteReal=totalGanado-totalCobradoReal;
const idsConPago=[...new Set(pagos.map(p=>p.trabajo_id))];
        const trabajosConImporte=trabajos.filter(t=>(t.presupuesto_colaborador||0)>0||idsConPago.includes(t.id));        return<>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white border border-gray-100 rounded-2xl p-3 shadow-sm text-center">
            <div className="text-[9px] text-gray-400 font-bold uppercase">Total</div>
            <div className="text-base font-black text-gray-800">{totalGanado}€</div>
          </div>
          <div className="bg-white border border-gray-100 rounded-2xl p-3 shadow-sm text-center">
            <div className="text-[9px] text-gray-400 font-bold uppercase">Cobrado</div>
            <div className="text-base font-black text-emerald-600">{totalCobradoReal}€</div>
          </div>
          <div className="bg-white border border-gray-100 rounded-2xl p-3 shadow-sm text-center">
            <div className="text-[9px] text-gray-400 font-bold uppercase">Pendiente</div>
            <div className="text-base font-black text-red-500">{pendienteReal}€</div>
          </div>
        </div>
        {trabajosConImporte.map(t=>{
          const misPagos=pagos.filter(p=>p.trabajo_id===t.id);
          const total=t.presupuesto_colaborador||0;
          const cobrado=misPagos.reduce((s,p)=>s+(+p.importe||0),0);
          const pend=total-cobrado;
          return<div key={t.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <div><div className="font-bold text-gray-800 text-sm">{t.tipo}</div><div className="text-[11px] text-gray-400">{fmt(t.fecha)}</div></div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${pend<=0?"bg-emerald-100 text-emerald-700":cobrado>0?"bg-amber-100 text-amber-700":"bg-red-100 text-red-600"}`}>{pend<=0?"Cobrado":cobrado>0?"Parcial":"Pendiente"}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center bg-gray-50 rounded-xl p-2 mb-2">
              <div><div className="text-sm font-bold text-gray-700">{total}€</div><div className="text-[9px] text-gray-400 uppercase">Total</div></div>
              <div><div className="text-sm font-bold text-emerald-600">{cobrado}€</div><div className="text-[9px] text-gray-400 uppercase">Cobrado</div></div>
              <div><div className="text-sm font-bold text-red-500">{pend}€</div><div className="text-[9px] text-gray-400 uppercase">Pendiente</div></div>
            </div>
            {misPagos.map(p=><div key={p.id} className="flex justify-between items-center text-xs bg-emerald-50 rounded-lg px-2 py-1.5 mb-1">
              <span className="text-emerald-700 font-medium">{p.importe}€ · {p.forma_pago}</span>
              <span className="text-gray-400">{fmt(p.fecha)}{p.notas?` · ${p.notas}`:""}</span>
            </div>)}
          </div>;
        })}
        {trabajosConImporte.length===0&&<div className="text-center py-6 text-sm text-gray-400">Aún no hay cobros</div>}
        </>;
      })()}
      {tab==="calc"&&<CalcInterna/>}
    </div>
  </div>;
}
function CrearPassword({onListo}){
  const[pass,setPass]=useState("");
  const[pass2,setPass2]=useState("");
  const[error,setError]=useState("");
  const[guardando,setGuardando]=useState(false);
  const guardar=async()=>{
    setError("");
    if(pass.length<6){setError("Mínimo 6 caracteres");return;}
    if(pass!==pass2){setError("Las contraseñas no coinciden");return;}
    setGuardando(true);
    const{error:err}=await supabase.auth.updateUser({password:pass});
    setGuardando(false);
    if(err){setError(err.message);return;}
    onListo();
  };
  return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 w-full max-w-sm">
      <div className="text-center mb-6">
        <img src="/logo-domia.png" alt="Domia" className="w-24 mx-auto mb-3"/>
        <div className="font-black text-gray-800 text-lg">Crea tu contraseña</div>
        <div className="text-xs text-gray-400 mt-1">Para acceder a tu portal</div>
      </div>
      <div className="space-y-3">
        <input type="password" placeholder="Nueva contraseña" value={pass} onChange={e=>setPass(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
        <input type="password" placeholder="Repite la contraseña" value={pass2} onChange={e=>setPass2(e.target.value)} onKeyDown={e=>e.key==="Enter"&&guardar()} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
        {error&&<div className="text-red-500 text-xs text-center">{error}</div>}
        <button onClick={guardar} disabled={guardando} className="w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">{guardando?"Guardando...":"Guardar y entrar"}</button>
      </div>
    </div>
  </div>;
}
function CalcInterna(){
  const[precio,setPrecio]=useState("");
  const p=parseFloat(precio)||0;
  let margen=30;
  if(p>=15000)margen=20;else if(p>=5000)margen=25;
  const precioCliente=p>0?Math.round(p*(1+margen/100)):0;
  return<div className="space-y-4">
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">Tu precio (€)</div>
      <input type="number" value={precio} onChange={e=>setPrecio(e.target.value)} placeholder="Ej: 3000" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-2xl font-black text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
    </div>
    {p>0&&<div className="bg-[#1E3A5F] rounded-2xl p-6 text-white space-y-4">
      <div className="flex justify-between items-center border-b border-blue-800 pb-3"><span className="text-sm text-blue-200">Presupuesto colaborador</span><span className="text-xl font-black">{p}€</span></div>
      <div className="flex justify-between items-center"><span className="text-sm text-blue-200">Presupuesto Domia</span><span className="text-2xl font-black text-emerald-400">{precioCliente}€</span></div>
    </div>}
  </div>;
}
function Finanzas({data,setData,onBack,toast,focoTrabajo}){
 const[pagos,setPagos]=useState([]);
  const[cargando,setCargando]=useState(true);
  const[modal,setModal]=useState(null);
  const[modalCobro,setModalCobro]=useState(null);
const[filtro,setFiltro]=useState("todos");
const[tabFin,setTabFin]=useState("cobros");
  const[cobros,setCobros]=useState([]);
  useEffect(()=>{
    Promise.all([
      supabase.from('pagos_colaborador').select('*').order('fecha',{ascending:false}),
      supabase.from('cobros_cliente').select('*').order('fecha',{ascending:false})
    ]).then(([{data:pg},{data:cb}])=>{setPagos(pg||[]);setCobros(cb||[]);setCargando(false);});
  },[]);

const trabajosConColab=data.trabajos.filter(t=>getColabId(t)&&["Aceptado","En curso","Completado"].includes(t.estado)&&(!focoTrabajo||String(t.id)===String(focoTrabajo)));
const trabajosCliente=data.trabajos.filter(t=>["Aceptado","En curso","Completado"].includes(t.estado)&&(!focoTrabajo||String(t.id)===String(focoTrabajo)));
  const pagosDeTrabajo=(tid)=>pagos.filter(p=>p.trabajo_id===tid);
  const totalPagado=(tid)=>pagosDeTrabajo(tid).reduce((s,p)=>s+(+p.importe||0),0);

 const totalDeuda=trabajosConColab.reduce((s,t)=>s+(getPresupColab(t)||0),0);
  const totalPagadoGlobal=pagos.reduce((s,p)=>s+(+p.importe||0),0);
  const pendienteGlobal=totalDeuda-totalPagadoGlobal;
  const totalClienteGlobal=trabajosCliente.reduce((s,t)=>{const precio=getPrecioCliente(t)||0;const iva=t.iva||21;return s+Math.round(precio*(1+iva/100));},0);
  const totalCobradoGlobal=cobros.reduce((s,c)=>s+(+c.importe||0),0);
  const pendienteClienteGlobal=totalClienteGlobal-totalCobradoGlobal;

  const[busca,setBusca]=useState("");
  const totalIvaDe=(t:any)=>Math.round((getPrecioCliente(t)||0)*(1+(t.iva||21)/100));
  const cobradoDe=(tid:any)=>cobros.filter((c:any)=>c.trabajo_id===tid).reduce((s:number,c:any)=>s+(+c.importe||0),0);
  const cobrosPend=trabajosCliente.filter((t:any)=>totalIvaDe(t)-cobradoDe(t.id)>0).length;
  const pagosPend=trabajosConColab.filter((t:any)=>(getPresupColab(t)||0)-totalPagado(t.id)>0).length;
  const q=busca.trim().toLowerCase();
  const coincide=(t:any,extra:string)=>!q||`${t.tipo} ${extra}`.toLowerCase().includes(q);
  const cambiarTab=(id:string)=>{setTabFin(id);setFiltro("todos");};
  const esCobros=tabFin==="cobros";
  const listaCobros=trabajosCliente.filter((t:any)=>{
    const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
    if(!coincide(t,cl?.nombre||""))return false;
    if(filtro==="pendientes")return !t.adelanto_pagado;
    if(filtro==="pagados")return t.adelanto_pagado;
    return true;
  });
  const listaPagos=trabajosConColab.filter((t:any)=>{
    const co=data.colaboradores.find((c:any)=>c.id===getColabId(t));
    const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
    if(!coincide(t,`${co?.nombre||""} ${cl?.nombre||""}`))return false;
    const total=getPresupColab(t)||0;
    const pend=total-totalPagado(t.id);
    if(filtro==="pendientes")return pend>0||total===0;
    if(filtro==="pagados")return pend<=0&&total>0;
    if(filtro==="proximos")return pend>0&&t.vencimiento_pago;
    return true;
  }).sort((a:any,b:any)=>filtro==="proximos"?(a.vencimiento_pago||"").localeCompare(b.vencimiento_pago||""):0);
  return<div className="ui-page"><UiStyles/>
    <PageHeader titulo="Finanzas" subtitulo={focoTrabajo?`Mostrando solo el trabajo #${focoTrabajo}`:esCobros?`${cobrosPend} ${cobrosPend===1?"trabajo con cobro pendiente":"trabajos con cobros pendientes"}`:`${pagosPend} ${pagosPend===1?"pago pendiente a colaboradores":"pagos pendientes a colaboradores"}`} onBack={onBack}/>
    <Tabs tabs={[{id:"cobros",label:"Cobros de clientes",count:cobrosPend},{id:"pagos",label:"Pagos a colaboradores",count:pagosPend}]} value={tabFin} onChange={cambiarTab}/>
    <KpiRow items={esCobros?[{icono:"eur",valor:`${totalClienteGlobal} €`,etiqueta:"total a cobrar (con IVA)"},{icono:"check",valor:`${totalCobradoGlobal} €`,etiqueta:"cobrado"},{icono:"clock",valor:`${pendienteClienteGlobal} €`,etiqueta:"pendiente de cobro"}]:[{icono:"eur",valor:`${totalDeuda} €`,etiqueta:"total a pagar"},{icono:"check",valor:`${totalPagadoGlobal} €`,etiqueta:"pagado"},{icono:"clock",valor:`${pendienteGlobal} €`,etiqueta:"pendiente de pago"}]}/>
    <Controles>
      <Buscador value={busca} onChange={setBusca} placeholder={esCobros?"Buscar por cliente o servicio":"Buscar por colaborador, cliente o servicio"}/>
      <Segmentado etiqueta="Filtrar" value={filtro} onChange={setFiltro} opciones={esCobros?[{id:"todos",label:"Todos"},{id:"pendientes",label:"Pendientes"},{id:"pagados",label:"Pagados"}]:[{id:"todos",label:"Todos"},{id:"pendientes",label:"Pendientes"},{id:"proximos",label:"Próximos"},{id:"pagados",label:"Pagados"}]}/>
    </Controles>
    {cargando&&<Tarjeta className="mt-4"><div className="ui-empty">Cargando...</div></Tarjeta>}
    {!cargando&&esCobros&&listaCobros.length===0&&<Tarjeta className="mt-4"><div className="ui-empty">Sin cobros que mostrar</div></Tarjeta>}
    {!cargando&&!esCobros&&listaPagos.length===0&&<Tarjeta className="mt-4"><div className="ui-empty">{trabajosConColab.length===0?"Sin trabajos con colaborador asignado":"Sin pagos que mostrar"}</div></Tarjeta>}
    {esCobros&&<div className="ui-cards">{listaCobros.map((t:any)=>{
      const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
      const totalIva=totalIvaDe(t);
      const adelanto=t.adelanto_tipo==='fijo'?(t.adelanto_valor||0):Math.round(totalIva*(t.adelanto_valor||30)/100);
      const misCobros=cobros.filter((c:any)=>c.trabajo_id===t.id);
      const cobrado=misCobros.reduce((s:number,c:any)=>s+(+c.importe||0),0);
      const pendiente=totalIva-cobrado;
      return<Tarjeta key={t.id} className="ui-inc">
        <div className="ui-inc-h">
          <span className="ui-tile" style={{background:"#E8EEF5",color:"#1E3A5F"}}><IconoTipoPipeline tipo={t.tipo}/></span>
          <div className="x"><b>{t.tipo}</b><small>{cl?.nombre||"—"} · {fmt(t.fecha)}</small></div>
          <span className={`ui-st ${t.estado==="Completado"?"a":"w"}`}><i/>{t.estado}</span>
        </div>
        <div className="ui-stats"><div><b>{totalIva} €</b><span>Total</span></div><div><b className="g">{cobrado} €</b><span>Cobrado</span></div><div><b className="r">{pendiente} €</b><span>Pendiente</span></div></div>
        <div className="ui-prog" aria-hidden="true"><i style={{width:`${totalIva>0?Math.min(100,(cobrado/totalIva)*100):0}%`}}/></div>
        {misCobros.length>0&&<div className="ui-movs">{misCobros.map((c:any)=><div key={c.id} className="ui-mov">
          <div className="x"><b>{c.importe} €</b><span>{c.forma_pago} · {c.concepto}</span><small>{fmt(c.fecha)}{c.notas?` · ${c.notas}`:""}</small></div>
          <button type="button" className="ui-ib" aria-label="Editar cobro" title="Editar" onClick={()=>setModalCobro({trabajo:t,cliente:cl,concepto:c.concepto,importe:c.importe,editId:c.id})}><UiIcon n="edit" s={14}/></button>
          <button type="button" className="ui-ib del" aria-label="Eliminar cobro" title="Eliminar" onClick={async()=>{if(!confirm("¿Eliminar este cobro?"))return;await supabase.from('cobros_cliente').delete().eq('id',c.id);setCobros((prev:any)=>prev.filter((x:any)=>x.id!==c.id));toast("Cobro eliminado");}}><UiIcon n="trash" s={14}/></button>
        </div>)}</div>}
        {pendiente>0?<button type="button" className="ui-sbtn pri" style={{width:"100%",padding:"9px"}} onClick={()=>setModalCobro({trabajo:t,cliente:cl,concepto:cobrado===0?"Adelanto":"Pago final",importe:cobrado===0?adelanto:pendiente})}><UiIcon n="plus" s={13}/>Registrar cobro</button>:<div className="ui-box ok"><UiIcon n="check" s={14}/><span>Cobrado completamente</span></div>}
      </Tarjeta>;
    })}</div>}
    {!esCobros&&<div className="ui-cards">{listaPagos.map((t:any)=>{
      const co=data.colaboradores.find((c:any)=>c.id===getColabId(t));
      const cl=data.clientes.find((c:any)=>c.id===getClienteId(t));
      const total=getPresupColab(t)||0;
      const pagado=totalPagado(t.id);
      const pendiente=total-pagado;
      const misPagos=pagosDeTrabajo(t.id);
      const pagadoTodo=pendiente<=0&&total>0;
      return<Tarjeta key={t.id} className="ui-inc">
        <div className="ui-inc-h">
          <span className="ui-tile" style={{background:"#E8EEF5",color:"#1E3A5F"}}><IconoTipoPipeline tipo={t.tipo}/></span>
          <div className="x"><b>{t.tipo} — {co?.nombre||"?"}</b><small>{cl?.nombre||"—"} · {fmt(t.fecha)}</small></div>
          <span className={`ui-st ${pagadoTodo?"a":pagado>0?"w":"r"}`}><i/>{pagadoTodo?"Pagado":pagado>0?"Parcial":"Pendiente"}</span>
        </div>
        {pendiente>0&&t.vencimiento_pago&&(()=>{
          const dias=Math.ceil((new Date(t.vencimiento_pago).getTime()-Date.now())/(1000*60*60*24));
          const col=dias<0?"r":dias<=3?"o":"b";
          return<div className={`ui-ven ${col}`}><UiIcon n="calendar" s={13}/>{dias<0?`Vencido hace ${-dias}d`:dias===0?"Vence hoy":`Vence en ${dias}d`} · {fmt(t.vencimiento_pago)}</div>;
        })()}
        <div className="ui-stats"><div><b>{total} €</b><span>Total</span></div><div><b className="g">{pagado} €</b><span>Pagado</span></div><div><b className="r">{pendiente} €</b><span>Pendiente</span></div></div>
        <div className="ui-prog" aria-hidden="true"><i style={{width:`${total>0?Math.min(100,(pagado/total)*100):0}%`}}/></div>
        {misPagos.length>0&&<div className="ui-movs">{misPagos.map((p:any)=><div key={p.id} className="ui-mov">
          <div className="x"><b>{p.importe} €</b><span>{p.forma_pago}</span><small>{fmt(p.fecha)}{p.notas?` · ${p.notas}`:""}</small></div>
        </div>)}</div>}
        {pendiente>0?<button type="button" className="ui-sbtn pri" style={{width:"100%",padding:"9px"}} onClick={()=>setModal({trabajo:t,colab:co,pendiente})}><UiIcon n="plus" s={13}/>Registrar pago</button>:null}
      </Tarjeta>;
    })}</div>}
    {modalCobro&&<RegistrarCobro modal={modalCobro} onClose={()=>setModalCobro(null)} onGuardado={(nuevo,esEdicion)=>{if(esEdicion){setCobros(c=>c.map(x=>x.id===nuevo.id?nuevo:x));}else{setCobros(c=>[nuevo,...c]);setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===modalCobro.trabajo.id?{...x,adelanto_pagado:true}:x)}));}setModalCobro(null);toast(esEdicion?"Cobro actualizado":"Cobro registrado");}}/>}
{modal&&<RegistrarPago modal={modal} onClose={()=>setModal(null)} onGuardado={(nuevo,venc)=>{setPagos(p=>[nuevo,...p]);if(venc)setData(d=>({...d,trabajos:d.trabajos.map(x=>x.id===modal.trabajo.id?{...x,vencimiento_pago:venc}:x)}));setModal(null);toast("Pago registrado");}}/>}
</div>;
}
function RegistrarCobro({modal,onClose,onGuardado}){
  const[importe,setImporte]=useState(String(modal.importe||0));
  const[forma,setForma]=useState("Bizum");
  const[fecha,setFecha]=useState(hoy());
  const[concepto,setConcepto]=useState(modal.concepto||"Adelanto");
  const[notas,setNotas]=useState("");
  const[guardando,setGuardando]=useState(false);
  const guardar=async()=>{
    if(!importe)return;
    setGuardando(true);
   let data,error;
    if(modal.editId){
      ({data,error}=await supabase.from('cobros_cliente').update({importe:+importe,forma_pago:forma,fecha,concepto,notas}).eq('id',modal.editId).select());
    }else{
      ({data,error}=await supabase.from('cobros_cliente').insert({trabajo_id:modal.trabajo.id,importe:+importe,forma_pago:forma,fecha,concepto,notas}).select());
    }
    setGuardando(false);
    if(!error&&data)onGuardado(data[0],!!modal.editId);
  };
  return<Modal title="Registrar cobro" onClose={onClose}>
    <div className="space-y-3">
      <div className="bg-gray-50 rounded-xl p-3 text-sm">
        <div className="font-bold text-gray-700">{modal.trabajo.tipo} — {modal.cliente?.nombre}</div>
        <div className="text-xs text-gray-400">Concepto: {concepto}</div>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Concepto</div>
        <div className="flex gap-1.5">
          {["Adelanto","Pago final","Otro"].map(c=><button key={c} onClick={()=>setConcepto(c)} className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${concepto===c?"bg-[#1E3A5F] text-white":"bg-white text-gray-500 border border-gray-200"}`}>{c}</button>)}
        </div>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Importe (€)</div>
        <input type="number" value={importe} onChange={e=>setImporte(e.target.value)} className={S}/>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Forma de pago</div>
        <div className="flex gap-1.5">
          {["Bizum","Transferencia","Efectivo"].map(f=><button key={f} onClick={()=>setForma(f)} className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${forma===f?"bg-[#1E3A5F] text-white":"bg-white text-gray-500 border border-gray-200"}`}>{f}</button>)}
        </div>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Fecha</div>
        <input type="date" value={fecha} onChange={e=>setFecha(e.target.value)} className={S}/>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Notas (opcional)</div>
        <input value={notas} onChange={e=>setNotas(e.target.value)} className={S} placeholder="Ej: pago por Bizum confirmado"/>
      </div>
      <button onClick={guardar} disabled={guardando} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">{guardando?"Guardando...":"Registrar cobro"}</button>
    </div>
  </Modal>;
}
function RegistrarPago({modal,onClose,onGuardado}){
  const[importe,setImporte]=useState(String(modal.pendiente));
  const[forma,setForma]=useState("Efectivo");
  const[fecha,setFecha]=useState(hoy());
  const[notas,setNotas]=useState("");
  const[vencimiento,setVencimiento]=useState(modal.trabajo.vencimiento_pago||"");
  const[guardando,setGuardando]=useState(false);

  const guardar=async()=>{
    if(!importe)return;
    setGuardando(true);
    const{data,error}=await supabase.from('pagos_colaborador').insert({
      trabajo_id:modal.trabajo.id,
      colaborador_id:modal.colab?.id,
      importe:+importe,
      forma_pago:forma,
      fecha,
      notas,
    }).select();
    if(vencimiento)await supabase.from('trabajos').update({vencimiento_pago:vencimiento}).eq('id',modal.trabajo.id);
    setGuardando(false);
    if(!error&&data)onGuardado(data[0],vencimiento);
  };

  return<Modal title="Registrar pago" onClose={onClose}>
    <div className="space-y-3">
      <div className="bg-gray-50 rounded-xl p-3 text-sm">
        <div className="font-bold text-gray-700">{modal.trabajo.tipo} — {modal.colab?.nombre}</div>
        <div className="text-xs text-gray-400">Pendiente: {modal.pendiente}€</div>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Importe (€)</div>
        <input type="number" value={importe} onChange={e=>setImporte(e.target.value)} className={S}/>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Forma de pago</div>
        <div className="flex gap-1.5">
          {["Efectivo","Transferencia","Bizum"].map(f=><button key={f} onClick={()=>setForma(f)} className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${forma===f?"bg-[#1E3A5F] text-white":"bg-white text-gray-500 border border-gray-200"}`}>{f}</button>)}
        </div>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Fecha</div>
        <input type="date" value={fecha} onChange={e=>setFecha(e.target.value)} className={S}/>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Notas (opcional)</div>
        <input value={notas} onChange={e=>setNotas(e.target.value)} className={S} placeholder="Ej: adelanto materiales"/>
      </div>
      <div>
        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Vencimiento del resto (opcional)</div>
        <input type="date" value={vencimiento} onChange={e=>setVencimiento(e.target.value)} className={S}/>
      </div>
      <button onClick={guardar} disabled={guardando} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">{guardando?"Guardando...":"✅ Registrar pago"}</button>
    </div>
  </Modal>;
}
function AceptarPresupuesto({id:ref}:{id:string}){
  const[trabajo,setTrabajo]=useState<any>(null);
  const[cliente,setCliente]=useState<any>(null);
  const[cargando,setCargando]=useState(true);
  const[estado,setEstado]=useState("ver");
  const[justif,setJustif]=useState<string|null>(null);
  const[subiendo,setSubiendo]=useState(false);
  useEffect(()=>{
    (async()=>{
      const r=await portalGet(ref,'cliente');
      if(r){setTrabajo(r.trabajo);setCliente(r.cliente);}
      setCargando(false);
    })();
  },[ref]);
  const id=trabajo?.id;

  if(cargando)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-4xl">⚙️</div></div>;
  if(!trabajo)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4 text-center"><div><div className="text-4xl mb-2">🔍</div><div className="text-gray-600">Presupuesto no encontrado</div></div></div>;

  const notas=trabajo.notas||"";
  const partes=notas.split('|').map(n=>n.trim());
  const pdfUrl=partes.find(p=>p.startsWith('pdfdomia:'))?.replace('pdfdomia:','');
  const total=trabajo.precio_cliente||0;
  const iva=trabajo.iva||21;
  const totalConIva=Math.round(total*(1+iva/100));
  const adelanto=trabajo.adelanto_tipo==='fijo'?trabajo.adelanto_valor:Math.round(totalConIva*(trabajo.adelanto_valor||30)/100);

 const aceptar=async()=>{
    setEstado("procesando");
    const hist=JSON.parse(trabajo.historial||"[]");
    hist.push({ts:new Date().toLocaleString("es-ES"),txt:"✅ Cliente aceptó el presupuesto online",tipo:"ok"});
    const guardado=await portalUpdate(ref,'cliente',{estado:"Aceptado",aceptado_cliente:true,atendido:false,ultima_novedad:"💶 Cliente aceptó el presupuesto",historial:JSON.stringify(hist)});
    if(!guardado){setEstado("ver");alert("No hemos podido registrar tu aceptación. Inténtalo de nuevo o escríbenos por WhatsApp al 685 917 059.");return;}
    try{
      await fetch("https://opijkazhbktiikdzbanb.supabase.co/functions/v1/notificar-aceptacion",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({tipo:trabajo.tipo,cliente:cliente?.nombre,id,total:totalConIva,adelanto}),
      });
    }catch(err){}
    setEstado("aceptado");
  };

  return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-[#1E3A5F] px-5 py-6 text-white text-center">
      <img src="/logo-domia.png" alt="Domia" className="w-20 mx-auto mb-2"/>
      <div className="text-lg font-black">Tu presupuesto</div>
      <div className="text-blue-200 text-xs mt-1">Domia Services</div>
    </div>

    <div className="px-4 py-6 max-w-md mx-auto space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <div className="text-sm text-gray-500 mb-1">Hola {cliente?.nombre?.split(" ")[0]||""} 👋</div>
        <div className="font-bold text-gray-800 text-lg mb-3">{trabajo.tipo}</div>
        <div className="text-sm text-gray-600 mb-4">{trabajo.descripcion}</div>
        <div className="bg-[#1E3A5F] rounded-xl p-5 text-white text-center">
          <div className="text-[10px] text-blue-300 font-bold uppercase tracking-widest mb-1">Total (IVA incl.)</div>
          <div className="text-4xl font-black text-emerald-400">{totalConIva}€</div>
          <div className="text-xs text-blue-200 mt-1">Base {total}€ + IVA {iva}%</div>
        </div>
      </div>

      {pdfUrl&&<a href={pdfUrl} target="_blank" className="block bg-white rounded-2xl p-4 border border-gray-100 shadow-sm text-center text-sm text-[#1E3A5F] font-bold hover:bg-gray-50 transition">📄 Ver presupuesto detallado (PDF)</a>}

      {estado==="ver"&&<button onClick={aceptar} className="w-full bg-green-500 hover:bg-green-600 text-white py-4 rounded-2xl font-black text-base transition shadow-lg">✅ Acepto el presupuesto</button>}
      {estado==="ver"&&<button onClick={()=>{const msg=`Hola, soy ${cliente?.nombre||""} 👋\nTengo una duda sobre el presupuesto del trabajo de ${trabajo.tipo} (#${id}).`;window.open(`https://wa.me/34685917059?text=${encodeURIComponent(msg)}`,"_blank");}} className="w-full bg-white border border-gray-200 text-gray-600 py-3 rounded-2xl font-bold text-sm transition hover:border-[#1E3A5F] hover:text-[#1E3A5F]">💬 Tengo una duda</button>}
      {estado==="procesando"&&<div className="text-center py-4 text-gray-400">Procesando...</div>}

      {estado==="aceptado"&&<>
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center">
          <div className="text-4xl mb-2">✅</div>
          <div className="font-black text-emerald-800 text-lg">¡Presupuesto aceptado!</div>
          <div className="text-emerald-700 text-sm mt-1">Gracias por confiar en Domia Services</div>
        </div>
        <div class="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-3">Reserva tu fecha — Adelanto</div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center mb-3">
            <div className="text-xs text-amber-700 mb-1">Para iniciar el trabajo</div>
            <div className="text-3xl font-black text-amber-600">{adelanto}€</div>
          </div>
                    <div className="space-y-2 text-sm text-gray-600">
            <div className="flex items-start gap-2"><span>🏦</span> <span><strong>Transferencia:</strong><br/><span className="font-mono text-gray-800 select-all">ES43 2100 5129 4102 0005 0515</span></span></div>
                       <div className="text-xs text-gray-400 mt-2">Concepto: {trabajo.tipo} #{id}</div>
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100">
            {justif?<div className="text-center bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              <div className="text-2xl mb-1">✅</div>
              <div className="text-sm font-bold text-emerald-700">Justificante enviado</div>
              <div className="text-xs text-gray-400 mt-0.5">Lo revisaremos y confirmaremos el pago</div>
            </div>:<label className="flex flex-col items-center justify-center gap-2 w-full border-2 border-dashed border-gray-200 rounded-xl py-4 cursor-pointer hover:border-[#1E3A5F] hover:bg-blue-50 transition">
              <span className="text-2xl">📎</span>
              <span className="text-sm text-gray-600 font-semibold">{subiendo?"Subiendo...":"Adjuntar justificante de pago"}</span>
              <span className="text-[11px] text-gray-400">Foto o PDF del Bizum / transferencia</span>
              <input type="file" accept="image/*,application/pdf" className="hidden" disabled={subiendo} onChange={async e=>{
                const archivo=e.target.files?.[0];
                if(!archivo)return;
                setSubiendo(true);
                if(archivo.size>15*1024*1024){alert("El archivo es demasiado grande (máximo 15 MB).");setSubiendo(false);return;}
                const nombre=nombreArchivoSeguro(archivo,`justif_${id}`);
                const{data:up}=await supabase.storage.from('fotos-demandas').upload(nombre,archivo,{upsert:false});
                if(up){
                  const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(nombre);
                  const url=pub.publicUrl;
                  const nuevasNotas=(trabajo.notas||"")+` | justificante:${url}`;
                  const guardado=await portalUpdate(ref,'cliente',{notas:nuevasNotas,atendido:false,ultima_novedad:"📎 Cliente adjuntó justificante de pago"});
                  if(guardado)setJustif(url);else alert("No hemos podido guardar el justificante. Inténtalo de nuevo.");
                }else alert("No hemos podido subir el archivo. Inténtalo de nuevo.");
                setSubiendo(false);
              }}/>
            </label>}
          </div>
        </div>
        <div className="text-center text-xs text-gray-400">Te contactaremos para coordinar el inicio del trabajo</div>
      </>}

           <div className="text-center text-xs text-gray-400 pb-4">Domia Services · 685 917 059 · Elche, Alicante</div>
    </div>
  </div>;
}
function VerificarTrabajo({id:ref}:{id:string}){
  const[trabajo,setTrabajo]=useState<any>(null);
  const[cliente,setCliente]=useState<any>(null);
  const[cargando,setCargando]=useState(true);
  const[estado,setEstado]=useState<"ver"|"motivo"|"cargando"|"si"|"no">("ver");
  const[motivo,setMotivo]=useState("");
  useEffect(()=>{
    (async()=>{
      const r=await portalGet(ref,'cliente');
      if(r){setTrabajo(r.trabajo);setCliente(r.cliente);}
      setCargando(false);
    })();
  },[ref]);
  const confirmarSi=async()=>{
    setEstado("cargando");
    const historial=JSON.parse(trabajo.historial||"[]");
    historial.push({ts:new Date().toLocaleString("es-ES",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}),txt:"✅ Cliente verificó que el trabajo está terminado",tipo:"ok"});
    const guardado=await portalUpdate(ref,'cliente',{cliente_verificado:true,atendido:false,ultima_novedad:"✅ Cliente verificó trabajo terminado",historial:JSON.stringify(historial)});
    if(!guardado){setEstado("ver");alert("No hemos podido registrar tu respuesta. Inténtalo de nuevo o llámanos al 685 917 059.");return;}
    setEstado("si");
  };
  const confirmarNo=async()=>{
    if(!motivo.trim())return;
    setEstado("cargando");
    const historial=JSON.parse(trabajo.historial||"[]");
    historial.push({ts:new Date().toLocaleString("es-ES",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}),txt:`❌ Cliente indica que falta: "${motivo.trim()}"`,tipo:"sistema"});
    const guardado=await portalUpdate(ref,'cliente',{trabajo_terminado:false,verificacion_rechazo:motivo.trim(),atendido:false,ultima_novedad:"❌ Cliente indica que falta algo",historial:JSON.stringify(historial)});
    if(!guardado){setEstado("motivo");alert("No hemos podido registrar tu respuesta. Inténtalo de nuevo o llámanos al 685 917 059.");return;}
    setEstado("no");
  };
  if(cargando)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-4xl">⚙️</div></div>;
  if(!trabajo)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4 text-center"><div><div className="text-4xl mb-2">🔍</div><div className="text-gray-600">Trabajo no encontrado</div></div></div>;
  if(estado==="si")return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4"><div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full shadow-sm border border-gray-100"><div className="text-6xl mb-4">✅</div><div className="text-xl font-black text-gray-800 mb-2">¡Gracias!</div><div className="text-gray-500 text-sm">En breve te contactamos para el cobro final.</div><div className="mt-4 text-xs text-gray-400">Domia Services · 685 917 059</div></div></div>;
  if(estado==="no")return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4"><div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full shadow-sm border border-gray-100"><div className="text-6xl mb-4">📝</div><div className="text-xl font-black text-gray-800 mb-2">Recibido</div><div className="text-gray-500 text-sm">Gracias por avisarnos, lo revisamos y te contactamos.</div><div className="mt-4 text-xs text-gray-400">Domia Services · 685 917 059</div></div></div>;
  return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-[#1E3A5F] px-5 py-6 text-white text-center">
      <img src="/logo-domia.png" alt="Domia" className="w-20 mx-auto mb-2"/>
      <div className="text-lg font-black">¿Trabajo terminado?</div>
      <div className="text-blue-200 text-xs mt-1">Domia Services</div>
    </div>
    <div className="px-4 py-6 max-w-md mx-auto space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <div className="text-sm text-gray-500 mb-1">Hola {cliente?.nombre?.split(" ")[0]||""} 👋</div>
        <div className="font-bold text-gray-800 text-lg mb-3">{trabajo.tipo}</div>
        <div className="text-sm text-gray-600">Nuestro técnico nos indica que ha terminado el trabajo. ¿Puedes confirmarnos que todo está correcto?</div>
      </div>
      {estado!=="motivo"?<>
        <button onClick={confirmarSi} disabled={estado==="cargando"} className="w-full bg-green-500 hover:bg-green-600 text-white py-4 rounded-2xl font-black text-base transition shadow-lg disabled:opacity-50">✅ Sí, está terminado</button>
        <button onClick={()=>setEstado("motivo")} disabled={estado==="cargando"} className="w-full bg-white border border-gray-200 text-gray-600 py-3 rounded-2xl font-bold text-sm transition hover:border-red-400 hover:text-red-500 disabled:opacity-50">❌ No, falta algo</button>
      </>:<div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">¿Qué falta por hacer?</div>
        <textarea value={motivo} onChange={e=>setMotivo(e.target.value)} rows={3} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none" placeholder="Cuéntanos qué falta..."/>
        <button onClick={confirmarNo} disabled={!motivo.trim()||estado==="cargando"} className="w-full bg-red-500 hover:bg-red-600 text-white py-3 rounded-2xl font-bold text-sm transition disabled:opacity-50">Enviar</button>
        <button onClick={()=>setEstado("ver")} className="w-full text-gray-400 text-sm py-1">← Volver</button>
      </div>}
      <div className="text-center text-xs text-gray-400 pb-4">Domia Services · 685 917 059 · Elche, Alicante</div>
    </div>
  </div>;
}
function Calculadora(){
  const[precio,setPrecio]=useState("");
  const p=parseFloat(precio)||0;
  let margen=30;
  if(p>=15000)margen=20;
  else if(p>=5000)margen=25;
  const precioCliente=p>0?Math.round(p*(1+margen/100)):0;
  return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-[#1E3A5F] px-5 py-6 text-white text-center">
      <img src="/logo-domia.png" alt="Domia" className="w-20 mx-auto mb-2"/>
      <div className="text-lg font-black">Calculadora de precios</div>
      <div className="text-blue-200 text-xs mt-1">Introduce tu precio y calcula el precio final</div>
    </div>
    <div className="px-4 py-6 max-w-md mx-auto space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">Tu precio (€)</div>
        <input type="number" value={precio} onChange={e=>setPrecio(e.target.value)} placeholder="Ej: 3000" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-2xl font-black text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
      </div>
      {p>0&&<div className="bg-[#1E3A5F] rounded-2xl p-6 text-white space-y-4">
        <div className="flex justify-between items-center border-b border-blue-800 pb-3">
          <span className="text-sm text-blue-200">Presupuesto colaborador</span>
          <span className="text-xl font-black">{p}€</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-blue-200">Presupuesto Domia</span>
          <span className="text-2xl font-black text-emerald-400">{precioCliente}€</span>
        </div>
      </div>}
      <div className="text-center text-xs text-gray-400 pb-4">Domia Services · Uso interno colaboradores</div>
    </div>
  </div>;
}
function PortalCliente({id:ref}:{id:string}){
  const[trabajo,setTrabajo]=useState<any>(null);
  const[estado,setEstado]=useState<"idle"|"ok"|"no"|"cargando">("idle");
  const[cargando,setCargando]=useState(true);
  const[comentario,setComentario]=useState("");
  const[proponiendo,setProponiendo]=useState(false);
  const[nuevaFecha,setNuevaFecha]=useState("");
  const[nuevaHora,setNuevaHora]=useState("09:00");
  useEffect(()=>{
    const cargar=async()=>{
      const r=await portalGet(ref,'cliente');
      if(r)setTrabajo(r.trabajo);
      setCargando(false);
    };
    cargar();
  },[ref]);
  const confirmar=async(confirma:boolean)=>{
    setEstado("cargando");
    const historial=JSON.parse(trabajo.historial||"[]");
    historial.push({ts:now(),txt:confirma?`Cliente confirmó la visita${comentario?' — "'+comentario+'"':''}`:`Cliente rechazó la visita${comentario?' — "'+comentario+'"':''}`,tipo:confirma?"ok":"sistema"});
    const guardado=await portalUpdate(ref,'cliente',{
      estado:confirma?"Cliente confirmó":"Colaborador disponible",
      atendido:false,
      ultima_novedad:confirma?"✅ Cliente confirmó la visita":"🔄 Cliente pidió cambio de fecha",
      historial:JSON.stringify(historial),
      notas:comentario?(trabajo.notas?trabajo.notas+' | ':'')+`cliente: ${comentario}`:trabajo.notas,
    });
    if(!guardado){setEstado("idle");alert("No hemos podido registrar tu respuesta. Inténtalo de nuevo o llámanos al 685 917 059.");return;}
    setEstado(confirma?"ok":"no");
  };
    const proponerNuevaFecha=async()=>{
    if(!nuevaFecha){return;}
    setEstado("cargando");
    const fechaFmt=new Date(nuevaFecha+"T00:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit"});
    const historial=JSON.parse(trabajo.historial||"[]");
    historial.push({ts:now(),txt:`Cliente propone otra fecha: ${fechaFmt} a las ${nuevaHora}${comentario?' — "'+comentario+'"':''}`,tipo:"sistema"});
    const guardado=await portalUpdate(ref,'cliente',{
      estado:"Colaborador disponible",
      fecha:nuevaFecha,
      hora:nuevaHora,
      atendido:false,
      ultima_novedad:`🔄 Cliente propone: ${fechaFmt} a las ${nuevaHora}`,
      historial:JSON.stringify(historial),
      notas:comentario?(trabajo.notas?trabajo.notas+' | ':'')+`cliente: ${comentario}`:trabajo.notas,
    });
    if(!guardado){setEstado("idle");alert("No hemos podido registrar tu propuesta. Inténtalo de nuevo o llámanos al 685 917 059.");return;}
    setEstado("no");
  };
  if(cargando)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-center"><div className="text-4xl mb-3">⚙️</div><div className="font-bold text-gray-700">Cargando...</div></div></div>;
  if(!trabajo)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-center"><div className="text-4xl mb-3">❌</div><div className="font-bold text-gray-700">Enlace no válido</div></div></div>;
  if(estado==="ok")return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4"><div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full shadow-sm border border-gray-100"><div className="text-6xl mb-4">✅</div><div className="text-xl font-black text-gray-800 mb-2">¡Perfecto!</div><div className="text-gray-500 text-sm">Hemos confirmado tu visita. Nos vemos pronto 😊</div><div className="mt-4 text-xs text-gray-400">Domia Services · 685 917 059</div></div></div>;
  if(estado==="no")return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4"><div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full shadow-sm border border-gray-100"><div className="text-6xl mb-4">✅</div><div className="text-xl font-black text-gray-800 mb-2">¡Recibido!</div><div className="text-gray-500 text-sm">Hemos recibido tu propuesta de fecha. Te confirmaremos en breve. 😊</div><div className="mt-4 text-xs text-gray-400">Domia Services · 685 917 059</div></div></div>;
  return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-[#1E3A5F] px-5 py-6 text-white text-center">
      <div className="text-[10px] text-blue-300 font-bold uppercase tracking-widest mb-2">Domia Services</div>
      <div className="text-2xl font-black mb-1">Visita programada</div>
      <div className="text-blue-200 text-sm">{trabajo.tipo}</div>
    </div>
    <div className="px-4 py-5 max-w-lg mx-auto space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm text-center">
        <div className="text-4xl mb-3">📅</div>
        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-1">Fecha y hora de la visita</div>
        <div className="text-2xl font-black text-[#1E3A5F]">{fmt(trabajo.fecha)}</div>
        <div className="text-xl font-bold text-gray-600 mt-1">{trabajo.hora}</div>
      </div>
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">Descripción del servicio</div>
        <div className="text-sm text-gray-700 leading-relaxed">{trabajo.descripcion}</div>
      </div>
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">¿Quieres dejar algún comentario? (opcional)</div>
        <textarea className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] transition resize-none" rows={3} placeholder="Ej: mejor por la mañana, código del portal es 1234..." value={comentario} onChange={e=>setComentario(e.target.value)}/>
      </div>
            <div className="space-y-3">
        {!proponiendo?<>
        <button onClick={()=>confirmar(true)} disabled={estado==="cargando"} className="w-full bg-green-500 hover:bg-green-600 active:scale-95 text-white rounded-2xl py-5 flex flex-col items-center gap-2 font-bold text-lg transition disabled:opacity-50"><span className="text-3xl">✅</span>Sí, me viene bien</button>
        <button onClick={()=>setProponiendo(true)} disabled={estado==="cargando"} className="w-full bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-600 rounded-2xl py-4 flex flex-col items-center gap-2 font-bold text-base transition disabled:opacity-50"><span className="text-2xl">📅</span>No, prefiero otra fecha</button>
        </>:<div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Indica qué fecha te viene mejor</div>
          <div className="flex gap-2">
            <input type="date" value={nuevaFecha} onChange={e=>setNuevaFecha(e.target.value)} className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
            <input type="time" value={nuevaHora} onChange={e=>setNuevaHora(e.target.value)} className="w-28 border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"/>
          </div>
          <button onClick={proponerNuevaFecha} disabled={!nuevaFecha||estado==="cargando"} className="w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white rounded-2xl py-3.5 font-bold text-base transition disabled:opacity-50">Enviar mi propuesta</button>
          <button onClick={()=>setProponiendo(false)} className="w-full text-gray-400 text-sm py-1">← Volver</button>
        </div>}
      </div>
      <div className="text-center text-xs text-gray-400 pb-4">Domia Services · 685 917 059</div>
    </div>
  </div>;
}
function SubirPresupuesto({id,trabajo,onSubido}:{id:string,trabajo:any,onSubido:(url:string)=>void}){
  const[subiendo,setSubiendo]=useState(false);
  const[importe,setImporte]=useState("");
  const[notas,setNotas]=useState("");
  const[archivo,setArchivo]=useState<File|null>(null);

  const subir=async()=>{
    if(!importe)return;
    setSubiendo(true);
    let fotoUrl="";
    if(archivo){
      if(archivo.size>15*1024*1024){alert("El archivo es demasiado grande (máximo 15 MB).");setSubiendo(false);return;}
      const nombre=nombreArchivoSeguro(archivo,`presup_${trabajo.id}`);
      const{data}=await supabase.storage.from('fotos-demandas').upload(nombre,archivo,{upsert:false});
      if(data){
        const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(nombre);
        fotoUrl=pub.publicUrl;
      }
    }
    const historial=JSON.parse(trabajo.historial||"[]");
    historial.push({ts:new Date().toLocaleString("es-ES",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}),txt:`Presupuesto recibido: ${importe}€${notas?' — '+notas:''}`,tipo:"presupuesto"});
    const guardado=await portalUpdate(id,'colaborador',{
      estado:"Presupuesto recibido",
      atendido:false,
      ultima_novedad:`📄 Colaborador subió presupuesto: ${importe}€`,
      presupuesto_colaborador:+importe,
      notas:(trabajo.notas?trabajo.notas+' | ':'')+(fotoUrl?'presup:'+fotoUrl:(notas?'nota-colab: '+notas:'')),
      historial:JSON.stringify(historial),
    });
    if(!guardado){alert("No hemos podido enviar el presupuesto. Inténtalo de nuevo.");setSubiendo(false);return;}
    onSubido(fotoUrl||"ok");
    setSubiendo(false);
  };

  return<div className="space-y-3">
    <div>
      <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Tu importe (€) *</div>
      <input type="number" value={importe} onChange={e=>setImporte(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" placeholder="Ej: 150"/>
    </div>
    <div>
      <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Notas (opcional)</div>
      <textarea value={notas} onChange={e=>setNotas(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none" rows={2} placeholder="Detalles del trabajo, materiales..."/>
    </div>
    <div>
      <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Foto del presupuesto (opcional)</div>
      <input type="file" accept="image/*,application/pdf" onChange={e=>setArchivo(e.target.files?.[0]||null)} className="w-full text-sm text-gray-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-[#1E3A5F] file:text-white file:font-bold file:text-xs"/>
    </div>
    <button onClick={subir} disabled={subiendo||!importe} className="w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">
      {subiendo?"Enviando...":"✅ Enviar presupuesto a Domia"}
    </button>
  </div>;
}
function PortalColaborador({id:ref}:{id:string}){
  const[trabajo,setTrabajo]=useState<any>(null);
  const[cliente,setCliente]=useState<any>(null);
  const[colabInfo,setColabInfo]=useState<any>(null);
  const[incidencia,setIncidencia]=useState<any>(null);
  const[estado,setEstado]=useState<"idle"|"ok"|"no"|"cargando">("idle");
  const[cargando,setCargando]=useState(true);
  useEffect(()=>{
    const cargar=async()=>{
      const r=await portalGet(ref,'colaborador');
      if(r){
        setTrabajo(r.trabajo);setCliente(r.cliente);setColabInfo(r.colaborador);
        if(r.incidencias.length)setIncidencia(r.incidencias.find((x:any)=>x.estado!=='Resuelta')||null);
      }
      setCargando(false);
    };
    cargar();
  },[ref]);
  const id=trabajo?.id;
  const avisoError=()=>alert("No hemos podido guardar tu respuesta. Inténtalo de nuevo o escríbenos por WhatsApp al 685 917 059.");
  const confirmar=async(puede:boolean)=>{
    setEstado("cargando");
    const nuevoEstado=puede?"Visita confirmada":"Solicitud";
    const historial=JSON.parse(trabajo.historial||"[]");
    historial.push({ts:now(),txt:puede?"Colaborador confirmó la visita":"Colaborador no puede ir",tipo:puede?"ok":"sistema"});
    const guardado=await portalUpdate(ref,'colaborador',{estado:nuevoEstado,colaborador_id:puede?trabajo.colaborador_id:null,historial:JSON.stringify(historial)});
    if(!guardado){setEstado("idle");avisoError();return;}
    setEstado(puede?"ok":"no");
  };
const confirmarConDisponibilidad=async(dia:string,hora:string,importe:string,archivo:File|null,nota:string="")=>{
  setEstado("cargando");
    const fechaFmt=dia?new Date(dia+"T00:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit"}):"";
    let presupUrl="";
    if(archivo){
      if(archivo.size>15*1024*1024){alert("El archivo es demasiado grande (máximo 15 MB).");setEstado("idle");return;}
      const nombre=nombreArchivoSeguro(archivo,`presup_${id}`);
      const{data:up}=await supabase.storage.from('fotos-demandas').upload(nombre,archivo,{upsert:false});
      if(up){const{data:pub}=supabase.storage.from('fotos-demandas').getPublicUrl(nombre);presupUrl=pub.publicUrl;}
    }
    let historial=[];try{historial=Array.isArray(trabajo.historial)?trabajo.historial:JSON.parse(trabajo.historial||"[]");}catch(e){historial=[];}if(!Array.isArray(historial))historial=[];
    if(dia)historial.push({ts:now(),txt:`Colaborador disponible: ${fechaFmt} a las ${hora}`,tipo:"ok"});
    const nombreCol=colabInfo?.nombre?` · ${colabInfo.nombre}`:"";
    if(importe||presupUrl)historial.push({ts:now(),txt:`Presupuesto${importe?`: ${importe}€`:" (adjunto)"}${nombreCol}${nota?` — 📝 ${nota}`:""}`,tipo:"presupuesto"});
  let notasNuevas=trabajo.notas||"";
    if(dia){notasNuevas=notasNuevas.split('|').map(n=>n.trim()).filter(n=>!n.startsWith('disponibilidad:')).join(' | ');notasNuevas=notasNuevas?notasNuevas+` | disponibilidad: ${fechaFmt} a las ${hora}`:`disponibilidad: ${fechaFmt} a las ${hora}`;}
  if(presupUrl)notasNuevas+=(notasNuevas?" | ":"")+`presup:${presupUrl}`;
    notasNuevas=notasNuevas.split('|').map(n=>n.trim()).filter(n=>!n.startsWith('notacolab:')).join(' | ');
    if(nota&&nota.trim())notasNuevas+=(notasNuevas?" | ":"")+`notacolab:${nota.trim()}`;
  const novedad=dia?`📅 Colaborador disponible: ${fechaFmt} a las ${hora}`:`💶 Presupuesto recibido${importe?`: ${importe}€`:""}`;
    const update:any={
      estado:"Colaborador disponible",
      colaborador_id:trabajo.colaborador_id,
      atendido:false,
      ultima_novedad:novedad,
      historial:JSON.stringify(historial),
      notas:notasNuevas,
    };
    if(dia){update.fecha=dia;update.hora=hora;}
    if(importe)update.presupuesto_colaborador=+importe;
    const guardado=await portalUpdate(ref,'colaborador',update);
    if(!guardado){setEstado("idle");avisoError();return;}
    setEstado("ok");
  };
  const confirmarCambioFecha=async(aceptar:boolean)=>{
    setEstado("cargando");
    const historial=JSON.parse(trabajo.historial||"[]");
    if(aceptar){
      historial.push({ts:now(),txt:`Colaborador acepta la nueva fecha: ${fmt(trabajo.fecha)} a las ${trabajo.hora}`,tipo:"ok"});
      const guardado=await portalUpdate(ref,'colaborador',{estado:"Cliente confirmó",atendido:false,ultima_novedad:`✅ Colaborador acepta: ${fmt(trabajo.fecha)} a las ${trabajo.hora}`,historial:JSON.stringify(historial)});
      if(!guardado){setEstado("idle");avisoError();return;}
    }
    setEstado("ok");
  };
  const confirmarIncidencia=async(dia:string,hora:string,importe:string,archivo:File|null,nota:string="")=>{
    setEstado("cargando");
    const fechaFmt=dia?new Date(dia+"T00:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit"}):"";
    const detalle=`Colaborador disponible para la incidencia: ${fechaFmt} a las ${hora}${nota?` · Nota: ${nota}`:""}`;
    const guardado=await portalUpdateIncidencia(ref,incidencia.id,{
      estado:"En proceso",
      fecha_propuesta:dia,
      hora_propuesta:hora,
      nota_colaborador:nota||"",
      atendida:false,
    });
    if(!guardado){setEstado("idle");avisoError();return;}
    setEstado("ok");
  };
   const marcarResueltoColab=async(mensaje:string)=>{
    setEstado("cargando");
    const guardado=await portalUpdateIncidencia(ref,incidencia.id,{
      estado:"En proceso",
      resolucion:mensaje?`(Colaborador) ${mensaje}`:"(Colaborador) Marcado como resuelto",
      atendida:false,
    });
    if(!guardado){setEstado("idle");avisoError();return;}
    setEstado("resuelto");
  };
  const marcarTrabajoTerminado=async()=>{
    setEstado("cargando");
    const historial=JSON.parse(trabajo.historial||"[]");
    historial.push({ts:now(),txt:"🔧 Colaborador marca el trabajo como terminado",tipo:"sistema"});
    const guardado=await portalUpdate(ref,'colaborador',{trabajo_terminado:true,verificacion_rechazo:null,atendido:false,ultima_novedad:"🔧 Colaborador marca trabajo terminado — pendiente verificación cliente",historial:JSON.stringify(historial)});
    if(!guardado){setEstado("idle");avisoError();return;}
    setTrabajo({...trabajo,trabajo_terminado:true,verificacion_rechazo:null});
    setEstado("idle");
  };
  if(cargando)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-center"><div className="text-4xl mb-3">⚙️</div><div className="font-bold text-gray-700">Cargando...</div></div></div>;
  if(!trabajo)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-center"><div className="text-4xl mb-3">❌</div><div className="font-bold text-gray-700">Trabajo no encontrado</div></div></div>;
  if(estado==="ok")return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4"><div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full shadow-sm border border-gray-100"><div className="text-6xl mb-4">✅</div><div className="text-xl font-black text-gray-800 mb-2">¡Confirmado!</div><div className="text-gray-500 text-sm">Hemos avisado a Domia. Nos ponemos en contacto contigo pronto.</div></div></div>;
  if(estado==="no")return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4"><div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full shadow-sm border border-gray-100"><div className="text-6xl mb-4">👍</div><div className="text-xl font-black text-gray-800 mb-2">Entendido</div><div className="text-gray-500 text-sm">Gracias por avisarnos. Buscaremos otra disponibilidad.</div></div></div>;
   if(incidencia){
    return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
      <div className="bg-[#1E3A5F] px-5 py-5 text-white">
        <div className="text-[10px] text-blue-300 font-bold uppercase tracking-widest mb-1">Domia Services · Trabajo #{id}</div>
        <div className="text-2xl font-black">{trabajo.tipo}</div>
      </div>
      <div className="px-4 py-5 max-w-lg mx-auto space-y-4">
        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1.5"><span className="text-xl">⚠️</span><span className="text-sm font-black text-red-700 uppercase tracking-wide">Incidencia — {incidencia.tipo}</span></div>
          <div className="text-sm text-red-800 leading-relaxed">Este es un trabajo que ya realizaste y ha surgido un problema:</div>
          <div className="text-sm text-red-900 font-semibold bg-white/60 rounded-lg px-3 py-2 mt-2">{incidencia.descripcion||"(sin detalles)"}</div>
<div className="text-xs text-red-600 mt-2">Indica abajo cuándo puedes ir a revisarlo.</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
          <div className="flex items-start gap-3"><span className="text-xl mt-0.5">📍</span><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Dirección</div><div className="font-semibold text-gray-800">{cliente?.direccion||"—"}</div></div></div>
          <div className="flex items-start gap-3"><span className="text-xl mt-0.5">📝</span><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Trabajo original</div><div className="text-gray-700 text-sm">{trabajo.descripcion}</div></div></div>
        </div>
                <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-3">¿Cuándo puedes ir a resolverlo?</div>
          {estado==="ok"?<div className="text-center py-4"><div className="text-4xl mb-2">✅</div><div className="font-bold text-emerald-700 text-sm">Disponibilidad enviada</div><div className="text-xs text-gray-400 mt-1">Domia coordinará la visita con el cliente</div></div>:estado==="resuelto"?<div className="text-center py-4"><div className="text-4xl mb-2">🎉</div><div className="font-bold text-emerald-700 text-sm">¡Gracias!</div><div className="text-xs text-gray-400 mt-1">Domia confirmará el cierre de la incidencia</div></div>:<DisponibilidadIncidencia onConfirmar={(dia,hora,importe,archivo,nota)=>confirmarIncidencia(dia,hora,importe,archivo,nota)}/>}
        </div>
        {estado!=="ok"&&estado!=="resuelto"&&<div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">¿Ya lo has resuelto?</div>
          <button onClick={()=>{const m=prompt("¿Cómo lo has resuelto? (opcional)");marcarResueltoColab(m||"");}} className="w-full bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700 transition">✅ Ya lo he resuelto</button>
        </div>}
        <div className="text-center text-xs text-gray-400 pb-4">Domia Services · Solo tú tienes acceso a este enlace</div>
      </div>
    </div>;
  }
   if(trabajo.ultima_novedad&&trabajo.ultima_novedad.includes("Cliente propone")&&trabajo.estado==="Colaborador disponible"){
    return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
      <div className="bg-[#1E3A5F] px-5 py-5 text-white">
        <div className="text-[10px] text-blue-300 font-bold uppercase tracking-widest mb-1">Domia Services · Trabajo #{id}</div>
        <div className="text-2xl font-black">{trabajo.tipo}</div>
      </div>
      <div className="px-4 py-5 max-w-lg mx-auto space-y-4">
        <div className="bg-orange-50 border-2 border-orange-200 rounded-2xl p-4 text-center">
          <div className="text-3xl mb-2">🔄</div>
          <div className="text-sm font-black text-orange-700 uppercase tracking-wide mb-2">El cliente pide otra fecha</div>
          <div className="text-2xl font-black text-orange-800">{fmt(trabajo.fecha)}</div>
          <div className="text-lg font-bold text-orange-600">a las {trabajo.hora}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-start gap-3"><span className="text-xl mt-0.5">📍</span><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Dirección</div><div className="font-semibold text-gray-800">{cliente?.direccion||"—"}</div></div></div>
        </div>
        {estado==="ok"?<div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center"><div className="text-4xl mb-2">✅</div><div className="font-bold text-emerald-700">Respuesta enviada</div><div className="text-xs text-gray-400 mt-1">Domia coordinará con el cliente</div></div>:<>
        <button onClick={()=>confirmarCambioFecha(true)} disabled={estado==="cargando"} className="w-full bg-green-500 hover:bg-green-600 text-white rounded-2xl py-4 font-bold text-base transition disabled:opacity-50">✅ Sí, me viene bien esta fecha</button>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">¿Prefieres proponer otra fecha?</div>
          <DisponibilidadIncidencia onConfirmar={(dia,hora,importe,archivo,nota)=>confirmarConDisponibilidad(dia,hora,importe,archivo,nota)}/>
        </div>
        </>}
                <div className="text-center text-xs text-gray-400 pb-4">Domia Services · Solo tú tienes acceso a este enlace</div>
      </div>
    </div>;
  }
  const estadosAvanzados=["Visita confirmada","Presupuesto recibido","Presupuesto enviado","Aceptado","En curso","Completado"];
  if(estadosAvanzados.includes(trabajo.estado)){
    return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
      <div className="bg-[#1E3A5F] px-5 py-5 text-white">
        <div className="text-[10px] text-blue-300 font-bold uppercase tracking-widest mb-1">Domia Services · Trabajo #{id}</div>
        <div className="text-2xl font-black">{trabajo.tipo}</div>
      </div>
      <div className="px-4 py-5 max-w-lg mx-auto space-y-4">
        <div className="bg-teal-50 border border-teal-200 rounded-2xl p-5 text-center">
          <div className="text-4xl mb-2">✅</div>
          <div className="font-black text-teal-800 text-lg mb-1">Visita confirmada</div>
          <div className="text-teal-700 text-sm">📅 {fmt(trabajo.fecha)} · {trabajo.hora}</div>
        </div>
        <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">¿Necesitas cambiar la fecha?</div>
          {estado==="ok"?<div className="text-center py-3"><div className="text-3xl mb-1">✅</div><div className="font-bold text-emerald-700 text-sm">Nueva disponibilidad enviada</div></div>:<DisponibilidadIncidencia onConfirmar={(dia,hora,importe,archivo,nota)=>confirmarConDisponibilidad(dia,hora,importe,archivo,nota)}/>}
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">Descripción</div>
          <div className="text-sm text-gray-700">{trabajo.descripcion}</div>
        </div>
               <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-3">Subir presupuesto</div>
          {!trabajo.notas?.startsWith('presup:')?(
            <SubirPresupuesto id={ref} trabajo={trabajo} onSubido={url=>{setTrabajo({...trabajo,notas:'presup:'+url});}}/>
          ):(
            <div className="text-center">
              <div className="text-4xl mb-2">✅</div>
              <div className="font-bold text-emerald-700 text-sm">Presupuesto enviado</div>
              <div className="text-xs text-gray-400 mt-1">Ya hemos recibido tu presupuesto</div>
            </div>
          )}
        </div>
        {trabajo.estado==="En curso"&&<div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-3">Trabajo terminado</div>
          {trabajo.verificacion_rechazo&&<div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-3 text-sm text-red-700"><strong>El cliente indica que falta algo:</strong><br/>{trabajo.verificacion_rechazo}</div>}
          {trabajo.cliente_verificado?(
            <div className="text-center py-3"><div className="text-3xl mb-1">🎉</div><div className="font-bold text-emerald-700 text-sm">El cliente verificó — trabajo cerrado</div></div>
          ):trabajo.trabajo_terminado?(
            <div className="text-center py-3"><div className="text-3xl mb-1">⏳</div><div className="font-bold text-gray-500 text-sm">Esperando verificación del cliente</div></div>
          ):(
            <button onClick={marcarTrabajoTerminado} disabled={estado==="cargando"} className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50">✅ Marcar trabajo terminado</button>
          )}
        </div>}
        <div className="text-center text-xs text-gray-400 pb-4">Domia Services · Solo tú tienes acceso a este enlace</div>
      </div>
    </div>;
  }
  return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <div className="bg-[#1E3A5F] px-5 py-5 text-white">
      <div className="text-[10px] text-blue-300 font-bold uppercase tracking-widest mb-1">Domia Services · Trabajo #{id}</div>
      <div className="text-2xl font-black">{trabajo.tipo}</div>
    </div>
        <div className="px-4 py-5 max-w-lg mx-auto space-y-4">
     {incidencia&&<div className="bg-red-50 border-2 border-red-200 rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-1.5"><span className="text-xl">⚠️</span><span className="text-sm font-black text-red-700 uppercase tracking-wide">Incidencia — {incidencia.tipo}</span></div>
        <div className="text-sm text-red-800 leading-relaxed">Este es un trabajo que ya realizaste y ha surgido un problema:</div>
        <div className="text-sm text-red-900 font-semibold bg-white/60 rounded-lg px-3 py-2 mt-2">{incidencia.descripcion||"(sin detalles)"}</div>
<div className="text-xs text-red-600 mt-2">Indica abajo cuándo puedes ir a revisarlo.</div>
     </div>}
     <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-4">
        <div className="flex items-start gap-3"><span className="text-xl mt-0.5">📍</span><div><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Dirección</div><div className="font-semibold text-gray-800">{cliente?.direccion||"—"}</div></div></div>
        <div className="flex items-start gap-3"><span className="text-xl mt-0.5">📝</span><div className="text-[10px] text-gray-400 font-bold uppercase mb-0.5">Descripción</div><div className="text-gray-700 text-sm leading-relaxed">{trabajo.descripcion}</div></div></div>
        {trabajo.instrucciones_colaborador&&<div className="flex items-start gap-3"><span className="text-xl mt-0.5">📋</span><div><div className="text-[10px] text-blue-500 font-bold uppercase mb-0.5">Instrucciones</div><div className="text-blue-900 text-sm leading-relaxed bg-blue-50 rounded-lg px-3 py-2">{trabajo.instrucciones_colaborador}</div></div></div>}
        {(()=>{const foto=(trabajo.notas||'').split('|').map(n=>n.trim()).find(n=>n.startsWith('foto:'))?.replace('foto:','');return foto?<div className="flex items-start gap-3"><span className="text-xl mt-0.5">📷</span><div className="flex-1"><div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Foto del trabajo</div><img src={foto} alt="Foto del trabajo" className="w-full rounded-xl object-cover max-h-64 cursor-pointer" onClick={()=>window.open(foto,"_blank")}/></div></div>:null;})()}
      </div>
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
       
       <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-3">{incidencia?"¿Cuándo puedes ir a resolver la incidencia?":"¿Puedes encargarte? Indica fecha y/o precio"}</div>
        {estado!=="nopuedo"&&<div className="mb-4">
          <DisponibilidadSelector onConfirmar={(dia,hora,importe,archivo,nota)=>confirmarConDisponibilidad(dia,hora,importe,archivo,nota)}/>
        </div>}
        {estado!=="nopuedo"&&<button onClick={()=>setEstado("nopuedo")} disabled={estado==="cargando"} className="w-full bg-gray-100 hover:bg-gray-200 text-gray-500 rounded-xl py-2.5 font-bold text-sm transition disabled:opacity-50">❌ No puedo encargarme</button>} 
        {estado==="nopuedo"&&<div className="border-t border-gray-100 pt-4">
          <div className="text-[10px] text-gray-400 font-bold uppercase mb-2">¿Puedes en otra fecha? (opcional)</div>
          <DisponibilidadSelector onConfirmar={(dia,hora,importe,archivo,nota)=>confirmarConDisponibilidad(dia,hora,importe,archivo,nota)}/>
          <button onClick={()=>confirmar(false)} className="w-full mt-2 border border-gray-200 text-gray-500 py-2.5 rounded-xl text-sm">No puedo en ninguna fecha</button>
        </div>}
      </div>
      <div className="text-center text-xs text-gray-400 pb-4">Solo tú tienes acceso a este enlace</div>
    </div>
  ;
}
function Incidencias({data,setData,onBack,toast}){
    const[filtro,setFiltro]=useState("Abierta");
  const[nueva,setNueva]=useState(false);
  const[verInc,setVerInc]=useState(null);
  const incidencias=data.incidencias||[];
  const filtradas=filtro==="Todas"?incidencias:incidencias.filter(i=>i.estado===filtro);
  const cfgEstado={"Abierta":"bg-red-100 text-red-700","En proceso":"bg-amber-100 text-amber-700","Resuelta":"bg-emerald-100 text-emerald-700"};
  const cfgTipo={"Garantía":"🛡️","Queja":"😠","Repetición":"🔁","Otro":"📋"};
   const atencion=incidencias.filter(i=>i.atendida===false&&i.estado!=="Resuelta");
  const cuenta=(e:string)=>incidencias.filter((i:any)=>e==="Todas"||i.estado===e).length;
  const TIPO_UI:Record<string,{ic:string,bg:string}>={"Garantía":{ic:"shield",bg:"#4F7FB8"},"Queja":{ic:"warn",bg:"#D0627A"},"Repetición":{ic:"repeat",bg:"#C27C3A"},"Otro":{ic:"dot",bg:"#7A8CA5"}};
  const tonoEstado:Record<string,string>={"Abierta":"r","En proceso":"w","Resuelta":"a"};
  const fechaCorta=(f:string)=>new Date(f+"T00:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit"});
  return<div className="ui-page"><UiStyles/>
    <PageHeader titulo="Incidencias" subtitulo={`${incidencias.length} ${incidencias.length===1?"incidencia":"incidencias"} · ${cuenta("Abierta")} ${cuenta("Abierta")===1?"abierta":"abiertas"}${atencion.length>0?` · ${atencion.length} ${atencion.length===1?"requiere":"requieren"} atención`:""}`} onBack={onBack}>
      <Boton variante="pri" icono="plus" onClick={()=>setNueva(true)}>Nueva incidencia</Boton>
    </PageHeader>
    <KpiRow items={[{icono:"warn",valor:cuenta("Abierta"),etiqueta:"abiertas"},{icono:"clock",valor:cuenta("En proceso"),etiqueta:"en proceso"},{icono:"check",valor:cuenta("Resuelta"),etiqueta:"resueltas"}]}/>
    {atencion.length>0&&<Tarjeta className="ui-attn">
      <div className="ui-attn-h"><UiIcon n="bell" s={16}/>Requiere tu atención<span className="n">{atencion.length}</span></div>
      {atencion.map((inc:any)=>{
        const cl=data.clientes.find((c:any)=>c.id===inc.cliente_id);
        const co=data.colaboradores.find((c:any)=>c.id===inc.colaborador_id);
        return<div key={inc.id} className="ui-attn-r">
          <div className="x">
            <b>{inc.tipo} · {cl?.nombre||"—"}</b>
            {inc.fecha_propuesta&&<span>{co?.nombre?.split(" ")[0]||"Colaborador"} disponible: {fechaCorta(inc.fecha_propuesta)} a las {inc.hora_propuesta}</span>}
            {inc.nota_colaborador&&<span>{inc.nota_colaborador}</span>}
          </div>
          <div className="a">
            <button type="button" className="ui-sbtn pri" onClick={()=>setVerInc(inc)}>Ver</button>
            <button type="button" className="ui-sbtn" aria-label="Marcar como atendido" title="Marcar como atendido" onClick={async()=>{await supabase.from('incidencias').update({atendida:true}).eq('id',inc.id);setData((d:any)=>({...d,incidencias:d.incidencias.map((x:any)=>x.id===inc.id?{...x,atendida:true}:x)}));toast("✓ Atendido");}}><UiIcon n="tick" s={13}/></button>
          </div>
        </div>;
      })}
    </Tarjeta>}
    <Tabs tabs={[{id:"Abierta",label:"Abiertas",count:cuenta("Abierta")},{id:"En proceso",label:"En proceso",count:cuenta("En proceso")},{id:"Resuelta",label:"Resueltas",count:cuenta("Resuelta")},{id:"Todas",label:"Todas",count:cuenta("Todas")}]} value={filtro} onChange={setFiltro}/>
    {filtradas.length===0&&<Tarjeta className="mt-4"><div className="ui-empty">Sin incidencias {filtro!=="Todas"?`en estado "${filtro}"`:""}</div></Tarjeta>}
    <div className="ui-cards">
      {filtradas.map((inc:any)=>{
        const cl=data.clientes.find((c:any)=>c.id===inc.cliente_id);
        const trab=data.trabajos.find((t:any)=>t.id===inc.trabajo_id);
        const tu=TIPO_UI[inc.tipo]||TIPO_UI["Otro"];
        const co=data.colaboradores.find((c:any)=>c.id===inc.colaborador_id);
        return<Tarjeta key={inc.id} className="ui-inc">
          <div className="ui-inc-h">
            <span className="ui-tile" style={{background:tu.bg}}><UiIcon n={tu.ic} s={17}/></span>
            <div className="x"><b>{inc.tipo}</b><small>{cl?.nombre||"—"}{trab?` · ${trab.tipo} #${trab.id}`:""}</small></div>
            <span className={`ui-st ${tonoEstado[inc.estado]||"i"}`}><i/>{inc.estado}</span>
          </div>
          {inc.descripcion&&<div className="ui-box">{inc.descripcion}</div>}
          {inc.fecha_propuesta&&<div className="ui-box teal"><UiIcon n="calendar" s={14}/><span>Colaborador disponible: {fechaCorta(inc.fecha_propuesta)} a las {inc.hora_propuesta}{inc.nota_colaborador?` · ${inc.nota_colaborador}`:""}</span></div>}
          {inc.resolucion&&<div className="ui-box ok"><UiIcon n="check" s={14}/><span>{inc.resolucion}</span></div>}
          <div className="ui-inc-a">
            {inc.fecha_propuesta&&cl?.telefono&&<button type="button" onClick={()=>{window.open(buildWAIncidenciaCliente(cl,trab,inc,fechaCorta(inc.fecha_propuesta),inc.hora_propuesta),"_blank");}} className="ui-sbtn wa"><UiIcon n="phone" s={13}/>Avisar al cliente de la fecha</button>}
            {co&&co.whatsapp?<button type="button" onClick={()=>window.open(buildWAIncidencia(co,trab,cl,inc),"_blank")} className="ui-sbtn wa"><UiIcon n="phone" s={13}/>Avisar a {co.nombre.split(" ")[0]}</button>:null}
            {inc.estado==="Abierta"&&<button type="button" onClick={async()=>{await supabase.from('incidencias').update({estado:"En proceso"}).eq('id',inc.id);setData((d:any)=>({...d,incidencias:d.incidencias.map((x:any)=>x.id===inc.id?{...x,estado:"En proceso"}:x)}));toast("→ En proceso");}} className="ui-sbtn warn"><UiIcon n="clock" s={13}/>En proceso</button>}
            {inc.estado!=="Resuelta"&&<button type="button" onClick={async()=>{const res=prompt("¿Cómo se resolvió? (opcional)");await supabase.from('incidencias').update({estado:"Resuelta",resolucion:res||"",fecha_cierre:new Date().toISOString()}).eq('id',inc.id);setData((d:any)=>({...d,incidencias:d.incidencias.map((x:any)=>x.id===inc.id?{...x,estado:"Resuelta",resolucion:res||""}:x)}));toast("✅ Resuelta");}} className="ui-sbtn ok"><UiIcon n="check" s={13}/>Resolver</button>}
            <button type="button" aria-label="Eliminar incidencia" title="Eliminar" onClick={async()=>{if(!confirm("¿Eliminar esta incidencia?"))return;await supabase.from('incidencias').delete().eq('id',inc.id);setData((d:any)=>({...d,incidencias:d.incidencias.filter((x:any)=>x.id!==inc.id)}));toast("Eliminada");}} className="ui-sbtn danger"><UiIcon n="trash" s={13}/></button>
          </div>
        </Tarjeta>;
      })}
    </div>
        {nueva&&<Modal title="Nueva incidencia" onClose={()=>setNueva(false)} wide><FormIncidencia data={data} setData={setData} onClose={()=>setNueva(false)} toast={toast}/></Modal>}
    {verInc&&(()=>{
      const cl=data.clientes.find(c=>c.id===verInc.cliente_id);
      const co=data.colaboradores.find(c=>c.id===verInc.colaborador_id);
      const trab=data.trabajos.find(t=>t.id===verInc.trabajo_id);
      return<Modal title={`Incidencia · ${verInc.tipo}`} onClose={()=>setVerInc(null)} wide>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] px-2.5 py-1 rounded-full font-bold ${cfgEstado[verInc.estado]||"bg-gray-100 text-gray-500"}`}>{verInc.estado}</span>
            <span className="text-lg">{cfgTipo[verInc.tipo]||"📋"}</span>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Cliente</div>
            <div className="text-sm font-semibold text-gray-800">{cl?.nombre||"—"}</div>
            <div className="text-xs text-gray-500">{cl?.telefono||""}</div>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Trabajo relacionado</div>
            <div className="text-sm text-gray-700">{trab?`${trab.tipo} #${trab.id}`:"—"}</div>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Colaborador</div>
            <div className="text-sm text-gray-700">{co?.nombre||"—"}</div>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Descripción del problema</div>
            <div className="text-sm text-gray-700">{verInc.descripcion||"—"}</div>
          </div>
          {verInc.fecha_propuesta&&<div className="bg-teal-50 rounded-xl p-3">
            <div className="text-[10px] text-teal-600 font-bold uppercase mb-1">📅 Fecha propuesta por el colaborador</div>
            <div className="text-sm text-teal-800">{new Date(verInc.fecha_propuesta+"T00:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit"})} a las {verInc.hora_propuesta}</div>
            {verInc.nota_colaborador&&<div className="text-xs text-teal-700 mt-1">📝 {verInc.nota_colaborador}</div>}
          </div>}
          {verInc.resolucion&&<div className="bg-emerald-50 rounded-xl p-3">
            <div className="text-[10px] text-emerald-600 font-bold uppercase mb-1">✅ Resolución</div>
            <div className="text-sm text-emerald-800">{verInc.resolucion}</div>
          </div>}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            {verInc.fecha_propuesta&&cl?.telefono&&<button onClick={()=>{const fechaFmt=new Date(verInc.fecha_propuesta+"T00:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"2-digit"});window.open(buildWAIncidenciaCliente(cl,trab,verInc,fechaFmt,verInc.hora_propuesta),"_blank");}} className="w-full bg-cyan-500 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-cyan-600 transition">📱 Avisar al cliente de la fecha</button>}
            {co&&co.whatsapp&&<button onClick={()=>window.open(buildWAIncidencia(co,trab,cl,verInc),"_blank")} className="w-full bg-green-500 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-green-600 transition">📱 Avisar a {co.nombre.split(" ")[0]} de la incidencia</button>}
            {verInc.estado!=="Resuelta"&&<button onClick={async()=>{const res=prompt("¿Cómo se resolvió? (opcional)",verInc.resolucion||"");await supabase.from('incidencias').update({estado:"Resuelta",resolucion:res||verInc.resolucion||"",atendida:true,fecha_cierre:new Date().toISOString()}).eq('id',verInc.id);setData(d=>({...d,incidencias:d.incidencias.map(x=>x.id===verInc.id?{...x,estado:"Resuelta",resolucion:res||verInc.resolucion||"",atendida:true}:x)}));toast("✅ Incidencia resuelta");setVerInc(null);}} className="w-full bg-emerald-600 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-emerald-700 transition">✅ Marcar como resuelta</button>}
          </div>
        </div>
      </Modal>;
    })()}
  </div>;
}
function FormIncidencia({data,setData,onClose,toast,trabajoPre}){
  const[trabajoId,setTrabajoId]=useState(trabajoPre||"");
  const[tipo,setTipo]=useState("Garantía");
  const[descripcion,setDescripcion]=useState("");
  const trabajosOrden=[...data.trabajos].sort((a,b)=>b.id-a.id);
  const guardar=async()=>{
    if(!trabajoId){toast("Selecciona un trabajo");return;}
    const trab=data.trabajos.find(t=>t.id===+trabajoId);
    const row={trabajo_id:+trabajoId,cliente_id:trab?getClienteId(trab):null,colaborador_id:trab?getColabId(trab):null,tipo,descripcion,estado:"Abierta"};
    const{data:saved}=await supabase.from('incidencias').insert(row).select();
    if(saved&&saved[0]){setData(d=>({...d,incidencias:[saved[0],...(d.incidencias||[])]}));toast("✅ Incidencia creada");onClose();}
  };
  return<div className="space-y-3">
    <div>
      <label className="text-[10px] text-gray-400 font-bold uppercase">Trabajo relacionado</label>
      <select value={trabajoId} onChange={e=>setTrabajoId(e.target.value)} className={S}>
        <option value="">— Selecciona un trabajo —</option>
        {trabajosOrden.map(t=>{const cl=data.clientes.find(c=>c.id===getClienteId(t));return<option key={t.id} value={t.id}>#{t.id} · {t.tipo} · {cl?.nombre||"—"}</option>;})}
      </select>
    </div>
    <div>
      <label className="text-[10px] text-gray-400 font-bold uppercase">Tipo</label>
      <div className="flex gap-1.5 flex-wrap mt-1">
        {["Garantía","Queja","Repetición","Otro"].map(tp=><button key={tp} onClick={()=>setTipo(tp)} className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${tipo===tp?"bg-[#1E3A5F] text-white":"bg-gray-100 text-gray-500"}`}>{tp}</button>)}
      </div>
    </div>
    <div>
      <label className="text-[10px] text-gray-400 font-bold uppercase">Descripción</label>
      <textarea value={descripcion} onChange={e=>setDescripcion(e.target.value)} rows={3} className={S+" resize-none"} placeholder="¿Qué ha pasado?"/>
    </div>
    <button onClick={guardar} className="w-full bg-[#1E3A5F] text-white py-3 rounded-xl font-bold text-sm">Crear incidencia</button>
  </div>;
}
const ADMIN_EMAIL = "samuel.sanchez@olcproperties.net";
// Dos mundos separados: el colaborador usa su portal (/portal) y la dirección usa el panel de Domia.
// Solo estas cuentas (Samuel y Fran) entran al CRM y lo ven todo; cualquier otra cuenta no ve nada.
// Hoy es una barrera de pantalla: el acceso real a los datos lo da la tabla staff de Supabase.
const DIRECCION=["samuel.sanchez@olcproperties.net","francisco.orts@olcproperties.net","francisco.orts.lopez@gmail.com"];
const esDireccion=(email:string|null|undefined):boolean=>DIRECCION.includes((email||"").toLowerCase());
const puede=(email:string|null|undefined,_clave?:string):boolean=>esDireccion(email);
function AdminPanel({data}){
  const[tab,setTab]=useState("resumen");
  const[periodo,setPeriodo]=useState("Todo");
  const[actividad,setActividad]=useState([]);
  useEffect(()=>{
    supabase.from('historial_trabajos').select('usuario_email,accion,created_at').then(({data})=>setActividad(data||[]));
  },[]);
  const enPeriodo=fechaStr=>{
    if(periodo==="Todo"||!fechaStr)return true;
    const d=new Date(fechaStr);
    const ahora=new Date();
    if(periodo==="Este mes")return d.getFullYear()===ahora.getFullYear()&&d.getMonth()===ahora.getMonth();
    if(periodo==="Este año")return d.getFullYear()===ahora.getFullYear();
    return true;
  };
  const clientesNuevos=data.clientes.filter(c=>enPeriodo(c.creado)).length;
  const completados=data.trabajos.filter(t=>t.estado==="Completado"&&enPeriodo(t.fecha_ultimo_estado));
  const cancelados=data.trabajos.filter(t=>t.estado==="Cancelado"&&enPeriodo(t.fecha_ultimo_estado));
  const activos=data.trabajos.filter(t=>["Aceptado","En curso"].includes(t.estado));
  const facturado=completados.reduce((s,t)=>s+(getPrecioCliente(t)||0),0);
  const pagado=completados.reduce((s,t)=>s+(getPresupColab(t)||0),0);
  const colabActivos=data.colaboradores.filter(c=>c.activo).length;
  const porUsuario=(()=>{
    const map=new Map();
    actividad.filter(a=>enPeriodo(a.created_at)).forEach(a=>{
      const key=a.usuario_email||"Desconocido";
      map.set(key,(map.get(key)||0)+1);
    });
    return[...map.entries()].sort((a,b)=>b[1]-a[1]);
  })();
  const kpis=[
    {label:"Clientes nuevos",value:clientesNuevos,cls:"bg-blue-50 text-blue-700"},
    {label:"Colaboradores activos",value:`${colabActivos} / ${data.colaboradores.length}`,cls:"bg-indigo-50 text-indigo-700"},
    {label:"Trabajos completados",value:completados.length,cls:"bg-emerald-50 text-emerald-700"},
    {label:"Trabajos activos",value:activos.length,cls:"bg-orange-50 text-orange-700"},
    {label:"Cancelados",value:cancelados.length,cls:"bg-gray-100 text-gray-600"},
    {label:"Facturado",value:eur(facturado),cls:"bg-emerald-50 text-emerald-700"},
    {label:"Pagado a colaboradores",value:eur(pagado),cls:"bg-red-50 text-red-600"},
    {label:"Beneficio",value:eur(facturado-pagado),cls:"bg-violet-50 text-violet-700"},
  ];
  return<div className="min-h-screen bg-[#F0F2F5]" style={{fontFamily:"'Inter',system-ui,sans-serif"}}>
    <header className="bg-[#1E3A5F] text-white px-4 py-3 flex items-center gap-3 sticky top-0 z-40 shadow-lg">
      <div className="w-8 h-8 bg-orange-500 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0">A</div>
      <div className="flex-1 min-w-0"><div className="font-black text-sm leading-none">Panel de admin</div></div>
      <button onClick={()=>{window.location.pathname="/";}} className="text-xs text-blue-200 hover:text-white transition">Salir</button>
    </header>
    <main className="flex-1 px-4 py-5 max-w-2xl mx-auto w-full pb-8">
      <div className="inline-flex bg-gray-200 rounded-xl p-1 mb-4">
        <button onClick={()=>setTab("resumen")} className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${tab==="resumen"?"bg-white text-[#1E3A5F] shadow-sm":"text-gray-500"}`}>Resumen</button>
        <button onClick={()=>setTab("historial")} className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${tab==="historial"?"bg-white text-[#1E3A5F] shadow-sm":"text-gray-500"}`}>Historial</button>
      </div>
      {tab==="resumen"?<>
        <div className="flex gap-1.5 flex-wrap mb-4">
          {["Todo","Este mes","Este año"].map(p=><Pill key={p} label={p} active={periodo===p} onClick={()=>setPeriodo(p)}/>)}
        </div>
        <div className="grid grid-cols-2 gap-3 mb-5">
          {kpis.map(k=><div key={k.label} className={`rounded-2xl p-4 shadow-sm ${k.cls}`}>
            <div className="text-xl font-black">{k.value}</div>
            <div className="text-[11px] font-semibold mt-0.5 opacity-80">{k.label}</div>
          </div>)}
        </div>
        <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-3">Actividad por usuario</div>
          {porUsuario.length===0&&<div className="text-sm text-gray-400 text-center py-4">Sin movimientos en este periodo</div>}
          <div className="space-y-2">
            {porUsuario.map(([email,n])=><div key={email} className="flex items-center justify-between text-sm">
              <span className="text-gray-700 truncate">{email}</span>
              <span className="font-bold text-gray-800">{n}</span>
            </div>)}
          </div>
        </div>
      </>:<Historial data={data} onBack={()=>setTab("resumen")}/>}
    </main>
  </div>;
}
const SIDEBAR_ICONS = {
  home:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11 12 4l8 7"/><path d="M6 10v9a1 1 0 001 1h4v-6h2v6h4a1 1 0 001-1v-9"/></svg>,
  nuevas:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/></svg>,
  demandas:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="10" rx="1"/><rect x="16" y="4" width="4" height="13" rx="1"/></svg>,
  clientes:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/></svg>,
  colaboradores:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3.5 20c0-3.6 2.6-6.2 6-6.2 2.9 0 5.2 1.9 5.8 4.5"/><path d="M14.5 14c2.4.4 4.3 2.5 4.3 5"/></svg>,
  finanzas:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V11M10 20V5M16 20v-6M22 20H2"/></svg>,
  incidencias:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4 2.5 20h19L12 4Z"/><line x1="12" y1="10.5" x2="12" y2="15"/><circle cx="12" cy="17.3" r="0.7" fill="currentColor" stroke="none"/></svg>,
};
const SIDEBAR_GRUPOS = [
  {grupo:"General",items:[{id:"home",label:"Inicio"},{id:"nuevas",label:"Nuevas demandas"},{id:"demandas",label:"Pipeline"}]},
  {grupo:"Directorio",items:[{id:"clientes",label:"Clientes"},{id:"colaboradores",label:"Colaboradores"}]},
  {grupo:"Gestión",items:[{id:"finanzas",label:"Finanzas"},{id:"incidencias",label:"Incidencias"}]},
];
function Sidebar({sec,setSec,nuevasCount,pipelineCount,incidenciasCount,puede}:{sec:string,setSec:(s:string)=>void,nuevasCount:number,pipelineCount:number,incidenciasCount:number,puede:(clave:string)=>boolean}){
  const badges={nuevas:nuevasCount,demandas:pipelineCount,incidencias:incidenciasCount};
  return<aside className="w-[68px] sm:w-64 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col items-center sm:items-stretch py-5 px-2 sm:px-3.5 sticky top-0 h-screen overflow-y-auto">
    <div className="flex items-center justify-center pb-6">
      <div className="sm:hidden w-10 h-10 rounded-lg bg-[#1E3A5F] flex items-center justify-center text-white font-bold text-base flex-shrink-0">D</div>
      <img src="/logo-domia.png" alt="Domia" className="hidden sm:block h-24 w-auto max-w-full object-contain"/>
    </div>
    {SIDEBAR_GRUPOS.map(g=>({...g,items:g.items.filter(it=>puede(it.id))})).filter(g=>g.items.length>0).map(g=><div key={g.grupo} className="w-full">
      <div className="hidden sm:block text-[11px] font-bold uppercase tracking-wider text-gray-400 px-2.5 pt-4 pb-2">{g.grupo}</div>
      {g.items.map(it=>{
        const activo=sec===it.id;
        const badge=badges[it.id];
        return<button key={it.id} onClick={()=>setSec(it.id)} className={`flex items-center gap-2.5 px-0 sm:px-2.5 py-3 sm:py-2.5 rounded-lg w-full justify-center sm:justify-start text-sm font-semibold transition ${activo?"bg-[#E7EDF5] text-[#1E3A5F]":"text-gray-500 hover:bg-gray-100 hover:text-gray-800"}`}>
          {SIDEBAR_ICONS[it.id]}
          <span className="hidden sm:inline truncate">{it.label}</span>
          {badge>0&&<span className={`hidden sm:flex ml-auto text-[11px] font-bold px-1.5 h-5 min-w-[20px] rounded-full items-center justify-center ${activo?"bg-white text-[#1E3A5F]":"bg-gray-100 text-gray-500"}`}>{badge}</span>}
        </button>;
      })}
    </div>)}
    <div className="w-full pt-4">
      <button onClick={()=>window.open('/solicitar','_blank')} className="flex items-center justify-center sm:justify-start gap-2.5 w-full bg-[#1E3A5F] hover:bg-[#152d4a] text-white rounded-lg py-3 sm:py-2.5 px-0 sm:px-2.5 text-sm font-semibold transition">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        <span className="hidden sm:inline">Nueva demanda</span>
      </button>
    </div>
  </aside>;
}
export default function App(){
  const path=window.location.pathname;
  const trabajoMatch=path.match(/^\/trabajo\/([0-9a-fA-F-]{1,40})$/);
  if(trabajoMatch)return<PortalColaborador id={trabajoMatch[1]}/>;
  const clienteMatch=path.match(/^\/cliente\/([0-9a-fA-F-]{1,40})$/);
  if(clienteMatch)return<PortalCliente id={clienteMatch[1]}/>;
  if(path==="/calculadora")return<Calculadora/>;
   const aceptarMatch=path.match(/^\/aceptar\/([0-9a-fA-F-]{1,40})$/);
  if(aceptarMatch)return<AceptarPresupuesto id={aceptarMatch[1]}/>;
  const verificarMatch=path.match(/^\/verificar\/([0-9a-fA-F-]{1,40})$/);
  if(verificarMatch)return<VerificarTrabajo id={verificarMatch[1]}/>;
  if(path==="/portal")return<PortalColaboradorApp/>;
  if(path==="/alta-colaborador")return<AltaColaborador/>;
  const solicitarMatch=path==="/solicitar";
  const[autenticado,setAutenticado]=useState<boolean|null>(null);
  const[emailUsuario,setEmailUsuario]=useState<string|null>(null);
  // Enlaces de "restablecer contraseña" o invitación: piden elegir una contraseña antes de entrar
  const[modoPass,setModoPass]=useState(()=>/type=(recovery|invite)/.test(window.location.hash));
  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>{setAutenticado(!!data.session);setEmailUsuario(data.session?.user?.email||null);});
  },[]);
const[data,setData]=useState({clientes:[],colaboradores:[],trabajos:[],incidencias:[]});
  const[cargando,setCargando]=useState(true);
  const[secPedida,setSec]=useState("home");
    const[tid,setTid]=useState(null);
  const[focoFinanzas,setFocoFinanzas]=useState(null);
  const[showNuevo,setShowNuevo]=useState(false);
  const[toastMsg,setToastMsg]=useState(null);
  const T=msg=>setToastMsg(msg);
  const[noStaff,setNoStaff]=useState(false);
  useEffect(()=>{
    if(!autenticado)return;
    const cargar=async()=>{
      // Solo la dirección entra al CRM: cualquier otra cuenta se corta aquí, antes de pedir ningún dato.
      if(!esDireccion(emailUsuario)){setNoStaff(true);setCargando(false);return;}
      // Además, solo el personal autorizado (tabla staff) entra al CRM; si la función aún no existe, se deja pasar.
      const{data:esStaffOk,error:errStaff}=await supabase.rpc('es_staff');
      if(!errStaff&&esStaffOk===false){setNoStaff(true);setCargando(false);return;}
const[c,col,t,inc]=await Promise.all([supabase.from('clientes').select('*').order('id'),supabase.from('colaboradores').select('*').order('id'),supabase.from('trabajos').select('*').order('id'),supabase.from('incidencias').select('*').order('id',{ascending:false})]);
      setData({clientes:c.data||[],colaboradores:col.data||[],trabajos:(t.data||[]).map(x=>({...x,clienteId:x.cliente_id,colaboradorId:x.colaborador_id,presupuestoColaborador:x.presupuesto_colaborador,precioCliente:x.precio_cliente})),incidencias:inc.data||[]});
      setCargando(false);
    };
    cargar();
  },[autenticado,emailUsuario]);
  if(autenticado===null)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-4xl">⚙️</div></div>;
  if(autenticado&&modoPass)return<CrearPassword onListo={()=>{window.location.hash="";setModoPass(false);}}/>;
  if(!autenticado)return<LoginScreen onLogin={()=>{supabase.auth.getSession().then(({data})=>{setAutenticado(true);setEmailUsuario(data.session?.user?.email||null);});}}/>;
  if(cargando)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5]"><div className="text-center"><div className="text-4xl mb-3">⚙️</div><div className="font-bold text-gray-700">Cargando Domia CRM...</div></div></div>;
  if(noStaff)return<div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] p-4 text-center" style={{fontFamily:"'Inter',system-ui,sans-serif"}}><div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full"><img src="/logo-domia.png" alt="Domia" className="w-24 mx-auto mb-4"/><div className="font-black text-gray-800 text-lg mb-1">Sin acceso al CRM</div><div className="text-sm text-gray-500 mb-5">Esta cuenta no tiene permiso para entrar aquí. Si eres colaborador, usa tu portal.</div><a href="/portal" className="block w-full bg-[#1E3A5F] text-white py-3 rounded-xl font-bold text-sm mb-2">Ir al portal de colaboradores</a><button onClick={async()=>{await supabase.auth.signOut();window.location.href="/";}} className="w-full text-xs text-gray-400 hover:text-gray-600 py-2">Cerrar sesión</button></div></div>;
  if(path==="/admin"&&emailUsuario===ADMIN_EMAIL)return<AdminPanel data={data}/>;
  const permiso=(clave:string)=>puede(emailUsuario,clave);
  const sec=permiso(secPedida)?secPedida:"home";
  const sinAsignar=data.trabajos.filter(t=>t.estado==="Solicitud").length;
const TITULO={home:"Inicio",nuevas:"Nuevas demandas",demandas:"Pipeline",clientes:"Clientes",colaboradores:"Colaboradores",incidencias:"Incidencias"};
  const incidenciasAbiertas=(data.incidencias||[]).filter(i=>i.estado==="Abierta").length;
  const pipelineActivos=data.trabajos.filter(t=>["Presupuestando","Presupuesto enviado","Aceptado","En curso"].includes(t.estado)).length;
  return<div className="min-h-screen flex" style={{background:FONDO_CRM,fontFamily:"'Inter',system-ui,sans-serif"}}>
    <Sidebar sec={sec} setSec={setSec} nuevasCount={sinAsignar} pipelineCount={pipelineActivos} incidenciasCount={incidenciasAbiertas} puede={permiso}/>
    <div className="flex-1 min-w-0 flex flex-col">
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3 flex items-center gap-3 sticky top-0 z-30">
        <div className="flex-1 min-w-0">
          <div className="font-black text-sm text-gray-800 leading-none">{TITULO[sec]||"Domia CRM"}</div>
        </div>
      </div>
      <main className={`flex-1 px-4 py-5 mx-auto w-full pb-8 ${sec==="demandas"?"max-w-[1440px]":sec==="clientes"||sec==="colaboradores"||sec==="home"?"max-w-[1180px]":"max-w-2xl"}`}>
        {sec==="home"&&<Home data={data} setData={setData} go={setSec} setTid={setTid} toast={T} verEconomico={permiso("economico")}/>}
        {sec==="nuevas"&&<NuevasDemandas data={data} setData={setData} onBack={()=>setSec("home")} toast={T} onVer={id=>{setTid(id);}}/>}
        {sec==="demandas"&&<EstadoDemandas data={data} setData={setData} onBack={()=>setSec("home")} toast={T} onVer={id=>{setTid(id);}}/>}
        {sec==="clientes"&&<Clientes data={data} setData={setData} onBack={()=>setSec("home")} toast={T}/>}
        {sec==="colaboradores"&&<Colaboradores data={data} setData={setData} onBack={()=>setSec("home")} toast={T}/>}
        {sec==="finanzas"&&<Finanzas data={data} setData={setData} onBack={()=>{setSec("home");setFocoFinanzas(null);}} toast={T} focoTrabajo={focoFinanzas}/>}
        {sec==="incidencias"&&<Incidencias data={data} setData={setData} onBack={()=>setSec("home")} toast={T}/>}
      </main>
    </div>
    {showNuevo&&<Modal title="Nueva solicitud" onClose={()=>setShowNuevo(false)} wide><FormTrabajo data={data} setData={setData} onClose={()=>setShowNuevo(false)} toast={T}/></Modal>}
{tid&&<TrabajoModal tid={tid} data={data} setData={setData} onClose={()=>setTid(null)} toast={T} setSec={setSec} setFocoFinanzas={setFocoFinanzas}/>}
    {toastMsg&&<Toast msg={toastMsg} clear={()=>setToastMsg(null)}/>}
  </div>;
}










