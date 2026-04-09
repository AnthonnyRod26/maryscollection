const express = require('express');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.userId }).populate('items.product');
    res.json(cart || { user: req.userId, items: [] });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo obtener el carrito', error: error.message });
  }
});

router.post('/add', async (req, res) => {
  try {
    const { productId, quantity = 1, selectedSize = '', selectedColor = '' } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    let cart = await Cart.findOne({ user: req.userId });
    if (!cart) {
      cart = await Cart.create({ user: req.userId, items: [] });
    }

    const existingItem = cart.items.find((item) => item.product.toString() === productId);
    if (existingItem) {
      existingItem.quantity += Number(quantity);
      existingItem.selectedSize = selectedSize || existingItem.selectedSize;
      existingItem.selectedColor = selectedColor || existingItem.selectedColor;
    } else {
      cart.items.push({ product: productId, quantity, selectedSize, selectedColor });
    }

    await cart.save();
    await cart.populate('items.product');

    res.status(201).json({ message: 'Producto agregado al carrito', cart });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo agregar al carrito', error: error.message });
  }
});

router.put('/update/:productId', async (req, res) => {
  try {
    const { quantity } = req.body;
    const cart = await Cart.findOne({ user: req.userId });

    if (!cart) {
      return res.status(404).json({ message: 'Carrito no encontrado' });
    }

    const item = cart.items.find((cartItem) => cartItem.product.toString() === req.params.productId);
    if (!item) {
      return res.status(404).json({ message: 'Producto no encontrado en el carrito' });
    }

    item.quantity = Math.max(1, Number(quantity || 1));
    await cart.save();
    await cart.populate('items.product');

    res.json({ message: 'Carrito actualizado correctamente', cart });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo actualizar el carrito', error: error.message });
  }
});

router.delete('/:productId', async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.userId });

    if (!cart) {
      return res.status(404).json({ message: 'Carrito no encontrado' });
    }

    cart.items = cart.items.filter((item) => item.product.toString() !== req.params.productId);
    await cart.save();
    await cart.populate('items.product');

    res.json({ message: 'Producto eliminado del carrito', cart });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo eliminar el producto del carrito', error: error.message });
  }
});

module.exports = router;
