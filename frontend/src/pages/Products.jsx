import { useEffect, useState } from "react";
import { api, normalize } from "../services/api";
import { LIMITS } from "../services/validation";
import Modal from "../components/Modal";
import Toast from "../components/Toast";
import "../components/List.css";
import "./Products.css";

const API = "/api/products";
const EMPTY = { name: "", description: "", price: "", stock: "" };
const money = (value) => `$${Number(value).toFixed(2)}`;

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

function Products() {
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("loading");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("active");
  const [modal, setModal] = useState(null); // { type: "form" | "delete", product }
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const loadProducts = async () => {
    try {
      setProducts(await api(API));
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const openForm = (product) => {
    setForm(
      product
        ? {
            name: product.name,
            description: product.description ?? "",
            price: String(product.price),
            stock: String(product.stock),
          }
        : EMPTY
    );
    setFormError("");
    setModal({ type: "form", product });
  };

  const openDelete = (product) => {
    setFormError("");
    setModal({ type: "delete", product });
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setFormError("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const price = Number(form.price);
    const stock = Number(form.stock);

    if (name.length < 3) return setFormError("El nombre debe tener al menos 3 caracteres");
    if (name.length > LIMITS.productName) {
      return setFormError(`El nombre no puede pasar de ${LIMITS.productName} caracteres`);
    }
    const repeated = products.find(
      (p) => p.active && p._id !== modal.product?._id && normalize(p.name) === normalize(name)
    );
    if (repeated) return setFormError("Ya existe un producto con ese nombre");
    if (form.description.trim().length > LIMITS.description) {
      return setFormError(`La descripción no puede pasar de ${LIMITS.description} caracteres`);
    }
    if (form.price === "" || !(price >= 0 && price <= LIMITS.price)) {
      return setFormError(`Ingresá un precio entre 0 y ${LIMITS.price}`);
    }
    if (!/^\d+(\.\d{1,2})?$/.test(String(price))) {
      return setFormError("El precio solo puede tener 2 decimales");
    }
    if (form.stock === "" || !Number.isInteger(stock) || stock < 0 || stock > LIMITS.quantity) {
      return setFormError(`El stock debe ser un número entero entre 0 y ${LIMITS.quantity}`);
    }

    const id = modal.product?._id;
    setSaving(true);
    try {
      const data = await api(id ? `${API}/${id}` : API, {
        method: id ? "PUT" : "POST",
        body: JSON.stringify({ name, description: form.description.trim(), price, stock }),
      });
      setProducts((list) =>
        id ? list.map((p) => (p._id === id ? data.product : p)) : [data.product, ...list]
      );
      if (!id) {
        setSearch("");
        setTab("active");
      }
      setModal(null);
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
      const data = await api(`${API}/${modal.product._id}`, { method: "DELETE" });
      setModal(null);
      setNotice(data.message);
      await loadProducts(); // puede haberse eliminado o solo desactivado
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const activeCount = products.filter((p) => p.active).length;
  const visible = products.filter(
    (p) =>
      p.active === (tab === "active") &&
      normalize(`${p.name} ${p.description ?? ""}`).includes(normalize(search))
  );

  return (
    <section className="page">
      <header>
        <h1>Inventario</h1>
        <p>Alquileres Marcella</p>
      </header>

      <div className="list-toolbar">
        <input type="search" className="list-search" placeholder="Buscar producto..."
          aria-label="Buscar producto" value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <button type="button" className="btn btn-primary" disabled={status !== "ready"}
          onClick={() => openForm(null)}>
          + Añadir producto
        </button>
      </div>

      <div className="list-tabs">
        <button type="button" aria-pressed={tab === "active"} onClick={() => setTab("active")}>
          Activos ({activeCount})
        </button>
        <button type="button" aria-pressed={tab === "inactive"} onClick={() => setTab("inactive")}>
          Inactivos ({products.length - activeCount})
        </button>
      </div>

      <div className="list-card">
        {status === "loading" && <p className="list-empty">Cargando productos...</p>}

        {status === "error" && (
          <div className="list-empty">
            <p>No se pudieron cargar los productos.</p>
            <button type="button" className="btn" onClick={() => {
              setStatus("loading");
              loadProducts();
            }}>
              Reintentar
            </button>
          </div>
        )}

        {status === "ready" && visible.length === 0 && (
          <p className="list-empty">
            {search ? "No hay resultados para tu búsqueda" : "No hay productos en esta lista"}
          </p>
        )}

        {status === "ready" && visible.length > 0 && (
          <>
            <div className="product-row product-head" aria-hidden="true">
              <span>Nombre</span>
              <span>Descripción</span>
              <span>Precio</span>
              <span>Stock</span>
              <span />
            </div>
            <ul>
              {visible.map((product) => (
                <li key={product._id} className="product-row">
                  <span className="product-name">{product.name}</span>
                  <span className="product-description">{product.description || "Sin descripción"}</span>
                  <span className="product-price" data-label="Precio">{money(product.price)}</span>
                  <span className="product-stock" data-label="Stock">
                    {product.stock === 0 ? <em>Agotado</em> : product.stock}
                  </span>
                  <span className="product-actions">
                    {product.active ? (
                      <>
                        <button type="button" className="list-delete product-edit" title="Editar"
                          aria-label={`Editar ${product.name}`} onClick={() => openForm(product)}>
                          <Icon d="M4 20l4-1L19 8l-3-3L5 16l-1 4ZM14 7l3 3" />
                        </button>
                        <button type="button" className="list-delete" title="Eliminar"
                          aria-label={`Eliminar ${product.name}`} onClick={() => openDelete(product)}>
                          <Icon d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
                        </button>
                      </>
                    ) : (
                      <span className="list-badge">Inactivo</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {modal?.type === "form" && (
        <Modal title={modal.product ? "Editar producto" : "Nuevo producto"} onClose={closeModal}>
          <form onSubmit={handleSave} noValidate>
            <label htmlFor="name">Nombre</label>
            <input id="name" name="name" autoFocus autoComplete="off" value={form.name}
              maxLength={LIMITS.productName}
              onChange={handleChange} />

            <label htmlFor="description">Descripción (opcional)</label>
            <textarea id="description" name="description" rows="3" value={form.description}
              maxLength={LIMITS.description}
              onChange={handleChange} />

            <div className="product-numbers">
              <div>
                <label htmlFor="price">Precio ($)</label>
                <input id="price" name="price" type="number" min="0" max={LIMITS.price} step="0.01"
                  inputMode="decimal" value={form.price} onChange={handleChange} />
              </div>
              <div>
                <label htmlFor="stock">Stock</label>
                <input id="stock" name="stock" type="number" min="0" max={LIMITS.quantity} step="1"
                  inputMode="numeric" value={form.stock} onChange={handleChange} />
              </div>
            </div>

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
        <Modal title="¿Eliminar producto?" onClose={closeModal}>
          <p>
            Vas a eliminar <strong>{modal.product.name}</strong>. Si tiene alquileres
            registrados, solo se desactivará.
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

export default Products;
