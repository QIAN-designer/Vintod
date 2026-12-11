const { z } = require('zod');

const askProductSchema = z.object({
  question: z.string().min(2, 'La pregunta debe tener al menos 2 caracteres').max(1000, 'La pregunta es demasiado larga'),
  product: z.object({
    id: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    price: z.union([z.number(), z.string()]).optional(),
    brand: z.string().optional(),
    category: z.string().optional(),
    size: z.string().optional(),
    condition: z.string().optional(),
    color: z.string().optional(),
    sellerName: z.string().optional(),
    visits: z.number().optional()
  }).passthrough().optional().default({}),
  products: z.array(z.any()).optional().default([]),
  filters: z.record(z.any()).optional().default({}),
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string()
    })
  ).optional().default([])
});

const askCatalogSchema = z.object({
  question: z.string().min(2, 'La pregunta debe tener al menos 2 caracteres').max(1000, 'La pregunta es demasiado larga'),
  products: z.array(z.any()).optional().default([]),
  filters: z.record(z.any()).optional().default({}),
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string()
    })
  ).optional().default([])
});

const summarizeReviewsSchema = z.object({
  username: z.string().optional(),
  ratingAverage: z.number().min(0).max(5).optional(),
  ratingCount: z.number().int().min(0).optional(),
  reviews: z
    .array(
      z.object({
        rating: z.number().int().min(1).max(5),
        comment: z.string().optional().default(''),
        author: z.string().optional(),
        createdAt: z.string().optional(),
      })
    )
    .min(1, 'Se necesita al menos una valoración para generar un resumen'),
});

const verificationEmailSchema = z.object({
  username: z.string().min(1, 'El username es obligatorio').max(60),
  city: z.string().max(80).optional().default(''),
});

module.exports = {
  askProductSchema,
  askCatalogSchema,
  summarizeReviewsSchema,
  verificationEmailSchema,
};
