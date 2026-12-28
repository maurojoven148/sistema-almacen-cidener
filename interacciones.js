
(() => {
  "use strict";

  const ayudas = {
    "cerrar sesión": "Cierra tu sesión de usuario de forma segura.",
    "guardar": "Guarda la información introducida en el sistema.",
    "nuevo": "Permite crear un nuevo registro.",
    "eliminar": "Elimina el registro seleccionado. Comprueba antes de continuar.",
    "editar": "Permite modificar la información de este registro.",
    "buscar": "Busca información dentro de los registros.",
    "exportar": "Descarga la información en un archivo.",
    "imprimir": "Prepara el documento para imprimir.",
    "confirmar": "Confirma la operación solicitada.",
    "cancelar": "Cancela la operación actual.",
    "agregar": "Añade un nuevo elemento a la lista.",
    "documentos": "Accede a los documentos administrativos.",
    "movimientos": "Consulta los ingresos, salidas y transferencias.",
    "equipos": "Consulta y administra los equipos del almacén.",
    "insumos": "Consulta los materiales y sus existencias.",
    "reportes": "Consulta los informes del inventario.",
    "categorías": "Administra las categorías de los artículos.",
    "modelos": "Administra los modelos de equipos.",
    "ubicaciones": "Consulta y administra las ubicaciones."
  };

  function iniciar() {
    const tooltip = document.createElement("div");
    tooltip.id = "cidener-tooltip";
    tooltip.innerHTML = "<strong>CIDENER</strong><span></span>";
    document.body.appendChild(tooltip);

    const textoAyuda = tooltip.querySelector("span");
    let objetivo = null;
    let espera;

    function obtenerDescripcion(el) {
      const texto = (
        el.dataset.help ||
        el.getAttribute("aria-label") ||
        el.innerText ||
        el.value ||
        el.placeholder ||
        el.tagName
      ).trim();

      const clave = texto.toLowerCase();

      for (const palabra in ayudas) {
        if (clave.includes(palabra)) {
          return {
            titulo: texto.slice(0, 45),
            descripcion: ayudas[palabra]
          };
        }
      }

      if (el.matches("td")) {
        const celda = el.cellIndex;
        const fila = el.parentElement;
        const encabezado = fila.closest("table")
          ?.querySelectorAll("thead th")[celda];

        return {
          titulo: encabezado?.innerText || "Dato de la tabla",
          descripcion: "Información de este registro: " + texto.slice(0, 100)
        };
      }

      if (el.matches("th")) {
        return {
          titulo: texto,
          descripcion: "Columna que identifica o clasifica la información de la tabla."
        };
      }

      if (el.matches("input, select, textarea")) {
        return {
          titulo: el.placeholder || el.name || "Campo de formulario",
          descripcion: "Introduce o selecciona aquí la información correspondiente."
        };
      }

      if (el.matches("button")) {
        return {
          titulo: texto || "Acción",
          descripcion: "Pulsa para ejecutar esta acción dentro del sistema."
        };
      }

      if (el.matches("a")) {
        return {
          titulo: texto || "Enlace",
          descripcion: "Abre la sección o recurso correspondiente."
        };
      }

      return {
        titulo: texto.slice(0, 45) || "Información",
        descripcion: "Elemento del sistema de control de almacén."
      };
    }

    function mostrar(el, evento) {
      const info = obtenerDescripcion(el);

      textoAyuda.textContent = info.descripcion;
      tooltip.querySelector("strong").textContent = info.titulo;

      tooltip.classList.add("visible");

      const x = Math.min(
        evento.clientX + 15,
        window.innerWidth - 280
      );

      const y = Math.min(
        evento.clientY + 15,
        window.innerHeight - 100
      );

      tooltip.style.left = Math.max(8, x) + "px";
      tooltip.style.top = Math.max(8, y) + "px";
    }

    document.addEventListener("mouseover", evento => {
      const el = evento.target.closest(
        "button, a, input, select, textarea, th, td, .card, .stat-card, .metric-card"
      );

      if (!el || el === objetivo) return;

      objetivo = el;
      clearTimeout(espera);

      espera = setTimeout(() => {
        mostrar(el, evento);
      }, 350);
    });

    document.addEventListener("mousemove", evento => {
      if (!objetivo || !tooltip.classList.contains("visible")) return;

      const x = Math.min(evento.clientX + 15, window.innerWidth - 280);
      const y = Math.min(evento.clientY + 15, window.innerHeight - 100);

      tooltip.style.left = Math.max(8, x) + "px";
      tooltip.style.top = Math.max(8, y) + "px";
    });

    document.addEventListener("mouseout", evento => {
      const el = evento.target.closest(
        "button, a, input, select, textarea, th, td, .card, .stat-card, .metric-card"
      );

      if (!el) return;

      if (evento.relatedTarget && el.contains(evento.relatedTarget)) return;

      clearTimeout(espera);
      objetivo = null;
      tooltip.classList.remove("visible");
    });

    document.addEventListener("focusin", evento => {
      const el = evento.target.closest(
        "button, input, select, textarea"
      );

      if (el) {
        const info = obtenerDescripcion(el);
        tooltip.querySelector("strong").textContent = info.titulo;
        textoAyuda.textContent = info.descripcion;
        tooltip.style.left = "15px";
        tooltip.style.top = "15px";
        tooltip.classList.add("visible");
      }
    });

    document.addEventListener("focusout", () => {
      tooltip.classList.remove("visible");
    });

    console.log("CIDENER: ayudas interactivas activadas.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
