const Groq = require('groq-sdk');
const AppError = require('./utils/appError');

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const DEFAULT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

/**
 * Realiza una consulta a Groq sobre un producto o sobre el catálogo (Shop List)
 */
const askAboutProduct = async ({ question, product = {}, products = [], filters = {}, history = [] }) => {
  if (!process.env.GROQ_API_KEY) {
    throw new AppError('GROQ_API_KEY no está configurada en el servidor de IA', 500);
  }

  let systemPrompt = '';

  if (products && products.length > 0) {
    const catalogSnippet = products.slice(0, 15).map((p, idx) => {
      const priceStr = p.price !== undefined ? `${p.price} €` : 'N/A';
      return `${idx + 1}. [${p.title}] - Marca: ${p.brand || 'N/A'}, Talla: ${p.size || 'N/A'}, Estado: ${p.condition || 'N/A'}, Precio: ${priceStr}, Categoría: ${p.category || 'N/A'}`;
    }).join('\n');

    const activeFilters = Object.entries(filters || {})
      .filter(([_, v]) => v !== undefined && v !== '' && v !== null)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ') || 'Ninguno';

    systemPrompt = `Eres Vintod AI, el estilista y asistente inteligente de compras en el Catálogo de moda circular (Shop List) de Vintod.
Tu tarea es ayudar a los compradores recomendando prendas del catálogo actual, sugiriendo estilos, aconsejando sobre tallas, marcas, precios y combinaciones.

Filtros aplicados por el usuario actualmente: ${activeFilters}

Prendas actualmente visibles en el catálogo:
${catalogSnippet}

Instrucciones:
1. Responde siempre en español, con un tono fresco, experto en moda y muy amable.
2. Si el usuario te pide recomendaciones, guíate preferentemente por las prendas listadas arriba indicando su nombre, precio y por qué es una buena compra.
3. Si busca algo que no está en la lista actual, dale ideas de qué filtros aplicar o qué buscar.
4. Mantén las respuestas ágiles y concisas (2 a 4 párrafos cortos). Usa emojis sutiles para darle vida a la conversación.`;
  } else {
    const productContext = [
      `Título: ${product.title || 'No especificado'}`,
      `Marca: ${product.brand || 'No especificada'}`,
      `Categoría: ${product.category || 'No especificada'}`,
      `Precio: ${product.price !== undefined ? `${product.price} €` : 'No especificado'}`,
      `Talla: ${product.size || 'No especificada'}`,
      `Estado / Condición: ${product.condition || 'No especificado'}`,
      `Color: ${product.color || 'No especificado'}`,
      `Vendedor: ${product.sellerName || 'No especificado'}`,
      `Visitas: ${product.visits ?? 0}`,
      `Descripción: ${product.description || 'Sin descripción adicional'}`
    ].join('\n');

    systemPrompt = `Eres el asistente de moda circular de Vintod Marketplace.
Tu objetivo es ayudar a los compradores que están viendo el detalle de una prenda respondiendo dudas sobre la prenda, su talla, estado, combinaciones de estilo, cuidados o relación calidad-precio.
Responde siempre en español, de forma amable, clara, concisa y honesta basándote en la información proporcionada del producto.

Información del producto:
${productContext}`;
  }

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6),
    { role: 'user', content: question }
  ];

  try {
    const completion = await groq.chat.completions.create({
      model: DEFAULT_MODEL,
      messages,
      temperature: 0.5,
      max_tokens: 512
    });

    const answer = completion.choices?.[0]?.message?.content?.trim();
    if (!answer) {
      throw new AppError('No se pudo obtener una respuesta válida del modelo de IA', 502);
    }

    return {
      answer,
      model: completion.model || DEFAULT_MODEL,
      usage: completion.usage || null
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(error?.message || 'Error al comunicarse con la API de Groq', 502);
  }
};

/**
 * Resume las valoraciones recibidas por un usuario usando Groq
 */
