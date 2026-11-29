/* =====================================================================
   TsD Technology — Sample Products & Database Layer (Firebase Connected)
   File: js/data.js   (loaded SECOND on every page)
   ===================================================================== */

/* ==================== PART 1: CATALOG (STARTER PRODUCTS) ==================== */
window.TSD_DATA = {
  "version": "2026-11-29-1",

  "categories": [
    { "id": "windows-office", "name": "Windows & Office" },
    { "id": "design-video", "name": "Design & Video Editing" },
    { "id": "antivirus-security", "name": "Antivirus & Security" },
    { "id": "vpn-cloud", "name": "VPN & Cloud" },
    { "id": "scripts-ai", "name": "Web Scripts & AI Tools" }
  ],

  "products": [
    {
      "id": "p-windows-11-pro",
      "title": "Windows 11 Pro Original Retail Key — Lifetime License",
      "category": "windows-office",
      "regularPrice": 2500,
      "salePrice": 1450,
      "rating": null,
      "description": "Retail license key to activate Windows 11 Pro on one PC.\nAfter your payment is verified, we send the key with activation steps.",
      "features": ["License key for one PC", "Activation instructions included", "Digital delivery after payment verification", "Help on WhatsApp"],
      "images": ["./assets/images/product-1.svg", "./assets/images/product-1-b.svg", "./assets/images/product-1-c.svg"]
    },
    {
      "id": "p-office-2021-pro",
      "title": "Microsoft Office 2021 Professional Plus — License Key",
      "category": "windows-office",
      "regularPrice": 3000,
      "salePrice": 1850,
      "rating": null,
      "description": "License key for Office 2021 Professional Plus on one Windows PC.\nDelivered digitally with installation and activation steps.",
      "features": ["License key for one Windows PC", "Word, Excel, PowerPoint, Outlook and more", "Installation guidance included", "Help on WhatsApp"],
      "images": ["./assets/images/product-2.svg", "./assets/images/product-2-b.svg", "./assets/images/product-2-c.svg"]
    },
    {
      "id": "p-total-security-1y",
      "title": "Total Security Antivirus — 1 Year, 1 Device",
      "category": "antivirus-security",
      "regularPrice": 1200,
      "salePrice": 750,
      "rating": null,
      "description": "One-year security subscription for a single device.\nReplace this sample text with the exact product and brand you sell.",
      "features": ["1 device, 12 months", "Activation code delivered digitally", "Setup guidance included", "Help on WhatsApp"],
      "images": ["./assets/images/product-3.svg", "./assets/images/product-3-b.svg", "./assets/images/product-3-c.svg"]
    }
  ]
};

