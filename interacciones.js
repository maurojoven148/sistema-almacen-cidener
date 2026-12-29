
(() => {
  "use strict";

  // Crear la ventana emergente automáticamente
  let tooltip = document.getElementById("cidener-tooltip");

  if (!tooltip) {
    tooltip = document.createElement("div");
    tooltip.id = "cidener-tooltip";
    document.body.appendChild(tooltip);
  }

  let hideTimer = null;
  let fadeTimer = null;

  // Mensajes de ayuda automáticos
  const ayudas = [
    { palabras: ["guardar"], mensaje: "Guarda los cambios realizados." },
    { palabras: ["nuevo", "crear"], mensaje: "Permite registrar un nuevo elemento." },
    { palabras: ["eliminar", "borrar"], mensaje: "Elimina el registro seleccionado." },
    { palabras: ["editar"], mensaje: "Permite modificar la información." },
    { palabras: ["buscar"], mensaje: "Busca registros en el sistema." },
    { palabras: ["exportar", "excel"], mensaje: "Descarga la información en Excel." },
    { palabras: ["imprimir"], mensaje: "Prepara el documento para imprimir." },
    { palabras: ["confirmar"], mensaje: "Confirma la operación seleccionada." },
    { palabras: ["cancelar"], mensaje: "Cancela la operación actual." },
    { palabras: ["agregar"], mensaje: "Agrega un nuevo elemento." },
    { palabras: ["documentos"], mensaje: "Administra solicitudes, ingresos, salidas y devoluciones." },
    { palabras: ["movimientos"], mensaje: "Consulta los movimientos del inventario." },
    { palabras: ["equipos", "unidades"], mensaje: "Administra los equipos registrados." },
    { palabras: ["insumos"], mensaje: "Administra los insumos y sus existencias." },
    { palabras: ["reportes"], mensaje: "Consulta y descarga reportes del almacén." },
    { palabras: ["categorías", "categorias"], mensaje: "Administra las categorías de equipos." },
    { palabras: ["modelos"], mensaje: "Administra los modelos registrados." },
    { palabras: ["ubicaciones"], mensaje: "Administra las ubicaciones del almacén." }
  ];

  function obtenerMensaje(elemento) {
    const ayudaPersonalizada =
      elemento.dataset.help ||
      elemento.dataset.tooltip ||
      elemento.getAttribute("aria-label");

    if (ayudaPersonalizada) return ayudaPersonalizada;

    const texto = (
      elemento.innerText ||
      elemento.value ||
      elemento.getAttribute("title") ||
      ""
    ).toLowerCase().trim();

    if (!texto) return null;

    const ayuda = ayudas.find(item =>
      item.palabras.some(palabra => texto.includes(palabra))
    );

    return ayuda ? ayuda.mensaje : null;
  }

  function ocultarTooltip() {
    clearTimeout(hideTimer);
    clearTimeout(fadeTimer);

    tooltip.style.opacity = "0";

    fadeTimer = setTimeout(() => {
      tooltip.style.display = "none";
    }, 200);
  }

  function mostrarTooltip(elemento, mensaje) {
    clearTimeout(hideTimer);
    clearTimeout(fadeTimer);

    tooltip.textContent = mensaje;
    tooltip.style.display = "block";
    tooltip.style.opacity = "1";

    const rect = elemento.getBoundingClientRect();

    const ancho = tooltip.offsetWidth;
    const alto = tooltip.offsetHeight;

    let izquierda = rect.left;
    let arriba = rect.bottom + 8;

    if (izquierda + ancho > window.innerWidth - 10) {
      izquierda = window.innerWidth - ancho - 10;
    }

    if (arriba + alto > window.innerHeight - 10) {
      arriba = rect.top - alto - 8;
    }

    tooltip.style.left = Math.max(10, izquierda) + "px";
    tooltip.style.top = Math.max(10, arriba) + "px";

    // Desaparece automáticamente a los 3 segundos
    hideTimer = setTimeout(() => {
      ocultarTooltip();
    }, 3000);
  }

  // Detectar el cursor sobre botones, campos, tablas y tarjetas
  document.addEventListener("mouseover", event => {
    const elemento = event.target.closest(
      "button, a, input, select, textarea, td, th, .card, [title], [data-help], [data-tooltip]"
    );

    if (!elemento) return;

    const mensaje = obtenerMensaje(elemento);

    if (mensaje) {
      mostrarTooltip(elemento, mensaje);
    }
  });

  // Ocultar al salir del elemento
  document.addEventListener("mouseout", event => {
    const elemento = event.target.closest(
      "button, a, input, select, textarea, td, th, .card, [title], [data-help], [data-tooltip]"
    );

    if (elemento && !elemento.contains(event.relatedTarget)) {
      ocultarTooltip();
    }
  });

  // Ocultar al desplazarse
  window.addEventListener("scroll", ocultarTooltip, true);

  // Ocultar al cambiar tamaño de pantalla
  window.addEventListener("resize", ocultarTooltip);

})();
