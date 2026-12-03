function normalizarTexto(texto = "") {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const ADMIN_KEY = "15anos";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, x-admin-key",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // Listar mesas disponibles: GET /api/mesas
    if (url.pathname === "/api/mesas" && request.method === "GET") {
      try {
        const mesas = (
          await env.DB.prepare("SELECT id, numero, zona, capacidad FROM mesas ORDER BY id ASC").all()
        ).results;
        return Response.json({ ok: true, mesas }, { headers: corsHeaders });
      } catch (err) {
        return Response.json(
          { ok: false, mensaje: "No se pudieron cargar las mesas." },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    // Crear nueva mesa (exclusivo administrador): POST /api/mesas
    if (url.pathname === "/api/mesas" && request.method === "POST") {
      try {
        const adminKey = request.headers.get("x-admin-key");
        if (adminKey !== ADMIN_KEY) {
          return Response.json(
            { ok: false, mensaje: "No autorizado para crear mesas." },
            { status: 401, headers: corsHeaders }
          );
        }

        const body = await request.json();
        const numero = (body.numero || "").trim();
        const zona = (body.zona || "").trim();
        const capacidad = Number(body.capacidad) || 10;

        if (!numero || !zona) {
          return Response.json(
            { ok: false, mensaje: "Completa el número/nombre de la mesa y la zona." },
            { status: 400, headers: corsHeaders }
          );
        }

        const resultado = await env.DB.prepare(
          "INSERT INTO mesas (numero, zona, capacidad) VALUES (?, ?, ?)"
        )
          .bind(numero, zona, capacidad)
          .run();

        const nuevaId = resultado?.meta?.last_row_id ?? null;

        return Response.json(
          {
            ok: true,
            mensaje: `Mesa "${numero}" creada correctamente.`,
            mesa: { id: nuevaId, numero, zona, capacidad },
          },
          { status: 201, headers: corsHeaders }
        );
      } catch (err) {
        return Response.json(
          { ok: false, mensaje: "Error guardando la mesa." },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    // Listar todos los invitados (solo administrador): GET /api/invitados
    if (url.pathname === "/api/invitados" && request.method === "GET") {
      const adminKey = request.headers.get("x-admin-key");
      if (adminKey !== ADMIN_KEY) {
        return Response.json(
          { ok: false, mensaje: "No autorizado." },
          { status: 401, headers: corsHeaders }
        );
      }

      try {
        const invitados = (
          await env.DB.prepare(`
            SELECT i.id, i.nombre_completo, i.documento, m.numero AS mesa_numero, m.zona AS mesa_zona
            FROM invitados i
            JOIN mesas m ON i.mesa_id = m.id
            ORDER BY m.id ASC, i.nombre_completo ASC
          `).all()
        ).results;

        return Response.json({ ok: true, invitados }, { headers: corsHeaders });
      } catch (err) {
        return Response.json(
          { ok: false, mensaje: "Error cargando la lista de invitados." },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    // Buscar invitado por nombre o cédula: GET /api/buscar?q=texto
    if (url.pathname === "/api/buscar" && request.method === "GET") {
      const q = (url.searchParams.get("q") || "").trim();

      if (q.length < 2) {
        return Response.json(
          { ok: false, mensaje: "Escribe al menos 2 caracteres." },
          { status: 400, headers: corsHeaders }
        );
      }

      try {
        const esNumero = /^\d+$/.test(q);
        let candidatos = [];

        if (esNumero) {
          const stmt = env.DB.prepare(`
            SELECT i.id, i.nombre_completo, m.id AS mesa_id, m.numero AS mesa_numero, m.zona AS mesa_zona
            FROM invitados i
            JOIN mesas m ON i.mesa_id = m.id
            WHERE i.documento = ?
          `).bind(q);
          candidatos = (await stmt.all()).results;
        } else {
          const todos = (
            await env.DB.prepare(`
              SELECT i.id, i.nombre_completo, m.id AS mesa_id, m.numero AS mesa_numero, m.zona AS mesa_zona
              FROM invitados i
              JOIN mesas m ON i.mesa_id = m.id
            `).all()
          ).results;

          const qNorm = normalizarTexto(q);
          candidatos = todos
            .filter((inv) => normalizarTexto(inv.nombre_completo).includes(qNorm))
            .slice(0, 10);
        }

        const resultados = await Promise.all(
          candidatos.map(async (inv) => {
            const compStmt = env.DB.prepare(`
              SELECT nombre_completo
              FROM invitados
              WHERE mesa_id = ? AND id != ?
              ORDER BY nombre_completo ASC
            `).bind(inv.mesa_id, inv.id);

            const acompanantes = (await compStmt.all()).results.map((r) => r.nombre_completo);

            return {
              id: inv.id,
              nombre: inv.nombre_completo,
              mesa: inv.mesa_numero,
              zona: inv.mesa_zona,
              acompanantes,
            };
          })
        );

        return Response.json({ ok: true, resultados }, { headers: corsHeaders });
      } catch (err) {
        return Response.json(
          { ok: false, mensaje: "Error consultando la base de datos." },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    // Agregar nuevo invitado (exclusivo administrador): POST /api/invitados
    if (url.pathname === "/api/invitados" && request.method === "POST") {
      try {
        const adminKey = request.headers.get("x-admin-key");
        if (adminKey !== ADMIN_KEY) {
          return Response.json(
            { ok: false, mensaje: "No autorizado para agregar invitados." },
            { status: 401, headers: corsHeaders }
          );
        }

        const body = await request.json();
        const nombre = (body.nombre_completo || "").trim();
        const documento = (body.documento || "").trim();
        const mesaId = Number(body.mesa_id);

        if (!nombre || !documento || !mesaId) {
          return Response.json(
            { ok: false, mensaje: "Completa nombre, cédula y mesa." },
            { status: 400, headers: corsHeaders }
          );
        }

        const mesaExiste = await env.DB.prepare("SELECT id FROM mesas WHERE id = ?")
          .bind(mesaId)
          .first();

        if (!mesaExiste) {
          return Response.json(
            { ok: false, mensaje: "La mesa seleccionada no existe." },
            { status: 404, headers: corsHeaders }
          );
        }

        await env.DB.prepare(
          "INSERT INTO invitados (nombre_completo, documento, mesa_id) VALUES (?, ?, ?)"
        )
          .bind(nombre, documento, mesaId)
          .run();

        return Response.json(
          { ok: true, mensaje: "Invitado agregado y asignado a su mesa." },
          { status: 201, headers: corsHeaders }
        );
      } catch (err) {
        return Response.json(
          { ok: false, mensaje: "Error guardando el invitado." },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    // Eliminar invitado (exclusivo administrador): DELETE /api/invitados/:id
    if (url.pathname.startsWith("/api/invitados/") && request.method === "DELETE") {
      try {
        const adminKey = request.headers.get("x-admin-key");
        if (adminKey !== ADMIN_KEY) {
          return Response.json(
            { ok: false, mensaje: "No autorizado para eliminar invitados." },
            { status: 401, headers: corsHeaders }
          );
        }

        const id = Number(url.pathname.split("/").pop());
        if (!id) {
          return Response.json(
            { ok: false, mensaje: "ID de invitado inválido." },
            { status: 400, headers: corsHeaders }
          );
        }

        await env.DB.prepare("DELETE FROM invitados WHERE id = ?").bind(id).run();

        return Response.json(
          { ok: true, mensaje: "Invitado eliminado." },
          { status: 200, headers: corsHeaders }
        );
      } catch (err) {
        return Response.json(
          { ok: false, mensaje: "Error eliminando el invitado." },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};