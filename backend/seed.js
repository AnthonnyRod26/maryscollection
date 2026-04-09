const mongoose = require('mongoose');
const connectDB = require('./db');
const User = require('./models/User');
const Product = require('./models/Product');

const defaultUsers = [
  {
    name: 'Administrador',
    email: 'admin@marys.com',
    password: 'admin123',
    role: 'admin'
  },
  {
    name: 'Usuario Demo',
    email: 'usuario@example.com',
    password: 'user123',
    role: 'user'
  }
];

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const defaultProducts = [
  {
    name: 'Zapatillas Runner Air Pro',
    description: 'Zapatillas deportivas ligeras con tecnología breathable y suela de espuma para máximo confort',
    price: 79.99,
    originalPrice: 99.99,
    stock: 15,
    category: 'Hombres',
    brand: 'Nike',
    image: 'https://via.placeholder.com/240x180?text=Zapatillas+Running',
    soldCount: 145,
    rating: 4.8,
    reviews: 32,
    sizes: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'],
    colors: ['Negro', 'Blanco', 'Azul', 'Rojo'],
    material: 'Mesh + Caucho',
    bestseller: true,
    publishedAt: daysAgo(45)
  },
  {
    name: 'Chaqueta Premium Wool',
    description: 'Chaqueta elegante de lana pura para ocasiones formales con excelente acabado',
    price: 129.99,
    originalPrice: 159.99,
    stock: 8,
    category: 'Mujeres',
    brand: 'Zara',
    image: 'https://via.placeholder.com/240x180?text=Chaqueta+Wool',
    soldCount: 43,
    rating: 4.9,
    reviews: 18,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Negro', 'Gris', 'Beige', 'Azul Marino'],
    material: 'Lana 100%',
    bestseller: false,
    publishedAt: daysAgo(18)
  },
  {
    name: 'Camiseta Básica Algodón',
    description: 'Camiseta cómoda de algodón puro, ideal para uso diario con secado rápido',
    price: 19.99,
    originalPrice: 29.99,
    stock: 50,
    category: 'Unisex',
    brand: 'Adidas',
    image: 'https://via.placeholder.com/240x180?text=Camiseta+Basica',
    soldCount: 267,
    rating: 4.6,
    reviews: 89,
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Blanco', 'Negro', 'Gris', 'Azul', 'Rojo', 'Verde'],
    material: 'Algodón 100%',
    bestseller: true,
    publishedAt: daysAgo(7)
  }
];

const seedDefaults = async () => {
  const usersCount = await User.countDocuments();
  if (usersCount === 0) {
    for (const userData of defaultUsers) {
      const user = new User(userData);
      await user.save();
    }
    console.log('🌱 Usuarios por defecto creados');
  }

  const productsCount = await Product.countDocuments();
  if (productsCount === 0) {
    await Product.insertMany(defaultProducts);
    console.log('🌱 Productos por defecto creados');
  }
};

module.exports = seedDefaults;
module.exports.defaultProducts = defaultProducts;

if (require.main === module) {
  (async () => {
    await connectDB();
    await seedDefaults();
    await mongoose.connection.close();
    console.log('✅ Seed finalizado');
  })();
}
