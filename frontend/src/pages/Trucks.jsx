import { useEffect, useState } from "react";
import { api } from "../services/api";
import { LIMITS, personNameError } from "../services/validation";
import Modal from "../components/Modal";
import Toast from "../components/Toast";
import DateTimeField from "../components/DateTimeField";
import "../components/List.css";
import "./Trucks.css";

const API = "/api/truck-rentals";
const MAX_DAYS = 30; // duración máxima de una reserva
const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const EMPTY = { holderId: "", customerName: "", startDateTime: "T", endDateTime: "T" };
const STATE_LABEL = { free: "Disponible", partial: "Apartado", full: "Ocupado" };

const pad = (n) => String(n).padStart(2, "0");
// Fechas en hora local: "AAAA-MM-DD" y "AAAA-MM-DDTHH:mm"
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toInput = (value) => {
  const d = new Date(value);
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatDateTime = (value) =>
  new Date(value).toLocaleString("es-SV", { dateStyle: "medium", timeStyle: "short" });
const formatDay = (d) =>
  d.toLocaleDateString("es-SV", { weekday: "long", day: "numeric", month: "long" });

const dayRange = (day) => [
  new Date(day.getFullYear(), day.getMonth(), day.getDate()),
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1),
];

const overlaps = (rental, start, end) =>
  new Date(rental.startDateTime) < end && new Date(rental.endDateTime) > start;

// free: sin reservas · partial: quedan horas libres · full: todo el día ocupado
function dayState(day, dayRentals) {
  if (dayRentals.length === 0) return "free";
  const [start, end] = dayRange(day);
  const lastSlot = new Date(end.getTime() - 30 * 60000); // 11:30 p. m.
  let coveredUntil = start;
  for (const r of dayRentals) {
    // vienen ordenadas por hora de recogida
    if (new Date(r.startDateTime) > coveredUntil) break;
    const rentalEnd = new Date(r.endDateTime);
    if (rentalEnd > coveredUntil) coveredUntil = rentalEnd;
  }
  return coveredUntil >= lastSlot ? "full" : "partial";
}

