import "./Sidebar.css";

const ITEMS = [
  { id: "stats", label: "Estadísticas", path: "M3 3v18h18M7 15l4-5 3 3 5-6" },
  { id: "holders", label: "Titulares", path: "M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9ZM7 15h10a3 3 0 0 1 0 6H7a3 3 0 0 1 0-6Z" },
  { id: "products", label: "Productos", path: "M12 2 3 7v10l9 5 9-5V7l-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5" },
  { id: "rentals", label: "Alquileres", path: "M7 3h10M7 3v10M17 3v10M10 3v10M14 3v10M5 13h14v3H5zM7 16v5M17 16v5" },
  { id: "trucks", label: "Camión", path: "M2 6h12v11H2zM14 10h4l4 4v3h-8M6 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM17 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" },
];

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

function Sidebar({ section, onChange, onLogout }) {
  return (
    <nav className="sidebar">
      <img className="sidebar-logo" src="/logo.png" alt="AM" />

      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`sidebar-item ${section === item.id ? "is-active" : ""}`}
          onClick={() => onChange(item.id)}
          aria-label={item.label}
          aria-current={section === item.id ? "page" : undefined}
          title={item.label}
        >
          <Icon d={item.path} />
        </button>
      ))}

      <button type="button" className="sidebar-item sidebar-logout" onClick={onLogout}
        aria-label="Cerrar sesión" title="Cerrar sesión">
        <Icon d="M10 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M10 12h11M17 8l4 4-4 4" />
      </button>
    </nav>
  );
}

export default Sidebar;
