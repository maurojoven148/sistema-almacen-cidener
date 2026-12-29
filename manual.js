(() => {
  "use strict";
  // [icono, color, título, para qué sirve, [[campo, qué poner, ejemplo]], [consejos]]
  const M = [
    ["🧭","#0066e3","Antes de empezar","Decide dónde registrar cada cosa.",[
      ["Equipos / unidades","Piezas con número de serie que se controlan una por una","Placa madre, procesador, RAM, SSD, tarjeta gráfica, fuente, monitor, cámara IP, hub domótico"],
      ["Insumos","Material sin serie que se cuenta por cantidad","Pasta térmica, tornillos, precintos, cinta aislante, cables, borneras, estaño"]],
      ["Orden de carga: Categorías, Ubicaciones, Modelos, Equipos e Insumos.","Con poca cantidad, registra cada pieza apenas llegue."]],
    ["📁","#f59e0b","Categorías","Agrupan los equipos. También ordenan la consulta de stock.",[
      ["Nombre","Familia del producto, sin repetir","Componentes de PC, Periféricos, Domótica, Redes"],
      ["Prefijo","Abreviatura para tus códigos","PC, PER, DOM, RED"],
      ["Descripción","Qué entra en el grupo","Sensores, relés e interruptores inteligentes"]],["Usa pocas categorías y claras."]],
    ["📍","#ef4444","Ubicaciones","Dicen dónde está físicamente cada cosa.",[
      ["Nombre","Estante y nivel, caja o área","Estante A - Nivel 2, Gaveta D1, Mesa de ensamblaje"],
      ["Descripción","Qué se guarda allí","Discos y memorias en bolsas antiestáticas"]],["Pega en cada estante una etiqueta con el mismo nombre."]],
    ["🧩","#8b5cf6","Modelos","La ficha de un producto. Se crea una vez y sirve para todas sus unidades.",[
      ["Código interno","Obligatorio y sin repetir","PC-SSD-001, DOM-SEN-001"],
      ["Código SIMEC","El código SIMEC del producto, si tiene","(el asignado)"],
      ["Nombre","Tipo, modelo y capacidad","SSD NVMe 1 TB, Sensor de movimiento Zigbee"],
      ["Marca","Fabricante","Kingston, ASUS, Logitech, Sonoff"],
      ["Categoría","Elige de la lista","Componentes de PC"],
      ["Descripción","Datos de compatibilidad","M.2 2280, PCIe 4.0; DDR5; socket AM5; 2.4 GHz"]],["Si cambia la capacidad o la versión, crea otro modelo."]],
    ["🛠️","#10b981","Equipos / unidades","Cada pieza física. Si hay 3 SSD iguales, son 3 registros.",[
      ["Número de serie","El de la etiqueta, obligatorio y sin repetir","SN de la caja o de la placa"],
      ["Modelo","Elige de la lista","SSD NVMe 1 TB"],
      ["Estado","Situación actual","DISPONIBLE, PRESTADO, EN MANTENIMIENTO (garantía o prueba), DE BAJA"],
      ["Ubicación","Dónde quedó","Gaveta D1"],
      ["Observaciones","Detalles útiles","Caja abierta, garantía hasta junio, probado"]],["Solo lo DISPONIBLE cuenta en el stock visible."]],
    ["📦","#f97316","Insumos","Material de ensamblaje e instalación.",[
      ["Código","Sin repetir","INS-PT-01"],["Nombre","Qué es y su medida","Tornillo M3 x 6 mm"],
      ["Unidad de medida","Cómo lo cuentas","unidad, metro, tubo, bolsa"],
      ["Stock inicial y actual","La cantidad contada, igual en ambos al crear","50"],
      ["Stock mínimo","Cuándo reponer","10"],["Ubicación","Elige de la lista","Gaveta T2"]],["Después cambia las cantidades solo con documentos."]],
    ["📄","#0ea5e9","Documentos e historial","Registran lo que entra, sale o vuelve.",[
      ["Solicitud","Alguien pide material; no mueve stock","Técnico pide piezas para una instalación"],
      ["Ingreso","Compra o reposición","Llegan 4 memorias RAM: primero crea cada una en Equipos"],
      ["Salida","Entrega para ensamblaje, instalación o préstamo","Motivo: Ensamblaje PC cliente Pérez"],
      ["Devolución","Vuelve algo que salió","Sensor de demostración"]],["Elige siempre del inventario.","Guarda, revisa y presiona Confirmar movimiento. Confirmado ya no se edita."]],
    ["💻","#ec4899","Ensamblaje y domótica","Cómo trabajar los casos diarios.",[
      ["Armar una PC","Una Salida con todas las piezas e insumos","Placa, CPU, RAM, SSD, fuente y tornillos"],
      ["Instalar domótica","Salida con proyecto y responsable","3 relés, 2 sensores, 1 hub, cable"]],["Los equipos que salen quedan como PRESTADO. Si no van a volver, cambia su estado a DE BAJA. Los insumos se descuentan solos."]],
    ["🔄","#14b8a6","Movimientos","Historial de lo confirmado.",[["Consulta","Se llena solo","Salida de 8 tornillos"]],["Editarlo o borrarlo a mano no cambia el stock."]],
    ["🛒","#6366f1","Pedidos y consulta de stock","Ver disponibilidad y pedir sin entrar al sistema.",[
      ["Usuario de consulta","Créalo en Pedidos","ventas, con contraseña de 8 o más"],
      ["Pedido","Productos, cantidad, nombre y área","2 cables HDMI para Ventas"],
      ["Estado","Avance de la preparación","PENDIENTE, PREPARANDO, LISTO, ENTREGADO, RECHAZADO"]],["El pedido no descuenta stock: al entregar registra una Salida."]]
  ];
  const e = v => String(v).replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`);
  const pasos = ["📥 Ingreso","🗄️ Ubicar","🛒 Pedido","🔧 Preparar","📤 Salida","✅ Confirmar"];

  window.paginasExtra.manual = () => {
    document.querySelector("#title").textContent = "Manual";
    const c = document.querySelector("#content");
    c.innerHTML = `<div class="manual">
      <div class="m-portada"><h3>¿Cómo funciona el almacén?</h3>
        <ol class="m-flujo">${pasos.map((p, i) => `<li style="animation-delay:${i * .12}s">${p}</li>`).join("")}</ol></div>
      <input id="m-buscar" type="search" placeholder="Buscar en el manual: serie, salida, pasta...">
      ${M.map(([ico, color, titulo, intro, campos, tips]) => `<details name="manual" style="--c:${color}">
        <summary><span class="m-ico">${ico}</span><span>${e(titulo)}<small>${e(intro)}</small></span></summary>
        <div class="m-cuerpo">${campos.map(([k, q, ej]) => `<div class="m-campo"><strong>${e(k)}</strong><p>${e(q)}</p><p class="m-ej">Ejemplo: ${e(ej)}</p></div>`).join("")}
          ${tips.map(t => `<p class="m-tip">💡 ${e(t)}</p>`).join("")}</div></details>`).join("")}
    </div>`;
    document.querySelector("#m-buscar").oninput = ev => {
      const q = ev.target.value.trim().toLowerCase();
      c.querySelectorAll(".manual details").forEach(d => {
        d.hidden = !d.textContent.toLowerCase().includes(q);
        d.open = q.length > 2 && !d.hidden;
      });
    };
  };
})();
