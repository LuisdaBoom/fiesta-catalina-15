const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const clearBtn = document.getElementById("clearBtn");
const statusMessage = document.getElementById("statusMessage");
const resultsContainer = document.getElementById("resultsContainer");

const adminControls = document.getElementById("adminControls");
const toggleAdminLink = document.getElementById("toggleAdminLink");
const logoutAdminBtn = document.getElementById("logoutAdminBtn");

const adminGuestsModalEl = document.getElementById("adminGuestsModal");

const addMesaForm = document.getElementById("addMesaForm");
const mesaNumeroInput = document.getElementById("mesaNumero");
const mesaZonaInput = document.getElementById("mesaZona");
const mesaCapacidadInput = document.getElementById("mesaCapacidad");
const saveMesaBtn = document.getElementById("saveMesaBtn");
const addMesaFeedback = document.getElementById("addMesaFeedback");

const addGuestForm = document.getElementById("addGuestForm");
const guestNameInput = document.getElementById("guestName");
const guestDocInput = document.getElementById("guestDoc");
const guestMesaSelect = document.getElementById("guestMesa");
const saveGuestBtn = document.getElementById("saveGuestBtn");
const addGuestFeedback = document.getElementById("addGuestFeedback");
const guestsAdminList = document.getElementById("guestsAdminList");
const totalGuestsBadge = document.getElementById("totalGuestsBadge");

const ADMIN_KEY = "15anos";
const STORAGE_KEY = "fiesta15_admin_auth";

let debounceTimer;

function esModoAdmin() {
  const params = new URLSearchParams(window.location.search);
  return params.get("admin") === "1" || sessionStorage.getItem(STORAGE_KEY) === "true";
}

function inicializarModoAdmin() {
  if (!adminControls) return;

  if (esModoAdmin()) {
    adminControls.classList.remove("d-none");
  } else {
    adminControls.classList.add("d-none");
  }
}

function solicitarAccesoAdmin() {
  if (esModoAdmin()) {
    inicializarModoAdmin();
    return;
  }

  const clave = prompt("Ingresa la clave de administrador:");
  if (clave === ADMIN_KEY) {
    sessionStorage.setItem(STORAGE_KEY, "true");
    inicializarModoAdmin();
  } else if (clave !== null) {
    alert("Clave incorrecta.");
  }
}

function cerrarSesionAdmin() {
  sessionStorage.removeItem(STORAGE_KEY);
  const url = new URL(window.location.href);
  url.searchParams.delete("admin");
  window.history.replaceState({}, "", url.toString());
  inicializarModoAdmin();

  const modalInstance = bootstrap.Modal.getInstance(adminGuestsModalEl);
  if (modalInstance) modalInstance.hide();
}

// Atajo oculto en escritorio: Ctrl + Shift + A
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
    solicitarAccesoAdmin();
  }
});

if (toggleAdminLink) {
  toggleAdminLink.addEventListener("click", solicitarAccesoAdmin);
}

if (logoutAdminBtn) {
  logoutAdminBtn.addEventListener("click", cerrarSesionAdmin);
}

function mostrarEstado(texto, tipo = "info") {
  statusMessage.className = "alert custom-alert text-center animate-fade-up";
  if (tipo === "error") {
    statusMessage.classList.add("border-danger");
  }
  statusMessage.innerHTML = texto;
  statusMessage.classList.remove("d-none");
}

function ocultarEstado() {
  statusMessage.classList.add("d-none");
}

function renderizarResultados(resultados) {
  resultsContainer.innerHTML = "";

  if (!resultados.length) {
    mostrarEstado(
      `<i class="bi bi-exclamation-circle me-1 text-gold"></i> No encontramos invitados con ese dato. Verifica tu nombre o consulta en recepción.`
    );
    return;
  }

  ocultarEstado();

  resultados.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "guest-card p-4";
    card.style.animationDelay = `${index * 60}ms`;

    const acompanantesHTML = item.acompanantes.length
      ? `
        <div class="mt-3 pt-3 border-top border-gold">
          <div class="small text-light-muted mb-2">
            <i class="bi bi-people-fill me-1 text-gold"></i> Compartes mesa con:
          </div>
          <div class="d-flex flex-wrap gap-2">
            ${item.acompanantes
              .map(
                (nombre) =>
                  `<span class="companion-pill"><i class="bi bi-person-heart me-1"></i>${nombre}</span>`
              )
              .join("")}
          </div>
        </div>
      `
      : `
        <div class="mt-3 pt-3 border-top border-gold small text-light-muted">
          <i class="bi bi-person-check me-1 text-gold"></i> Mesa asignada individualmente.
        </div>
      `;

    card.innerHTML = `
      <div class="d-flex align-items-center justify-content-between gap-2 mb-3">
        <div>
          <span class="small text-uppercase text-light-muted d-block">Invitado confirmado</span>
          <h2 class="h5 fw-bold mb-0 text-white">
            <i class="bi bi-stars me-1 text-gold"></i> ${item.nombre}
          </h2>
        </div>
        <span class="badge rounded-pill badge-gold px-3 py-2">VIP</span>
      </div>

      <div class="table-spotlight p-3 text-center">
        <div class="small text-uppercase text-light-muted fw-semibold">Tu ubicación</div>
        <div class="table-number my-1">${item.mesa}</div>
        <div class="fw-medium text-white">
          <i class="bi bi-geo-alt-fill me-1 text-gold"></i>${item.zona}
        </div>
      </div>

      ${acompanantesHTML}
    `;

    resultsContainer.appendChild(card);
  });
}

