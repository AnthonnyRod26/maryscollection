const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const authMiddleware = require('../middleware/auth');
const seedDefaults = require('../seed');

const router = express.Router();

const fallbackProducts = (seedDefaults.defaultProducts || []).map((product, index) => ({
  ...JSON.parse(JSON.stringify(product)),
  _id: `demo-product-${index + 1}`,
  createdAt: new Date(),
  updatedAt: new Date()
}));

const isMongoReady = () => mongoose.connection.readyState === 1;
const normalizeId = (product) => String(product._id || product.id);

const getFilteredFallbackProducts = ({ category, brand, search, sort = 'newest', limit, recentDays }) => {
  let products = [...fallbackProducts];

  if (category) {
    products = products.filter((product) => product.category === category);
  }

  if (brand) {
    products = products.filter((product) => product.brand === brand);
  }

  if (search) {
    const searchValue = search.toLowerCase();
    products = products.filter((product) =>
      [product.name, product.description, product.category, product.brand]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(searchValue))
    );
  }

  const parsedRecentDays = Number.parseInt(recentDays, 10);
  if (Number.isFinite(parsedRecentDays) && parsedRecentDays > 0) {
    const sinceDate = new Date();
    sinceDate.setDate(sinceDate.getDate() - parsedRecentDays);
    products = products.filter((product) => new Date(product.publishedAt || product.createdAt) >= sinceDate);
  }

  switch (sort) {
    case 'bestsellers':
      products.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
      break;
    case 'price-low':
      products.sort((a, b) => (a.price || 0) - (b.price || 0));
      break;
    case 'price-high':
      products.sort((a, b) => (b.price || 0) - (a.price || 0));
      break;
    case 'newest':
    default:
      products.sort((a, b) => new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt));
      break;
  }

  const parsedLimit = Number.parseInt(limit, 10);
  if (Number.isFinite(parsedLimit) && parsedLimit > 0) {
    products = products.slice(0, parsedLimit);
  }

  return products;
};

const requireAdmin = (req, res, next) => {
  if (req.userRole !== 'admin') {
    return res.status(403).json({ message: 'Acceso solo para administradores' });
  }
  next();
};

router.get('/', async (req, res) => {
  try {
    const { category, brand, search, sort = 'newest', limit, recentDays } = req.query;

    if (!isMongoReady()) {
      return res.json(getFilteredFallbackProducts({ category, brand, search, sort, limit, recentDays }));
    }

    const filter = {};
    let sortOption = { publishedAt: -1, createdAt: -1 };

    if (category) {
      filter.category = category;
    }

    if (brand) {
      filter.brand = brand;
    }

    if (search) {
      filter.name = { $regex: search, $options: 'i' };
    }

    const parsedRecentDays = Number.parseInt(recentDays, 10);
    if (Number.isFinite(parsedRecentDays) && parsedRecentDays > 0) {
      const sinceDate = new Date();
      sinceDate.setDate(sinceDate.getDate() - parsedRecentDays);

      filter.$or = [
        { publishedAt: { $gte: sinceDate } },
        { publishedAt: { $exists: false }, createdAt: { $gte: sinceDate } }
      ];
    }

    switch (sort) {
      case 'bestsellers':
        sortOption = { soldCount: -1, rating: -1, publishedAt: -1, createdAt: -1 };
        break;
      case 'price-low':
        sortOption = { price: 1, createdAt: -1 };
        break;
      case 'price-high':
        sortOption = { price: -1, createdAt: -1 };
        break;
      case 'newest':
      default:
        sortOption = { publishedAt: -1, createdAt: -1 };
        break;
    }

    const parsedLimit = Number.parseInt(limit, 10);
    let query = Product.find(filter).sort(sortOption);

    if (Number.isFinite(parsedLimit) && parsedLimit > 0) {
      query = query.limit(parsedLimit);
    }

    const products = await query;
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'No se pudieron obtener los productos', error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!isMongoReady()) {
      const product = fallbackProducts.find((item) => normalizeId(item) === req.params.id);
      if (!product) {
        return res.status(404).json({ message: 'Producto no encontrado' });
      }

      return res.json(product);
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'No se pudo obtener el producto', error: error.message });
  }
});

router.post('/', authMiddleware, requireAdmin, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const product = {
        _id: `demo-product-${Date.now()}`,
        soldCount: 0,
        rating: 0,
        reviews: 0,
        publishedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...req.body
      };

      fallbackProducts.unshift(product);
      return res.status(201).json({ message: 'Producto creado correctamente (modo demo)', product });
    }

    const product = await Product.create(req.body);
    res.status(201).json({ message: 'Producto creado correctamente', product });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo crear el producto', error: error.message });
  }
});

router.put('/:id', authMiddleware, requireAdmin, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const index = fallbackProducts.findIndex((item) => normalizeId(item) === req.params.id);
      if (index === -1) {
        return res.status(404).json({ message: 'Producto no encontrado' });
      }

      fallbackProducts[index] = {
        ...fallbackProducts[index],
        ...req.body,
        updatedAt: new Date()
      };

      return res.json({ message: 'Producto actualizado correctamente (modo demo)', product: fallbackProducts[index] });
    }

    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    res.json({ message: 'Producto actualizado correctamente', product });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo actualizar el producto', error: error.message });
  }
});

router.delete('/:id', authMiddleware, requireAdmin, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const index = fallbackProducts.findIndex((item) => normalizeId(item) === req.params.id);
      if (index === -1) {
        return res.status(404).json({ message: 'Producto no encontrado' });
      }

      fallbackProducts.splice(index, 1);
      return res.json({ message: 'Producto eliminado correctamente (modo demo)' });
    }

    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    res.json({ message: 'Producto eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ message: 'No se pudo eliminar el producto', error: error.message });
  }
});

module.exports = router;
