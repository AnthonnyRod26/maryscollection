require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./db');
const seedDefaults = require('./seed');
const mongoose = require('mongoose');
const os = require('os');

const app = express();
const frontendRoot = path.join(__dirname, '..');

// Middleware
app.use(cors());
app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '6mb' }));

app.use((req, res, next) => {
  if (req.path === '/backend' || req.path.startsWith('/backend/')) {
    return res.status(404).json({ message: 'Ruta no encontrada' });
  }

  next();
});

app.use(express.static(frontendRoot, {
  extensions: ['html'],
  index: 'index.html'
}));

// Rutas
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/users', require('./routes/users'));

// Ruta de prueba
app.get('/api/health', (req, res) => {
  res.json({
    message: '✅ Servidor funcionando correctamente',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'demo-mode'
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(frontendRoot, 'index.html'));
});

// Manejo de rutas no encontradas
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ message: 'Ruta no encontrada' });
  }

  return res.status(404).sendFile(path.join(frontendRoot, 'index.html'));
});

// Manejo global de errores
app.use((err, req, res, next) => {
  console.error(err.stack || err);

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      message: 'La imagen es demasiado pesada. Usa una imagen de hasta 2 MB.'
    });
  }

  res.status(500).json({ message: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

const getLocalNetworkIp = () => {
  const interfaces = os.networkInterfaces();

  for (const entries of Object.values(interfaces)) {
    for (const details of entries || []) {
      if (details.family === 'IPv4' && !details.internal) {
        return details.address;
      }
    }
  }

  return 'localhost';
};

const startServer = async () => {
  const dbConnection = await connectDB();

  if (dbConnection) {
    await seedDefaults();
  } else {
    console.log('🧪 El backend se ejecutará con datos demo locales para productos.');
  }

  app.listen(PORT, HOST, () => {
    const lanIp = getLocalNetworkIp();

    console.log(`
  🚀 Servidor iniciado en puerto ${PORT}
  📦 Mary's Collection - Backend
  🌐 Health check local: http://localhost:${PORT}/api/health
  📱 Health check red local: http://${lanIp}:${PORT}/api/health
  `);
  });
};

startServer();
