(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const sb = () => window.sbCidener;
  const nodo = (tag, props) => Object.assign(document.createElement(tag), props);

  // ---------- Tabla tipo Excel: grupos, buscador, totales y descarga ----------
  function tabla(host, titulo, filas, grupo) {
    const cols = filas.length ? Object.keys(filas[0]).filter(k => k !== grupo && k !== "_bajo") : [];
    host.innerHTML = `<section class="panel hoja"><h3>${esc(titulo)}</h3>
      <div class="hoja-barra"><input type="search" placeholder="Buscar producto, código, serie, marca...">
      <button type="button">⬇ Descargar</button></div><div class="hoja-cuerpo"></div></section>`;
    const buscar = host.querySelector("input"), cuerpo = host.querySelector(".hoja-cuerpo");
    let visibles = filas;
    const pintar = () => {
      const q = buscar.value.toLowerCase();
      visibles = filas.filter(f => Object.values(f).join(" ").toLowerCase().includes(q));
      const grupos = {};
      visibles.forEach(f => (grupos[f[grupo]] ||= []).push(f));
      cuerpo.innerHTML = !visibles.length ? "<p>No hay registros.</p>" : `<div class="hoja-scroll"><table class="datos">
        <thead><tr><th>#</th>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>
        ${Object.entries(grupos).map(([g, fs]) => {
          const total = fs.reduce((n, f) => n + (Number(f.Cantidad) || 0), 0);
          return `<tr class="grupo"><td colspan="${cols.length + 1}">${esc(g)} — ${fs.length} fila(s)${cols.includes("Cantidad") ? `, total ${total}` : ""}</td></tr>
          ${fs.map((f, i) => `<tr class="${f._bajo ? "bajo" : ""}"><td>${i + 1}</td>${cols.map(c => `<td>${esc(f[c])}</td>`).join("")}</tr>`).join("")}`;
        }).join("")}</tbody></table></div>`;
    };
    buscar.oninput = pintar;
    host.querySelector(".hoja-barra button").onclick = () => {
      const celda = v => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const todas = [grupo, ...cols];
      const csv = "\ufeff" + [todas, ...visibles.map(f => todas.map(c => f[c]))].map(r => r.map(celda).join(";")).join("\r\n");
      const a = nodo("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: `${titulo}.csv` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    pintar();
  }
  window.tablaExcel = tabla;

  // ---------- Panel principal ----------
  async function leer(t) {
    const { data, error } = await sb().from(t).select("*").limit(1000);
    if (error) throw error;
    return data || [];
  }

  // Ventana emergente del panel
  function ventana() {
    const d = document.body.appendChild(nodo("dialog", { className: "ventana" }));
    d.innerHTML = '<button type="button" class="cerrar" aria-label="Cerrar">✕</button><div>Cargando...</div>';
    const cerrar = () => { d.classList.add("saliendo"); setTimeout(() => d.close(), 180); };
    d.firstChild.onclick = cerrar;
    d.onclick = e => { if (e.target === d) cerrar(); };
    d.oncancel = e => { e.preventDefault(); cerrar(); };
    d.onclose = () => d.remove();
    d.showModal();
    return d.lastChild;
  }

  async function detalle(tipo) {
    const host = ventana();
    try {
      const [cat, mod, uni, ins, ubi, mov] = await Promise.all(["categorias", "modelos", "unidades", "insumos", "ubicaciones", "movimientos"].map(leer));
      const de = (lista, id) => lista.find(x => x.id === id) || {};
      const categoria = m => de(cat, m.categoria_id).nombre || "Sin categoría";
      const equipos = uni.map(u => { const m = de(mod, u.modelo_id); return { "Categoría": categoria(m), "Código": m.codigo_interno, "Producto": m.nombre, "Marca": m.marca, "Serie": u.numero_serie, "Cantidad": 1, "Estado": u.estado, "Ubicación": de(ubi, u.ubicacion_id).nombre }; });
      const insumos = ins.map(i => ({ "Categoría": "Insumos", "Código": i.codigo, "Producto": i.nombre, "Cantidad": Number(i.stock_actual) || 0, "Unidad": i.unidad_medida, "Mínimo": i.stock_minimo, "Ubicación": de(ubi, i.ubicacion_id).nombre, _bajo: Number(i.stock_actual) <= Number(i.stock_minimo) }));
      const modelos = mod.map(m => ({ "Categoría": categoria(m), "Código": m.codigo_interno, "Producto": m.nombre, "Marca": m.marca, "Cantidad": uni.filter(u => u.modelo_id === m.id && String(u.estado).toUpperCase() === "DISPONIBLE").length, "Registrados": uni.filter(u => u.modelo_id === m.id).length }));
      const movimientos = mov.map(x => {
        const u = de(uni, x.unidad_id), m = de(mod, u.modelo_id);
        return { "Tipo": x.tipo, "Fecha": x.fecha ? new Date(x.fecha).toLocaleString("es-BO") : "", "Producto": x.insumo_id ? de(ins, x.insumo_id).nombre : m.nombre, "Serie": u.numero_serie, "Cantidad": Number(x.cantidad), "Responsable": x.responsable };
      });
      const vistas = {
        "Equipos": [equipos, "Categoría"], "Insumos": [insumos, "Categoría"], "Modelos": [modelos, "Categoría"], "Movimientos": [movimientos, "Tipo"],
        "Categorías": [modelos.map(m => ({ ...m })), "Categoría"]
      };
      tabla(host, tipo, ...vistas[tipo]);
    } catch (e) {
      host.textContent = "No se pudo cargar: " + e.message;
    }
  }

  function panel() {
    const cards = $("#content .cards");
    if (!cards || cards.dataset.listo) return;
    cards.dataset.listo = "1";
    cards.appendChild(nodo("div", { className: "card", textContent: "Categorías" })).appendChild(nodo("strong", { textContent: "☰" }));
    cards.querySelectorAll(".card").forEach(c => {
      const tipo = c.firstChild.textContent.trim();
      Object.assign(c, { tabIndex: 0, onclick: () => detalle(tipo) });
      c.setAttribute("role", "button");
      c.onkeydown = e => { if (e.key === "Enter") c.click(); };
    });
  }

  // ---------- Menú de tres puntos y listas ordenables ----------
  function cerrarMenus(salvo) {
    document.querySelectorAll("details.menu[open]").forEach(m => { if (m !== salvo) m.open = false; });
  }

  function listas() {
    document.querySelectorAll("#content table:not(.datos)").forEach(t => {
      t.classList.add("lista");
      t.querySelectorAll("tbody td").forEach(td => {
        if (td.querySelector("details.menu")) return;
        const botones = [...td.children].filter(x => x.matches("button, .hint"));
        if (!botones.some(b => b.matches("button"))) return;
        const menu = nodo("details", { className: "menu" });
        menu.innerHTML = '<summary aria-label="Opciones">⋮</summary><div></div>';
        menu.lastChild.append(...botones);
        td.appendChild(menu);
        // La columna de acciones se oculta; las opciones salen al tocar la fila
        td.classList.add("acc");
        t.querySelector("thead tr")?.cells[td.cellIndex]?.classList.add("acc");
        td.parentElement.tabIndex = 0;
        td.parentElement.onkeydown = e => { if (e.key === "Enter" && e.target === td.parentElement) td.parentElement.click(); };
      });
      t.querySelectorAll("thead th").forEach((th, i, todos) => {
        if (i === todos.length - 1 || th.onclick) return;
        th.onclick = () => {
          const asc = th.dataset.orden !== "asc";
          th.dataset.orden = asc ? "asc" : "desc";
          const filas = [...t.tBodies[0].rows].sort((a, b) => a.cells[i].textContent.trim().localeCompare(b.cells[i].textContent.trim(), "es", { numeric: true }) * (asc ? 1 : -1));
          t.tBodies[0].append(...filas);
        };
      });
    });
  }

  document.addEventListener("click", e => {
    const fila = e.target.closest("#content table.lista tbody tr");
    const menu = fila?.querySelector("details.menu");
    const ignorar = e.target.closest("button, select, input, a, details.menu");
    const abrir = menu && !ignorar && !menu.open;
    cerrarMenus();
    document.querySelectorAll("tr.elegida").forEach(tr => tr.classList.remove("elegida"));
    if (!abrir) return;
    fila.classList.add("elegida");
    menu.open = true;
    const r = fila.getBoundingClientRect(), caja = menu.lastElementChild;
    const x = e.clientX || r.left + 40;
    caja.style.left = Math.max(8, Math.min(x, innerWidth - caja.offsetWidth - 8)) + "px";
    caja.style.top = (r.bottom + caja.offsetHeight > innerHeight ? r.top - caja.offsetHeight : r.bottom) + "px";
  });
  addEventListener("scroll", () => cerrarMenus(), true);
  // ---------- Cantidad por producto en Equipos ----------
  async function resumen() {
    const tablaLista = $("#content #rows table");
    if (!$("#caja-cantidad") || !$("#rows") || (tablaLista && tablaLista.dataset.contada) || $("#rows").textContent === "Cargando...") return;
    if (tablaLista) tablaLista.dataset.contada = "1";
    let host = $("#resumen-equipos");
    if (!host) {
      host = nodo("div", { id: "resumen-equipos" });
      $("#rows").closest(".panel").before(host);
    }
    try {
      const [cat, mod, uni] = await Promise.all(["categorias", "modelos", "unidades"].map(leer));
      const filas = mod.map(m => {
        const us = uni.filter(u => u.modelo_id === m.id);
        return { "Categoría": cat.find(c => c.id === m.categoria_id)?.nombre || "Sin categoría", "Producto": m.nombre, "Marca": m.marca,
          "Cantidad": us.filter(u => String(u.estado).toUpperCase() === "DISPONIBLE").length, "Registrados": us.length };
      }).filter(f => f.Registrados);
      tabla(host, "Cantidad por producto", filas, "Categoría");
    } catch (e) {
      host.textContent = "No se pudo contar: " + e.message;
    }
  }

  // ---------- Aviso de stock bajo en el panel ----------
  async function alerta() {
    const cards = $("#content .cards");
    if (!cards || cards.dataset.alerta) return;
    cards.dataset.alerta = "1";
    const { data } = await sb().from("insumos").select("*").limit(1000);
    const bajos = (data || []).filter(i => Number(i.stock_actual) <= Number(i.stock_minimo));
    if (bajos.length && cards.isConnected) {
      cards.before(nodo("div", { className: "aviso-stock", textContent: "⚠️ Por reponer: " + bajos.map(i => `${i.nombre} (${Number(i.stock_actual)})`).join(", ") }));
    }
  }

  new MutationObserver(() => { panel(); listas(); resumen(); alerta(); }).observe($("#content"), { childList: true, subtree: true });
})();
