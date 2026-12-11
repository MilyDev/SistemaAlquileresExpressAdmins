// Límites de los formularios: cambialos aquí
export const LIMITS = {
  personName: 60,
  productName: 50,
  description: 200,
  address: 150,
  phone: 8,
  price: 10000,
  quantity: 10000,
};

// Letras (con tildes y ñ), espacios, punto, apóstrofo y guion
const PERSON_NAME = /^[\p{L}\p{M} .'-]+$/u;

// Devuelve el mensaje de error, o "" si el nombre está bien
export function personNameError(value, who) {
  const name = value.trim();
  if (name.length < 3) return `El nombre del ${who} debe tener al menos 3 letras`;
  if (name.length > LIMITS.personName) {
    return `El nombre del ${who} no puede pasar de ${LIMITS.personName} caracteres`;
  }
  if (!PERSON_NAME.test(name)) return `El nombre del ${who} solo puede tener letras`;
  return "";
}

// Deja solo números, máximo 8. Quita el 503 si pegan el número con código de país
export function cleanPhone(value) {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("503")) digits = digits.slice(3);
  return digits.slice(0, LIMITS.phone);
}
