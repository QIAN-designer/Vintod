const { z } = require('zod');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const variantIdParamSchema = z.object({
  variantId: z.string().regex(objectIdRegex, 'El id_variant no es un ObjectId válido'),
});

const addCartItemSchema = z.object({
  id_variant: z.string().regex(objectIdRegex, 'El id_variant no es un ObjectId válido'),
  quantity: z
    .number({ message: 'La cantidad debe ser un número entero' })
    .int('La cantidad debe ser un número entero')
    .min(1, 'La cantidad mínima es 1')
    .optional()
    .default(1),
});

const updateCartItemSchema = z.object({
  quantity: z
    .number({ message: 'La cantidad debe ser un número entero' })
    .int('La cantidad debe ser un número entero')
    .min(1, 'La cantidad mínima es 1'),
});

module.exports = {
  variantIdParamSchema,
  addCartItemSchema,
  updateCartItemSchema,
};
