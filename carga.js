(() => {
  "use strict";
  // Animación de carga para todo lo que consulta a Supabase
  let pendientes = 0, ultimaAccion = Date.now(), espera = null, capa = null;
  const original = window.fetch.bind(window);

  function mostrar() {
    if (!capa) {
      capa = document.createElement("div");
      capa.className = "cargador";
      capa.popover = "manual";
      capa.setAttribute("role", "status");
      capa.setAttribute("aria-label", "Cargando");
      capa.innerHTML = '<div class="cargador-caja"><img src="icono.png" alt=""><span class="puntos"><i></i><i></i><i></i></span></div>';
      document.body.appendChild(capa);
    }
    // popover: queda por encima de las ventanas emergentes
    try { capa.showPopover(); } catch {}
  }

  function terminar() {
    if (--pendientes > 0) return;
    clearTimeout(espera);
    espera = null;
    try { capa?.hidePopover(); } catch {}
  }

  ["click", "submit", "keydown", "change"].forEach(t => addEventListener(t, () => { ultimaAccion = Date.now(); }, true));

  window.fetch = (...args) => {
    // Las revisiones automáticas en segundo plano no muestran la animación
    if (Date.now() - ultimaAccion > 2500) return original(...args);
    pendientes++;
    if (!espera) espera = setTimeout(mostrar, 250);
    return original(...args).finally(terminar);
  };

  // Los textos "Cargando..." y "Conectando..." se ven como puntos animados
  const marcar = () => {
    document.querySelectorAll("#content p, #content div, dialog div, #msg").forEach(el => {
      const esTexto = el.children.length === 0 && /^(Cargando|Conectando)/.test(el.textContent.trim());
      el.classList.toggle("cargando-texto", esTexto);
    });
  };
  addEventListener("DOMContentLoaded", () => {
    new MutationObserver(marcar).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();
