const AppError = require('./utils/appError');
const cartRepo = require('../repos/cart.repo');
const conversationsRepo = require('../repos/conversations.repo');

const formatCart = (cart) => {
  const items = (cart.items || []).map((item) => {
    const variant = item.variant;
    const product = variant?.product;
    const coverImg =
      variant?.images?.find((img) => img.isCover)?.url ||
      variant?.images?.[0]?.url ||
      null;

    return {
      id: item.id,
      id_cart: item.id_cart,
      id_variant: item.id_variant,
      quantity: item.quantity,
      price: item.price,
      subtotal: Number((item.quantity * item.price).toFixed(2)),
      variant: variant
        ? {
            id: variant.id,
            size: variant.size,
            color: variant.color,
            condition: variant.condition,
            price: variant.price,
            stock: variant.stock,
            image: coverImg,
          }
        : null,
      product: product
        ? {
            id: product.id,
            title: product.title,
            slug: product.slug,
            status: product.status,
            brand: product.brand?.name || 'Vintage',
            category: product.category?.name || '',
            seller: {
              id: product.seller?.id || product.sellerId,
              username:
                product.seller?.profile?.username ||
                product.seller?.email?.split('@')[0] ||
                'vendedor',
              avatarUrl: product.seller?.profile?.avatarUrl || null,
            },
          }
        : null,
    };
  });

  return {
    id: cart.id,
    id_user: cart.id_user,
    total_price: cart.total_price,
    total_items: cart.total_items,
    updatedAt: cart.updatedAt,
    items,
  };
};

const getMyCart = async (userId) => {
  const cart = await cartRepo.findOrCreateCartByUserId(userId);
  return formatCart(cart);
};

const addItem = async (userId, { id_variant, quantity = 1 }) => {
  return await cartRepo.withCartLock(userId, async (cart) => {
    const variant = await cartRepo.findVariantWithProduct(id_variant);
    if (!variant || !variant.isActive || !variant.product || !variant.product.isActive || variant.product.deletedAt) {
      throw new AppError('La variante del producto no existe o no está disponible.', 404);
    }

    if (variant.product.status !== 'available') {
      throw new AppError('Esta prenda ya no está disponible para añadir al carrito.', 400);
    }

    if (variant.product.sellerId === userId) {
      throw new AppError('No puedes añadir tus propias prendas al carrito.', 400);
    }

    if (variant.stock < 1) {
      throw new AppError('Esta prenda no tiene stock disponible.', 400);
    }

    const existingItem = await cartRepo.findCartItem(cart.id, id_variant);

    const newQuantity = existingItem ? existingItem.quantity + quantity : quantity;
    if (newQuantity > variant.stock) {
      throw new AppError(
        `No hay suficiente stock disponible (stock máximo: ${variant.stock}).`,
        400
      );
    }

    // Si existe una oferta aceptada para este comprador y producto, aplicar agreedPrice automáticamente
    const agreedConv = await conversationsRepo.findAgreedConversationForBuyerAndProduct(
      userId,
      variant.productId
    );
    const effectivePrice =
      agreedConv && typeof agreedConv.agreedPrice === 'number' && agreedConv.agreedPrice > 0
        ? agreedConv.agreedPrice
        : variant.price;

    if (existingItem) {
      await cartRepo.updateCartItem(cart.id, id_variant, {
        quantity: newQuantity,
        price: effectivePrice,
      });
    } else {
      await cartRepo.createCartItem({
        id_cart: cart.id,
        id_variant,
        quantity: newQuantity,
        price: effectivePrice,
      });
    }

    const updatedCart = await cartRepo.recalculateCartTotals(cart.id);
    return formatCart(updatedCart);
  });
};

const updateItemQuantity = async (userId, variantId, quantity) => {
  return await cartRepo.withCartLock(userId, async (cart) => {
    const existingItem = await cartRepo.findCartItem(cart.id, variantId);

    if (!existingItem) {
      throw new AppError('Este producto no se encuentra en tu carrito.', 404);
    }

    const variant = await cartRepo.findVariantWithProduct(variantId);
    if (!variant || !variant.isActive || !variant.product || variant.product.deletedAt) {
      throw new AppError('La variante ya no está disponible.', 404);
    }

    if (quantity > variant.stock) {
      throw new AppError(
        `No hay suficiente stock disponible (stock máximo: ${variant.stock}).`,
        400
      );
    }

    const agreedConv = await conversationsRepo.findAgreedConversationForBuyerAndProduct(
      userId,
      variant.productId
    );
    const effectivePrice =
      agreedConv && typeof agreedConv.agreedPrice === 'number' && agreedConv.agreedPrice > 0
        ? agreedConv.agreedPrice
        : variant.price;

    await cartRepo.updateCartItem(cart.id, variantId, {
      quantity,
      price: effectivePrice,
    });

    const updatedCart = await cartRepo.recalculateCartTotals(cart.id);
    return formatCart(updatedCart);
  });
};

const removeItem = async (userId, variantId) => {
  return await cartRepo.withCartLock(userId, async (cart) => {
    const existingItem = await cartRepo.findCartItem(cart.id, variantId);

    if (!existingItem) {
      throw new AppError('Este producto no se encuentra en tu carrito.', 404);
    }

    await cartRepo.deleteCartItem(cart.id, variantId);
    const updatedCart = await cartRepo.recalculateCartTotals(cart.id);
    return formatCart(updatedCart);
  });
};

const clearCart = async (userId) => {
  return await cartRepo.withCartLock(userId, async (cart) => {
    await cartRepo.clearCartItems(cart.id);
    const updatedCart = await cartRepo.recalculateCartTotals(cart.id);
    return formatCart(updatedCart);
  });
};

module.exports = {
  getMyCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
};
