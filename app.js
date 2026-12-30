
(() => {
  "use strict";

  const cfg = window.CIDENER_CONFIG || {};
  const $ = (s, root = document) => root.querySelector(s);

  let sb;
  let currentPage = "dashboard";
  let inventoryCache = { unidades: [], insumos: [] };
  let draftItems = [];

  const defs = {
    categorias: {
      label: "Categorías",
      fields: [
        ["nombre", "Nombre", "text"],
        ["prefijo", "Prefijo", "text"],
        ["descripcion", "Descripción", "text"]
      ]
    },
    modelos: {
      label: "Modelos",
      fields: [
        ["codigo_interno", "Código interno", "text"],
        ["codigo_simec", "Código SIMEC", "text"],
        ["nombre", "Nombre", "text"],
        ["marca", "Marca", "text"],
        ["categoria_id", "ID categoría", "number"],
        ["descripcion", "Descripción", "text"]
      ]
    },
    ubicaciones: {
      label: "Ubicaciones",
      fields: [
        ["nombre", "Nombre", "text"],
        ["descripcion", "Descripción", "text"]
      ]
    },
    unidades: {
      label: "Equipos / unidades",
      fields: [
        ["numero_serie", "Número de serie", "text"],
        ["modelo_id", "ID modelo", "number"],
        ["codigo_simec", "Código SIMEC", "text"],
        ["estado", "Estado", "text"],
        ["ubicacion_id", "ID ubicación", "number"],
        ["observaciones", "Observaciones", "text"]
      ]
    },
    insumos: {
      label: "Insumos",
      fields: [
        ["codigo", "Código", "text"],
        ["nombre", "Nombre", "text"],
        ["unidad_medida", "Unidad de medida", "text"],
        ["stock_inicial", "Stock inicial", "number"],
        ["stock_actual", "Stock actual", "number"],
        ["stock_minimo", "Stock mínimo", "number"],
        ["ubicacion_id", "ID ubicación", "number"]
      ]
    },
    movimientos: {
      label: "Movimientos",
      fields: [
        ["tipo", "Tipo de movimiento", "text"],
        ["tipo_elemento", "Equipo o insumo", "text"],
        ["unidad_id", "ID unidad (equipo)", "number"],
        ["insumo_id", "ID insumo", "number"],
        ["cantidad", "Cantidad", "number"],
        ["responsable", "Responsable", "text"],
        ["observaciones", "Observaciones", "text"]
      ]
    }
  };

  const docTypes = {
    SOLICITUD: {
      label: "Solicitud de equipos",
      file: "SOLICITUD ORIGINAL(1).xlsx",
      sheet: "FORM.001-REMIH",
      firstRow: 17,
      capacity: 1,
      cols: {
        item: "A", code: "B", description: "E", qty: "M",
        unit: "N", condition: "O", brand: "Q", model: "S",
        serial: "X", origin: "AB", notes: "AE"
      }
    },
    INGRESO: {
      label: "Ingreso de almacén",
      file: "INGRESO ORIGINAL(1).xlsx",
      sheet: "FORM. RECEPCION",
      firstRow: 12,
      capacity: 3,
      cols: {
        item: "A", code: "B", description: "D", qty: "G",
        unit: "H", brand: "I", model: "J", supplier: "M",
        serial: "O", notes: "P"
      }
    },
    SALIDA: {
      label: "Salida de almacén",
      file: "SALIDAS ORIGINA(1).xlsx",
      sheet: "FORM.001-REMIH",
      firstRow: 17,
      capacity: 1,
      cols: {
        item: "A", code: "B", description: "E", qty: "M",
        unit: "N", condition: "O", brand: "Q", model: "S",
        serial: "X", origin: "AB", notes: "AE"
      }
    },
    DEVOLUCION: {
      label: "Devolución de equipos",
      file: "DEVOLUCIONES(1).xlsx",
      sheet: "FORM.001-REMIH",
      firstRow: 14,
      capacity: 1,
      cols: {
        item: "A", code: "B", description: "E", qty: "M",
        unit: "N", condition: "O", brand: "Q", model: "T",
        serial: "W", origin: "AA", notes: "AD"
      }
    }
  };

  const esc = v =>
    String(v ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const notify = message => {
    let box = $("#toasts");
    if (!box) {
      box = Object.assign(document.createElement("div"), { id: "toasts" });
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }
    const bad = /error|no se|no puede|protegido|completa/i.test(message);
    const t = Object.assign(document.createElement("div"), { textContent: message, className: bad ? "toast bad" : "toast" });
    box.appendChild(t);
    setTimeout(() => t.remove(), bad ? 8000 : 4000);
  };
  const today = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };

  const val = (id, root = document) =>
    $(id, root)?.value?.trim() || "";

  // --------------------------------------------------
  // INICIO Y AUTENTICACIÓN
  // --------------------------------------------------

  async function start() {
    try {
      if (!window.supabase) {
        throw new Error("No se pudo cargar la librería de Supabase.");
      }

      if (
        !cfg.SUPABASE_URL ||
        !cfg.SUPABASE_ANON_KEY ||
        cfg.SUPABASE_ANON_KEY.length < 20
      ) {
        $("#msg").textContent =
          "Completa la Publishable Key de Supabase en config.js.";
        return;
      }

      sb = window.supabase.createClient(
        cfg.SUPABASE_URL.trim().replace(/\/+$/, ""),
        cfg.SUPABASE_ANON_KEY.trim(),
        { auth: { storage: window.sessionStorage } }
      );

      window.sbCidener = sb;

      const { data, error } = await sb.auth.getSession();

      if (error) throw error;

      if (data.session) show();

    } catch (e) {
      console.error(e);
      $("#msg").textContent = "Error de conexión: " + e.message;
    }
  }

  function show() {
    $("#login").hidden = true;
    $("#app").hidden = false;
    sb.auth.getUser().then(({ data }) => { $("#user-email").textContent = data.user?.email || ""; });

    const buttons = [
      ["dashboard", "Panel principal"],
      ...Object.entries(defs).map(([k, v]) => [k, v.label]),
      ["documentos", "Documentos e historial"],
      ["pedidos", "Pedidos"],
      ["manual", "Manual"]
    ];

    $("#nav").innerHTML = buttons.map(([k, label]) =>
      `<button type="button" data-p="${k}">${esc(label)}</button>`
    ).join("");

    $("#nav").onclick = e => {
      const page = e.target.closest("button")?.dataset.p;
      if (page) render(page);
    };

    render("dashboard");
  }

  async function countRows(table) {
    const { count, error } = await sb
      .from(table)
      .select("*", { count: "exact", head: true });

    if (error) return "—";

    return count ?? 0;
  }

  // --------------------------------------------------
  // NAVEGACIÓN Y PANEL PRINCIPAL
  // --------------------------------------------------

  async function render(page) {
    currentPage = page;

    if (window.paginasExtra?.[page]) return window.paginasExtra[page]();

    $("#title").textContent =
      page === "dashboard"
        ? "Panel principal"
        : (defs[page]?.label ||
          (page === "documentos" ? "Documentos e historial" : ""));

    if (page === "dashboard") {
      $("#content").innerHTML = "<p>Cargando indicadores...</p>";

      const counts = await Promise.all([
        "unidades",
        "insumos",
        "modelos",
        "movimientos"
      ].map(countRows));

      $("#content").innerHTML = `
        <div class="cards">
          ${["Equipos", "Insumos", "Modelos", "Movimientos"]
            .map((n, i) => `
              <div class="card">
                ${n}
                <strong>${counts[i]}</strong>
              </div>
            `).join("")}
        </div>

        <section class="panel">
          <h3>Cómo funciona el inventario</h3>
          <p>
            Los documentos se guardan como borradores o pendientes.
            El inventario solo cambia cuando confirmas expresamente
            un movimiento.
          </p>
        </section>
      `;

      return;
    }

    if (page === "documentos") {
      return renderDocuments();
    }

    if (defs[page]) {
      return renderCrud(page);
    }
  }

  // --------------------------------------------------
  // REGISTROS GENERALES
  // --------------------------------------------------

  const refs = {
    categoria_id: ["categorias", x => x.nombre],
    modelo_id: ["modelos", x => `${x.nombre} ${x.marca || ""}`],
    ubicacion_id: ["ubicaciones", x => x.nombre],
    unidad_id: ["unidades", x => x.numero_serie],
    insumo_id: ["insumos", x => x.nombre]
  };
  const options = {
    estado: ["DISPONIBLE", "PRESTADO", "EN MANTENIMIENTO", "DE BAJA"],
    tipo: ["INGRESO", "SALIDA", "DEVOLUCION"],
    tipo_elemento: ["equipo", "insumo"]
  };

  async function renderCrud(page) {
    const d = defs[page];
    let editId = null;
    let rows = [];
    const lists = {};

    await Promise.all(d.fields.filter(f => refs[f[0]]).map(async ([k]) => {
      const { data, error } = await sb.from(refs[k][0]).select("*").limit(1000);
      if (error) notify("No se pudo cargar la lista: " + error.message);
      lists[k] = (data || []).map(x => [String(x.id), refs[k][1](x)]);
    }));
    if (currentPage !== page) return;

    const control = ([k, label, type]) => {
      const list = lists[k] || options[k]?.map(o => [o, o]);
      if (!list) return `<input name="${k}" type="${type}" ${type === "number" ? 'step="any"' : ""}>`;
      const blank = k === "estado" ? "" : '<option value="">Elegir…</option>';
      return `<select name="${k}">${blank}${list.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("")}</select>`;
    };

    $("#content").innerHTML = `
      <section class="panel">
        <h3 id="form-title">Nuevo registro</h3>
        <form class="record" id="rec">
          ${d.fields.map(f => `<label>${esc(f[1].replace("ID ", "").replace(/^./, c => c.toUpperCase()))}${control(f)}</label>`).join("")}
          ${page === "unidades" ? '<label id="caja-cantidad">Cantidad<input name="cantidad" type="number" min="1" max="100" step="1" value="1"><small>Para varios: escribe una serie base (se numera -1, -2…) o las series separadas por coma.</small></label>' : ""}
          <button type="submit">Guardar</button>
          <button type="button" class="secondary" id="cancel" hidden>Cancelar edición</button>
        </form>
      </section>
      <section class="panel">
        <h3>Registros</h3>
        <input id="search" type="search" placeholder="Buscar en ${esc(d.label.toLowerCase())}">
        <div id="rows">Cargando...</div>
      </section>`;

    const form = $("#rec");
    const reset = () => {
      editId = null;
      form.reset();
      $("#form-title").textContent = "Nuevo registro";
      $("#cancel").hidden = true;
      if ($("#caja-cantidad")) $("#caja-cantidad").hidden = false;
    };

    const draw = () => {
      const q = $("#search").value.toLowerCase();
      const text = (r, k) => lists[k]?.find(o => o[0] === String(r[k]))?.[1] ?? r[k] ?? "";
      const shown = rows.filter(r => d.fields.some(([k]) => String(text(r, k)).toLowerCase().includes(q)));
      $("#rows").innerHTML = !shown.length
        ? `<p class="empty">${rows.length ? "Sin coincidencias." : "Todavía no hay registros. Usa el formulario para crear el primero."}</p>`
        : `<div class="table-wrap"><table>
            <thead><tr>${d.fields.map(f => `<th>${esc(f[1].replace("ID ", "").replace(/^./, c => c.toUpperCase()))}</th>`).join("")}<th>Acciones</th></tr></thead>
            <tbody>${shown.map(r => `<tr>
              ${d.fields.map(([k]) => `<td>${esc(text(r, k))}</td>`).join("")}
              <td class="actions">
                <button type="button" class="secondary" data-ed="${r.id}">Editar</button>
                <button type="button" class="danger" data-del="${r.id}">Borrar</button>
              </td></tr>`).join("")}</tbody></table></div>`;
    };

    const load = async () => {
      const { data, error } = await sb.from(page).select("*").order("id", { ascending: false }).limit(500);
      if (currentPage !== page) return;
      if (error) return void ($("#rows").textContent = error.message);
      rows = data || [];
      draw();
    };

    $("#search").oninput = draw;
    $("#cancel").onclick = reset;

    $("#rows").onclick = async e => {
      const b = e.target.closest("button");
      if (!b) return;
      const row = rows.find(r => String(r.id) === (b.dataset.ed || b.dataset.del));

      if (b.dataset.ed) {
        reset();
        editId = row.id;
        d.fields.forEach(([k]) => {
          const el = form.elements[k];
          const v = row[k] ?? "";
          if (el.tagName === "SELECT" && v !== "" && ![...el.options].some(o => o.value === String(v))) {
            el.add(new Option(v, v));
          }
          el.value = v;
        });
        $("#form-title").textContent = "Editar registro";
        $("#cancel").hidden = false;
        if ($("#caja-cantidad")) $("#caja-cantidad").hidden = true;
        form.scrollIntoView({ block: "center" });
        return;
      }

      const warn = page === "movimientos" ? " El stock no cambiará." : "";
      if (!confirm("¿Borrar este registro?" + warn + " No se puede deshacer.")) return;
      const { data, error } = await sb.from(page).delete().eq("id", row.id).select();
      if (error || !data?.length) {
        notify(error?.code === "23503"
          ? "No se puede borrar: otros registros lo están usando."
          : "No se pudo borrar el registro. " + (error?.message || ""));
        return;
      }
      if (editId === row.id) reset();
      notify("Registro borrado.");
      load();
    };

    form.onsubmit = async e => {
      e.preventDefault();
      const obj = {};
      d.fields.forEach(([k, , type]) => {
        const v = form.elements[k].value.trim();
        if (v !== "") obj[k] = type === "number" ? Number(v) : v;
        else if (editId) obj[k] = null;
      });
      if (!Object.keys(obj).length) return notify("Completa el formulario antes de guardar.");
      if (page === "movimientos" && !editId) {
        const { data } = await sb.auth.getUser();
        obj.usuario_id = data.user?.id;
      }
      let filas = [obj];
      if (page === "unidades" && !editId) {
        const series = String(obj.numero_serie || "").split(",").map(x => x.trim()).filter(Boolean);
        const n = Number(form.elements.cantidad.value) || 1;
        if (!series.length) return notify("Completa el número de serie.");
        if (series.length > 1) filas = series.map(s => ({ ...obj, numero_serie: s }));
        else if (n > 100) return notify("Error: máximo 100 por vez.");
        else if (n > 1) filas = Array.from({ length: n }, (_, i) => ({ ...obj, numero_serie: `${series[0]}-${i + 1}` }));
      }
      const { error } = editId
        ? await sb.from(page).update(obj).eq("id", editId)
        : await sb.from(page).insert(filas);
      if (error) return notify("Error: " + error.message);
      notify(editId ? "Cambios guardados." : filas.length > 1 ? `${filas.length} equipos guardados.` : "Registro guardado.");
      reset();
      load();
    };

    load();
  }

  // --------------------------------------------------
  // DOCUMENTOS E HISTORIAL
  // --------------------------------------------------

  async function renderDocuments() {
    $("#content").innerHTML = `
      <section class="panel">
        <h3>Crear documento</h3>

        <div class="doc-type-grid">
          ${Object.entries(docTypes).map(([k, v]) => `
            <button type="button" class="doc-type" data-doc="${k}">
              ${esc(v.label)}
            </button>
          `).join("")}
        </div>
      </section>

      <section class="panel">
        <h3>Historial de documentos</h3>
        <div id="doc-history">Cargando...</div>
      </section>
    `;

    $("#content").querySelectorAll("[data-doc]").forEach(b => {
      b.onclick = () => renderDocForm(b.dataset.doc);
    });

    await loadDocumentHistory();
  }

  async function loadDocumentHistory() {
    const host = $("#doc-history");

    if (!host) return;

    const { data, error } = await sb
      .from("documentos")
      .select("id,tipo,numero,fecha,estado,inventario_aplicado,creado_en")
      .order("creado_en", { ascending: false })
      .limit(100);

    if (error) {
      host.textContent =
        "No se pudo cargar el historial: " + error.message;
      return;
    }

    if (!data?.length) {
      host.textContent = "Todavía no hay documentos guardados.";
      return;
    }

    host.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Número</th>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Inventario</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            ${data.map(d => {
              const bloqueado = documentIsProtected(d);

              return `
                <tr>
                  <td>${esc(docTypes[d.tipo]?.label || d.tipo)}</td>
                  <td>${esc(d.numero || "—")}</td>
                  <td>${esc(d.fecha || "—")}</td>
                  <td>${esc(d.estado || "—")}</td>
                  <td>
                    ${d.inventario_aplicado ? "Aplicado" : "Sin aplicar"}
                  </td>

                  <td>
                    <button
                      type="button"
                      data-export="${esc(d.id)}"
                    >Excel</button>

                    <button
                      type="button"
                      class="secondary"
                      data-pdf="${esc(d.id)}"
                    >Excel / Imprimir</button>

                    ${!bloqueado ? `
                      <button
                        type="button"
                        class="secondary"
                        data-edit="${esc(d.id)}"
                      >Editar</button>

                      <button
                        type="button"
                        class="danger"
                        data-delete="${esc(d.id)}"
                      >Eliminar</button>
                    ` : `
                      <span class="hint">Protegido</span>
                    `}

                    ${
                      ["INGRESO", "SALIDA", "DEVOLUCION"].includes(d.tipo) &&
                      !bloqueado
                        ? `
                          <button
                            type="button"
                            class="confirm"
                            data-confirm="${esc(d.id)}"
                          >Confirmar movimiento</button>
                        `
                        : ""
                    }
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;

    host.querySelectorAll("[data-export]").forEach(b => {
      b.onclick = () => exportDocument(b.dataset.export);
    });

    host.querySelectorAll("[data-pdf]").forEach(b => {
      b.onclick = () => exportDocument(b.dataset.pdf);
    });

    host.querySelectorAll("[data-confirm]").forEach(b => {
      b.onclick = () => confirmDocument(b.dataset.confirm);
    });

    host.querySelectorAll("[data-edit]").forEach(b => {
      b.onclick = () => editDocument(b.dataset.edit);
    });

    host.querySelectorAll("[data-delete]").forEach(b => {
      b.onclick = () => deleteDocument(b.dataset.delete);
    });
  }

  // --------------------------------------------------
  // INVENTARIO
  // --------------------------------------------------

  async function getInventory() {
    const [u, i] = await Promise.all([
      sb.from("unidades")
        .select("*, modelos(nombre,marca,descripcion)")
        .order("id", { ascending: true })
        .limit(1000),

      sb.from("insumos")
        .select("*")
        .order("id", { ascending: true })
        .limit(1000)
    ]);

    if (u.error) throw u.error;
    if (i.error) throw i.error;

    inventoryCache = {
      unidades: u.data || [],
      insumos: i.data || []
    };
  }

  // --------------------------------------------------
  // FORMULARIO DE DOCUMENTOS: NUEVO Y EDICIÓN
  // --------------------------------------------------

  async function renderDocForm(
    type,
    editId = null,
    existingDoc = null,
    existingItems = []
  ) {
    draftItems = [newItem()];

    const cfgDoc = docTypes[type];

    if (!cfgDoc) {
      notify("Tipo de documento no válido.");
      return;
    }

    const common = type === "INGRESO"
      ? [
          ["numero", "N° DIM"],
          ["proyecto", "Proyecto"],
          ["origen", "Origen"],
          ["fecha", "Fecha", "date"],
          ["observaciones", "Observaciones"]
        ]
      : type === "SOLICITUD"
      ? [
          ["numero", "N° de solicitud"],
          ["area", "Área solicitante"],
          ["solicitante", "Solicitante"],
          ["cargo", "Cargo"],
          ["motivo", "Motivo"],
          ["proyecto", "Proyecto"],
          ["numero_proyecto", "N° de proyecto"],
          ["periodo", "Período de préstamo/uso"],
          ["fecha", "Fecha", "date"],
          ["hora", "Hora"]
        ]
      : type === "SALIDA"
      ? [
          ["numero", "N° de entrega"],
          ["responsable_entrega", "Responsable de entrega"],
          ["cargo", "Cargo"],
          ["motivo", "Motivo de salida"],
          ["responsable_recepcion", "Responsable de recepción"],
          ["motivo_recepcion", "Motivo de recepción"],
          ["proyecto", "Proyecto"],
          ["numero_proyecto", "N° de proyecto"],
          ["periodo", "Período de préstamo"],
          ["numero_solicitud", "N° de solicitud"],
          ["fecha", "Fecha", "date"],
          ["fecha_hora_solicitud", "Fecha y hora de solicitud"],
          ["fecha_hora_entrega", "Fecha y hora de entrega"]
        ]
      : [
          ["numero", "N° de devolución"],
          ["area", "Área responsable de devolución"],
          ["responsable", "Responsable"],
          ["cargo", "Cargo"],
          ["motivo", "Motivo de devolución"],
          ["fecha", "Fecha", "date"],
          ["hora", "Hora"]
        ];

    $("#title").textContent = editId
      ? "Editar " + cfgDoc.label
      : cfgDoc.label;

    $("#content").innerHTML = `
      <section class="panel">

        <div class="toolbar">
          <button
            type="button"
            class="secondary"
            id="backDocs"
          >← Volver al historial</button>
        </div>

        <h3>${editId ? "Modificar documento" : "Datos generales"}</h3>

        <form id="doc-form">

          <div class="form-grid">
            ${common.map(([k, l, t]) => `
              <label>
                ${esc(l)}
                <input
                  name="${esc(k)}"
                  type="${t || "text"}"
                  value="${k === "fecha" ? today() : ""}"
                >
              </label>
            `).join("")}
          </div>

          <h3>Artículos / equipos</h3>

          <div class="table-wrap">
            <table class="items-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Seleccionar del inventario</th>
                  <th>Código SIMEC</th>
                  <th>Descripción</th>
                  <th>Cantidad</th>
                  <th>Unidad</th>
                  <th>Estado</th>
                  <th>Marca</th>
                  <th>Modelo</th>
                  <th>Serie</th>
                  <th>Origen</th>
                  <th>Proveedor</th>
                  <th>Observaciones</th>
                  <th></th>
                </tr>
              </thead>

              <tbody id="item-rows"></tbody>
            </table>
          </div>

          <button
            type="button"
            class="secondary"
            id="add-item"
          >+ Agregar artículo</button>

          <div class="actions">
            <button type="submit">
              ${editId ? "Guardar modificaciones" : "Guardar documento"}
            </button>
          </div>

          <p class="hint">
            Guardar no modifica el inventario. Los ingresos,
            salidas y devoluciones quedan pendientes hasta
            confirmar el movimiento.
          </p>

        </form>
      </section>
    `;

    $("#backDocs").onclick = () => render("documentos");

    try {
      await getInventory();
    } catch (e) {
      notify("No se pudo consultar el inventario: " + e.message);
      return;
    }

    if (existingDoc) {
      const datos = existingDoc.datos_generales || {};
      const form = $("#doc-form");

      common.forEach(([key]) => {
        const input = form.elements.namedItem(key);

        if (input) {
          input.value = datos[key] ??
            (key === "numero" ? existingDoc.numero || "" : "");
        }
      });
    }

    if (existingItems.length) {
      draftItems = existingItems.map(item => {
        const extra = item.datos_adicionales || {};

        return {
          tipo_elemento: extra.tipo_elemento || "equipo",
          inventory_id: extra.inventory_id || "",
          codigo_simec: item.codigo_simec || "",
          descripcion: item.descripcion || "",
          cantidad: String(item.cantidad ?? "1"),
          unidad: item.unidad || "",
          estado_equipo: item.estado_equipo || "",
          marca: item.marca || "",
          modelo: item.modelo || "",
          numero_serie: item.numero_serie || "",
          origen: item.origen || "",
          proveedor: item.proveedor || "",
          observaciones: item.observaciones || ""
        };
      });
    }

    if (!draftItems.length) {
      draftItems = [newItem()];
    }

    $("#add-item").onclick = () => {
      draftItems.push(newItem());
      drawItems();
    };

    $("#doc-form").onsubmit = e =>
      saveDocument(e, type, editId);

    drawItems();
  }

  function newItem() {
    return {
      tipo_elemento: "equipo",
      inventory_id: "",
      codigo_simec: "",
      descripcion: "",
      cantidad: "1",
      unidad: "Unidad",
      estado_equipo: "",
      marca: "",
      modelo: "",
      numero_serie: "",
      origen: "",
      proveedor: "",
      observaciones: ""
    };
  }

  function drawItems() {
    const host = $("#item-rows");

    if (!host) return;

    host.innerHTML = draftItems.map((it, n) => `
      <tr data-row="${n}">

        <td>
          <select data-k="tipo_elemento">
            <option
              value="equipo"
              ${it.tipo_elemento === "equipo" ? "selected" : ""}
            >Equipo</option>

            <option
              value="insumo"
              ${it.tipo_elemento === "insumo" ? "selected" : ""}
            >Insumo</option>
          </select>
        </td>

        <td>
          <select data-k="inventory_id">
            <option value="">Manual / elegir…</option>

            ${(it.tipo_elemento === "insumo"
              ? inventoryCache.insumos
              : inventoryCache.unidades
            ).map(x => `
              <option
                value="${esc(x.id)}"
                ${String(x.id) === String(it.inventory_id) ? "selected" : ""}
              >
                ${esc(
                  it.tipo_elemento === "insumo"
                    ? (x.codigo || x.nombre)
                    : ((x.codigo_simec || "") + " · " + (x.numero_serie || x.id))
                )}
              </option>
            `).join("")}
          </select>
        </td>

        ${[
          "codigo_simec",
          "descripcion",
          "cantidad",
          "unidad",
          "estado_equipo",
          "marca",
          "modelo",
          "numero_serie",
          "origen",
          "proveedor",
          "observaciones"
        ].map(k => `
          <td>
            <input
              data-k="${k}"
              value="${esc(it[k])}"
              ${k === "cantidad"
                ? 'type="number" min="0.01" step="any"'
                : ""}
            >
          </td>
        `).join("")}

        <td>
          <button
            type="button"
            class="danger"
            data-remove="${n}"
          >×</button>
        </td>

      </tr>
    `).join("");

    host.querySelectorAll("tr").forEach(tr => {
      const n = Number(tr.dataset.row);

      tr.querySelectorAll("[data-k]").forEach(el => {
        el.onchange = el.oninput = () => {
          const k = el.dataset.k;
          draftItems[n][k] = el.value;

          if (k === "tipo_elemento") {
            draftItems[n].inventory_id = "";
            drawItems();
          }

          if (k === "inventory_id" && el.value) {
            autofillItem(n, el.value);
          }
        };
      });
    });

    host.querySelectorAll("[data-remove]").forEach(b => {
      b.onclick = () => {
        if (draftItems.length === 1) {
          draftItems = [newItem()];
        } else {
          draftItems.splice(Number(b.dataset.remove), 1);
        }

        drawItems();
      };
    });
  }

  function autofillItem(n, id) {
    const it = draftItems[n];

    const list = it.tipo_elemento === "insumo"
      ? inventoryCache.insumos
      : inventoryCache.unidades;

    const x = list.find(z => String(z.id) === String(id));

    if (!x) return;

    if (it.tipo_elemento === "insumo") {
      it.codigo_simec = x.codigo || "";
      it.descripcion = x.nombre || "";
      it.unidad = x.unidad_medida || "";
      it.cantidad = it.cantidad || "1";
    } else {
      it.codigo_simec = x.codigo_simec || "";
      it.numero_serie = x.numero_serie || "";
      it.estado_equipo = x.estado || "";
      it.descripcion = x.modelos?.descripcion || x.modelos?.nombre || "";
      it.marca = x.modelos?.marca || "";
      it.modelo = x.modelos?.nombre || "";
      it.cantidad = "1";
      it.unidad = "Unidad";
    }

    drawItems();
  }

  // --------------------------------------------------
  // GUARDAR DOCUMENTO NUEVO O MODIFICADO
  // --------------------------------------------------

  async function saveDocument(e, type, editId = null) {
    e.preventDefault();

    const fd = Object.fromEntries(
      new FormData(e.target).entries()
    );

    const items = draftItems.filter(x =>
      x.descripcion || x.codigo_simec || x.inventory_id
    );

    if (!items.length) {
      notify("Agrega al menos un artículo.");
      return;
    }

    if (items.some(x =>
      !Number(x.cantidad) || Number(x.cantidad) <= 0
    )) {
      notify("Todas las cantidades deben ser mayores que cero.");
      return;
    }

    const payload = items.map((x, i) => ({
      numero_item: i + 1,
      codigo_simec: x.codigo_simec || null,
      descripcion: x.descripcion || null,
      cantidad: Number(x.cantidad),
      unidad: x.unidad || null,
      estado_equipo: x.estado_equipo || null,
      marca: x.marca || null,
      modelo: x.modelo || null,
      numero_serie: x.numero_serie || null,
      origen: x.origen || null,
      proveedor: x.proveedor || null,
      observaciones: x.observaciones || null,
      datos_adicionales: {
        tipo_elemento: x.tipo_elemento,
        inventory_id: x.inventory_id || null
      }
    }));

    // Guarda cabecera y artículos en una sola transacción
    const { error } = await sb.rpc("guardar_documento", {
      p_id: editId,
      p_tipo: type,
      p_datos: fd,
      p_items: payload
    });

    if (error) {
      notify("No se pudo guardar el documento: " + error.message);
      return;
    }

    notify(
      editId
        ? "Documento modificado correctamente."
        : "Documento guardado. El inventario todavía no fue modificado."
    );

    await render("documentos");
  }

  // --------------------------------------------------
  // CONSULTAR Y PROTEGER DOCUMENTOS
  // --------------------------------------------------

  async function getDocument(id) {
    const { data: doc, error } = await sb
      .from("documentos")
      .select("*")
      .eq("id", id)
      .single();

    if (error) throw error;

    const { data: items, error: itemError } = await sb
      .from("documento_items")
      .select("*")
      .eq("documento_id", id)
      .order("numero_item");

    if (itemError) throw itemError;

    return {
      doc,
      items: items || []
    };
  }

  function documentIsProtected(doc) {
    return Boolean(doc.inventario_aplicado) ||
      ["CONFIRMADO", "ANULADO"].includes(
        String(doc.estado || "").toUpperCase()
      );
  }

  // --------------------------------------------------
  // VERIFICACIÓN DE CONTRASEÑA
  // --------------------------------------------------

  // Pide la contraseña en un campo oculto (prompt() la mostraba en pantalla)
  function pedirClave() {
    return new Promise(resolve => {
      const d = document.createElement("dialog");
      d.className = "publico";
      d.innerHTML = `<form method="dialog">
        <label>Por seguridad, ingresa tu contraseña
          <input type="password" autocomplete="off" required></label>
        <button value="ok">Continuar</button>
        <button value="no" class="secondary" formnovalidate>Cancelar</button></form>`;
      d.onclose = () => {
        const input = d.querySelector("input");
        const value = d.returnValue === "ok" ? input.value : null;
        input.value = "";
        d.remove();
        resolve(value);
      };
      document.body.appendChild(d);
      d.showModal();
    });
  }

  async function verifyPassword() {
    const { data, error } = await sb.auth.getUser();

    if (error || !data.user?.email) {
      notify(
        "No se pudo verificar tu cuenta. Inicia sesión nuevamente."
      );
      return false;
    }

    const password = await pedirClave();

    if (password === null) return false;

    if (!password.trim()) {
      notify("Debes ingresar tu contraseña.");
      return false;
    }

    const { error: authError } = await sb.auth.signInWithPassword({
      email: data.user.email,
      password: password
    });

    if (authError) {
      notify(
        "Contraseña incorrecta. No se realizó ningún cambio."
      );
      return false;
    }

    return true;
  }

  // --------------------------------------------------
  // EDITAR DOCUMENTO
  // --------------------------------------------------

  async function editDocument(id) {
    try {
      const allowed = await verifyPassword();

      if (!allowed) return;

      const { doc, items } = await getDocument(id);

      if (documentIsProtected(doc)) {
        notify(
          "Este documento está protegido y no se puede modificar."
        );
        await loadDocumentHistory();
        return;
      }

      if (!docTypes[doc.tipo]) {
        notify("No se reconoce el tipo de documento.");
        return;
      }

      await renderDocForm(
        doc.tipo,
        id,
        doc,
        items
      );

    } catch (e) {
      console.error(e);
      notify("No se pudo abrir el documento: " + e.message);
    }
  }

  // --------------------------------------------------
  // ELIMINAR DOCUMENTO
  // --------------------------------------------------

  async function deleteDocument(id) {
    try {
      const allowed = await verifyPassword();

      if (!allowed) return;

      const { doc } = await getDocument(id);

      if (documentIsProtected(doc)) {
        notify(
          "Este documento está protegido y no se puede eliminar."
        );
        await loadDocumentHistory();
        return;
      }

      if (!confirm(
        "¿Estás seguro de eliminar este documento y todos sus artículos? Esta acción no se puede deshacer."
      )) {
        return;
      }

      // Primero se eliminan los artículos asociados.
      const { error: itemsError } = await sb
        .from("documento_items")
        .delete()
        .eq("documento_id", id);

      if (itemsError) throw itemsError;

      // Después se elimina el documento principal.
      const { error: docError } = await sb
        .from("documentos")
        .delete()
        .eq("id", id);

      if (docError) throw docError;

      notify("Documento eliminado correctamente.");

      await loadDocumentHistory();

    } catch (e) {
      console.error(e);
      notify("No se pudo eliminar el documento: " + e.message);
    }
  }

  // --------------------------------------------------
  // EXPORTAR DOCUMENTO AL FORMATO EXCEL ORIGINAL
  // --------------------------------------------------

  async function exportDocument(id) {
    try {
      if (!window.ExcelJS) {
        throw new Error(
          "No se cargó ExcelJS. Recarga la página."
        );
      }

      const { doc, items } = await getDocument(id);
      const meta = docTypes[doc.tipo];

      if (!meta) {
        throw new Error("Tipo de documento no reconocido.");
      }

      const response = await fetch(
        "plantillas/" + encodeURIComponent(meta.file)
      );

      if (!response.ok) {
        throw new Error(
          "No se encontró la plantilla " + meta.file +
          ". Sube la carpeta plantillas al repositorio."
        );
      }

      const wb = new ExcelJS.Workbook();

      await wb.xlsx.load(await response.arrayBuffer());

      const ws = wb.getWorksheet(meta.sheet);

      if (!ws) {
        throw new Error(
          "No se encontró la hoja " + meta.sheet
        );
      }

      fillHeader(ws, doc);

      const start = meta.firstRow;
      const needed = items.length;
      const extra = Math.max(0, needed - meta.capacity);

      if (extra) {
        const insertAt = start + meta.capacity;

        ws.spliceRows(
          insertAt,
          0,
          ...Array.from({ length: extra }, () => [])
        );

        const source = ws.getRow(start);

        for (
          let r = insertAt;
          r < insertAt + extra;
          r++
        ) {
          const row = ws.getRow(r);
          row.height = source.height;

          source.eachCell(
            { includeEmpty: true },
            (cell, col) => {
              const target = row.getCell(col);

              target.style = structuredCloneSafe(cell.style);

              if (cell.numFmt) {
                target.numFmt = cell.numFmt;
              }
            }
          );
        }
      }

      items.forEach((item, i) => {
        const row = ws.getRow(start + i);

        row.getCell(
          colNum(meta.cols.item)
        ).value = i + 1;

        Object.entries(meta.cols).forEach(([key, col]) => {
          if (key === "item") return;

          const v = itemValue(item, key);

          if (v !== undefined) {
            row.getCell(colNum(col)).value = v;
          }
        });

        row.commit?.();
      });

      const blob = new Blob(
        [await wb.xlsx.writeBuffer()],
        {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        }
      );

      const { data: userData } = await sb.auth.getUser();

      if (!userData.user) {
        throw new Error("No se pudo identificar al usuario.");
      }

      const storagePath = `${userData.user.id}/${id}.xlsx`;

      const { error: uploadError } = await sb
        .storage
        .from("documentos-almacen")
        .upload(storagePath, blob, {
          upsert: true,
          contentType:
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        });

      if (uploadError) {
        throw new Error(
          "Excel generado, pero no se pudo guardar en Storage: " +
          uploadError.message
        );
      }

      const { error: updateError } = await sb
        .from("documentos")
        .update({
          archivo_excel: storagePath,
          actualizado_en: new Date().toISOString()
        })
        .eq("id", id);

      if (updateError) {
        throw new Error(
          "Excel guardado en Storage, pero no se actualizó el historial: " +
          updateError.message
        );
      }

      downloadBlob(
        blob,
        `${doc.tipo}_${safeName(doc.numero || doc.id)}.xlsx`
      );

    } catch (e) {
      console.error(e);
      notify("Error al generar Excel: " + e.message);
    }
  }

  // --------------------------------------------------
  // COMPLETAR CABECERA DE PLANTILLAS
  // --------------------------------------------------

  function fillHeader(ws, doc) {
    const d = doc.datos_generales || {};

    const maps = {
      SOLICITUD: {
        area: "I6",
        solicitante: "I8",
        cargo: "I9",
        motivo: "I10",
        proyecto: "I11",
        numero_proyecto: "I12",
        periodo: "I13",
        hora: "I14",
        numero: "AF6"
      },

      INGRESO: {
        numero: "O3",
        proyecto: "C7",
        origen: "C8",
        observaciones: "B16"
      },

      SALIDA: {
        numero: "AF5",
        responsable_entrega: "I6",
        cargo: "I7",
        motivo: "I8",
        responsable_recepcion: "I9",
        motivo_recepcion: "I10",
        proyecto: "I11",
        numero_proyecto: "I12",
        periodo: "I13",
        numero_solicitud: "Y13",
        fecha_hora_solicitud: "I14",
        fecha_hora_entrega: "Y14"
      },

      DEVOLUCION: {
        area: "I6",
        responsable: "I8",
        cargo: "I9",
        motivo: "I10",
        hora: "I11",
        numero: "AE6"
      }
    }[doc.tipo] || {};

    Object.entries(maps).forEach(([k, cell]) => {
      const v = d[k] || (k === "numero" ? doc.numero : null);

      if (v) {
        ws.getCell(cell).value = v;
      }
    });

    if (d.fecha) {
      const dt = new Date(d.fecha + "T12:00:00");

      const day = dt.getDate();
      const month = dt.getMonth() + 1;
      const year = dt.getFullYear();

      if (doc.tipo === "SOLICITUD") {
        ws.getCell("AD9").value = day;
        ws.getCell("AF9").value = month;
        ws.getCell("AG9").value = year;
      }

      if (doc.tipo === "SALIDA") {
        ws.getCell("AD8").value = day;
        ws.getCell("AF8").value = month;
        ws.getCell("AG8").value = year;
      }

      if (doc.tipo === "DEVOLUCION") {
        ws.getCell("AC9").value = day;
        ws.getCell("AE9").value = month;
        ws.getCell("AF9").value = year;
      }

      if (doc.tipo === "INGRESO") {
        ws.getCell("M7").value = day;
        ws.getCell("O7").value = month;
        ws.getCell("P7").value = year;
      }
    }
  }

  function itemValue(x, k) {
    const map = {
      code: "codigo_simec",
      description: "descripcion",
      qty: "cantidad",
      unit: "unidad",
      condition: "estado_equipo",
      brand: "marca",
      model: "modelo",
      serial: "numero_serie",
      origin: "origen",
      notes: "observaciones",
      supplier: "proveedor"
    };

    return x[map[k]];
  }

  function colNum(s) {
    let n = 0;

    for (const c of s) {
      n = n * 26 + c.charCodeAt(0) - 64;
    }

    return n;
  }

  function structuredCloneSafe(o) {
    return o ? JSON.parse(JSON.stringify(o)) : {};
  }

  function safeName(s) {
    return String(s)
      .replace(/[^a-z0-9_-]/gi, "_")
      .slice(0, 50);
  }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = name;

    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // --------------------------------------------------
  // CONFIRMAR MOVIMIENTO DE INVENTARIO
  // --------------------------------------------------

  async function confirmDocument(id) {
    try {
      const { doc } = await getDocument(id);

      if (documentIsProtected(doc)) {
        notify(
          "Este documento ya está confirmado o protegido."
        );
        await loadDocumentHistory();
        return;
      }

      if (!confirm(
        "¿Confirmas aplicar este movimiento al inventario? Esta acción no debe repetirse."
      )) {
        return;
      }

      const { data, error } = await sb.rpc(
        "confirmar_documento",
        {
          p_documento_id: id
        }
      );

      if (error) {
        notify("No se pudo confirmar: " + error.message);
        return;
      }

      notify(data?.message || "Movimiento confirmado.");

      await loadDocumentHistory();

    } catch (e) {
      console.error(e);
      notify("Error al confirmar: " + e.message);
    }
  }

  // --------------------------------------------------
  // LOGIN Y CERRAR SESIÓN
  // --------------------------------------------------

  $("#login-form").onsubmit = async e => {
    e.preventDefault();

    if (!sb) {
      $("#msg").textContent =
        "No hay conexión. Revisa config.js.";
      return;
    }

    $("#msg").textContent = "Conectando...";

    const { error } = await sb.auth.signInWithPassword({
      email: $("#email").value.trim(),
      password: $("#password").value
    });

    if (error) {
      $("#msg").textContent = error.message;
    } else {
      $("#password").value = "";
      $("#password").type = "password";
      $("#msg").textContent = "";
      show();
    }
  };

  $("#logout").onclick = async () => {
    if (sb) {
      await sb.auth.signOut();
    }

    location.reload();
  };

  start();

})();
