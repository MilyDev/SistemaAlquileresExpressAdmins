
import { useEffect, useState } from "react";
import { api, normalize } from "../services/api";
import { LIMITS, cleanPhone, personNameError } from "../services/validation";
import Modal from "../components/Modal";
import Toast from "../components/Toast";
import DateTimeField from "../components/DateTimeField";
import "../components/List.css";
import "./Rentals.css";

const API = "/api/rentals";
const STATUSES = ["Confirmado", "Entregado", "Finalizado"];
const EMPTY_ITEM = { productId: "", quantity: "1" };
const EMPTY = {
  holderId: "", customerName: "", phone: "", address: "",
  startDateTime: "", endDateTime: "", status: "Confirmado",
  transportCost: "0",
  products: [EMPTY_ITEM],
};

const money = (value) => `$${Number(value).toFixed(2)}`;
const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const formatDate = (value) =>
  new Date(value).toLocaleString("es-SV", { dateStyle: "medium", timeStyle: "short" });

const toInput = (value) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const toForm = (rental) => ({
  holderId: rental.holderId,
  customerName: rental.customerName,
  phone: cleanPhone(rental.phone),
  address: rental.address,
  startDateTime: toInput(rental.startDateTime),
  endDateTime: toInput(rental.endDateTime),
  status: rental.status,
  transportCost: String(rental.transportCost ?? 0),
  products: rental.products.map((p) => ({ productId: p.productId, quantity: String(p.quantity) })),
});

const toBody = (form) => ({
  holderId: form.holderId,
  customerName: form.customerName.trim(),
  phone: form.phone.trim(),
  address: form.address.trim(),
  startDateTime: new Date(form.startDateTime).toISOString(),
  endDateTime: new Date(form.endDateTime).toISOString(),
  status: form.status,
  transportCost: Number(form.transportCost || 0),
  products: form.products.map((p) => ({ productId: p.productId, quantity: Number(p.quantity) })),
});

