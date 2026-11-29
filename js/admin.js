/* =====================================================================
   TsD Technology — Admin Control Panel (Firebase Connected)
   File: js/admin.js   (admin.html only, loaded last)
   ===================================================================== */
(function () {
  'use strict';
  var TsD = window.TsD;
  var db = TsD.db;
  var util = TsD.util;
  var auth = TsD.auth;
  var config = window.TSD_CONFIG;

  function $(selector) { return document.querySelector(selector); }
  function $$(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }
  var esc = util.escape;

  var NUMBER_FIELDS = ['whatsappNumber', 'bkashMerchant', 'bkashPersonal', 'nagadPersonal', 'rocketPersonal'];
  var orderFilter = 'All';
  var orderQuery = '';

  /* Every action re-checks that the admin is still logged in */
  function guard() {
    if (auth.isAdmin()) return true;
    render();
    TsD.ui.toast('Please log in as admin.', 'error');
    return false;
  }

  /* ==================== ANALYTICS ==================== */
  function renderStats() {
    var orders = db.orders();
    var by = function (status) { return orders.filter(function (o) { return o.status === status; }); };
    var confirmed = by('Confirmed');
    var revenue = confirmed.reduce(function (s, o) { return s + Number(o.total); }, 0);
    var sold = confirmed.reduce(function (s, o) {
      return s + o.items.reduce(function (n, i) { return n + Number(i.qty); }, 0);
    }, 0);
    $('#statRevenue').textContent = util.money(revenue);
    $('#statSold').textContent = sold;
    $('#statOrders').textContent = orders.length;
    $('#statConfirmed').textContent = confirmed.length;
    $('#statPending').textContent = by('Pending').length;
    $('#statCancelled').textContent = by('Cancelled').length;

    $('#recentOrders').innerHTML = orders.slice(0, 5).map(function (o) {
      return '<tr><td><strong>' + esc(o.id) + '</strong></td><td>' + esc(o.customer.name) + '</td><td>' + util.money(o.total) +
        '</td><td><span class="status status-' + esc(o.status.toLowerCase()) + '">' + esc(o.status) + '</span></td></tr>';
    }).join('') || '<tr><td colspan="4" class="table-empty">No orders yet. Place a test order from the store.</td></tr>';
  }

  /* ==================== PRODUCTS ==================== */
  function renderProducts() {
    $('#productRows').innerHTML = db.products().map(function (p) {
      var id = esc(p.id);
      return '<tr><td><div class="cell-product"><img src="' + esc(util.safeImage(p.images[0])) + '" alt=""><strong>' + esc(p.title) + '</strong></div></td>' +
        '<td>' + esc(util.categoryName(p.category)) + '</td>' +
        '<td>' + util.money(util.price(p)) + (util.discount(p) ? '<br><del>' + util.money(p.regularPrice) + '</del>' : '') + '</td>' +
        '<td><div class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-edit="' + id + '">Edit</button>' +
        '<button type="button" class="btn btn-danger btn-sm" data-delete="' + id + '">Delete</button></div></td></tr>';
    }).join('') || '<tr><td colspan="4" class="table-empty">No products. Press "Add Product".</td></tr>';
  }

  function setSlot(index, value) {
    var url = $('#imageUrl' + index), preview = $('#imagePreview' + index);
    var uploaded = /^data:/.test(value);
    url.dataset.upload = uploaded ? value : '';
    url.value = uploaded ? '' : value;
    url.placeholder = uploaded ? 'Uploaded file selected' : 'Image URL or ./assets/images/file.png';
    var safe = util.safeImage(value);
    preview.hidden = !safe;
    if (safe) preview.src = safe; else preview.removeAttribute('src');
  }
  function slotValue(index) {
    var url = $('#imageUrl' + index);
    return url.value.trim() || url.dataset.upload || '';
  }

  function openEditor(id) {
    var product = id ? db.product(id) : null;
    var form = $('#productForm');
    form.reset();
    form.dataset.id = product ? product.id : '';
    $('#productFormTitle').textContent = product ? 'Edit Product' : 'Add Product';
    $('#productFormError').hidden = true;
    if (product) {
      form.elements.title.value = product.title;
      form.elements.category.value = product.category;
      form.elements.regularPrice.value = product.regularPrice;
      form.elements.salePrice.value = product.salePrice === null ? '' : product.salePrice;
      form.elements.rating.value = product.rating === null ? '' : product.rating;
      form.elements.description.value = product.description;
      form.elements.features.value = (product.features || []).join('\n');
    }
    [0, 1, 2].forEach(function (i) { setSlot(i + 1, product && product.images[i] ? product.images[i] : ''); });
    TsD.ui.openModal('productEditor');
  }

  function saveProduct(event) {
    event.preventDefault();
    if (!guard()) return;
    var form = event.target, f = form.elements, error = $('#productFormError');
    function fail(message) { error.textContent = message; error.hidden = false; error.scrollIntoView({ block: 'nearest' }); }

    var title = f.title.value.trim();
    var description = f.description.value.trim();
    var regular = Number(f.regularPrice.value);
    var sale = f.salePrice.value === '' ? null : Number(f.salePrice.value);
    var rating = f.rating.value === '' ? null : Number(f.rating.value);
    var images = [1, 2, 3].map(slotValue);
    if (title.length < 3) return fail('Enter a product title (3 characters or more).');
    if (!(regular > 0)) return fail('Regular price must be more than 0.');
    if (sale !== null && !(sale > 0 && sale <= regular)) return fail('Discount price must be above 0 and not higher than the regular price.');
    if (rating !== null && !(rating >= 1 && rating <= 5)) return fail('Rating must be between 1 and 5, or empty.');
    if (!description) return fail('Add a description.');
    if (!images[0]) return fail('Image 1 (main image) is required.');
    if (images.some(function (i) { return i && !util.safeImage(i); })) return fail('One image address is not allowed.');

    var product = {
      id: form.dataset.id || util.uid('p'),
      title: title, category: f.category.value, regularPrice: regular, salePrice: sale, rating: rating,
      description: description,
      features: f.features.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
      images: images.filter(Boolean)
    };
    if (!db.saveProduct(product)) return fail('Could not save product.');
    TsD.ui.closeModal();
    render();
    TsD.ui.toast('Product saved to cloud!', 'success');
  }

  /* ==================== ORDERS ==================== */
  function renderOrders() {
    var list = db.orders().filter(function (o) {
      var text = [o.id, o.customer.name, o.customer.phone, o.customer.email, o.trxId].join(' ').toLowerCase();
      return (orderFilter === 'All' || o.status === orderFilter) && text.indexOf(orderQuery) > -1;
    });
    $('#orderRows').innerHTML = list.map(function (o) {
      var id = esc(o.id);
      var actions = ['Confirmed', 'Pending', 'Cancelled'].map(function (s) {
        return '<button type="button" class="status-btn status-' + s.toLowerCase() + (o.status === s ? ' is-current' : '') +
          '" data-order="' + id + '" data-status="' + s + '" aria-pressed="' + (o.status === s) + '">' + s + '</button>';
      }).join('');
      return '<tr><td><strong>' + id + '</strong><small>' + esc(util.date(o.createdAt)) + '</small></td>' +
        '<td><strong>' + esc(o.customer.name) + '</strong><small>' + esc(o.customer.phone) + '</small><small>' + esc(o.customer.email) + '</small></td>' +
        '<td>' + o.items.map(function (i) { return esc(i.title) + ' × ' + Number(i.qty); }).join('<br>') + '<small><strong>' + util.money(o.total) + '</strong></small></td>' +
        '<td>' + esc(o.paymentLabel) + '<small>Paid to: ' + esc(o.paymentNumber) + '</small><small>Last 4: ' + esc(o.last4 || '—') + '</small><small>TrxID: <strong>' + esc(o.trxId) + '</strong></small></td>' +
        '<td><div class="status-actions">' + actions + '</div></td></tr>';
    }).join('') || '<tr><td colspan="5" class="table-empty">No orders found.</td></tr>';
  }

  /* ==================== REGISTERED USERS ==================== */
  function renderUsers() {
    var orders = db.orders();
    var users = db.users();
    $('#userRows').innerHTML = users.map(function (u) {
      var count = orders.filter(function (o) { return o.userId === u.id; }).length;
      return '<tr><td><div class="cell-product"><img class="avatar" src="' + esc(util.safeImage(u.avatar) || config.images.defaultAvatar) + '" alt="">' +
        '<strong>' + esc(u.name) + (u.role === 'admin' ? ' <span class="category-tag">Admin</span>' : '') + '</strong></div></td>' +
        '<td>' + esc(u.phone || '—') + '</td><td>' + esc(u.email || '—') + '</td>' +
        '<td>' + esc(u.provider) + '</td><td>' + count + '</td><td>' + esc(util.date(u.createdAt)) + '</td></tr>';
    }).join('');
  }

  /* ==================== SITE & SUPPORT SETTINGS ==================== */
  function fillSettings() {
    var settings = db.settings(), f = $('#settingsForm').elements;
    NUMBER_FIELDS.concat('telegramLink').forEach(function (key) { f[key].value = settings[key]; });
    f.requireSenderLast4.checked = settings.requireSenderLast4;
  }

  function saveSettings(event) {
    event.preventDefault();
    if (!guard()) return;
    var f = event.target.elements, values = {};
    for (var i = 0; i < NUMBER_FIELDS.length; i++) {
      var key = NUMBER_FIELDS[i];
      values[key] = f[key].value.replace(/[\s-]/g, '');
      if (!/^\+?\d{10,15}$/.test(values[key])) {
        f[key].focus();
        return TsD.ui.toast('Enter a valid number (10 to 15 digits).', 'error');
      }
    }
    values.telegramLink = f.telegramLink.value.trim();
    if (values.telegramLink && !TsD.ui.telegramUrl(values.telegramLink)) {
      f.telegramLink.focus();
      return TsD.ui.toast('Use a Telegram username or a https://t.me/... link.', 'error');
    }
    values.requireSenderLast4 = f.requireSenderLast4.checked;
    if (!db.saveSettings(values)) return TsD.ui.toast('Settings could not be saved.', 'error');
    TsD.ui.applySettings();
    fillSettings();
    TsD.ui.toast('Settings saved to cloud!', 'success');
  }

  /* ==================== EXPORT FILES FOR PUBLISHING ==================== */
  function download(filename, content) {
    var url = URL.createObjectURL(new Blob([content], { type: 'text/javascript' }));
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function exportConfig() {
    if (!guard()) return;
    var copy = JSON.parse(JSON.stringify(config));
    copy.settings = db.settings();
    download('config.js', '/* TsD Technology configuration — replace js/config.js with this file */\nwindow.TSD_CONFIG = ' +
      JSON.stringify(copy, null, 2) + ';\n');
  }
  function exportData() {
    if (!guard()) return;
    var data = { version: new Date().toISOString(), categories: TsD.categories, products: db.products() };
    download('data.js', '/* TsD Technology products and database — replace js/data.js with this file */\nwindow.TSD_DATA = ' +
      JSON.stringify(data, null, 2) + ';\n\n' + window.createTsdStore.toString() + '\n\ncreateTsdStore(window.TSD_DATA);\n');
  }

  /* ==================== GATE, TABS & RENDER ==================== */
  function showTab(name) {
    if (!/^(overview|products|orders|customers|settings)$/.test(name)) name = 'overview';
    $$('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== name; });
    $$('[data-tab-link]').forEach(function (l) { l.classList.toggle('is-active', l.dataset.tabLink === name); });
  }

  function render() {
    var user = auth.current();
    var allowed = auth.isAdmin(user);
    $('#adminGate').hidden = allowed;
    $('#adminDashboard').hidden = !allowed;
    $('#gateNotice').hidden = allowed || !user;
    if (!allowed) {
      ['#recentOrders', '#orderRows', '#userRows', '#productRows'].forEach(function (s) { $(s).innerHTML = ''; });
      if (user) $('#gateUser').textContent = user.name;
      return;
    }
    $('#defaultPasswordNotice').hidden = !auth.usesDefaultPassword();
    renderStats();
    renderProducts();
    renderOrders();
    renderUsers();
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!$('#adminPage')) return;

    $('#productForm').elements.category.innerHTML = TsD.categories.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
    }).join('');

    $('#adminLoginForm').addEventListener('submit', async function (event) {
      event.preventDefault();
      var f = event.target.elements, error = $('#adminLoginError');
      var previous = db.read(db.keys.session, null);
      try {
        var user = await auth.login(f.email.value, f.password.value);
        if (!auth.isAdmin(user)) {
          auth.logout();
          db.write(db.keys.session, previous);
          throw new Error('This account does not have admin access.');
        }
        error.hidden = true;
        event.target.reset();
        TsD.ui.refreshUser();
        fillSettings();
        render();
        TsD.ui.toast('Welcome to the Admin Panel.', 'success');
      } catch (e) {
        error.textContent = e.message || 'Login failed.';
        error.hidden = false;
      }
    });

    $('#adminLogout').addEventListener('click', function () {
      auth.logout();
      TsD.ui.refreshUser();
      render();
      TsD.ui.toast('Logged out.', 'success');
    });

    $('#addProductButton').addEventListener('click', function () { if (guard()) openEditor(); });
    $('#productForm').addEventListener('submit', saveProduct);

    [1, 2, 3].forEach(function (i) {
      $('#imageFile' + i).addEventListener('change', function (event) {
        TsD.ui.readImage(event.target.files[0], 900, function (dataUrl) { setSlot(i, dataUrl); });
        event.target.value = '';
      });
      $('#imageUrl' + i).addEventListener('change', function () { setSlot(i, this.value.trim()); });
      $('#imageClear' + i).addEventListener('click', function () { setSlot(i, ''); });
    });

    $('#productRows').addEventListener('click', function (event) {
      var edit = event.target.closest('[data-edit]');
      var remove = event.target.closest('[data-delete]');
      if (edit && guard()) openEditor(edit.dataset.edit);
      if (remove && guard()) {
        var product = db.product(remove.dataset.delete);
        if (product && window.confirm('Delete "' + product.title + '"?')) {
          db.deleteProduct(product.id);
          render();
          TsD.ui.toast('Product deleted.', 'success');
        }
      }
    });

    $('#orderRows').addEventListener('click', function (event) {
      var button = event.target.closest('[data-order]');
      if (!button || !guard()) return;
      db.updateOrderStatus(button.dataset.order, button.dataset.status);
      render();
      TsD.ui.toast(button.dataset.order + ' marked ' + button.dataset.status + '.', 'success');
    });
    $('#orderFilter').addEventListener('change', function () { orderFilter = this.value; renderOrders(); });
    $('#orderSearch').addEventListener('input', function () { orderQuery = this.value.trim().toLowerCase(); renderOrders(); });

    $('#settingsForm').addEventListener('submit', saveSettings);
    $('#resetSettings').addEventListener('click', function () {
      if (!guard() || !window.confirm('Go back to the values in js/config.js?')) return;
      db.saveSettings({});
      fillSettings();
      TsD.ui.applySettings();
      TsD.ui.toast('Settings reset.', 'success');
    });
    $('#exportConfig').addEventListener('click', exportConfig);
    $('#exportData').addEventListener('click', exportData);

    window.addEventListener('hashchange', function () { showTab(window.location.hash.slice(1)); });
    window.addEventListener('storage', render);
    window.addEventListener('tsd:sync', function () {
      fillSettings();
      render();
    });

    fillSettings();
    showTab(window.location.hash.slice(1));
    render();
  });
})();