async function buscarInvitado() {
  const query = searchInput.value.trim();

  if (query.length < 2) {
    resultsContainer.innerHTML = "";
    mostrarEstado(
      `<i class="bi bi-info-circle me-1 text-gold"></i> Escribe al menos 2 letras de tu nombre o tu número de cédula.`
    );
    return;
  }

  mostrarEstado(
    `<span class="spinner-border spinner-border-sm me-2 text-gold" role="status"></span> Buscando tu mesa...`
  );

  try {
    const response = await fetch(`/api/buscar?q=${encodeURIComponent(query)}`);
    const data = await response.json();

    if (!data.ok) {
      resultsContainer.innerHTML = "";
      mostrarEstado(data.mensaje || "No se pudo realizar la búsqueda.", "error");
      return;
    }

    renderizarResultados(data.resultados);
  } catch (error) {
    resultsContainer.innerHTML = "";
    mostrarEstado("Error de conexión. Intenta nuevamente.", "error");
  }
}

async function cargarMesasEnModal(mesaSeleccionadaId = null) {
  guestMesaSelect.innerHTML = `<option value="">Cargando mesas...</option>`;

  try {
    const res = await fetch("/api/mesas");
    const data = await res.json();

    if (!data.ok || !Array.isArray(data.mesas)) {
      guestMesaSelect.innerHTML = `<option value="">No se pudieron cargar las mesas</option>`;
      return;
    }

    guestMesaSelect.innerHTML =
      `<option value="">Selecciona una mesa...</option>` +
      data.mesas
        .map((m) => {
          const selected = mesaSeleccionadaId && Number(mesaSeleccionadaId) === Number(m.id) ? " selected" : "";
          return `<option value="${m.id}"${selected}>${m.numero} — ${m.zona}</option>`;
        })
        .join("");
  } catch (err) {
    guestMesaSelect.innerHTML = `<option value="">Error al cargar mesas</option>`;
  }
}

async function cargarListaInvitadosAdmin() {
  guestsAdminList.innerHTML = `<div class="text-center text-light-muted small py-3">Cargando lista...</div>`;

  try {
    const res = await fetch("/api/invitados", {
      headers: { "x-admin-key": ADMIN_KEY },
    });
    const data = await res.json();

    if (!data.ok || !Array.isArray(data.invitados)) {
      guestsAdminList.innerHTML = `<div class="text-center text-danger small py-3">No se pudo cargar la lista.</div>`;
      return;
    }

    totalGuestsBadge.textContent = data.invitados.length;

    if (!data.invitados.length) {
      guestsAdminList.innerHTML = `<div class="text-center text-light-muted small py-3">No hay invitados registrados todavía.</div>`;
      return;
    }

    guestsAdminList.innerHTML = data.invitados
      .map(
        (inv) => `
          <div class="d-flex align-items-center justify-content-between gap-2 p-2 px-3 rounded-3" style="background: rgba(20, 4, 8, 0.75); border: 1px solid rgba(251, 113, 133, 0.2);">
            <div class="min-w-0">
              <div class="fw-semibold text-white text-truncate">${inv.nombre_completo}</div>
              <div class="small text-light-muted">
                CC ${inv.documento} · <span class="text-gold">${inv.mesa_numero}</span> (${inv.mesa_zona})
              </div>
            </div>
            <button
              type="button"
              class="btn btn-sm btn-outline-danger flex-shrink-0 delete-guest-btn"
              data-id="${inv.id}"
              data-nombre="${inv.nombre_completo}"
              title="Eliminar invitado"
            >
              <i class="bi bi-trash3-fill"></i>
            </button>
          </div>
        `
      )
      .join("");

    document.querySelectorAll(".delete-guest-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        const nombre = btn.getAttribute("data-nombre");
        const confirmar = confirm(`¿Seguro que deseas eliminar a "${nombre}"?`);
        if (!confirmar) return;

        btn.disabled = true;
        try {
          const delRes = await fetch(`/api/invitados/${id}`, {
            method: "DELETE",
            headers: { "x-admin-key": ADMIN_KEY },
          });
          const delData = await delRes.json();

          if (delData.ok) {
            await cargarListaInvitadosAdmin();
            if (searchInput.value.trim().length >= 2) {
              buscarInvitado();
            }
          } else {
            alert(delData.mensaje || "No se pudo eliminar el invitado.");
            btn.disabled = false;
          }
        } catch (err) {
          alert("Error de conexión al eliminar el invitado.");
          btn.disabled = false;
        }
      });
    });
  } catch (err) {
    guestsAdminList.innerHTML = `<div class="text-center text-danger small py-3">Error de conexión.</div>`;
  }
}

