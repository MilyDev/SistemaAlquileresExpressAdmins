import "./DateTimeField.css";

// "21:00" → "9:00 p. m."
const timeLabel = (time) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
};

// Horas cada 30 minutos
const TIMES = Array.from({ length: 48 }, (_, i) =>
  `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`
);

// Fecha y hora por separado; se guardan juntas como "AAAA-MM-DDTHH:mm"
function DateTimeField({ label, value, minDate, onChange }) {
  const [date = "", time = ""] = value.split("T");
  // Conserva horas como 10:15 de registros ya guardados
  const options = time && !TIMES.includes(time) ? [...TIMES, time].sort() : TIMES;

  return (
    <fieldset className="datetime">
      <legend>{label}</legend>
      <input type="date" aria-label={`Fecha de ${label.toLowerCase()}`} value={date} min={minDate}
        onChange={(e) => onChange(`${e.target.value}T${time}`)} />
      <select aria-label={`Hora de ${label.toLowerCase()}`} value={time}
        onChange={(e) => onChange(`${date}T${e.target.value}`)}>
        <option value="">Hora</option>
        {options.map((t) => <option key={t} value={t}>{timeLabel(t)}</option>)}
      </select>
    </fieldset>
  );
}

export default DateTimeField;
