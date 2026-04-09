const express = require('express');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const filter = req.userRole === 'admin' ? {} : { user: req.userId };
    const orders = await Order.find(filter)
      .populate('user', 'name email')
      .populate('items.product', 'name image')
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'No se pudieron obtener las órdenes', error: error.message });
  }
});

router.post('/checkout', async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.userId }).populate('items.product');

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ message: 'El carrito está vacío' });
    }

    const items = cart.items.map((item) => ({
      product: item.product._id,
      name: item.product.name,
      quantity: item.quantity,
      priceAtPurchase: item.product.price,
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor
    }));

    const total = items.reduce((sum, item) => sum + item.quantity * item.priceAtPurchase, 0);

    const order = await Order.create({
      user: req.userId,
      items,
      total,
      shippingAddress: req.body.shippingAddress || {}
    });

    cart.items = [];
    await cart.save();

    res.status(201).json({ message: 'Compra realizada correctamente', order });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo completar la compra', error: error.message });
  }
});

module.exports = router;
