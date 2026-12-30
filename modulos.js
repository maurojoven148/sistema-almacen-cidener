(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  // ---------- Ayuda por sección ----------
  const AYUDA = {
    "Panel principal": ["Muestra cuántos equipos, insumos, modelos y movimientos hay."],
    "Categorías": ["Nombre (obligatorio, sin repetir): grupo de equipos.", "Prefijo: abreviatura. Descripción: detalle opcional."],
    "Modelos": ["Código interno y nombre son obligatorios.", "Completa marca, código SIMEC y categoría. Crea antes la categoría."],
    "Ubicaciones": ["Nombre (obligatorio): estante, depósito u oficina.", "Descripción: cómo encontrarlo."],
    "Equipos / unidades": ["Número de serie obligatorio y sin repetir.", "Elige modelo, ubicación y estado. Solo DISPONIBLE aparece como stock."],
    "Insumos": ["Nombre obligatorio; código sin repetir.", "Al crear, stock inicial y actual llevan la misma cantidad. Después usa documentos.", "Stock mínimo: cantidad de reposición."],
    "Movimientos": ["Se llena al confirmar documentos.", "Registrar, editar o borrar aquí a mano no cambia el stock."],
    "Documentos e historial": ["Elige el tipo, completa los datos y selecciona artículos del inventario.", "Guardar no mueve el stock; Confirmar movimiento sí, y bloquea el documento.", "La solicitud no se confirma."],
    "Pedidos": ["Cambia el estado: Pendiente, Preparando, Listo, Entregado o Rechazado.", "Un pedido no descuenta stock: al entregar, registra y confirma una Salida."]
  };
  const lista = t => `<ul>${AYUDA[t].map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const titulo = () => $("#title").textContent.replace(/^Editar /, "");
  new MutationObserver(() => {
    const c = $("#content");
    let t = titulo();
    if (/^(Solicitud|Ingreso|Salida|Devoluci)/i.test(t)) t = "Documentos e historial";
    if (!AYUDA[t] || c.querySelector(".ayuda, .manual")) return;
    c.insertAdjacentHTML("afterbegin", `<details class="ayuda"><summary>¿Cómo llenar esta sección?</summary>${lista(t)}</details>`);
  }).observe($("#content"), { childList: true });

  // ---------- Consulta pública y pedidos ----------
  const cfg = window.CIDENER_CONFIG || {};
  const publico = () => window.sbCidener;
  const dlg = document.createElement("dialog");
  dlg.className = "publico";
  document.body.appendChild(dlg);

  function abrir(pedir) {
    // Misma estructura y clases que el inicio de sesión principal
    const ojo = $("#togglePassword").innerHTML.replace('id="passwordEye"', "");
    dlg.className = "publico login acceso";
    dlg.innerHTML = `<div class="login-card">
      <div class="login-brand">
        <h1 class="login-marca"><img src="logo-cidener.png" alt="Cidener Technology"></h1>
        <p>${pedir ? "Solicitar productos" : "Ver stock"}</p>
      </div>
      <form id="acceso">
        <div class="form-group">
          <label for="usuario-consulta">Usuario de consulta</label>
          <input id="usuario-consulta" name="usuario" type="text" placeholder="Ingresa tu usuario" required autocomplete="off">
        </div>
        <div class="form-group">
          <label for="clave-consulta">Contraseña</label>
          <div class="password-wrapper">
            <input id="clave-consulta" name="clave" type="password" placeholder="Ingresa tu contraseña" required autocomplete="off">
            <button type="button" id="ver-clave" class="password-toggle" aria-label="Mostrar contraseña" aria-pressed="false">${ojo}</button>
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Ingresar</button>
        <p id="error-acceso" class="message" role="status"></p>
      </form>
      <form method="dialog" class="publico-botones"><button class="secondary">Cerrar</button></form>
      <div class="login-footer"><span>© 2026</span></div>
    </div>`;
    dlg.showModal();
    $("#ver-clave").onclick = e => {
      const input = $("#acceso").elements.clave;
      const ver = input.type === "password";
      input.type = ver ? "text" : "password";
      e.currentTarget.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
      e.currentTarget.setAttribute("aria-pressed", ver);
    };
    $("#acceso").onsubmit = async e => {
      e.preventDefault();
      const cred = { p_usuario: e.target.elements.usuario.value, p_clave: e.target.elements.clave.value };
      const { data, error } = await publico().rpc("stock_consulta", cred);
      if (error) return void ($("#error-acceso").textContent = error.message);
      mostrar(pedir, data, cred);
    };
  }

  function mostrar(pedir, data, cred) {
    dlg.className = "publico";
    if (!pedir) {
      dlg.className = "publico ancho";
      dlg.innerHTML = '<form method="dialog"><button class="secondary">Cerrar</button></form><div>Cargando...</div>';
      const host = dlg.lastElementChild;
      publico().rpc("stock_detalle", cred).then(({ data, error }) => {
        if (error) host.textContent = error.message;
        else window.tablaExcel(host, "Stock disponible", data, "Categoría");
      });
      return;
    }
    const grupos = {};
    data.forEach(x => (grupos[x.categoria] ||= []).push(x));
    dlg.innerHTML = `<form method="dialog"><button class="secondary">Cerrar</button></form>
      <div class="pub-cabeza"><img src="logo-cidener.png" alt="Cidener Technology"><h3>${pedir ? "Solicitar productos" : "Stock disponible"}</h3></div>
      <form id="pedido">
        ${Object.entries(grupos).map(([g, xs]) => `<details open><summary>${esc(g)}</summary><table><tbody>
          ${xs.map(x => `<tr><td>${esc(x.nombre)}</td><td>${Number(x.disponible)} ${esc(x.unidad)}</td>
          ${pedir ? `<td><input type="number" aria-label="Cantidad de ${esc(x.nombre)}" data-clave="${esc(x.clave)}" min="0" max="${Number(x.disponible)}" step="${x.clave[0] === "m" ? 1 : "any"}" ${x.disponible > 0 ? "" : "disabled"}></td>` : ""}</tr>`).join("")}
        </tbody></table></details>`).join("") || "<p>Todavía no hay productos registrados.</p>"}
        ${pedir ? `<label>Tu nombre<input name="nombre" required minlength="3"></label><label>Área<input name="area"></label>
          <label>Teléfono o correo<input name="contacto"></label><label>Nota<input name="nota"></label>
          <button type="submit" class="btn btn-primary">Enviar pedido</button><p id="estado-pedido" role="status"></p>` : ""}
      </form>`;
    $("#pedido").onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      const items = [...f.querySelectorAll("[data-clave]")].filter(i => +i.value > 0).map(i => ({ clave: i.dataset.clave, cantidad: +i.value }));
      const msg = $("#estado-pedido");
      if (!items.length) return void (msg.textContent = "Escribe la cantidad de al menos un producto.");
      const boton = f.querySelector("[type=submit]");
      boton.disabled = true;
      const { data: id, error } = await publico().rpc("pedido_consulta", {
        ...cred,
        p_solicitante: f.elements.nombre.value, p_area: f.elements.area.value,
        p_contacto: f.elements.contacto.value, p_nota: f.elements.nota.value, p_items: items
      });
      boton.disabled = !error;
      msg.textContent = error ? error.message : `Pedido N° ${id} enviado al almacén.`;
    };
  }

  $("#login-form").insertAdjacentHTML("afterend", `<div class="publico-botones">
    <button type="button" class="secondary" id="ver-stock">Ver stock</button>
    <button type="button" class="secondary" id="pedir">Solicitar productos</button></div>`);
  $("#ver-stock").onclick = () => abrir(false);
  $("#pedir").onclick = () => abrir(true);

  // ---------- Pedidos para el almacén ----------
  const ESTADOS = ["PENDIENTE", "PREPARANDO", "LISTO", "ENTREGADO", "RECHAZADO"];
  async function pedidos() {
    $("#title").textContent = "Pedidos";
    const c = $("#content");
    c.innerHTML = `<section class="panel"><h3>Pedidos recibidos</h3><div id="lista-pedidos">Cargando...</div></section>
      <section class="panel"><h3>Usuario de consulta de stock</h3>
        <p>Solo permiten ver el stock y pedir productos. Para cambiar una contraseña, guarda el mismo usuario con la nueva. Las contraseñas se guardan cifradas y no se pueden ver.</p>
        <div id="accesos">Cargando...</div>
        <form class="record" id="form-acceso">
          <label>Usuario<input name="usuario" required minlength="3" autocomplete="off"></label>
          <label>Contraseña (mínimo 8)<input name="clave" type="password" required minlength="8" autocomplete="new-password"></label>
          <button type="submit">Guardar acceso</button>
        </form></section>`;
    $("#form-acceso").onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      const { error } = await publico().rpc("guardar_acceso_consulta", { p_usuario: f.elements.usuario.value, p_clave: f.elements.clave.value });
      alert(error ? error.message : "Acceso de consulta guardado.");
      if (!error) { f.reset(); accesos(); }
    };
    accesos();
    const host = $("#lista-pedidos");
    const { data, error } = await publico().from("pedidos").select("*").order("id", { ascending: false }).limit(200);
    if (error) return void (host.textContent = error.message);
    host.innerHTML = data.length ? `<div class="table-wrap"><table><thead><tr><th>N°</th><th>Solicitante</th><th>Productos</th><th>Nota</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
      ${data.map(p => `<tr><td>${p.id}</td><td>${esc(p.solicitante)}<br>${esc(p.area)} ${esc(p.contacto)}</td>
      <td>${p.items.map(i => `${Number(i.cantidad)} × ${esc(i.nombre)}`).join("<br>")}</td><td>${esc(p.nota)}</td>
      <td><select data-estado="${p.id}">${ESTADOS.map(s => `<option ${s === p.estado ? "selected" : ""}>${s}</option>`).join("")}</select></td>
      <td><button type="button" class="danger" data-borrar="${p.id}">Borrar</button></td></tr>`).join("")}</tbody></table></div>`
      : "Todavía no hay pedidos.";
    host.onchange = async e => {
      const { error } = await publico().from("pedidos").update({ estado: e.target.value }).eq("id", e.target.dataset.estado);
      if (error) alert(error.message); else revisar();
    };
    host.onclick = async e => {
      const id = e.target.dataset.borrar;
      if (!id || !confirm("¿Borrar este pedido?")) return;
      const { error } = await publico().from("pedidos").delete().eq("id", id);
      if (error) alert(error.message);
      else { pedidos(); revisar(); }
    };
  }

  async function accesos() {
    const host = $("#accesos");
    const { data, error } = await publico().rpc("listar_accesos_consulta");
    if (!host) return;
    if (error) return void (host.textContent = error.message);
    host.innerHTML = data.length ? `<div class="table-wrap"><table><thead><tr><th>Usuario</th><th>Acciones</th></tr></thead><tbody>
      ${data.map(u => `<tr><td>${esc(u)}</td><td>
        <button type="button" class="secondary" data-cambiar="${esc(u)}">Cambiar contraseña</button>
        <button type="button" class="danger" data-quitar="${esc(u)}">Borrar</button></td></tr>`).join("")}</tbody></table></div>`
      : "<p>Todavía no hay usuarios de consulta.</p>";
    host.onclick = async e => {
      const { cambiar, quitar } = e.target.dataset;
      if (cambiar) {
        const f = $("#form-acceso");
        f.elements.usuario.value = cambiar;
        f.elements.clave.focus();
      }
      if (quitar && confirm(`¿Borrar el usuario ${quitar}?`)) {
        const { error } = await publico().rpc("borrar_acceso_consulta", { p_usuario: quitar });
        if (error) alert(error.message);
        accesos();
      }
    };
  }

  // Al cerrar la ventana pública se descarta lo escrito
  dlg.addEventListener("close", () => { dlg.innerHTML = ""; });

  function manual() {
    $("#title").textContent = "Manual";
    $("#content").innerHTML = `<div class="manual">${Object.keys(AYUDA).map(t => `<section class="panel"><h3>${esc(t)}</h3>${lista(t)}</section>`).join("")}</div>`;
  }
  window.paginasExtra = { pedidos, manual };

  // ---------- Avisos ----------
  let ultimo = null;
  async function revisar() {
    if ($("#app").hidden) { ultimo = null; return; }
    const { data, error } = await publico().from("pedidos").select("id,solicitante").eq("estado", "PENDIENTE").order("id", { ascending: false });
    if (error) return;
    const boton = $('#nav [data-p="pedidos"]');
    if (boton) boton.textContent = data.length ? `Pedidos (${data.length})` : "Pedidos";
    const max = data[0]?.id || 0;
    if (data.length && (ultimo === null || max > ultimo)) {
      const texto = ultimo === null ? `Tienes ${data.length} pedido(s) pendiente(s).` : `Nuevo pedido de ${data[0].solicitante}`;
      let caja = $("#toasts");
      if (!caja) { caja = document.body.appendChild(document.createElement("div")); caja.id = "toasts"; }
      const t = caja.appendChild(Object.assign(document.createElement("div"), { className: "toast", textContent: texto }));
      setTimeout(() => t.remove(), 8000);
      if (window.Notification?.permission === "granted") {
        try { new Notification("Almacén Cidener", { body: texto, icon: "icono.png" }); } catch {}
      }
    }
    ultimo = Math.max(ultimo || 0, max);
  }
  setInterval(revisar, 20000);
  new MutationObserver(() => setTimeout(revisar, 500)).observe($("#app"), { attributes: true, attributeFilter: ["hidden"] });
  $("#app").addEventListener("click", e => {
    if (e.target.closest('[data-p="pedidos"]') && window.Notification?.permission === "default") Notification.requestPermission();
  });
})();

// En celular las tablas se muestran como tarjetas: cada celda necesita su título
new MutationObserver(() => {
  document.querySelectorAll("#content .table-wrap table").forEach(t => {
    const titulos = [...t.querySelectorAll("thead th")].map(th => th.textContent.trim());
    t.querySelectorAll("tbody tr").forEach(tr => [...tr.cells].forEach((td, i) => {
      if (titulos[i]) td.dataset.label = titulos[i];
    }));
  });
}).observe(document.querySelector("#content"), { childList: true, subtree: true });

