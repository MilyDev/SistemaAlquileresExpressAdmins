
const nodemailer = require("nodemailer");

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

function createEmailHtml(subject, message) {
  const lines = message
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const intro = lines[0] || "Se ha registrado una nueva operación.";
  const contentLines = lines.slice(1);

  const content = contentLines.map((line) => {
    if (line.startsWith("- ")) {
      return `
        <tr>
          <td colspan="2" style="padding:10px 12px;
            border-bottom:1px solid #E1EAE3;
            color:#52685A; font-size:14px;
            font-family:'Poppins',Arial,sans-serif;">
            ${escapeHtml(line.substring(2))}
          </td>
        </tr>
      `;
    }

    const separator = line.indexOf(":");

    if (separator !== -1) {
      const label = line.substring(0, separator).trim();
      const value = line.substring(separator + 1).trim();

      if (!value) {
        return `
          <tr>
            <td colspan="2" style="padding:16px 12px 7px;
              color:#52785D; font-size:12px;
              font-weight:bold; letter-spacing:1px;">
              ${escapeHtml(label)}
            </td>
          </tr>
        `;
      }

      if (/^total$/i.test(label)) {
        return `
          <tr>
            <td style="padding:16px 12px;
              background:#EAF2EC; border-radius:8px 0 0 8px;
              color:#315B40; font-weight:bold;">
              TOTAL
            </td>
            <td align="right" style="padding:16px 12px;
              background:#EAF2EC; border-radius:0 8px 8px 0;
              color:#315B40; font-size:22px; font-weight:bold;">
              ${escapeHtml(value)}
            </td>
          </tr>
        `;
      }

      const isCost = /subtotal|transporte/i.test(label);

      return `
        <tr>
          <td style="padding:10px 12px;
            border-bottom:1px solid #E1EAE3;
            color:${isCost ? "#52785D" : "#77847A"};
            font-size:14px;">
            ${escapeHtml(label)}
          </td>
          <td align="right" style="padding:10px 12px;
            border-bottom:1px solid #E1EAE3;
            color:#344B3A; font-size:14px; font-weight:bold;">
            ${escapeHtml(value)}
          </td>
        </tr>
      `;
    }

    return `
      <tr>
        <td colspan="2" style="padding:9px 12px;
          color:#66756A; font-size:14px;">
          ${escapeHtml(line)}
        </td>
      </tr>
    `;
  }).join("");

  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">

      <style type="text/css">
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap');

        body, table, td, p, h1, h2 {
          font-family: 'Poppins', Arial, Helvetica, sans-serif;
        }
      </style>

      <title>${escapeHtml(subject)}</title>
    </head>

    <body style="margin:0; padding:25px 10px;
      background:#F4F7F4;
      font-family:'Poppins',Arial,Helvetica,sans-serif;">

      <table role="presentation" width="100%" cellspacing="0"
        cellpadding="0" border="0"
        style="font-family:'Poppins',Arial,sans-serif;">
        <tr>
          <td align="center">

            <table role="presentation" width="100%" cellspacing="0"
              cellpadding="0" border="0"
              style="max-width:600px; background:#FFFFFF;
              border-radius:14px; overflow:hidden;
              font-family:'Poppins',Arial,sans-serif;">

              <tr>
                <td align="center" style="padding:32px 20px;
                  background:#EAF2EC; border-bottom:1px solid #DCE8DF;">

                  <p style="margin:8px 0 0; color:#64866F;
                    font-size:11px; font-weight:500;
                    letter-spacing:2px;">
                    ALQUILERES MARCELLA
                  </p>

                </td>
              </tr>

              <tr>
                <td style="padding:30px 25px 15px;">

                  <h2 style="margin:0 0 12px; color:#315B40;
                    font-size:21px; font-weight:600;">
                    ${escapeHtml(subject)}
                  </h2>

                  <p style="margin:0; color:#77847A;
                    font-size:14px; line-height:1.8;">
                    ${escapeHtml(intro)}
                  </p>

                </td>
              </tr>

              <tr>
                <td style="padding:10px 25px 30px;">

                  <table role="presentation" width="100%"
                    cellspacing="0" cellpadding="0" border="0"
                    style="border:1px solid #E1EAE3;
                    border-radius:10px; overflow:hidden;">

                    ${content}

                  </table>

                </td>
              </tr>

              <tr>
                <td align="center" style="padding:22px;
                  background:#EAF2EC;">

                  <p style="margin:0; color:#315B40;
                    font-size:13px; font-weight:600;">
                    SisAlquileres · Alquileres Express Marcella
                  </p>

                  <p style="margin:7px 0 0; color:#64866F;
                    font-size:11px;">
                    Notificación automática del sistema.
                  </p>

                </td>
              </tr>

            </table>

          </td>
        </tr>
      </table>

    </body>
    </html>
  `;
}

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
    html: createEmailHtml(subject, message),
  });
}

module.exports = sendNotification;