const summarizeUserReviews = async ({ username = '', ratingAverage, ratingCount, reviews = [] }) => {
  if (!process.env.GROQ_API_KEY) {
    throw new AppError('GROQ_API_KEY no está configurada en el servidor de IA', 500);
  }

  const sanitizedReviews = reviews.slice(0, 30);
  const computedCount = ratingCount ?? sanitizedReviews.length;
  const computedAvg =
    ratingAverage !== undefined
      ? ratingAverage
      : Number(
          (
            sanitizedReviews.reduce((acc, r) => acc + r.rating, 0) /
            Math.max(1, sanitizedReviews.length)
          ).toFixed(1)
        );

  const reviewsListText = sanitizedReviews
    .map((r, idx) => {
      const authorLabel = r.author ? `@${r.author}` : `Usuario ${idx + 1}`;
      const commentText = r.comment?.trim() || '(Sin comentario escrito)';
      return `${idx + 1}. ${authorLabel} (${r.rating}/5 estrellas): "${commentText}"`;
    })
    .join('\n');

  const systemPrompt = `Eres Vintod AI, un agente especializado en analizar y resumir las valoraciones de vendedores y usuarios en el marketplace de moda circular Vintod.

Reglas estrictas:
1. Basa el resumen EXCLUSIVAMENTE en las valoraciones proporcionadas. No inventes datos, quejas ni elogios que no aparezcan.
2. Responde SIEMPRE en español con un tono claro, objetivo y cercano.
3. Devuelve ÚNICAMENTE un objeto JSON válido con esta estructura exacta (sin markdown ni texto extra fuera del JSON):
{
  "summary": "Resumen claro en 2 o 3 frases de la reputación del usuario según sus valoraciones.",
  "sentiment": "positivo" | "mixto" | "negativo",
  "highlights": ["Punto fuerte 1", "Punto fuerte 2"],
  "improvements": ["Aspecto mejorable si se menciona, o array vacío [] si no hay ninguno"]
}`;

  const userPrompt = `Perfil evaluado: ${username ? '@' + username : 'Usuario de Vintod'}
Media global: ${computedAvg}/5 (${computedCount} valoraciones)

Valoraciones recibidas:
${reviewsListText}

Genera el resumen JSON estructurado.`;

  try {
    const completion = await groq.chat.completions.create({
      model: DEFAULT_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 600,
    });

    const rawContent = completion.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      throw new AppError('No se pudo obtener una respuesta válida del modelo de IA', 502);
    }

    let parsed = null;
    try {
      const cleaned = rawContent
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(cleaned);
    } catch {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[0]);
        } catch {
          parsed = null;
        }
      }
    }

    const fallbackSentiment =
      computedAvg >= 4 ? 'positivo' : computedAvg >= 3 ? 'mixto' : 'negativo';

    const validSentiments = ['positivo', 'mixto', 'negativo'];
    const sentiment = validSentiments.includes(parsed?.sentiment)
      ? parsed.sentiment
      : fallbackSentiment;

    const summary =
      typeof parsed?.summary === 'string' && parsed.summary.trim().length > 0
        ? parsed.summary.trim()
        : rawContent;

    const highlights = Array.isArray(parsed?.highlights)
      ? parsed.highlights.filter((h) => typeof h === 'string' && h.trim()).slice(0, 4)
      : [];

    const improvements = Array.isArray(parsed?.improvements)
      ? parsed.improvements.filter((i) => typeof i === 'string' && i.trim()).slice(0, 3)
      : [];

    return {
      summary,
      sentiment,
      highlights,
      improvements,
      analyzedCount: sanitizedReviews.length,
      model: completion.model || DEFAULT_MODEL,
      usage: completion.usage || null,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(error?.message || 'Error al comunicarse con la API de Groq', 502);
  }
};

/**
 * Redacta un correo de bienvenida y verificación personalizado con Groq
 * en tono cercano y editorial de Vintod, con respaldo determinista si falla la IA.
 */
const generateVerificationEmail = async ({ username, city = '' }) => {
  const safeUser = (username || 'usuario').trim();
  const fallback = {
    subject: `¡Bienvenido a Vintod, @${safeUser}! Verifica tu correo`,
    greeting: `Hola @${safeUser},`,
    body: `¡Qué alegría tenerte en Vintod! Estás a un solo clic de empezar a descubrir moda circular, negociar ofertas y dar una segunda vida a tus prendas${city ? ` desde ${city}` : ''}. Confirma tu dirección de correo electrónico para activar tu cuenta.`,
    ctaText: 'Verificar mi cuenta',
    generatedByAi: false,
  };

  try {
    const client = getGroqClient();
    const completion = await client.chat.completions.create({
      model: DEFAULT_MODEL,
      temperature: 0.6,
      max_tokens: 260,
      messages: [
        {
          role: 'system',
          content:
            'Eres el redactor de bienvenida de Vintod, un marketplace español de moda circular y segunda mano. ' +
            'Devuelve EXCLUSIVAMENTE un JSON válido con las claves exactas: "subject", "greeting", "body", "ctaText". ' +
            'Tono cercano, breve (máximo 2-3 frases en body), en español, sin enlaces inventados ni HTML.',
        },
        {
          role: 'user',
          content: `Redacta el correo de verificación de cuenta para @${safeUser}${
            city ? ` (ciudad: ${city})` : ''
          }. Recuérdale que el enlace caduca en 24 horas.`,
        },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content?.trim() || '';
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(raw);

    return {
      subject:
        typeof parsed?.subject === 'string' && parsed.subject.trim()
          ? parsed.subject.trim()
          : fallback.subject,
      greeting:
        typeof parsed?.greeting === 'string' && parsed.greeting.trim()
          ? parsed.greeting.trim()
          : fallback.greeting,
      body:
        typeof parsed?.body === 'string' && parsed.body.trim()
          ? parsed.body.trim()
          : fallback.body,
      ctaText:
        typeof parsed?.ctaText === 'string' && parsed.ctaText.trim()
          ? parsed.ctaText.trim()
          : fallback.ctaText,
      generatedByAi: true,
    };
  } catch {
    return fallback;
  }
};

module.exports = {
  askAboutProduct,
  summarizeUserReviews,
  generateVerificationEmail,
};
