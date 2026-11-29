/* =====================================================================
   TsD Technology — Interface Logic
   File: js/app.js   (loaded on every page, after auth.js)

   PART 1: shared UI (all pages): header, theme, toasts, popups, support
   PART 2: storefront (index.html): products, gallery, cart, checkout
   ===================================================================== */
(function () {
  'use strict';
  var TsD = window.TsD;
  var db = TsD.db;
  var util = TsD.util;
  var auth = TsD.auth;
  var config = window.TSD_CONFIG;

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }

  /* =====================================================================
     PART 1: SHARED UI
     ===================================================================== */

  /* ==================== TOAST NOTIFICATIONS ==================== */
  function toast(message, type) {
    var stack = $('#toastStack');
    if (!stack) return;
    var item = document.createElement('div');
    item.className = 'toast toast-' + (type || 'info');
    item.setAttribute('role', type === 'error' ? 'alert' : 'status');
    item.textContent = message;
    stack.appendChild(item);
    while (stack.children.length > 3) stack.firstChild.remove();
    setTimeout(function () {
      item.classList.add('is-leaving');
      setTimeout(function () { item.remove(); }, 350);
    }, 3200);
  }

  /* ==================== POPUPS (MODALS & DRAWER) ==================== */
  var lastFocus = null;
  function openModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    if (!$('.modal.is-open')) lastFocus = document.activeElement;
    $$('.modal.is-open').forEach(function (m) { if (m !== modal) hideModal(m); });
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    var scroller = $('.modal-scroll', modal);
    if (scroller) scroller.scrollTop = 0;
    $('.modal-dialog', modal).focus({ preventScroll: true });
  }
  function hideModal(modal) {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
  }
  function closeModal() {
    $$('.modal.is-open').forEach(hideModal);
    document.body.classList.remove('no-scroll');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  /* Keeps keyboard focus inside the open popup */
  function trapFocus(event) {
    var dialog = $('.modal.is-open .modal-dialog');
    if (!dialog || event.key !== 'Tab') return;
    var items = $$('a[href], button:not([disabled]), input, select, textarea', dialog).filter(function (el) { return el.offsetParent !== null; });
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  /* ==================== IMAGE UPLOAD (resize + Base64) ==================== */
  function readImage(file, maxSize, done) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('Please choose an image file.', 'error'); return; }
    var reader = new FileReader();
    reader.onerror = function () { toast('Could not read that file.', 'error'); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { toast('That image could not be opened.', 'error'); };
      img.onload = function () {
        var scale = Math.min(1, maxSize / Math.max(img.width || maxSize, img.height || maxSize));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || maxSize) * scale));
        canvas.height = Math.max(1, Math.round((img.height || maxSize) * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        var output = canvas.toDataURL('image/webp', 0.82);
        if (output.indexOf('data:image/webp') !== 0) output = canvas.toDataURL('image/jpeg', 0.82);
        done(output);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ==================== HEADER USER STATE ==================== */
  function refreshUser() {
    var user = auth.current();
    var guest = $('#authGuest'), menu = $('#authUser');
    if (guest) guest.hidden = !!user;
    if (menu) {
      menu.hidden = !user;
      if (user) {
        $('#userName').textContent = user.name.split(' ')[0];
        $('#userAvatar').src = user.avatar || config.images.defaultAvatar;
        $('#userAvatar').alt = user.name;
      }
    }
    $$('[data-admin-only]').forEach(function (el) { el.hidden = !auth.isAdmin(user); });
  }

  /* ==================== SUPPORT LINKS (from config / Admin Settings) ==================== */
  function telegramUrl(value) {
    var text = String(value || '').trim();
    if (!text) return '';
    var match = text.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([\w+\/-]+)$/i) || text.match(/^@?([A-Za-z][\w]{3,31})$/);
    return match ? 'https://t.me/' + match[1] : '';
  }
  function applySettings() {
    var settings = db.settings();
    $$('a[data-support="whatsapp"]').forEach(function (link) { link.href = db.whatsappLink(); });
    $$('[data-site="whatsappDisplay"]').forEach(function (el) { el.textContent = settings.whatsappNumber; });
    $$('[data-image]').forEach(function (img) {
      var path = config.images[img.dataset.image];
      if (path && img.getAttribute('src') !== path) img.src = path;
    });
  }

  function copyText(text) {
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      ($('.modal.is-open .modal-dialog') || document.body).appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      area.remove();
      return ok ? Promise.resolve() : Promise.reject();
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(fallback);
    return fallback();
  }

  /* ==================== SCROLL REVEAL ==================== */
  var observer = null;
  function reveal() {
    var items = $$('.reveal:not(.is-visible)');
    if (!observer) return items.forEach(function (el) { el.classList.add('is-visible'); });
    items.forEach(function (el) { observer.observe(el); });
  }

  function initShared() {
    if ('IntersectionObserver' in window) {
      document.documentElement.classList.add('js-reveal');
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
        });
      }, { threshold: 0.08 });
    }
    refreshUser();
    applySettings();
    reveal();

    var year = $('#currentYear');
    if (year) year.textContent = new Date().getFullYear();

    var header = $('#siteHeader');
    if (header) {
      var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    var themeButton = $('#themeToggle');
    if (themeButton) themeButton.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('tsd_theme', next); } catch (e) { /* ignore */ }
    });

    var menuButton = $('#menuToggle'), nav = $('#primaryNav');
    function setMenu(open) {
      if (!menuButton || !nav) return;
      nav.classList.toggle('is-open', open);
      menuButton.setAttribute('aria-expanded', String(open));
    }
    if (menuButton) menuButton.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });

    function closeDropdowns(except) {
      $$('[data-dropdown].is-open').forEach(function (d) {
        if (d !== except) { d.classList.remove('is-open'); $('[data-dropdown-toggle]', d).setAttribute('aria-expanded', 'false'); }
      });
    }

    var logoutButton = $('#logoutButton');
    if (logoutButton) logoutButton.addEventListener('click', function () {
      auth.logout();
      if ($('#profilePage') || $('#adminPage')) { window.location.href = './index.html'; return; }
      closeDropdowns();
      refreshUser();
      toast('You have been logged out.', 'success');
    });

    document.addEventListener('click', function (event) {
      var toggle = event.target.closest('[data-dropdown-toggle]');
      if (toggle) {
        var dropdown = toggle.closest('[data-dropdown]');
        closeDropdowns(dropdown);
        toggle.setAttribute('aria-expanded', String(dropdown.classList.toggle('is-open')));
      } else {
        closeDropdowns();
      }
      if (event.target.closest('.primary-nav a')) setMenu(false);
      else if (!event.target.closest('.primary-nav, #menuToggle')) setMenu(false);

      if (event.target.closest('[data-close]')) closeModal();
      var opener = event.target.closest('[data-open]');
      if (opener) openModal(opener.dataset.open);

      var telegram = event.target.closest('[data-support="telegram"]');
      if (telegram) {
        event.preventDefault();
        var url = telegramUrl(db.settings().telegramLink);
        if (url) window.open(url, '_blank', 'noopener');
        else toast('Telegram is not set up yet. Please use WhatsApp.', 'info');
      }
    });

    /* Button ripple effect */
    document.addEventListener('pointerdown', function (event) {
      var button = event.target.closest('.btn');
      if (!button || button.disabled) return;
      var box = button.getBoundingClientRect();
      var ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.left = (event.clientX - box.left) + 'px';
      ripple.style.top = (event.clientY - box.top) + 'px';
      button.appendChild(ripple);
      setTimeout(function () { ripple.remove(); }, 650);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { closeModal(); closeDropdowns(); setMenu(false); }
      trapFocus(event);
    });

    window.addEventListener('storage', function () { refreshUser(); applySettings(); });
    /* Refresh when the browser "Back" button restores a cached page */
    window.addEventListener('pageshow', function (event) { if (event.persisted) window.location.reload(); });

    if (!db.isPersistent) toast('Browser storage is blocked, so data will not be saved.', 'error');
  }

  TsD.ui = {
    toast: toast, openModal: openModal, closeModal: closeModal, readImage: readImage,
    refreshUser: refreshUser, applySettings: applySettings, telegramUrl: telegramUrl, reveal: reveal
  };

  /* =====================================================================
     PART 2: STOREFRONT (index.html)
     ===================================================================== */
  function initStore() {
    var grid = $('#productGrid');
    if (!grid) return;

    var state = { category: 'all', query: '', sort: 'featured' };
    var activeProduct = null;
    var checkout = { items: [], fromCart: false };

    function matches(product) {
      var words = state.query.toLowerCase().split(/\s+/).filter(Boolean);
      var haystack = (product.title + ' ' + util.categoryName(product.category) + ' ' + product.description).toLowerCase();
      return (state.category === 'all' || product.category === state.category) &&
        words.every(function (w) { return haystack.indexOf(w) > -1; });
    }

    /* ==================== PRODUCT GRID ==================== */
    function renderGrid() {
      var list = db.products().filter(matches);
      if (state.sort === 'price-asc') list.sort(function (a, b) { return util.price(a) - util.price(b); });
      if (state.sort === 'price-desc') list.sort(function (a, b) { return util.price(b) - util.price(a); });
      if (state.sort === 'rating') list.sort(function (a, b) { return (b.rating || 0) - (a.rating || 0); });

      var template = $('#productCardTemplate');
      grid.innerHTML = '';
      list.forEach(function (product) {
        var card = template.content.firstElementChild.cloneNode(true);
        var field = function (name) { return $('[data-field="' + name + '"]', card); };
        var discount = util.discount(product);
        card.dataset.id = product.id;
        field('image').src = util.safeImage(product.images[0]) || './assets/images/product-1.svg';
        field('image').alt = product.title;
        field('discount').textContent = discount ? '-' + discount + '%' : '';
        field('category').textContent = util.categoryName(product.category);
        field('rating').textContent = product.rating ? Number(product.rating).toFixed(1) : 'New';
        field('title').textContent = product.title;
        field('price').textContent = util.money(util.price(product));
        field('oldPrice').textContent = discount ? util.money(product.regularPrice) : '';
        grid.appendChild(card);
      });
      $('#emptyState').hidden = list.length > 0;
      $('#resultCount').textContent = list.length + (list.length === 1 ? ' product' : ' products');
      reveal();
    }

    function setCategory(category) {
      var known = TsD.categories.some(function (c) { return c.id === category; });
      state.category = known ? category : 'all';
      $$('#categoryFilters [data-category]').forEach(function (chip) {
        var active = chip.dataset.category === state.category;
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', String(active));
      });
      renderGrid();
    }

    /* ==================== LIVE SEARCH ==================== */
    var searchInput = $('#searchInput'), searchResults = $('#searchResults');
    function renderSearch() {
      if (!state.query) { searchResults.hidden = true; return; }
      var words = state.query.toLowerCase().split(/\s+/).filter(Boolean);
      var found = db.products().filter(function (p) {
        var text = (p.title + ' ' + util.categoryName(p.category)).toLowerCase();
        return words.every(function (w) { return text.indexOf(w) > -1; });
      }).slice(0, 6);
      searchResults.innerHTML = found.length ? found.map(function (p) {
        return '<button type="button" class="search-result" data-id="' + util.escape(p.id) + '">' +
          '<img src="' + util.escape(util.safeImage(p.images[0])) + '" alt="">' +
          '<span>' + util.escape(p.title) + '<br><strong>' + util.money(util.price(p)) + '</strong></span></button>';
      }).join('') : '<p class="search-none">No matching products</p>';
      searchResults.hidden = false;
    }

    /* ==================== PRODUCT DETAILS & 3-IMAGE GALLERY ==================== */
    function showImage(src, button) {
      var main = $('#galleryMain');
      main.classList.remove('is-switching');
      void main.offsetWidth; /* restarts the fade animation */
      main.src = src;
      main.classList.add('is-switching');
      $$('.gallery-thumb').forEach(function (t) { t.classList.toggle('is-active', t === button); });
    }

    function openProduct(id) {
      var product = db.product(id);
      if (!product) { toast('This product is no longer available.', 'error'); return; }
      activeProduct = product;
      var discount = util.discount(product);
      $('#modalTitle').textContent = product.title;
      $('#modalCategory').textContent = util.categoryName(product.category);
      $('#modalRating').textContent = product.rating ? Number(product.rating).toFixed(1) : 'New';
      $('#modalPrice').textContent = util.money(util.price(product));
      $('#modalOldPrice').textContent = discount ? util.money(product.regularPrice) : '';
      $('#modalDiscount').textContent = discount ? 'Save ' + discount + '%' : '';
      $('#modalDescription').textContent = product.description;
      $('#modalFeatures').innerHTML = (product.features || []).map(function (f) { return '<li>' + util.escape(f) + '</li>'; }).join('');
      $('.detail-subhead').hidden = !(product.features || []).length;

      var images = product.images.map(util.safeImage).filter(Boolean).slice(0, 3);
      if (!images.length) images = ['./assets/images/product-1.svg'];
      var thumbs = $('#galleryThumbs');
      thumbs.innerHTML = '';
      images.forEach(function (src, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'gallery-thumb';
        button.setAttribute('aria-label', 'Show image ' + (index + 1));
        var img = document.createElement('img');
        img.src = src; img.alt = '';
        button.appendChild(img);
        button.addEventListener('click', function () { showImage(src, button); });
        thumbs.appendChild(button);
      });
      $('#galleryMain').alt = product.title;
      showImage(images[0], thumbs.firstElementChild);
      openModal('productModal');
    }

    /* ==================== CART ==================== */
    function cartLines() {
      return db.cart().map(function (entry) {
        var product = db.product(entry.id);
        return product ? { product: product, qty: Math.min(99, Math.max(1, Number(entry.qty) || 1)) } : null;
      }).filter(Boolean);
    }
    function saveLines(lines) {
      db.saveCart(lines.map(function (l) { return { id: l.product.id, qty: l.qty }; }));
      renderCart(true);
    }
    function addToCart(id) {
      var product = db.product(id);
      if (!product) return;
      var lines = cartLines();
      var line = lines.filter(function (l) { return l.product.id === id; })[0];
      if (line) line.qty = Math.min(99, line.qty + 1); else lines.push({ product: product, qty: 1 });
      saveLines(lines);
      toast('Added to cart.', 'success');
    }
    function renderCart(animate) {
      var lines = cartLines();
      var count = lines.reduce(function (sum, l) { return sum + l.qty; }, 0);
      var total = lines.reduce(function (sum, l) { return sum + util.price(l.product) * l.qty; }, 0);
      var badge = $('#cartBadge');
      badge.hidden = count === 0;
      badge.textContent = count;
      if (animate) { badge.classList.remove('is-popping'); void badge.offsetWidth; badge.classList.add('is-popping'); }
      $('#cartEmpty').hidden = lines.length > 0;
      $('#checkoutFromCart').disabled = lines.length === 0;
      $('#cartTotal').textContent = util.money(total);
      $('#cartItems').innerHTML = lines.map(function (l) {
        var id = util.escape(l.product.id);
        return '<li class="cart-item">' +
          '<img src="' + util.escape(util.safeImage(l.product.images[0])) + '" alt="">' +
          '<div class="cart-item-info"><strong>' + util.escape(l.product.title) + '</strong>' +
          '<div class="qty-control">' +
          '<button type="button" data-cart="minus" data-id="' + id + '" aria-label="Decrease quantity">−</button>' +
          '<span>' + l.qty + '</span>' +
          '<button type="button" data-cart="plus" data-id="' + id + '" aria-label="Increase quantity">+</button></div></div>' +
          '<div class="cart-item-side"><strong>' + util.money(util.price(l.product) * l.qty) + '</strong>' +
          '<button type="button" class="remove-btn" data-cart="remove" data-id="' + id + '">Remove</button></div></li>';
      }).join('');
    }

    /* ==================== CHECKOUT ==================== */
    var form = $('#checkoutForm'), errorBox = $('#checkoutError');

    function checkoutTotal(items) { return items.reduce(function (s, i) { return s + i.price * i.qty; }, 0); }

    function openCheckout(lines, fromCart) {
      if (!lines.length) { toast('Your cart is empty.', 'error'); return; }
      checkout = {
        fromCart: fromCart,
        items: lines.map(function (l) { return { productId: l.product.id, title: l.product.title, price: util.price(l.product), qty: l.qty }; })
      };
      form.reset();
      form.hidden = false;
      $('#checkoutSuccess').hidden = true;
      errorBox.hidden = true;
      $('#paymentPanel').hidden = true;
      $('#checkoutItems').innerHTML = checkout.items.map(function (i) {
        return '<li><span>' + util.escape(i.title) + ' × ' + i.qty + '</span><strong>' + util.money(i.price * i.qty) + '</strong></li>';
      }).join('');
      $('#checkoutTotal').textContent = util.money(checkoutTotal(checkout.items));

      var user = auth.current();
      if (user) {
        form.elements.fullName.value = user.name;
        form.elements.phone.value = user.phone;
        form.elements.email.value = user.email;
      }
      var required = db.settings().requireSenderLast4;
      form.elements.senderLast4.required = required;
      $('#last4Hint').textContent = required ? '(Required)' : '(Optional)';
      openModal('checkoutModal');
    }

    function selectPayment(key) {
      var method = config.paymentMethods[key];
      if (!method) return;
      $('#paymentLabel').textContent = method.label;
      $('#paymentNumber').textContent = db.settings()[method.setting];
      $('#paymentInstructions').textContent = method.instructions;
      $('#paymentPanel').hidden = false;
      $('#copyNumberBtn').classList.remove('is-copied');
    }

    function newOrderId() {
      var d = new Date();
      var stamp = String(d.getFullYear()).slice(2) + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
      var existing = db.orders().map(function (o) { return o.id; });
      var id;
      do { id = 'TSD-' + stamp + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(); } while (existing.indexOf(id) > -1);
      return id;
    }

    function orderMessage(order) {
      return [
        '*New Order — ' + config.siteName + '*',
        'Order ID: ' + order.id,
        '',
        'Product(s):'
      ].concat(order.items.map(function (i, n) {
        return (n + 1) + '. ' + i.title + ' × ' + i.qty + ' = ' + util.money(i.price * i.qty);
      })).concat([
        'Total Amount: ' + util.money(order.total),
        '',
        'Customer Name: ' + order.customer.name,
        'Phone: ' + order.customer.phone,
        'Email: ' + order.customer.email,
        '',
        'Payment Method: ' + order.paymentLabel,
        'Paid To: ' + order.paymentNumber,
        'Sender Last 4 Digits: ' + (order.last4 || 'Not provided'),
        'Transaction ID: ' + order.trxId
      ]).join('\n');
    }

    function fail(message) {
      errorBox.textContent = message;
      errorBox.hidden = true;
      void errorBox.offsetWidth;
      errorBox.hidden = false;
      errorBox.scrollIntoView({ block: 'nearest' });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var f = form.elements;
      var name = f.fullName.value.trim();
      var last4 = f.senderLast4.value.trim();
      var trxId = f.trxId.value.trim().toUpperCase(); /* optional */
      var methodKey = f.paymentMethod.value;
      var method = config.paymentMethods[methodKey];
      if (name.length < 2) return fail('Please enter your full name.');
      if (!method) return fail('Please choose a payment method.');
      if ((f.senderLast4.required || last4) && !/^[0-9]{4}$/.test(last4)) {
        return fail('Please enter exactly 4 digits: the last 4 of the sender number.');
      }
      if (trxId && db.orders().some(function (o) { return o.trxId === trxId && o.status !== 'Cancelled'; })) {
        return fail('This Transaction ID was already used in another order.');
      }
      var user = auth.current();
      var order = {
        id: newOrderId(),
        userId: user ? user.id : null,
        createdAt: new Date().toISOString(),
        items: checkout.items,
        total: checkoutTotal(checkout.items),
        customer: { name: name, phone: f.phone.value.trim(), email: f.email.value.trim() },
        paymentMethod: methodKey,
        paymentLabel: method.label,
        paymentNumber: db.settings()[method.setting],
        last4: last4,
        trxId: trxId || 'N/A',
        status: 'Pending'
      };
      if (!db.addOrder(order)) return fail('The order could not be saved because browser storage is full. Please message us on WhatsApp.');
      if (!user) db.write(db.keys.guestOrders, db.read(db.keys.guestOrders, []).concat(order.id));
      if (checkout.fromCart) { db.saveCart([]); renderCart(true); }

      var link = db.whatsappLink(orderMessage(order));
      form.hidden = true;
      $('#successOrderId').textContent = order.id;
      $('#successWhatsapp').href = link;
      $('#successOrdersLink').textContent = user ? 'View My Orders' : 'Log in to track this order';
      $('#checkoutSuccess').hidden = false;
      $('#checkoutModal .modal-scroll').scrollTop = 0;
      /* Opens WhatsApp in a new tab. If blocked, the button above still works. */
      var popup = window.open(link, '_blank');
      if (popup) popup.opener = null;
      toast('Order saved. Send the WhatsApp message to finish.', 'success');
    });

    /* ==================== EVENT LISTENERS ==================== */
    $('#paymentOptions').addEventListener('change', function (event) { selectPayment(event.target.value); });

    $('#copyNumberBtn').addEventListener('click', function () {
      var button = this;
      copyText($('#paymentNumber').textContent.trim()).then(function () {
        button.classList.add('is-copied');
        toast('Number copied.', 'success');
        setTimeout(function () { button.classList.remove('is-copied'); }, 2000);
      }).catch(function () { toast('Copy failed. Please select the number and copy it.', 'error'); });
    });

    grid.addEventListener('click', function (event) {
      var action = event.target.closest('[data-action]');
      if (!action) return;
      var id = action.closest('.product-card').dataset.id;
      if (action.dataset.action === 'view') openProduct(id);
      if (action.dataset.action === 'add-to-cart') addToCart(id);
      if (action.dataset.action === 'buy-now') {
        var product = db.product(id);
        if (product) openCheckout([{ product: product, qty: 1 }], false);
      }
    });

    $('#modalAddToCart').addEventListener('click', function () { if (activeProduct) addToCart(activeProduct.id); });
    $('#modalBuyNow').addEventListener('click', function () {
      if (activeProduct) openCheckout([{ product: activeProduct, qty: 1 }], false);
    });

    $('#cartItems').addEventListener('click', function (event) {
      var button = event.target.closest('[data-cart]');
      if (!button) return;
      event.stopPropagation();
      var lines = cartLines();
      lines.forEach(function (l) {
        if (l.product.id !== button.dataset.id) return;
        if (button.dataset.cart === 'plus') l.qty = Math.min(99, l.qty + 1);
        if (button.dataset.cart === 'minus') l.qty -= 1;
        if (button.dataset.cart === 'remove') l.qty = 0;
      });
      saveLines(lines.filter(function (l) { return l.qty > 0; }));
    });
    $('#checkoutFromCart').addEventListener('click', function () { openCheckout(cartLines(), true); });

    document.addEventListener('click', function (event) {
      var link = event.target.closest('a[data-category], button.filter-chip[data-category]');
      if (link) {
        state.query = ''; searchInput.value = ''; searchResults.hidden = true;
        setCategory(link.dataset.category);
      }
      if (!event.target.closest('#searchBox')) searchResults.hidden = true;
    });

    searchInput.addEventListener('input', function () {
      state.query = searchInput.value.trim();
      if (state.query && state.category !== 'all') setCategory('all'); else renderGrid();
      renderSearch();
    });
    searchInput.addEventListener('focus', renderSearch);
    searchInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { searchResults.hidden = true; $('#products').scrollIntoView(); searchInput.blur(); }
      if (event.key === 'Escape') searchResults.hidden = true;
    });
    searchResults.addEventListener('click', function (event) {
      var result = event.target.closest('[data-id]');
      if (result) { searchResults.hidden = true; openProduct(result.dataset.id); }
    });

    $('#sortSelect').addEventListener('change', function () { state.sort = this.value; renderGrid(); });
    $('#resetFilters').addEventListener('click', function () {
      state.query = ''; searchInput.value = ''; setCategory('all');
    });
    window.addEventListener('storage', function () { renderGrid(); renderCart(false); });

    renderCart(false);
    setCategory(new URLSearchParams(window.location.search).get('category') || 'all');
  }

  document.addEventListener('DOMContentLoaded', function () {
    initShared();
    initStore();
  });
})();
