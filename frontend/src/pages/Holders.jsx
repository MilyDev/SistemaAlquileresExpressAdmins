import { useEffect, useState } from "react";
import { api, normalize } from "../services/api";
import { LIMITS, personNameError } from "../services/validation";
import Modal from "../components/Modal";
import Toast from "../components/Toast";
import "../components/List.css";

const API = "/api/holder";

const initials = (name) =>
  name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

function Holders() {
  const [holders, setHolders] = useState([]);
  const [status, setStatus] = useState("loading");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("active");
  const [modal, setModal] = useState(null); // null | "add" | titular a eliminar
  const [name, setName] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const loadHolders = async () => {
    try {
      setHolders(await api(API));
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    loadHolders();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const openModal = (value) => {
    setName("");
    setFormError("");
    setModal(value);
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");

    const error = personNameError(clean, "titular");
    if (error) return setFormError(error);

    const repeated = holders.find((h) => normalize(h.name) === normalize(clean));
    if (repeated) {
      return setFormError(
        repeated.active
          ? "Ya existe un titular con ese nombre"
          : "Ese titular ya existe, pero está inactivo"
      );
    }

    setSaving(true);
    try {
      const data = await api(API, { method: "POST", body: JSON.stringify({ name: clean }) });
      setHolders((list) => [data.holder, ...list]);
      setModal(null);
      setSearch("");
      setTab("active");
      setNotice(data.message);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setFormError("");
    try {
      const data = await api(`${API}/${modal._id}`, { method: "DELETE" });
      setModal(null);
      setNotice(data.message);
      await loadHolders(); // puede haberse eliminado o solo desactivado
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const activeCount = holders.filter((h) => h.active).length;
  const visible = holders.filter(
    (h) => h.active === (tab === "active") && normalize(h.name).includes(normalize(search))
  );

  return (
    <section className="page">
      <header>
        <h1>Titulares</h1>
        <p>Alquileres Marcella</p>
      </header>

      <div className="list-toolbar">
        <input
          type="search"
          className="list-search"
          placeholder="Buscar titular..."
          aria-label="Buscar titular"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" className="btn btn-primary" disabled={status !== "ready"}
          onClick={() => openModal("add")}>
          + Añadir titular
        </button>
      </div>

      <div className="list-tabs">
        <button type="button" aria-pressed={tab === "active"} onClick={() => setTab("active")}>
          Activos ({activeCount})
        </button>
        <button type="button" aria-pressed={tab === "inactive"} onClick={() => setTab("inactive")}>
          Inactivos ({holders.length - activeCount})
        </button>
      </div>

      <div className="list-card">
        {status === "loading" && <p className="list-empty">Cargando titulares...</p>}

        {status === "error" && (
          <div className="list-empty">
            <p>No se pudieron cargar los titulares.</p>
            <button type="button" className="btn" onClick={() => {
              setStatus("loading");
              loadHolders();
            }}>
              Reintentar
            </button>
          </div>
        )}

        {status === "ready" && visible.length === 0 && (
          <p className="list-empty">
            {search ? "No hay resultados para tu búsqueda" : "No hay titulares en esta lista"}
          </p>
        )}

        {status === "ready" && visible.length > 0 && (
          <ul>
            {visible.map((holder) => (
              <li key={holder._id}>
                <span className="list-avatar" aria-hidden="true">{initials(holder.name)}</span>
                <span className="list-name">{holder.name}</span>
                {holder.active ? (
                  <button type="button" className="list-delete" title="Eliminar"
                    aria-label={`Eliminar a ${holder.name}`} onClick={() => openModal(holder)}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
                    </svg>
                  </button>
                ) : (
                  <span className="list-badge">Inactivo</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {modal === "add" && (
        <Modal title="Nuevo titular" onClose={closeModal}>
          <form onSubmit={handleAdd} noValidate>
            <label htmlFor="holder-name">Nombre completo</label>
            <input id="holder-name" autoFocus autoComplete="off" value={name}
              maxLength={LIMITS.personName}
              placeholder="Ej. María López"
              onChange={(e) => {
                setName(e.target.value);
                setFormError("");
              }} />
            <p className="modal-error" role="alert">{formError}</p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={closeModal} disabled={saving}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {modal && modal !== "add" && (
        <Modal title="¿Eliminar titular?" onClose={closeModal}>
          <p>
            Vas a eliminar a <strong>{modal.name}</strong>. Si tiene alquileres registrados,
            solo se desactivará.
          </p>
          <p className="modal-error" role="alert">{formError}</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={closeModal} disabled={saving}>Cancelar</button>
            <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={saving}>
              {saving ? "Eliminando..." : "Eliminar"}
            </button>
          </div>
        </Modal>
      )}

      <Toast message={notice} />
    </section>
  );
}

export default Holders;