function Trucks() {
  const today = new Date();
  const todayKey = dayKey(today);

  const [rentals, setRentals] = useState([]);
  const [holders, setHolders] = useState([]);
  const [status, setStatus] = useState("loading");
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [modal, setModal] = useState(null); // { type: "day" | "form" | "delete", day, rental }
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const loadData = async () => {
    try {
      const [r, h] = await Promise.all([api(API), api("/api/holder")]);
      setRentals([...r].sort((a, b) => new Date(a.startDateTime) - new Date(b.startDateTime)));
      setHolders(h);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const activeHolders = holders.filter((h) => h.active);
  const rentalsOn = (day) => rentals.filter((r) => overlaps(r, ...dayRange(day)));

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => new Date(year, monthIndex, i + 1));
  const monthRentals = rentals.filter((r) =>
    overlaps(r, month, new Date(year, monthIndex + 1, 1))
  );
  const monthName = month.toLocaleDateString("es-SV", { month: "long", year: "numeric" });

  const moveMonth = (step) => setMonth(new Date(year, monthIndex + step, 1));

  const openForm = (rental, day) => {
    let values = EMPTY;
    let warning = "";
    if (rental) {
      values = {
        holderId: rental.holderId,
        customerName: rental.customerName,
        startDateTime: toInput(rental.startDateTime),
        endDateTime: toInput(rental.endDateTime),
      };
      if (!activeHolders.some((h) => h._id === rental.holderId)) {
        values.holderId = "";
        warning = "El titular de esta reserva está inactivo. Elegí otro.";
      }
    } else if (day) {
      values = { ...EMPTY, startDateTime: `${dayKey(day)}T`, endDateTime: `${dayKey(day)}T` };
    }
    setForm(values);
    setFormError(warning);
    setModal({ type: "form", rental });
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const setField = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setFormError("");
  };

  const validate = () => {
    if (!form.holderId) return "Elegí un titular";
    const nameError = personNameError(form.customerName, "cliente");
    if (nameError) return nameError;

    const complete = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
    if (!complete.test(form.startDateTime) || !complete.test(form.endDateTime)) {
      return "Elegí fecha y hora de recogida y de devolución";
    }
    const start = new Date(form.startDateTime);
    const end = new Date(form.endDateTime);
    if (end <= start) return "La devolución debe ser después de la recogida";
    if (end - start > MAX_DAYS * 24 * 60 * 60 * 1000) {
      return `La reserva no puede durar más de ${MAX_DAYS} días`;
    }

    // No permitir fechas pasadas, salvo que ya estuviera así guardada
    const original = modal.rental && toInput(modal.rental.startDateTime);
    if (form.startDateTime !== original && form.startDateTime.slice(0, 10) < todayKey) {
      return "No podés reservar en una fecha que ya pasó";
    }

    const conflict = rentals.find((r) => r._id !== modal.rental?._id && overlaps(r, start, end));
    if (conflict) {
      return `El camión ya está apartado por ${conflict.customerName}: ${formatDateTime(
        conflict.startDateTime
      )} a ${formatDateTime(conflict.endDateTime)}`;
    }
    return "";
  };

  // Envía la petición; si sale bien cierra la ventana y recarga
  const send = async (url, options) => {
    setSaving(true);
    setFormError("");
    try {
      const data = await api(url, options);
      setModal(null);
      setNotice(data.message);
      await loadData();
      return true;
    } catch (err) {
      setFormError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const error = validate();
    if (error) return setFormError(error);

    const id = modal.rental?._id;
    const start = new Date(form.startDateTime);
    const saved = await send(id ? `${API}/${id}` : API, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify({
        holderId: form.holderId,
        customerName: form.customerName.trim(),
        startDateTime: start.toISOString(),
        endDateTime: new Date(form.endDateTime).toISOString(),
      }),
    });
    // Muestra el mes de la reserva guardada
    if (saved) setMonth(new Date(start.getFullYear(), start.getMonth(), 1));
  };

  const details = (rental) => (
    <dl className="truck-details">
      <dt>Cliente</dt><dd>{rental.customerName}</dd>
      <dt>Titular</dt><dd>{rental.holderName}</dd>
      <dt>Recogida</dt><dd>{formatDateTime(rental.startDateTime)}</dd>
      <dt>Devolución</dt><dd>{formatDateTime(rental.endDateTime)}</dd>
    </dl>
  );

  const actions = (rental) => (
    <div className="truck-actions">
      <button type="button" className="btn" onClick={() => openForm(rental)}>Editar</button>
      <button type="button" className="btn truck-remove" onClick={() => {
        setFormError("");
        setModal({ type: "delete", rental });
      }}>
        Eliminar
      </button>
    </div>
  );

  const selectedRentals = modal?.type === "day" ? rentalsOn(modal.day) : [];

  return (
    <section className="page">
      <header>
        <h1>Camión</h1>
      </header>

      <div className="list-toolbar">
        <button type="button" className="btn btn-primary" disabled={status !== "ready"}
          onClick={() => openForm(null)}>
          + Nuevo alquiler
        </button>
        <ul className="truck-legend">
          <li className="is-free">Disponible</li>
          <li className="is-partial">Apartado algunas horas</li>
          <li className="is-full">Ocupado todo el día</li>
        </ul>
      </div>

      {status === "loading" && <div className="list-card"><p className="list-empty">Cargando calendario...</p></div>}

      {status === "error" && (
        <div className="list-card list-empty">
          <p>No se pudo cargar el calendario.</p>
          <button type="button" className="btn" onClick={() => {
            setStatus("loading");
            loadData();
          }}>
            Reintentar
          </button>
        </div>
      )}

      {status === "ready" && (
        <>
          <div className="calendar">
            <div className="calendar-nav">
              <button type="button" className="btn" aria-label="Mes anterior" onClick={() => moveMonth(-1)}>‹</button>
              <h2 aria-live="polite">{monthName}</h2>
              <button type="button" className="btn" aria-label="Mes siguiente" onClick={() => moveMonth(1)}>›</button>
              <button type="button" className="btn calendar-today"
                onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>
                Hoy
              </button>
            </div>

            <div className="calendar-grid">
              {WEEKDAYS.map((d) => <span key={d} className="calendar-weekday">{d}</span>)}
              {Array.from({ length: month.getDay() }, (_, i) => <span key={`blank-${i}`} />)}
              {days.map((day) => {
                const key = dayKey(day);
                const list = rentalsOn(day);
                const state = dayState(day, list);
                return (
                  <button
                    key={key}
                    type="button"
                    data-day={key}
                    className={`calendar-day is-${state}${key === todayKey ? " is-today" : ""}${key < todayKey ? " is-past" : ""}`}
                    aria-label={`${formatDay(day)}: ${STATE_LABEL[state]}`}
                    onClick={() => setModal({ type: "day", day })}
                  >
                    <span className="calendar-number">{day.getDate()}</span>
                    {list.slice(0, 2).map((r) => (
                      <span key={r._id} className="calendar-name">{r.customerName}</span>
                    ))}
                    {list.length > 2 && <span className="calendar-name">+{list.length - 2} más</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <h2 className="truck-subtitle">Reservas de este mes ({monthRentals.length})</h2>
          {monthRentals.length === 0 ? (
            <div className="list-card"><p className="list-empty">El camión está libre todo el mes</p></div>
          ) : (
            <div className="truck-list">
              {monthRentals.map((r) => (
                <article key={r._id} className="truck-item">
                  {details(r)}
                  {actions(r)}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {modal?.type === "day" && (
        <Modal title={formatDay(modal.day)} onClose={closeModal}>
          <p className={`truck-state is-${dayState(modal.day, selectedRentals)}`}>
            {STATE_LABEL[dayState(modal.day, selectedRentals)]}
          </p>
          {selectedRentals.map((r) => (
            <article key={r._id} className="truck-item">
              {details(r)}
              {actions(r)}
            </article>
          ))}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={closeModal}>Cerrar</button>
            {dayKey(modal.day) >= todayKey && dayState(modal.day, selectedRentals) !== "full" && (
              <button type="button" className="btn btn-primary" onClick={() => openForm(null, modal.day)}>
                Apartar este día
              </button>
            )}
          </div>
        </Modal>
      )}

      {modal?.type === "form" && (
        <Modal title={modal.rental ? "Editar reserva" : "Nuevo alquiler de camión"} onClose={closeModal}>
          <form className="truck-form" onSubmit={handleSave} noValidate>
            <label>Titular
              <select value={form.holderId} onChange={(e) => setField("holderId", e.target.value)}>
                <option value="">Elegí un titular</option>
                {activeHolders.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
              </select>
            </label>
            <label>Cliente
              <input value={form.customerName} autoComplete="off" maxLength={LIMITS.personName}
                onChange={(e) => setField("customerName", e.target.value)} />
            </label>
            <DateTimeField label="Recogida" value={form.startDateTime}
              minDate={modal.rental ? undefined : todayKey}
              onChange={(value) => setField("startDateTime", value)} />
            <DateTimeField label="Devolución" value={form.endDateTime}
              minDate={form.startDateTime.split("T")[0] || undefined}
              onChange={(value) => setField("endDateTime", value)} />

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

      {modal?.type === "delete" && (
        <Modal title="¿Eliminar reserva?" onClose={closeModal}>
          <p>
            Se borrará la reserva de <strong>{modal.rental.customerName}</strong> del{" "}
            {formatDateTime(modal.rental.startDateTime)}.
          </p>
          <p className="modal-error" role="alert">{formError}</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={closeModal} disabled={saving}>Cancelar</button>
            <button type="button" className="btn btn-danger" disabled={saving}
              onClick={() => send(`${API}/${modal.rental._id}`, { method: "DELETE" })}>
              {saving ? "Eliminando..." : "Eliminar"}
            </button>
          </div>
        </Modal>
      )}

      <Toast message={notice} />
    </section>
  );
}

export default Trucks;
