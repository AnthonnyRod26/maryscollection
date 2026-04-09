(() => {
  const API_PORT = '5000';
  const storedApiBase = localStorage.getItem('apiBaseUrl');
  const { protocol, hostname, port, origin } = window.location;

  const inferredApiBase = (() => {
    if (!hostname || protocol === 'file:') {
      return `http://localhost:${API_PORT}/api`;
    }

    if (port === API_PORT) {
      return `${origin}/api`;
    }

    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `${protocol}//${hostname}:${API_PORT}/api`;
    }

    if (protocol === 'https:') {
      return `${protocol}//${hostname}/api`;
    }

    return `${protocol}//${hostname}:${API_PORT}/api`;
  })();

  const API_BASE = (storedApiBase || inferredApiBase).replace(/\/$/, '');
  const COP_CONVERSION_RATE = 4000;
  const currencyFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  });

  const normalizePrice = (value) => {
    const amount = Number(value || 0);
    if (!Number.isFinite(amount)) {
      return 0;
    }

    return amount > 0 && amount < 1000 ? amount * COP_CONVERSION_RATE : amount;
  };

  const formatCOP = (value) => currencyFormatter.format(normalizePrice(value));

  const parseJSON = (value, fallback = null) => {
    try {
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  };

  const getId = (value) => value?._id || value?.id || value;

  const normalizeUser = (user) => {
    if (!user) return null;
    return {
      ...user,
      id: getId(user)
    };
  };

  const normalizeProduct = (product) => {
    if (!product) return null;
    return {
      ...product,
      id: getId(product)
    };
  };

  const normalizeOrder = (order) => {
    if (!order) return null;
    return {
      ...order,
      id: getId(order),
      user: normalizeUser(order.user),
      items: (order.items || []).map((item) => ({
        ...item,
        product: normalizeProduct(item.product),
        productId: getId(item.product) || item.productId
      }))
    };
  };

  const normalizeCart = (cart) => ({
    ...cart,
    items: (cart?.items || []).map((item) => ({
      ...item,
      product: normalizeProduct(item.product),
      productId: getId(item.product) || item.productId
    }))
  });

  const getCurrentUser = () => normalizeUser(parseJSON(localStorage.getItem('currentUser')));
  const getToken = () => localStorage.getItem('authToken');

  const saveSession = ({ token, user }) => {
    if (token) {
      localStorage.setItem('authToken', token);
    }
    if (user) {
      localStorage.setItem('currentUser', JSON.stringify(normalizeUser(user)));
    }
  };

  const clearSession = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
  };

  const setApiBaseUrl = (baseUrl) => {
    if (!baseUrl) return;
    localStorage.setItem('apiBaseUrl', baseUrl.replace(/\/$/, ''));
  };

  const clearApiBaseUrl = () => {
    localStorage.removeItem('apiBaseUrl');
  };

  async function request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response;

    try {
      response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
      });
    } catch (error) {
      throw new Error('No se pudo conectar con el servidor. Verifica que el backend esté iniciado.');
    }

    const rawText = await response.text();
    const data = rawText ? parseJSON(rawText, { message: rawText }) : {};

    if (!response.ok) {
      throw new Error(data.message || 'No se pudo completar la operación');
    }

    return data;
  }

  const api = {
    baseUrl: API_BASE,
    formatCOP,
    normalizePrice,
    getCurrentUser,
    getToken,
    saveSession,
    clearSession,
    setApiBaseUrl,
    clearApiBaseUrl,
    logout(redirect = 'login.html') {
      clearSession();
      window.location.href = redirect;
    },
    async requireAuth({ admin = false, redirect = 'login.html' } = {}) {
      const user = getCurrentUser();
      const token = getToken();

      if (!user || !token || (admin && user.role !== 'admin')) {
        window.location.href = redirect;
        return null;
      }

      return user;
    },
    async login(email, password) {
      const data = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      saveSession(data);
      return { ...data, user: normalizeUser(data.user) };
    },
    async register(payload) {
      const data = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      saveSession(data);
      return { ...data, user: normalizeUser(data.user) };
    },
    async getProfile() {
      const data = await request('/auth/me');
      if (data.user) {
        saveSession({ user: data.user });
      }
      return { ...data, user: normalizeUser(data.user) };
    },
    async getProducts(params = {}) {
      const query = new URLSearchParams(
        Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
      ).toString();
      const data = await request(`/products${query ? `?${query}` : ''}`);
      return Array.isArray(data) ? data.map(normalizeProduct) : [];
    },
    async getProduct(id) {
      const data = await request(`/products/${id}`);
      return normalizeProduct(data);
    },
    async createProduct(product) {
      const data = await request('/products', {
        method: 'POST',
        body: JSON.stringify(product)
      });
      return { ...data, product: normalizeProduct(data.product) };
    },
    async updateProduct(id, product) {
      const data = await request(`/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify(product)
      });
      return { ...data, product: normalizeProduct(data.product) };
    },
    async deleteProduct(id) {
      return request(`/products/${id}`, { method: 'DELETE' });
    },
    async getCart() {
      const data = await request('/cart');
      return normalizeCart(data);
    },
    async addToCart(payload) {
      const data = await request('/cart/add', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { ...data, cart: normalizeCart(data.cart) };
    },
    async updateCartItem(productId, quantity) {
      const data = await request(`/cart/update/${productId}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity })
      });
      return { ...data, cart: normalizeCart(data.cart) };
    },
    async removeCartItem(productId) {
      const data = await request(`/cart/${productId}`, { method: 'DELETE' });
      return { ...data, cart: normalizeCart(data.cart) };
    },
    async getOrders() {
      const data = await request('/orders');
      return Array.isArray(data) ? data.map(normalizeOrder) : [];
    },
    async checkout(shippingAddress = {}) {
      const data = await request('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({ shippingAddress })
      });
      return { ...data, order: normalizeOrder(data.order) };
    },
    async getUsers() {
      const data = await request('/users');
      return Array.isArray(data) ? data.map(normalizeUser) : [];
    },
    async createAdmin(payload) {
      const data = await request('/users/admins', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { ...data, user: normalizeUser(data.user) };
    },
    async deleteUser(id) {
      return request(`/users/${id}`, { method: 'DELETE' });
    }
  };

  window.api = api;
  window.formatCOP = formatCOP;
  window.normalizePrice = normalizePrice;
  window.logout = () => api.logout();
})();
