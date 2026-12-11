import { useEffect, useState } from "react";
import { api } from "../services/api";
import "../components/List.css";
import "./Stats.css";

const money = (value) =>
  `$${Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const sum = (list) => list.reduce((total, r) => total + r.total, 0);
const sameMonth = (value, month) => {
  const d = new Date(value);
  return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
};
const formatDateTime = (value) =>
  new Date(value).toLocaleString("es-SV", {
    weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  });

function Stats() {
  const [rentals, setRentals] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [period, setPeriod] = useState("month"); // para la tabla de titulares

  const loadData = async () => {
    try {
      const [r, t] = await Promise.all([api("/api/rentals"), api("/api/truck-rentals")]);
      setRentals(r);
      setTrucks(t);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthRentals = rentals.filter((r) => sameMonth(r.startDateTime, thisMonth));
  const monthTrucks = trucks.filter((r) => sameMonth(r.startDateTime, thisMonth));
  const pending = rentals.filter((r) => r.status === "Confirmado").length;

  const cards = [
    ["Ingresos del mes", money(sum(monthRentals))],
    ["Alquileres del mes", monthRentals.length],
    ["Pendientes de entregar", pending],
    ["Reservas del camión este mes", monthTrucks.length],
  ];

  // Últimos 6 meses, incluyendo el actual
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return {
      key: date.getTime(),
      short: date.toLocaleDateString("es-SV", { month: "short" }),
      long: date.toLocaleDateString("es-SV", { month: "long", year: "numeric" }),
      total: sum(rentals.filter((r) => sameMonth(r.startDateTime, date))),
    };
  });
  const maxTotal = Math.max(...months.map((m) => m.total), 1);

  // Resumen por titular
  const holderMap = new Map();
  const addTo = (r, field) => {
    const row = holderMap.get(r.holderId) ??
      { id: r.holderId, name: r.holderName, rentals: 0, trucks: 0, total: 0 };
    row[field] += 1;
    row.total += r.total ?? 0; // el camión no tiene precio
    holderMap.set(r.holderId, row);
  };
  (period === "month" ? monthRentals : rentals).forEach((r) => addTo(r, "rentals"));
  (period === "month" ? monthTrucks : trucks).forEach((r) => addTo(r, "trucks"));
  const byHolder = [...holderMap.values()].sort((a, b) => b.total - a.total);

  // Entregas y retiros de los próximos 7 días
  const limit = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const upcoming = [];
  const addEvent = (r, date, type, kind) => {
    const when = new Date(date);
    if (when >= now && when <= limit) {
      upcoming.push({ id: `${r._id}-${type}`, when, type, kind, name: r.customerName, holder: r.holderName });
    }
  };
  rentals.forEach((r) => {
    if (r.status === "Finalizado") return;
    if (r.status === "Confirmado") addEvent(r, r.startDateTime, "Entrega", "out");
    addEvent(r, r.endDateTime, "Retiro", "in");
  });
  trucks.forEach((r) => {
    addEvent(r, r.startDateTime, "Camión: recogida", "truck");
    addEvent(r, r.endDateTime, "Camión: devolución", "truck");
  });
  upcoming.sort((a, b) => a.when - b.when);

  return (
    <section className="page">
      <header>
        <h1>Estadísticas</h1>
        <p>Alquileres Marcella</p>
      </header>

      {status === "loading" && <div className="list-card"><p className="list-empty">Cargando estadísticas...</p></div>}

      {status === "error" && (
        <div className="list-card list-empty">
          <p>No se pudieron cargar las estadísticas.</p>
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
          <div className="stats-cards">
            {cards.map(([label, value]) => (
              <div key={label} className="stats-card">
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          <div className="stats-columns">
            <div className="stats-panel">
              <h2>Ingresos por mes</h2>
              <p className="stats-note">Total de alquileres según su fecha de entrega</p>
              <ul className="stats-chart">
                {months.map((m) => (
                  <li key={m.key} title={`${m.long}: ${money(m.total)}`}
                    aria-label={`${m.long}: ${money(m.total)}`}>
                    <div className="stats-track">
                      <span className="stats-value">${Math.round(m.total).toLocaleString("en-US")}</span>
                      <div className="stats-bar" style={{ height: `${(m.total / maxTotal) * 85}%` }} />
                    </div>
                    <span className="stats-month">{m.short}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="stats-panel">
              <h2>Próximos 7 días</h2>
              <p className="stats-note">Entregas, retiros y camión</p>
              {upcoming.length === 0 ? (
                <p className="list-empty">No hay nada programado</p>
              ) : (
                <ul className="stats-upcoming">
                  {upcoming.map((e) => (
                    <li key={e.id}>
                      <span className={`stats-tag is-${e.kind}`}>{e.type}</span>
                      <strong>{e.name}</strong>
                      <span>{formatDateTime(e.when)} · {e.holder}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="stats-panel">
            <div className="stats-panel-head">
              <h2>Por titular</h2>
              <div className="list-tabs">
                <button type="button" aria-pressed={period === "month"} onClick={() => setPeriod("month")}>
                  Este mes
                </button>
                <button type="button" aria-pressed={period === "all"} onClick={() => setPeriod("all")}>
                  Todo
                </button>
              </div>
            </div>
            {byHolder.length === 0 ? (
              <p className="list-empty">No hay alquileres en este periodo</p>
            ) : (
              <table className="stats-table">
                <thead>
                  <tr><th>Titular</th><th>Alquileres</th><th>Camión</th><th>Total</th></tr>
                </thead>
                <tbody>
                  {byHolder.map((h) => (
                    <tr key={h.id}>
                      <td>{h.name}</td>
                      <td>{h.rentals}</td>
                      <td>{h.trucks}</td>
                      <td>{money(h.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default Stats;