function Rentals() {
  const [rentals, setRentals] = useState([]);
  const [holders, setHolders] = useState([]);
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("loading");
  const [search, setSearch] = useState("");
  const [holderFilter, setHolderFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const loadData = async () => {
    try {
      const [r, h, p] = await Promise.all([api(API), api("/api/holder"), api("/api/products")]);
      setRentals(r);
      setHolders(h);
      setProducts(p);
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
  const activeProducts = products.filter((p) => p.active);
  const findProduct = (id) => activeProducts.find((p) => p._id === id);

  // Calcular subtotal de productos
  const estimate = (items) =>
    round(items.reduce(
      (sum, item) => sum + (findProduct(item.productId)?.price ?? 0) * (Number(item.quantity) || 0),
      0
    ));

  // Calcular total incluyendo transporte
  const estimateTotal = (items, transportCost) =>
    round(estimate(items) + (Number(transportCost) || 0));

  const holderOptions = new Map(holders.filter((h) => h.active).map((h) => [h._id, h.name]));
  rentals.forEach((r) => {
    if (!holderOptions.has(r.holderId)) holderOptions.set(r.holderId, r.holderName);
  });

  const matching = rentals.filter(
    (r) =>
      (!holderFilter || r.holderId === holderFilter) &&
      normalize(`${r.customerName} ${r.phone} ${r.address}`).includes(normalize(search))
  );
  const visible = matching.filter((r) => !statusFilter || r.status === statusFilter);
  const visibleTotal = visible.reduce((sum, r) => sum + r.total, 0);

  const openForm = (rental) => {
    let values = EMPTY;
    let warning = "";
    if (rental) {
      values = toForm(rental);
      if (!activeHolders.some((h) => h._id === values.holderId)) {
        values.holderId = "";
        warning = "El titular de este alquiler está inactivo. Elegí otro.";
      }
      if (values.products.some((p) => !findProduct(p.productId))) {
        values.products = values.products.map((p) =>
          findProduct(p.productId) ? p : { ...p, productId: "" }
        );
        warning = "Hay productos inactivos en este alquiler. Elegí otros o quitalos.";
      }
    }
    setForm(values);
    setFormError(warning);
    setModal({ type: "form", rental });
  };

  const openConfirm = (type, rental) => {
    setFormError("");
    setModal({ type, rental });
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const setField = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setFormError("");
  };

  const setItem = (index, field, value) =>
    setField("products", form.products.map((p, i) => (i === index ? { ...p, [field]: value } : p)));

  const validate = () => {
    if (!form.holderId) return "Elegí un titular";
    const nameError = personNameError(form.customerName, "cliente");
    if (nameError) return nameError;
    if (form.phone.length !== LIMITS.phone) return `El teléfono debe tener ${LIMITS.phone} números`;
    const address = form.address.trim();
    if (address.length < 5) return "La dirección debe tener al menos 5 caracteres";
    if (address.length > LIMITS.address) {
      return `La dirección no puede pasar de ${LIMITS.address} caracteres`;
    }

    const transport = Number(form.transportCost || 0);
    if (!Number.isFinite(transport) || transport < 0) {
      return "El costo de transporte debe ser un número válido mayor o igual a cero";
    }

    const complete = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
    if (!complete.test(form.startDateTime) || !complete.test(form.endDateTime)) {
      return "Elegí fecha y hora de entrega y de retiro";
    }
    const today = new Date().toLocaleDateString("en-CA");
    if (!modal.rental && form.startDateTime.slice(0, 10) < today) {
      return "No podés registrar una entrega en una fecha que ya pasó";
    }
    if (new Date(form.endDateTime) - new Date(form.startDateTime) > 30 * 24 * 3600 * 1000) {
      return "El alquiler no puede durar más de 30 días";
    }
    if (new Date(form.endDateTime) <= new Date(form.startDateTime)) {
      return "El retiro debe ser después de la entrega";
    }
    if (form.products.some((p) => !p.productId)) return "Elegí un producto en cada fila";
    if (form.products.some((p) => !Number.isInteger(Number(p.quantity)) || Number(p.quantity) < 1 ||
      Number(p.quantity) > LIMITS.quantity)) {
      return `Cada cantidad debe ser un número entero entre 1 y ${LIMITS.quantity}`;
    }
    return "";
  };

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
    const saved = await send(id ? `${API}/${id}` : API, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(toBody(form)),
    });
    if (saved && !id) {
      setSearch("");
      setHolderFilter("");
      setStatusFilter("");
    }
  };

  const handleDeliver = () =>
    send(`${API}/${modal.rental._id}`, {
      method: "PUT",
      body: JSON.stringify(toBody({
        ...toForm(modal.rental),
        phone: modal.rental.phone,
        status: "Entregado",
      })),
    });

  const handleDelete = () => send(`${API}/${modal.rental._id}`, { method: "DELETE" });

  const priceChange = (rental) => {
    const items = rental.products;
    if (!items.every((p) => findProduct(p.productId))) return null;
    const next = estimateTotal(items, rental.transportCost);
    return next !== rental.total ? next : null;
  };

  return (
    <section className="page">
      <header>
        <h1>Alquileres</h1>
        <p>Alquileres Marcella</p>
      </header>

      <div className="list-toolbar">
        <input type="search" className="list-search" placeholder="Buscar cliente, teléfono o dirección"
          aria-label="Buscar alquiler" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="rental-filter" aria-label="Filtrar por titular" value={holderFilter}
          onChange={(e) => setHolderFilter(e.target.value)}>
          <option value="">Todos los titulares</option>
          {[...holderOptions].map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        <button type="button" className="btn btn-primary" disabled={status !== "ready"}
          onClick={() => openForm(null)}>
          + Nuevo alquiler
        </button>
      </div>

      <div className="list-tabs rental-tabs">
        {["", ...STATUSES].map((s) => (
          <button key={s} type="button" className={s && `is-${s}`}
            aria-pressed={statusFilter === s} onClick={() => setStatusFilter(s)}>
            {s || "Todos"} ({s ? matching.filter((r) => r.status === s).length : matching.length})
          </button>
        ))}
      </div>

      {status === "loading" && <div className="list-card"><p className="list-empty">Cargando alquileres...</p></div>}

      {status === "error" && (
        <div className="list-card list-empty">
          <p>No se pudieron cargar los alquileres.</p>
          <button type="button" className="btn" onClick={() => {
            setStatus("loading");
            loadData();
          }}>
            Reintentar
          </button>
        </div>
      )}

      {status === "ready" && visible.length === 0 && (
        <div className="list-card">
          <p className="list-empty">
            {rentals.length ? "No hay alquileres con esos filtros" : "Todavía no hay alquileres"}
          </p>
        </div>
      )}

      {status === "ready" && visible.length > 0 && (
        <>
          <p className="rental-summary">
            {visible.length} {visible.length === 1 ? "alquiler" : "alquileres"} · Total {money(visibleTotal)}
          </p>
          <div className="rental-grid">
            {visible.map((rental) => (
              <article key={rental._id} className={`rental-card is-${rental.status}`}>
                <div className="rental-top">
                  <h2>{rental.customerName}</h2>
                  <span className="rental-status">{rental.status}</span>
                </div>
                <p className="rental-holder">Titular: <strong>{rental.holderName}</strong></p>

                <dl>
                  <dt>Entrega</dt><dd>{formatDate(rental.startDateTime)}</dd>
                  <dt>Retiro</dt><dd>{formatDate(rental.endDateTime)}</dd>
                  <dt>Teléfono</dt><dd>{rental.phone}</dd>
                  <dt>Dirección</dt><dd>{rental.address}</dd>
                </dl>

                <ul>
                  {rental.products.map((p) => (
                    <li key={p.productId}>
                      <span>{p.quantity} × {p.productName}</span>
                      <span>{money(p.quantity * p.unitPrice)}</span>
                    </li>
                  ))}
                </ul>

                <div className="rental-costs">
                  <p><span>Productos</span>{" "}{money(rental.products.reduce(
                    (sum, p) => sum + p.quantity * p.unitPrice, 0
                  ))}</p>
                  <p><span>Transporte</span>{" "}{money(rental.transportCost ?? 0)}</p>
                   <p className="rental-costs">
                    <span>Total del alquiler</span> {" "}
                    <strong>
                      {money(
                        rental.total ?? (
                          rental.products.reduce(
                            (sum, p) => sum + Number(p.quantity) * Number(p.unitPrice), 0
                          ) + Number(rental.transportCost ?? 0)
                        )
                      )}
                    </strong>
                  </p>
                </div>


                <div className="rental-actions">
                  {rental.status === "Confirmado" && (
                    <button type="button" className="btn btn-primary"
                      onClick={() => openConfirm("deliver", rental)}>
                      Marcar entregado
                    </button>
                  )}
                  {rental.status !== "Finalizado" && (
                    <button type="button" className="btn" onClick={() => openForm(rental)}>Editar</button>
                  )}
                  <button type="button" className="btn rental-remove"
                    onClick={() => openConfirm("delete", rental)}>
                    Eliminar
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {modal?.type === "form" && (
        <Modal wide title={modal.rental ? "Editar alquiler" : "Nuevo alquiler"} onClose={closeModal}>
          <form onSubmit={handleSave} noValidate>
            <div className="rental-fields">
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
              <label>Teléfono
                <input type="tel" inputMode="numeric" value={form.phone} autoComplete="off"
                  placeholder="8 números"
                  onChange={(e) => setField("phone", cleanPhone(e.target.value))} />
              </label>
              <label>Dirección
                <input value={form.address} autoComplete="off" maxLength={LIMITS.address}
                  onChange={(e) => setField("address", e.target.value)} />
              </label>
              <DateTimeField label="Entrega" value={form.startDateTime}
                minDate={modal.rental ? undefined : new Date().toLocaleDateString("en-CA")}
                onChange={(value) => setField("startDateTime", value)} />
              <DateTimeField label="Retiro" value={form.endDateTime}
                minDate={form.startDateTime.split("T")[0]}
                onChange={(value) => setField("endDateTime", value)} />
              <label>Costo de transporte ($)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={form.transportCost}
                  onChange={(e) => setField("transportCost", e.target.value)}
                />
              </label>
              {modal.rental && (
                <label>Estado
                  <select value={form.status} onChange={(e) => setField("status", e.target.value)}>
                    <option>Confirmado</option>
                    <option>Entregado</option>
                  </select>
                </label>
              )}
            </div>

            <h3>Productos</h3>
            {form.products.map((item, index) => (
              <div className="rental-item" key={index}>
                <select aria-label={`Producto ${index + 1}`} value={item.productId}
                  onChange={(e) => setItem(index, "productId", e.target.value)}>
                  <option value="">Elegí un producto</option>
                  {activeProducts
                    .filter((p) => p._id === item.productId ||
                      !form.products.some((other) => other.productId === p._id))
                    .map((p) => (
                      <option key={p._id} value={p._id}>{p.name} ({money(p.price)})</option>
                    ))}
                </select>
                <input type="number" min="1" max={LIMITS.quantity} step="1" inputMode="numeric"
                  aria-label={`Cantidad ${index + 1}`} value={item.quantity}
                  onChange={(e) => setItem(index, "quantity", e.target.value)} />
                <button type="button" className="list-delete" aria-label={`Quitar producto ${index + 1}`}
                  disabled={form.products.length === 1}
                  onClick={() => setField("products", form.products.filter((_, i) => i !== index))}>
                  ✕
                </button>
              </div>
            ))}
            <button type="button" className="btn rental-add"
              disabled={form.products.length >= activeProducts.length}
              onClick={() => setField("products", [...form.products, EMPTY_ITEM])}>
              + Agregar producto
            </button>

            <div className="rental-costs rental-estimate">
              <p><span>Subtotal de productos </span><strong>{money(estimate(form.products))}</strong></p>
              <p><span>Transporte</span><strong>{money(Number(form.transportCost) || 0)}</strong></p>
            </div>

            <p className="rental-total">
              <span>Total estimado</span>
              <strong>{money(estimateTotal(form.products, form.transportCost))}</strong>
            </p>

            {modal.rental && (
              <p className="rental-hint">
                Total guardado: {money(modal.rental.total)}. Al guardar se usan los precios actuales.
              </p>
            )}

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

      {modal?.type === "deliver" && (
        <Modal title="¿Marcar como entregado?" onClose={closeModal}>
          <p>Alquiler de <strong>{modal.rental.customerName}</strong>.</p>
          {priceChange(modal.rental) !== null && (
            <p className="rental-warning">
              Los precios cambiaron: el total pasará de {money(modal.rental.total)} a{" "}
              {money(priceChange(modal.rental))}.
            </p>
          )}
          <p className="modal-error" role="alert">{formError}</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={closeModal} disabled={saving}>Cancelar</button>
            <button type="button" className="btn btn-primary" onClick={handleDeliver} disabled={saving}>
              {saving ? "Guardando..." : "Sí, entregado"}
            </button>
          </div>
        </Modal>
      )}

      {modal?.type === "delete" && (
        <Modal title="¿Eliminar alquiler?" onClose={closeModal}>
          <p>
            Se borrará para siempre el alquiler de <strong>{modal.rental.customerName}</strong> por{" "}
            {money(modal.rental.total)}.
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

export default Rentals;
