const { Resend } = require('resend');

const AI_BASE_URL = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getFallbackCopy = (username, city) => ({
  subject: `¡Bienvenido a Vintod, @${username}! Verifica tu correo`,
  greeting: `Hola @${username},`,
  body: `¡Gracias por unirte a Vintod! Estás a un solo clic de empezar a comprar, vender y negociar moda circular${
    city ? ` desde ${city}` : ''
  }. Confirma tu correo electrónico para activar tu cuenta (el enlace caduca en 24 horas).`,
  ctaText: 'Verificar mi cuenta',
  generatedByAi: false,
});

const fetchAiVerificationCopy = async ({ username, city = '' }) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`${AI_BASE_URL}/api/ai/verification-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, city }),
      signal: controller.signal,
    });
    if (!res.ok) return getFallbackCopy(username, city);
    const json = await res.json();
    if (json?.success && json?.data?.subject && json?.data?.body) {
      return json.data;
    }
    return getFallbackCopy(username, city);
  } catch {
    return getFallbackCopy(username, city);
  } finally {
    clearTimeout(timeout);
  }
};

const buildHtmlTemplate = ({ greeting, body, ctaText, verifyUrl, generatedByAi }) => `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#f8f3ed;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 30px rgba(15,23,42,0.06);">
          <tr>
            <td style="background:#007782;padding:24px 32px;text-align:center;">
              <span style="font-size:24px;font-weight:900;letter-spacing:-0.5px;color:#ffffff;">Vintod</span>
              <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#cceef1;margin-top:4px;">
                Moda Circular &amp; Segunda Mano
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:800;color:#0f172a;">
                ${escapeHtml(greeting)}
              </h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#334155;">
                ${escapeHtml(body)}
              </p>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding:8px 0 24px 0;">
                    <a href="${escapeHtml(verifyUrl)}"
                       style="display:inline-block;background:#007782;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 32px;border-radius:9999px;">
                      ${escapeHtml(ctaText)}
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                Si el botón no funciona, copia y pega este enlace en tu navegador:<br />
                <a href="${escapeHtml(verifyUrl)}" style="color:#007782;word-break:break-all;">${escapeHtml(verifyUrl)}</a>
              </p>
              <hr style="border:none;border-top:1px solid #f1f5f9;margin:24px 0 16px 0;" />
              <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;">
                Este enlace caduca en 24 horas. Si no creaste una cuenta en Vintod, puedes ignorar este correo.
                ${generatedByAi ? ' · Redactado con Vintod IA' : ''}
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

const sendVerificationEmail = async ({ to, username, city = '', verifyUrl }) => {
  const copy = await fetchAiVerificationCopy({ username, city });
  const html = buildHtmlTemplate({ ...copy, verifyUrl });
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'Vintod <onboarding@resend.dev>').trim();

  if (!apiKey) {
    console.log('\n[EmailProvider] RESEND_API_KEY no configurada. Correo simulado en consola:');
    console.log(`  Para:    ${to}`);
    console.log(`  Asunto:  ${copy.subject}`);
    console.log(`  Enlace:  ${verifyUrl}\n`);
    return { sent: false, simulated: true, generatedByAi: copy.generatedByAi };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to,
      subject: copy.subject,
      html,
    });

    if (error) {
      console.error('[EmailProvider] Error enviando correo con Resend:', error);
      return { sent: false, error: error.message, generatedByAi: copy.generatedByAi };
    }

    return { sent: true, id: data?.id || null, generatedByAi: copy.generatedByAi };
  } catch (err) {
    console.error('[EmailProvider] Excepción enviando correo con Resend:', err.message);
    return { sent: false, error: err.message, generatedByAi: copy.generatedByAi };
  }
};

module.exports = {
  sendVerificationEmail,
};
