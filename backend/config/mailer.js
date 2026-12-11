
const nodemailer = require("nodemailer");

async function sendNotification(subject, message) {
  const user = process.env.GMAIL_USER;
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");

  const recipients = (process.env.NOTIFICATION_EMAILS || "")
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);

  if (!user || !appPassword) {
    throw new Error("Faltan las credenciales de Gmail en las variables de entorno");
  }

  if (recipients.length === 0) {
    throw new Error("No hay destinatarios configurados para las notificaciones");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user,
      pass: appPassword,
    },
  });

  return transporter.sendMail({
    from: `"SisAlquileres" <${user}>`,
    to: recipients,
    subject,
    text: message,
  });
}

module.exports = sendNotification;
