const ordersService = require('../services/orders.service');

const createOrderFromCart = async (req, res, next) => {
  try {
    const result = await ordersService.createOrderFromCart(req.user.id);
    res.status(201).json({
      success: true,
      message: 'Pedido y reservas creados correctamente desde el carrito.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const checkout = async (req, res, next) => {
  try {
    const result = await ordersService.checkout(req.user.id);
    res.status(201).json({
      success: true,
      message: 'Checkout iniciado correctamente.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getOrderById = async (req, res, next) => {
  try {
    const order = await ordersService.getOrderByIdForBuyer(req.params.orderId, req.user.id);
    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

const cancelOrder = async (req, res, next) => {
  try {
    const result = await ordersService.cancelOrderForBuyer(req.params.orderId, req.user.id);
    res.status(200).json({
      success: true,
      message: result.cancelled
        ? 'Pedido cancelado y prendas liberadas de nuevo al catálogo.'
        : 'El pedido ya había sido cancelado anteriormente.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await ordersService.getMyBookings(req.user.id);
    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

const getAllBookings = async (req, res, next) => {
  try {
    const bookings = await ordersService.getAllBookings();
    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrderFromCart,
  checkout,
  getOrderById,
  cancelOrder,
  getMyBookings,
  getAllBookings,
};
