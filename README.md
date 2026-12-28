# CIDENER TECHNOLOGY — Sistema de Control de Almacén

## Configurar
1. Edita `config.js` y pega tu Project URL y Publishable key de Supabase.
2. No pegues nunca una `service_role` ni Secret key en el navegador o GitHub.
3. En Supabase → Authentication → Users → Add user, crea el único usuario autorizado.
4. Desactiva el registro público de usuarios.

## Publicar en GitHub Pages
1. Sube estos cuatro archivos a la raíz del repositorio `sistema-almacen-cidener`.
2. GitHub → Settings → Pages.
3. En Build and deployment elige Deploy from a branch, `main` y `/ (root)`, y guarda.
4. Espera la URL que mostrará GitHub Pages.

## Alcance de esta primera versión
Incluye inicio de sesión, panel, consulta y registro en las seis tablas. Todavía no incluye edición/borrado, etiquetas, exportación Excel/PDF ni actualización automática del stock al registrar movimientos. Antes de usarla en producción habrá que añadir esas funciones, validar reglas RLS y probar los flujos.
