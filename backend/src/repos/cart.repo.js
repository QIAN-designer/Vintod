const { prisma } = require('../config/db');

const cartInclude = {
  items: {
    orderBy: { createdAt: 'desc' },
    include: {
      variant: {
        include: {
          images: {
            orderBy: { sortOrder: 'asc' },
          },
          product: {
            include: {
              brand: true,
              category: true,
              seller: {
                select: {
                  id: true,
                  email: true,
                  profile: {
                    select: {
                      username: true,
                      avatarUrl: true,
                      city: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

const findOrCreateCartByUserId = async (userId) => {
  let cart = await prisma.cart.findUnique({
    where: { id_user: userId },
    include: cartInclude,
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        id_user: userId,
        total_price: 0,
        total_items: 0,
      },
      include: cartInclude,
    });
  }

  return cart;
};

const findCartById = async (cartId) => {
  return await prisma.cart.findUnique({
    where: { id: cartId },
    include: cartInclude,
  });
};

const findVariantWithProduct = async (variantId) => {
  return await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: {
      product: true,
    },
  });
};

const findCartItem = async (cartId, variantId) => {
  return await prisma.cartItem.findUnique({
    where: {
      id_cart_id_variant: {
        id_cart: cartId,
        id_variant: variantId,
      },
    },
  });
};

const createCartItem = async ({ id_cart, id_variant, quantity, price }) => {
  return await prisma.cartItem.create({
    data: {
      id_cart,
      id_variant,
      quantity,
      price,
    },
  });
};

const updateCartItem = async (cartId, variantId, { quantity, price }) => {
  return await prisma.cartItem.update({
    where: {
      id_cart_id_variant: {
        id_cart: cartId,
        id_variant: variantId,
      },
    },
    data: {
      quantity,
      price,
    },
  });
};

const deleteCartItem = async (cartId, variantId) => {
  return await prisma.cartItem.deleteMany({
    where: {
      id_cart: cartId,
      id_variant: variantId,
    },
  });
};

const clearCartItems = async (cartId) => {
  return await prisma.cartItem.deleteMany({
    where: { id_cart: cartId },
  });
};

const recalculateCartTotals = async (cartId) => {
  const items = await prisma.cartItem.findMany({
    where: { id_cart: cartId },
    select: { quantity: true, price: true },
  });

  const total_items = items.reduce((sum, item) => sum + item.quantity, 0);
  const total_price = Number(
    items.reduce((sum, item) => sum + item.quantity * item.price, 0).toFixed(2)
  );

  return await prisma.cart.update({
    where: { id: cartId },
    data: {
      total_items,
      total_price,
    },
    include: cartInclude,
  });
};

module.exports = {
  findOrCreateCartByUserId,
  findCartById,
  findVariantWithProduct,
  findCartItem,
  createCartItem,
  updateCartItem,
  deleteCartItem,
  clearCartItems,
  recalculateCartTotals,
};
