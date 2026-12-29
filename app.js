(() => {
  "use strict";
  const cfg = window.CIDENER_CONFIG || {};
  const $ = (s, root=document) => root.querySelector(s);
  let sb;
  let currentPage = "dashboard";
  let inventoryCache = { unidades: [], insumos: [] };
  let draftItems = [];

  const defs = {
    categorias: { label:"Categorías", fields:[["nombre","Nombre","text"],["prefijo","Prefijo","text"],["descripcion","Descripción","text"]] },
    modelos: { label:"Modelos", fields:[["codigo_interno","Código interno","text"],["codigo_simec","Código SIMEC","text"],["nombre","Nombre","text"],["marca","Marca","text"],["categoria_id","ID categoría","number"],["descripcion","Descripción","text"]] },
    ubicaciones: { label:"Ubicaciones", fields:[["nombre","Nombre","text"],["descripcion","Descripción","text"]] },
    unidades: { label:"Equipos / unidades", fields:[["numero_serie","Número de serie","text"],["modelo_id","ID modelo","number"],["codigo_simec","Código SIMEC","text"],["estado","Estado","text"],["ubicacion_id","ID ubicación","number"],["observaciones","Observaciones","text"]] },
    insumos: { label:"Insumos", fields:[["codigo","Código","text"],["nombre","Nombre","text"],["unidad_medida","Unidad de medida","text"],["stock_inicial","Stock inicial","number"],["stock_actual","Stock actual","number"],["stock_minimo","Stock mínimo","number"],["ubicacion_id","ID ubicación","number"]] },
    movimientos: { label:"Movimientos", fields:[["tipo","Tipo de movimiento","text"],["tipo_elemento","Equipo o insumo","text"],["unidad_id","ID unidad (equipo)","number"],["insumo_id","ID insumo","number"],["cantidad","Cantidad","number"],["responsable","Responsable","text"],["observaciones","Observaciones","text"]] }
  };

  const docTypes = {
    SOLICITUD: { label:"Solicitud de equipos", file:"SOLICITUD ORIGINAL(1).xlsx", sheet:"FORM.001-REMIH", firstRow:17, capacity:1,
      cols:{ item:"A", code:"B", description:"E", qty:"M", unit:"N", condition:"O", brand:"Q", model:"S", serial:"X", origin:"AB", notes:"AE" } },
    INGRESO: { label:"Ingreso de almacén", file:"INGRESO ORIGINAL(1).xlsx", sheet:"FORM. RECEPCION", firstRow:12, capacity:3,
      cols:{ item:"A", code:"B", description:"D", qty:"G", unit:"H", brand:"I", model:"J", supplier:"M", serial:"O", notes:"P" } },
    SALIDA: { label:"Salida de almacén", file:"SALIDAS ORIGINA(1).xlsx", sheet:"FORM.001-REMIH", firstRow:17, capacity:1,
      cols:{ item:"A", code:"B", description:"E", qty:"M", unit:"N", condition:"O", brand:"Q", model:"S", serial:"X", origin:"AB", notes:"AE" } },
    DEVOLUCION: { label:"Devolución de equipos", file:"DEVOLUCIONES(1).xlsx", sheet:"FORM.001-REMIH", firstRow:14, capacity:1,
      cols:{ item:"A", code:"B", description:"E", qty:"M", unit:"N", condition:"O", brand:"Q", model:"T", serial:"W", origin:"AA", notes:"AD" } }
  };

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const notify = m => alert(m);
  const today = () => new Date().toISOString().slice(0,10);
  const val = (id, root=document) => $(id, root)?.value?.trim() || "";
  const fmt = v => v == null ? "" : String(v);

  async function start() {
    try {
      if (!window.supabase) throw new Error("No se pudo cargar la librería de Supabase.");
      if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || cfg.SUPABASE_ANON_KEY.length < 20) {
        $("#msg").textContent = "Completa la Publishable Key de Supabase en config.js.";
        return;
      }
      sb = window.supabase.createClient(cfg.SUPABASE_URL.trim().replace(/\/+$/,""), cfg.SUPABASE_ANON_KEY.trim());
      const { data, error } = await sb.auth.getSession();
      if (error) throw error;
      if (data.session) show();
    } catch (e) {
      console.error(e); $("#msg").textContent = "Error de conexión: " + e.message;
    }
  }

  function show() {
    $("#login").hidden = true; $("#app").hidden = false;
    const buttons = [
      ["dashboard","Panel principal"],
      ...Object.entries(defs).map(([k,v]) => [k,v.label]),
      ["documentos","Documentos e historial"]
    ];
    $("#nav").innerHTML = buttons.map(([k,l]) => `<button type="button" data-p="${k}">${esc(l)}</button>`).join("");
    $("#nav").onclick = e => { const p=e.target.closest("button")?.dataset.p; if(p) render(p); };
    render("dashboard");
  }

  async function countRows(table) {
    const { count, error } = await sb.from(table).select("*",{count:"exact",head:true});
    if(error) return "—"; return count ?? 0;
  }

  async function render(page) {
    currentPage = page;
    $("#title").textContent = page==="dashboard" ? "Panel principal" : (defs[page]?.label || (page==="documentos"?"Documentos e historial":""));
    if(page==="dashboard") {
      $("#content").innerHTML = '<p>Cargando indicadores...</p>';
      const counts = await Promise.all(["unidades","insumos","modelos","movimientos"].map(countRows));
      $("#content").innerHTML = `<div class="cards">${["Equipos","Insumos","Modelos","Movimientos"].map((n,i)=>`<div class="card">${n}<strong>${counts[i]}</strong></div>`).join("")}</div><section class="panel"><h3>Sistema de Control de Almacén Cidener Technology</h3><p>Los documentos se guardan como borradores o pendientes. El inventario solo cambia cuando confirmas expresamente un movimiento.</p></section>`;
      return;
    }
    if(page==="documentos") return renderDocuments();
    if(defs[page]) return renderCrud(page);
  }

  async function renderCrud(page) {
    const d=defs[page];
    $("#content").innerHTML = `<section class="panel"><h3>Nuevo registro</h3><form class="record" id="rec">${d.fields.map(f=>`<label>${esc(f[1])}<input name="${esc(f[0])}" type="${f[2]}" ${f[2]==="number"?'step="any"':""}></label>`).join("")}<button type="submit">Guardar</button></form></section><section class="panel"><h3>Registros</h3><div id="rows">Cargando...</div></section>`;
    $("#rec").onsubmit=async e=>{
      e.preventDefault(); const obj={};
      new FormData(e.target).forEach((v,k)=>{if(v!==""){const f=d.fields.find(x=>x[0]===k);obj[k]=f[2]==="number"?Number(v):v;}});
      if(page==="movimientos"){const {data}=await sb.auth.getUser();obj.usuario_id=data.user?.id;}
      const {error}=await sb.from(page).insert(obj);
      if(error) notify("Error: "+error.message); else {notify("Registro guardado.");e.target.reset();loadCrud(page);}
    };
    loadCrud(page);
  }

  async function loadCrud(page) {
    const {data,error}=await sb.from(page).select("*").order("id",{ascending:false}).limit(200);
    if(error){$("#rows").textContent=error.message;return;}
    if(!data?.length){$("#rows").textContent="Todavía no hay registros.";return;}
    const cols=Object.keys(data[0]);
    $("#rows").innerHTML=`<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${data.map(r=>`<tr>${cols.map(c=>`<td>${esc(r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  async function renderDocuments() {
    $("#content").innerHTML = `<section class="panel"><h3>Crear documento</h3><div class="doc-type-grid">${Object.entries(docTypes).map(([k,v])=>`<button type="button" class="doc-type" data-doc="${k}">${esc(v.label)}</button>`).join("")}</div></section><section class="panel"><h3>Historial de documentos</h3><div id="doc-history">Cargando...</div></section>`;
    $("#content").querySelectorAll("[data-doc]").forEach(b=>b.onclick=()=>renderDocForm(b.dataset.doc));
    loadDocumentHistory();
  }

  async function loadDocumentHistory() {
    const host=$("#doc-history");
    const {data,error}=await sb.from("documentos").select("id,tipo,numero,fecha,estado,inventario_aplicado,creado_en").order("creado_en",{ascending:false}).limit(100);
    if(error){host.textContent="No se pudo cargar el historial: "+error.message;return;}
    if(!data?.length){host.textContent="Todavía no hay documentos guardados.";return;}
    host.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Tipo</th><th>Número</th><th>Fecha</th><th>Estado</th><th>Inventario</th><th>Acciones</th></tr></thead><tbody>${data.map(d=>`<tr><td>${esc(docTypes[d.tipo]?.label||d.tipo)}</td><td>${esc(d.numero||"—")}</td><td>${esc(d.fecha)}</td><td>${esc(d.estado)}</td><td>${d.inventario_aplicado?"Aplicado":"Sin aplicar"}</td><td><button type="button" data-export="${d.id}">Excel<button type="button" class="secondary" data-pdf="${d.id}">Excel / Imprimir</button>${["INGRESO","SALIDA","DEVOLUCION"].includes(d.tipo)&&!d.inventario_aplicado&&d.estado!=="ANULADO"?` <button type="button" class="confirm" data-confirm="${d.id}">Confirmar movimiento</button>`:""}</td></tr>`).join("")}</tbody></table></div>`;
    host.querySelectorAll("[data-export]").forEach(b=>b.onclick=()=>exportDocument(b.dataset.export));
    host.querySelectorAll("[data-pdf]").forEach(b=>{
  b.onclick=()=>exportDocument(b.dataset.pdf);
});
    host.querySelectorAll("[data-confirm]").forEach(b=>b.onclick=()=>confirmDocument(b.dataset.confirm));
  }

  async function getInventory() {
    const [u,i]=await Promise.all([
      sb.from("unidades").select("*").order("id",{ascending:true}).limit(1000),
      sb.from("insumos").select("*").order("id",{ascending:true}).limit(1000)
    ]);
    if(u.error) throw u.error; if(i.error) throw i.error;
    inventoryCache={unidades:u.data||[],insumos:i.data||[]};
  }

  function renderDocForm(type) {
    draftItems=[newItem()];
    const cfgDoc=docTypes[type];
    const common = type==="INGRESO"
      ? [["numero","N° DIM"],["proyecto","Proyecto"],["origen","Origen"],["fecha","Fecha","date"],["observaciones","Observaciones"]]
      : type==="SOLICITUD"
      ? [["numero","N° de solicitud"],["area","Área solicitante"],["solicitante","Solicitante"],["cargo","Cargo"],["motivo","Motivo"],["proyecto","Proyecto"],["numero_proyecto","N° de proyecto"],["periodo","Período de préstamo/uso"],["fecha","Fecha","date"],["hora","Hora"]]
      : type==="SALIDA"
      ? [["numero","N° de entrega"],["responsable_entrega","Responsable de entrega"],["cargo","Cargo"],["motivo","Motivo de salida"],["responsable_recepcion","Responsable de recepción"],["motivo_recepcion","Motivo de recepción"],["proyecto","Proyecto"],["numero_proyecto","N° de proyecto"],["periodo","Período de préstamo"],["numero_solicitud","N° de solicitud"],["fecha","Fecha","date"],["fecha_hora_solicitud","Fecha y hora de solicitud"],["fecha_hora_entrega","Fecha y hora de entrega"]]
      : [["numero","N° de devolución"],["area","Área responsable de devolución"],["responsable","Responsable"],["cargo","Cargo"],["motivo","Motivo de devolución"],["fecha","Fecha","date"],["hora","Hora"]];
    $("#title").textContent=cfgDoc.label;
    $("#content").innerHTML=`<section class="panel"><div class="toolbar"><button type="button" class="secondary" id="backDocs">← Volver al historial</button></div><h3>Datos generales</h3><form id="doc-form"><div class="form-grid">${common.map(([k,l,t])=>`<label>${esc(l)}<input name="${esc(k)}" type="${t||"text"}" ${k==="fecha"?`value="${today()}"`:""}></label>`).join("")}</div><h3>Artículos / equipos</h3><div class="table-wrap"><table class="items-table"><thead><tr><th>Tipo</th><th>Seleccionar del inventario</th><th>Código SIMEC</th><th>Descripción</th><th>Cantidad</th><th>Unidad</th><th>Estado</th><th>Marca</th><th>Modelo</th><th>Serie</th><th>Origen</th><th>Proveedor</th><th>Observaciones</th><th></th></tr></thead><tbody id="item-rows"></tbody></table></div><button type="button" class="secondary" id="add-item">+ Agregar artículo</button><div class="actions"><button type="submit">Guardar documento</button></div><p class="hint">Guardar no modifica el inventario. Los ingresos, salidas y devoluciones quedan pendientes hasta confirmar el movimiento.</p></form></section>`;
    $("#backDocs").onclick=()=>render("documentos");
    $("#add-item").onclick=()=>{draftItems.push(newItem());drawItems();};
    $("#doc-form").onsubmit=e=>saveDocument(e,type);
    getInventory().then(drawItems).catch(e=>notify("No se pudo consultar el inventario: "+e.message));
    drawItems();
  }

  function newItem(){return {tipo_elemento:"equipo",inventory_id:"",codigo_simec:"",descripcion:"",cantidad:"1",unidad:"Unidad",estado_equipo:"",marca:"",modelo:"",numero_serie:"",origen:"",proveedor:"",observaciones:""};}
  function drawItems() {
    const host=$("#item-rows"); if(!host)return;
    host.innerHTML=draftItems.map((it,n)=>`<tr data-row="${n}">
      <td><select data-k="tipo_elemento"><option value="equipo" ${it.tipo_elemento==="equipo"?"selected":""}>Equipo</option><option value="insumo" ${it.tipo_elemento==="insumo"?"selected":""}>Insumo</option></select></td>
      <td><select data-k="inventory_id"><option value="">Manual / elegir…</option>${(it.tipo_elemento==="insumo"?inventoryCache.insumos:inventoryCache.unidades).map(x=>`<option value="${esc(x.id)}" ${String(x.id)===String(it.inventory_id)?"selected":""}>${esc(it.tipo_elemento==="insumo"?(x.codigo||x.nombre):((x.codigo_simec||"")+" · "+(x.numero_serie||x.id)))}</option>`).join("")}</select></td>
      ${["codigo_simec","descripcion","cantidad","unidad","estado_equipo","marca","modelo","numero_serie","origen","proveedor","observaciones"].map(k=>`<td><input data-k="${k}" value="${esc(it[k])}" ${k==="cantidad"?'type="number" min="0.01" step="any"':""}></td>`).join("")}
      <td><button type="button" class="danger" data-remove="${n}">×</button></td></tr>`).join("");
    host.querySelectorAll("tr").forEach(tr=>{
      const n=Number(tr.dataset.row);
      tr.querySelectorAll("[data-k]").forEach(el=>el.onchange=el.oninput=()=>{
        const k=el.dataset.k; draftItems[n][k]=el.value;
        if(k==="tipo_elemento"){draftItems[n].inventory_id="";drawItems();}
        if(k==="inventory_id" && el.value) autofillItem(n,el.value);
      });
    });
    host.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{if(draftItems.length===1){draftItems=[newItem()];}else draftItems.splice(Number(b.dataset.remove),1);drawItems();});
  }

  function autofillItem(n,id) {
    const it=draftItems[n], list=it.tipo_elemento==="insumo"?inventoryCache.insumos:inventoryCache.unidades;
    const x=list.find(z=>String(z.id)===String(id)); if(!x)return;
    if(it.tipo_elemento==="insumo"){
      it.codigo_simec=x.codigo||"";it.descripcion=x.nombre||"";it.unidad=x.unidad_medida||"";
      it.cantidad=it.cantidad||"1";
    } else {
      it.codigo_simec=x.codigo_simec||"";it.numero_serie=x.numero_serie||"";it.estado_equipo=x.estado||"";
      it.descripcion=x.descripcion||x.nombre||"";it.marca=x.marca||"";it.modelo=x.modelo||"";
    }
    drawItems();
  }

  async function saveDocument(e,type) {
    e.preventDefault();
    const fd=Object.fromEntries(new FormData(e.target).entries());
    const items=draftItems.filter(x=>x.descripcion||x.codigo_simec||x.inventory_id);
    if(!items.length){notify("Agrega al menos un artículo.");return;}
    if(items.some(x=>!Number(x.cantidad)||Number(x.cantidad)<=0)){notify("Todas las cantidades deben ser mayores que cero.");return;}
    const isRequest=type==="SOLICITUD";
    const {data:userData}=await sb.auth.getUser();
    const status=isRequest?"BORRADOR":"PENDIENTE_CONFIRMACION";
    const {data:doc,error}=await sb.from("documentos").insert({
      tipo:type,numero:fd.numero||null,fecha:fd.fecha||today(),estado:status,
      datos_generales:fd,observaciones:fd.observaciones||null,creado_por:userData.user.id
    }).select().single();
    if(error){notify("No se pudo guardar el documento: "+error.message);return;}
    const payload=items.map((x,i)=>({
      documento_id:doc.id,numero_item:i+1,codigo_simec:x.codigo_simec||null,
      descripcion:x.descripcion||null,cantidad:Number(x.cantidad),unidad:x.unidad||null,
      estado_equipo:x.estado_equipo||null,marca:x.marca||null,modelo:x.modelo||null,
      numero_serie:x.numero_serie||null,origen:x.origen||null,proveedor:x.proveedor||null,
      observaciones:x.observaciones||null,
      datos_adicionales:{tipo_elemento:x.tipo_elemento,inventory_id:x.inventory_id||null}
    }));
    const {error:itemError}=await sb.from("documento_items").insert(payload);
    if(itemError){await sb.from("documentos").delete().eq("id",doc.id);notify("No se pudieron guardar los artículos: "+itemError.message);return;}
    notify("Documento guardado. El inventario todavía no fue modificado.");
    render("documentos");
  }

  async function getDocument(id) {
    const {data:doc,error}=await sb.from("documentos").select("*").eq("id",id).single();
    if(error)throw error;
    const {data:items,error:itemError}=await sb.from("documento_items").select("*").eq("documento_id",id).order("numero_item");
    if(itemError)throw itemError;
    return {doc,items:items||[]};
  }

  async function exportDocument(id) {
    try {
      if(!window.ExcelJS) throw new Error("No se cargó ExcelJS. Recarga la página.");
      const {doc,items}=await getDocument(id), meta=docTypes[doc.tipo];
      const response=await fetch("plantillas/"+encodeURIComponent(meta.file));
      if(!response.ok) throw new Error("No se encontró la plantilla "+meta.file+". Sube la carpeta plantillas al repositorio.");
      const wb=new ExcelJS.Workbook(); await wb.xlsx.load(await response.arrayBuffer());
      const ws=wb.getWorksheet(meta.sheet); if(!ws)throw new Error("No se encontró la hoja "+meta.sheet);
      fillHeader(ws,doc);
      const start=meta.firstRow, needed=items.length, extra=Math.max(0,needed-meta.capacity);
      if(extra){
        const insertAt=start+meta.capacity;
        ws.spliceRows(insertAt,0,...Array.from({length:extra},()=>[]));
        const source=ws.getRow(start);
        for(let r=insertAt;r<insertAt+extra;r++){
          const row=ws.getRow(r); row.height=source.height;
          source.eachCell({includeEmpty:true},(cell,col)=>{
            const target=row.getCell(col); target.style=structuredCloneSafe(cell.style);
            if(cell.numFmt)target.numFmt=cell.numFmt;
          });
        }
      }
      items.forEach((item,i)=>{
        const row=ws.getRow(start+i); row.getCell(colNum(meta.cols.item)).value=i+1;
        Object.entries(meta.cols).forEach(([key,col])=>{if(key==="item")return;const v=itemValue(item,key);if(v!==undefined)row.getCell(colNum(col)).value=v;});
        row.commit?.();
      });
      const blob=new Blob([await wb.xlsx.writeBuffer()],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
      const {data:userData}=await sb.auth.getUser();
      const storagePath=`${userData.user.id}/${id}.xlsx`;
      const {error:uploadError}=await sb.storage.from("documentos-almacen").upload(storagePath,blob,{upsert:true,contentType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
      if(uploadError) throw new Error("Excel generado, pero no se pudo guardar en Storage: "+uploadError.message);
      const {error:updateError}=await sb.from("documentos").update({archivo_excel:storagePath,actualizado_en:new Date().toISOString()}).eq("id",id);
      if(updateError) throw new Error("Excel guardado en Storage, pero no se actualizó el historial: "+updateError.message);
      downloadBlob(blob,`${doc.tipo}_${safeName(doc.numero||doc.id)}.xlsx`);
    } catch(e){console.error(e);notify("Error al generar Excel: "+e.message);}
  }

  function fillHeader(ws,doc) {
    const d=doc.datos_generales||{};
    const maps={
      SOLICITUD:{area:"I6",solicitante:"I8",cargo:"I9",motivo:"I10",proyecto:"I11",numero_proyecto:"I12",periodo:"I13",hora:"I14",numero:"AF6"},
      INGRESO:{numero:"O3",proyecto:"C7",origen:"C8",observaciones:"B16"},
      SALIDA:{numero:"AF5",responsable_entrega:"I6",cargo:"I7",motivo:"I8",responsable_recepcion:"I9",motivo_recepcion:"I10",proyecto:"I11",numero_proyecto:"I12",periodo:"I13",numero_solicitud:"Y13",fecha_hora_solicitud:"I14",fecha_hora_entrega:"Y14"},
      DEVOLUCION:{area:"I6",responsable:"I8",cargo:"I9",motivo:"I10",hora:"I11",numero:"AE6"}
    }[doc.tipo]||{};
    Object.entries(maps).forEach(([k,cell])=>{const v=d[k] || (k==="numero"?doc.numero:null);if(v)ws.getCell(cell).value=v;});
    if(d.fecha){
      const dt=new Date(d.fecha+"T12:00:00");
      const day=dt.getDate(), month=dt.getMonth()+1, year=dt.getFullYear();
      if(doc.tipo==="SOLICITUD"){ws.getCell("AD9").value=day;ws.getCell("AF9").value=month;ws.getCell("AG9").value=year;}
      if(doc.tipo==="SALIDA"){ws.getCell("AD8").value=day;ws.getCell("AF8").value=month;ws.getCell("AG8").value=year;}
      if(doc.tipo==="DEVOLUCION"){ws.getCell("AC9").value=day;ws.getCell("AE9").value=month;ws.getCell("AF9").value=year;}
      if(doc.tipo==="INGRESO"){ws.getCell("M7").value=day;ws.getCell("O7").value=month;ws.getCell("P7").value=year;}
    }
  }
  function itemValue(x,k){
    const map={code:"codigo_simec",description:"descripcion",qty:"cantidad",unit:"unidad",condition:"estado_equipo",brand:"marca",model:"modelo",serial:"numero_serie",origin:"origen",notes:"observaciones",supplier:"proveedor"};
    return x[map[k]];
  }
  function colNum(s){let n=0;for(const c of s)n=n*26+c.charCodeAt(0)-64;return n;}
  function structuredCloneSafe(o){return o?JSON.parse(JSON.stringify(o)):{};}
  function safeName(s){return String(s).replace(/[^a-z0-9_-]/gi,"_").slice(0,50);}
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}

  async function printDocument(id) {
    try{
      const {doc,items}=await getDocument(id),meta=docTypes[doc.tipo],d=doc.datos_generales||{};
      const labels=Object.entries(d).map(([k,v])=>`<div><b>${esc(k.replaceAll("_"," "))}:</b> ${esc(v)}</div>`).join("");
      const rows=items.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.codigo_simec)}</td><td>${esc(x.descripcion)}</td><td>${esc(x.cantidad)}</td><td>${esc(x.unidad)}</td><td>${esc(x.numero_serie)}</td><td>${esc(x.observaciones)}</td></tr>`).join("");
      const w=window.open("","_blank"); if(!w)throw new Error("Permite ventanas emergentes para imprimir.");
      w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(meta.label)}</title><style>body{font:12px Arial;padding:24px;color:#172536}h1{font-size:18px;text-align:center}section{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:20px 0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #555;padding:6px;text-align:left}th{background:#eee}.sign{margin-top:70px;display:flex;justify-content:space-around}.sign div{border-top:1px solid #333;padding:8px 24px}@media print{button{display:none}}</style></head><body><h1>CIDENER TECHNOLOGY<br>${esc(meta.label)}</h1><section>${labels}</section><table><thead><tr><th>Ítem</th><th>Código SIMEC</th><th>Descripción</th><th>Cantidad</th><th>Unidad</th><th>Serie</th><th>Observaciones</th></tr></thead><tbody>${rows}</tbody></table><div class="sign"><div>Solicitante / Responsable</div><div>Almacén</div><div>Aprobación</div></div><script>window.onload=()=>window.print()</script></body></html>`);
      w.document.close();
    }catch(e){notify("No se pudo preparar la impresión: "+e.message);}
  }

  async function confirmDocument(id) {
    if(!confirm("¿Confirmas aplicar este movimiento al inventario? Esta acción no debe repetirse."))return;
    const {data,error}=await sb.rpc("confirmar_documento",{p_documento_id:id});
    if(error){notify("No se pudo confirmar: "+error.message);return;}
    notify(data?.message||"Movimiento confirmado.");
    loadDocumentHistory();
  }

  $("#login-form").onsubmit=async e=>{
    e.preventDefault(); if(!sb){$("#msg").textContent="No hay conexión. Revisa config.js.";return;}
    $("#msg").textContent="Conectando...";
    const {error}=await sb.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});
    if(error)$("#msg").textContent=error.message;else show();
  };
  $("#logout").onclick=async()=>{if(sb)await sb.auth.signOut();location.reload();};
  start();
})();