/* ==================== PART 2: DATABASE LAYER (FIRESTORE + CACHE) ==================== */
function createTsdStore(catalog) {
  'use strict';
  var TsD = window.TsD = window.TsD || {};
  var config = window.TSD_CONFIG;
  var fbDb = window.TSD_DB;

  var KEYS = {
    users: 'tsd_users', session: 'tsd_session', products: 'tsd_products', version: 'tsd_catalog_version',
    orders: 'tsd_orders', cart: 'tsd_cart', settings: 'tsd_settings', guestOrders: 'tsd_guest_orders'
  };

  var memory = {};
  var storage = null;
  try {
    window.localStorage.setItem('tsd_test', '1');
    window.localStorage.removeItem('tsd_test');
    storage = window.localStorage;
  } catch (e) { storage = null; }

  function read(key, fallback) {
    try {
      var raw = storage ? storage.getItem(key) : memory[key];
      if (raw === null || raw === undefined) return fallback;
      var value = JSON.parse(raw);
      if (Array.isArray(fallback) && !Array.isArray(value)) return fallback;
      return value === null ? fallback : value;
    } catch (e) { return fallback; }
  }

  function write(key, value) {
    try {
      var raw = JSON.stringify(value);
      if (storage) storage.setItem(key, raw); else memory[key] = raw;
      return true;
    } catch (e) { return false; }
  }

  /* Triggers UI refresh across app.js / admin.js / profile.html when cloud data updates */
  function notifyDataUpdated(key) {
    try {
      window.dispatchEvent(new StorageEvent('storage', { key: key }));
      window.dispatchEvent(new CustomEvent('tsd:sync', { detail: { key: key } }));
    } catch (e) {}
  }

  /* ---------- Helpers ---------- */
  var util = {
    uid: function (prefix) {
      return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    },
    money: function (amount) { return config.currency + Number(amount || 0).toLocaleString('en-US'); },
    date: function (iso) {
      var d = new Date(iso);
      return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    },
    escape: function (text) {
      return String(text === null || text === undefined ? '' : text).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    safeImage: function (src) {
      var value = String(src || '').trim();
      if (/^(https?:\/\/|data:image\/|\.\/|\.\.\/|assets\/)/i.test(value)) return value;
      if (value && !/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
      return '';
    },
    intlPhone: function (number) {
      var digits = String(number || '').replace(/\D/g, '');
      if (digits.indexOf('00') === 0) digits = digits.slice(2);
      if (digits.charAt(0) === '0') digits = '88' + digits;
      return digits;
    },
    price: function (product) {
      var sale = product.salePrice;
      return (sale !== null && sale !== undefined && sale !== '' && Number(sale) < Number(product.regularPrice)) ? Number(sale) : Number(product.regularPrice);
    },
    discount: function (product) {
      var price = util.price(product);
      return price < product.regularPrice ? Math.round((1 - price / product.regularPrice) * 100) : 0;
    },
    categoryName: function (id) {
      var match = catalog.categories.filter(function (c) { return c.id === id; })[0];
      return match ? match.name : 'Software';
    }
  };

  /* ---------- Database (Local Cache + Cloud Firestore Sync) ---------- */
  var db = {
    keys: KEYS,
    isPersistent: !!storage,
    read: read,
    write: write,

    products: function () { return read(KEYS.products, []); },
    product: function (id) { return db.products().filter(function (p) { return p.id === id; })[0] || null; },
    saveProduct: function (product) {
      var list = db.products();
      var index = list.findIndex(function (p) { return p.id === product.id; });
      if (index > -1) list[index] = product; else list.unshift(product);
      write(KEYS.products, list);
      if (fbDb) {
        fbDb.collection('products').doc(product.id).set(product).catch(function (err) {
          console.error('Firestore product save error:', err);
        });
      }
      return true;
    },
    deleteProduct: function (id) {
      write(KEYS.products, db.products().filter(function (p) { return p.id !== id; }));
      if (fbDb) {
        fbDb.collection('products').doc(id).delete().catch(function (err) {
          console.error('Firestore product delete error:', err);
        });
      }
      return true;
    },

    users: function () { return read(KEYS.users, []); },
    saveUsers: function (users) { return write(KEYS.users, users); },

    orders: function () { return read(KEYS.orders, []); },
    addOrder: function (order) {
      var list = db.orders();
      list.unshift(order);
      write(KEYS.orders, list);
      if (fbDb) {
        fbDb.collection('orders').doc(order.id).set(order).catch(function (err) {
          console.error('Firestore order save error:', err);
        });
      }
      return true;
    },
    updateOrderStatus: function (id, status) {
      var list = db.orders();
      var updatedOrder = null;
      list.forEach(function (o) {
        if (o.id === id) {
          o.status = status;
          o.updatedAt = new Date().toISOString();
          updatedOrder = o;
        }
      });
      write(KEYS.orders, list);
      if (fbDb && updatedOrder) {
        fbDb.collection('orders').doc(id).set({
          status: status,
          updatedAt: updatedOrder.updatedAt
        }, { merge: true }).catch(function (err) {
          console.error('Firestore order status update error:', err);
        });
      }
      return true;
    },

    cart: function () { return read(KEYS.cart, []); },
    saveCart: function (cart) { return write(KEYS.cart, cart); },

    settings: function () {
      var saved = read(KEYS.settings, {});
      var result = {};
      Object.keys(config.settings).forEach(function (key) {
        var item = saved[key];
        result[key] = item && item.base === config.settings[key] ? item.value : config.settings[key];
      });
      return result;
    },
    saveSettings: function (values) {
      var saved = {};
      Object.keys(config.settings).forEach(function (key) {
        if (values[key] !== undefined && values[key] !== config.settings[key]) {
          saved[key] = { value: values[key], base: config.settings[key] };
        }
      });
      write(KEYS.settings, saved);
      if (fbDb) {
        fbDb.collection('settings').doc('store').set(saved).catch(function (err) {
          console.error('Firestore settings save error:', err);
        });
      }
      return true;
    },

    whatsappLink: function (message) {
      var text = message === undefined ? config.liveChatMessage : message;
      return 'https://wa.me/' + util.intlPhone(db.settings().whatsappNumber) +
        (text ? '?text=' + encodeURIComponent(text).replace(/%2C/g, ',') : '');
    }
  };

  /* Initial starter products fallback */
  if (read(KEYS.version, '') !== catalog.version && !db.products().length) {
    write(KEYS.products, catalog.products);
    write(KEYS.version, catalog.version);
  }

  /* ==================== REAL-TIME FIRESTORE LISTENERS ==================== */
  if (fbDb) {
    // 1. Live Products Sync
    fbDb.collection('products').onSnapshot(function (snapshot) {
      if (snapshot.empty) {
        // Seed starter products to Firestore on very first run
        catalog.products.forEach(function (p) {
          fbDb.collection('products').doc(p.id).set(p).catch(function () {});
        });
        return;
      }
      var list = [];
      snapshot.forEach(function (doc) { list.push(doc.data()); });
      write(KEYS.products, list);
      notifyDataUpdated(KEYS.products);
    }, function (err) { console.warn('Products sync warning:', err.message); });

    // 2. Live Store Settings Sync (bKash, Nagad, WhatsApp numbers)
    fbDb.collection('settings').doc('store').onSnapshot(function (doc) {
      if (doc.exists) {
        write(KEYS.settings, doc.data());
        notifyDataUpdated(KEYS.settings);
      }
    }, function (err) { console.warn('Settings sync warning:', err.message); });

    // 3. Live Orders Sync
    fbDb.collection('orders').onSnapshot(function (snapshot) {
      var list = [];
      snapshot.forEach(function (doc) { list.push(doc.data()); });
      list.sort(function (a, b) {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
      write(KEYS.orders, list);
      notifyDataUpdated(KEYS.orders);
    }, function (err) { console.warn('Orders sync warning:', err.message); });

    // 4. Live Users Sync (for Admin Panel Customers list)
    fbDb.collection('users').onSnapshot(function (snapshot) {
      var localUsers = read(KEYS.users, []);
      var cloudUsers = [];
      snapshot.forEach(function (doc) { cloudUsers.push(doc.data()); });
      // Merge cloud users with any local session user
      cloudUsers.forEach(function (cu) {
        var idx = localUsers.findIndex(function (lu) { return lu.id === cu.id; });
        if (idx > -1) localUsers[idx] = Object.assign({}, localUsers[idx], cu);
        else localUsers.push(cu);
      });
      write(KEYS.users, localUsers);
      notifyDataUpdated(KEYS.users);
    }, function (err) { console.warn('Users sync warning:', err.message); });
  }

  TsD.categories = catalog.categories;
  TsD.util = util;
  TsD.db = db;
}

createTsdStore(window.TSD_DATA);