
(()=>{
  const cfg = window.CIDENER_CONFIG;
  const $ = s => document.querySelector(s);
  let sb;

  const defs = {
    categorias: {
      label: "Categorías",
      fields: [
        ["nombre","Nombre","text"],
        ["prefijo","Prefijo","text"],
        ["descripcion","Descripción","text"]
      ]
    },
    modelos: {
      label: "Modelos",
      fields: [
        ["codigo_interno","Código interno","text"],
        ["codigo_simec","Código SIMEC","text"],
        ["nombre","Nombre","text"],
        ["marca","Marca","text"],
        ["categoria_id","ID categoría","number"],
        ["descripcion","Descripción","text"]
      ]
    },
    ubicaciones: {
      label: "Ubicaciones",
      fields: [
        ["nombre","Nombre","text"],
        ["descripcion","Descripción","text"]
      ]
    },
    unidades: {
      label: "Equipos / unidades",
      fields: [
        ["numero_serie","Número de serie","text"],
        ["modelo_id","ID modelo","number"],
        ["codigo_simec","Código SIMEC","text"],
        ["estado","Estado","text"],
        ["ubicacion_id","ID ubicación","number"],
        ["observaciones","Observaciones","text"]
      ]
    },
    insumos: {
      label: "Insumos",
      fields: [
        ["codigo","Código","text"],
        ["nombre","Nombre","text"],
        ["unidad_medida","Unidad de medida","text"],
        ["stock_inicial","Stock inicial","number"],
        ["stock_actual","Stock actual","number"],
        ["stock_minimo","Stock mínimo","number"],
        ["ubicacion_id","ID ubicación","number"]
      ]
    },
    movimientos: {
      label: "Movimientos",
      fields: [
        ["tipo","Tipo de movimiento","text"],
        ["tipo_elemento","Equipo o insumo","text"],
        ["unidad_id","ID unidad (equipo)","number"],
        ["insumo_id","ID insumo","number"],
        ["cantidad","Cantidad","number"],
        ["responsable","Responsable","text"],
        ["observaciones","Observaciones","text"]
      ]
    }
  };

  function esc(x) {
    return String(x ?? "").replace(/[&<>"']/g, c => ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    }[c]));
  }

  function notice(message) {
    alert(message);
  }

  async function start() {
    try {
      if (!window.supabase) {
        $("#msg").textContent = "No se pudo cargar Supabase.";
        return;
      }

      if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
        $("#msg").textContent = "Revisa la configuración de config.js.";
        return;
      }

      const url = cfg.SUPABASE_URL.trim().replace(/\/+$/, "");

      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
        $("#msg").textContent = "La URL de Supabase no es válida. Revisa config.js.";
        return;
      }

      if (
        cfg.SUPABASE_ANON_KEY.includes("PEGA_AQUI") ||
        cfg.SUPABASE_ANON_KEY.trim() === ""
      ) {
        $("#msg").textContent = "Configura la Publishable Key en config.js.";
        return;
      }

      sb = window.supabase.createClient(
        url,
        cfg.SUPABASE_ANON_KEY.trim()
      );

      const { data, error } = await sb.auth.getSession();

      if (error) throw error;

      if (data.session) {
        show();
      }

    } catch (error) {
      console.error(error);
      $("#msg").textContent = "Error de conexión: " + error.message;
    }
  }

  function show() {
    $("#login").hidden = true;
    $("#app").hidden = false;

    $("#nav").innerHTML =
      '<button data-p="dashboard">Panel principal</button>' +
      Object.entries(defs).map(([key, value]) =>
        `<button data-p="${key}">${value.label}</button>`
      ).join("");

    $("#nav").onclick = e => {
      const p = e.target.dataset.p;
      if (p) render(p);
    };

    render("dashboard");
  }

  async function render(p) {
    $("#title").textContent =
      p === "dashboard" ? "Panel principal" : defs[p].label;

    if (p === "dashboard") {
      $("#content").innerHTML = "Cargando indicadores...";

      const tables = ["unidades","insumos","modelos","movimientos"];

      const results = await Promise.all(
        tables.map(async table => {
          const { count, error } = await sb
            .from(table)
            .select("*", { count:"exact", head:true });

          if (error) {
            console.error(error);
            return "—";
          }

          return count ?? 0;
        })
      );

      $("#content").innerHTML =
        '<div class="cards">' +
        ["Equipos","Insumos","Modelos","Movimientos"].map((name,i) =>
          `<div class="card">${name}<strong>${results[i]}</strong></div>`
        ).join("") +
        '</div>' +
        '<section class="panel">' +
        'Bienvenido al Sistema de Control de Almacén Cidener Technology.' +
        '</section>';

      return;
    }

    const d = defs[p];

    $("#content").innerHTML = `
      <section class="panel">
        <h3>Nuevo registro</h3>
        <form class="record" id="rec">
          ${d.fields.map(f => `
            <label>
              ${f[1]}
              <input
                name="${f[0]}"
                type="${f[2]}"
                ${f[2] === "number" ? 'step="any"' : ""}
              >
            </label>
          `).join("")}
          <button type="submit">Guardar</button>
        </form>
      </section>

      <section class="panel">
        <h3>Registros</h3>
        <div id="rows">Cargando...</div>
      </section>
    `;

    $("#rec").onsubmit = async e => {
      e.preventDefault();

      const obj = {};

      new FormData(e.target).forEach((value,key) => {
        if (value !== "") {
          const field = d.fields.find(f => f[0] === key);
          obj[key] = field[2] === "number"
            ? Number(value)
            : value;
        }
      });

      if (p === "movimientos") {
        const { data, error } = await sb.auth.getUser();

        if (error || !data.user) {
          notice("No se pudo identificar al usuario.");
          return;
        }

        obj.usuario_id = data.user.id;
      }

      const { error } = await sb.from(p).insert(obj);

      if (error) {
        notice("Error: " + error.message);
      } else {
        notice("Registro guardado correctamente.");
        e.target.reset();
        load(p);
      }
    };

    load(p);
  }

  async function load(p) {
    const { data, error } = await sb
      .from(p)
      .select("*")
      .order("id", { ascending:false })
      .limit(200);

    if (error) {
      $("#rows").textContent = error.message;
      return;
    }

    if (!data || data.length === 0) {
      $("#rows").textContent = "Todavía no hay registros.";
      return;
    }

    const cols = Object.keys(data[0]);

    $("#rows").innerHTML =
      '<div style="overflow:auto">' +
      '<table><thead><tr>' +
      cols.map(c => `<th>${esc(c)}</th>`).join("") +
      '</tr></thead><tbody>' +
      data.map(r =>
        '<tr>' +
        cols.map(c => `<td>${esc(r[c])}</td>`).join("") +
        '</tr>'
      ).join("") +
      '</tbody></table></div>';
  }

  $("#login-form").onsubmit = async e => {
    e.preventDefault();

    if (!sb) {
      $("#msg").textContent = "No hay conexión con Supabase. Revisa config.js.";
      return;
    }

    $("#msg").textContent = "Conectando...";

    const { data, error } = await sb.auth.signInWithPassword({
      email: $("#email").value.trim(),
      password: $("#password").value
    });

    if (error) {
      $("#msg").textContent = error.message;
    } else {
      show();
    }
  };

  $("#logout").onclick = async () => {
    if (sb) await sb.auth.signOut();
    location.reload();
  };

  start();
})();