if (adminGuestsModalEl) {
  adminGuestsModalEl.addEventListener("show.bs.modal", () => {
    addMesaFeedback.classList.add("d-none");
    addGuestFeedback.classList.add("d-none");
    cargarMesasEnModal();
    cargarListaInvitadosAdmin();
  });
}

if (addMesaForm) {
  addMesaForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const numero = mesaNumeroInput.value.trim();
    const zona = mesaZonaInput.value.trim();
    const capacidad = Number(mesaCapacidadInput.value) || 10;

    if (!numero || !zona) {
      addMesaFeedback.className = "small text-warning";
      addMesaFeedback.textContent = "Completa el número/nombre de la mesa y la zona.";
      addMesaFeedback.classList.remove("d-none");
      return;
    }

    saveMesaBtn.disabled = true;
    saveMesaBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Creando...`;

    try {
      const res = await fetch("/api/mesas", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify({ numero, zona, capacidad }),
      });
      const data = await res.json();

      if (!data.ok) {
        addMesaFeedback.className = "small text-danger";
        addMesaFeedback.textContent = data.mensaje || "No se pudo crear la mesa.";
        addMesaFeedback.classList.remove("d-none");
      } else {
        addMesaFeedback.className = "small text-success";
        addMesaFeedback.textContent = data.mensaje || "Mesa creada correctamente.";
        addMesaFeedback.classList.remove("d-none");

        addMesaForm.reset();
        mesaCapacidadInput.value = "10";
        await cargarMesasEnModal(data.mesa?.id || null);
      }
    } catch (err) {
      addMesaFeedback.className = "small text-danger";
      addMesaFeedback.textContent = "Error de conexión al crear la mesa.";
      addMesaFeedback.classList.remove("d-none");
    } finally {
      saveMesaBtn.disabled = false;
      saveMesaBtn.innerHTML = `<i class="bi bi-table me-1"></i>Agregar mesa`;
    }
  });
}

if (addGuestForm) {
  addGuestForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nombre_completo = guestNameInput.value.trim();
    const documento = guestDocInput.value.trim();
    const mesa_id = Number(guestMesaSelect.value);

    if (!nombre_completo || !documento || !mesa_id) {
      addGuestFeedback.className = "small text-warning";
      addGuestFeedback.textContent = "Completa todos los campos antes de guardar.";
      addGuestFeedback.classList.remove("d-none");
      return;
    }

    saveGuestBtn.disabled = true;
    saveGuestBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Guardando...`;

    try {
      const res = await fetch("/api/invitados", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify({ nombre_completo, documento, mesa_id }),
      });
      const data = await res.json();

      if (!data.ok) {
        addGuestFeedback.className = "small text-danger";
        addGuestFeedback.textContent = data.mensaje || "No se pudo guardar el invitado.";
        addGuestFeedback.classList.remove("d-none");
      } else {
        addGuestFeedback.className = "small text-success";
        addGuestFeedback.textContent = data.mensaje || "Invitado agregado correctamente.";
        addGuestFeedback.classList.remove("d-none");

        addGuestForm.reset();
        await cargarListaInvitadosAdmin();

        searchInput.value = nombre_completo;
        buscarInvitado();
      }
    } catch (err) {
      addGuestFeedback.className = "small text-danger";
      addGuestFeedback.textContent = "Error de conexión al guardar el invitado.";
      addGuestFeedback.classList.remove("d-none");
    } finally {
      saveGuestBtn.disabled = false;
      saveGuestBtn.innerHTML = `<i class="bi bi-check2-circle me-1"></i>Guardar invitado`;
    }
  });
}

searchBtn.addEventListener("click", buscarInvitado);

searchInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (searchInput.value.trim().length >= 3) {
      buscarInvitado();
    }
  }, 350);
});

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") buscarInvitado();
});

clearBtn.addEventListener("click", () => {
  searchInput.value = "";
  resultsContainer.innerHTML = "";
  ocultarEstado();
  searchInput.focus();
});

inicializarModoAdmin();