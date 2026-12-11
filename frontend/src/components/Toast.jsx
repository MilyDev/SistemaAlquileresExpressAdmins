// Aviso con palomita verde (arriba a la derecha)
function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="toast" role="status">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
        strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M7.5 12.5l3 3 6-7" />
      </svg>
      <span>{message}</span>
    </div>
  );
}

export default Toast;
