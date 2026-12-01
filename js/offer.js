document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  /* ==================== OFFER SETTINGS (EDIT PRICE & NAME HERE) ==================== */
  var OFFER = {
    id: 'offer-creator-toolkit',
    title: 'অল-ইন-ওয়ান প্রোডাক্টিভিটি টুলকিট (ক্রিয়েটর ও ফ্রিল্যান্সার)',
    price: 299,
    currency: 'BDT',
    autoSlideMs: 4000
  };

  function $(id) { return document.getElementById(id); }

  /* true while you preview on your own computer */
  var isPreview = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  /* ==================== PRODUCT SHOWCASE FALLBACK IMAGE ==================== */
  (function () {
    var image = $('showcaseImage');
    if (!image) return;
    var art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" font-family="sans-serif">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f5bff"/><stop offset="1" stop-color="#22c7f2"/></linearGradient></defs>' +
      '<rect width="1200" height="900" fill="#0a1024"/><circle cx="980" cy="120" r="420" fill="#2f5bff" opacity=".22"/>' +
      '<rect x="350" y="300" width="500" height="340" rx="48" fill="url(#g)"/>' +
      '<path d="M500 300v-40a40 40 0 0 1 40-40h120a40 40 0 0 1 40 40v40" fill="none" stroke="#22c7f2" stroke-width="30" stroke-linecap="round"/>' +
      '<path d="M350 440h500" stroke="#0a1024" stroke-width="14" opacity=".45"/><circle cx="600" cy="440" r="38" fill="#eef2ff"/>' +
      '<text x="600" y="770" text-anchor="middle" font-size="62" font-weight="700" fill="#eef2ff">Productivity Toolkit</text></svg>';
    function useArt() {
      image.onerror = null;
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art);
    }
    image.onerror = useArt;
    if (image.complete && !image.naturalWidth) useArt();
  })();

  /* ==================== VIDEO ==================== */
  (function () {
    var frame = $('videoFrame');
    if (!frame) return;
    if (frame.dataset.ratio === '1:1') {
      frame.classList.add('is-square');
      $('videoShell').classList.add('is-square');
    }
    var source = (frame.dataset.video || '').trim();
    if (!source) return;
    var youtube = source.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
    var element;
    if (!youtube && /\.(mp4|webm|ogg)(\?.*)?$/i.test(source)) {
      element = document.createElement('video');
      element.controls = true;
      element.playsInline = true;
      element.preload = 'metadata';
      if (frame.dataset.poster) element.poster = frame.dataset.poster;
    } else {
      element = document.createElement('iframe');
      element.title = 'অফার ভিডিও';
      element.loading = 'lazy';
      element.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      element.allowFullscreen = true;
      element.referrerPolicy = 'strict-origin-when-cross-origin';
    }
    element.src = youtube ? 'https://www.youtube-nocookie.com/embed/' + youtube[1] + '?rel=0' : source;
    frame.innerHTML = '';
    frame.appendChild(element);
  })();

  /* ==================== REVIEW SLIDER ==================== */
  (function () {
    var slider = $('reviewSlider'), track = $('sliderTrack'), dotsBox = $('sliderDots'), controls = $('sliderControls');
    if (!slider || !track) return;
    var index = 0, onScreen = true;
    var hold = { hover: false, touch: false, focus: false };
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function slides() { return Array.prototype.slice.call(track.children); }
    function maxScroll() { return Math.max(0, track.scrollWidth - track.clientWidth); }
    function positionOf(i) {
      var list = slides();
      return Math.min(maxScroll(), list[i].offsetLeft - list[0].offsetLeft);
    }
    function stops() {
      var list = slides();
      for (var i = 0; i < list.length; i++) {
        if (positionOf(i) >= maxScroll() - 2) return i + 1;
      }
      return list.length;
    }
    function paintDots() {
      Array.prototype.forEach.call(dotsBox.children, function (dot, i) {
        dot.classList.toggle('is-active', i === index);
        dot.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
    }
    function goTo(i) {
      var total = stops();
      if (!slides().length) return;
      index = (i + total) % total;
      track.scrollTo({ left: positionOf(index), behavior: reducedMotion ? 'auto' : 'smooth' });
      paintDots();
    }
    function build() {
      if (!slides().length) { $('reviews').hidden = true; return; }
      var total = stops();
      index = Math.min(index, total - 1);
      dotsBox.innerHTML = '';
      for (var i = 0; i < total; i++) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'slider-dot';
        dot.setAttribute('aria-label', 'স্লাইড ' + (i + 1));
        dot.addEventListener('click', goTo.bind(null, i));
        dotsBox.appendChild(dot);
      }
      controls.hidden = total < 2;
      paintDots();
    }

    slides().forEach(function (slide) {
      var image = slide.querySelector('img');
      function missing() {
        if (isPreview) {
          var hint = document.createElement('div');
          hint.className = 'slide-missing';
          hint.textContent = 'ছবি যোগ করুন: ' + image.getAttribute('src');
          if (image.parentNode) slide.replaceChild(hint, image);
        } else {
          slide.remove();
          build();
        }
      }
      image.addEventListener('error', missing);
      if (image.complete && !image.naturalWidth) missing();
    });

    var scrollTimer;
    track.addEventListener('scroll', function () {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function () {
        var best = 0, distance = Infinity;
        for (var i = 0; i < stops(); i++) {
          var d = Math.abs(positionOf(i) - track.scrollLeft);
          if (d < distance) { distance = d; best = i; }
        }
        index = best;
        paintDots();
      }, 90);
    }, { passive: true });

    $('sliderPrev').addEventListener('click', function () { goTo(index - 1); });
    $('sliderNext').addEventListener('click', function () { goTo(index + 1); });
    track.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(index - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); goTo(index + 1); }
    });

    var resumeTimer;
    slider.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hold.hover = true; });
    slider.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hold.hover = false; });
    slider.addEventListener('touchstart', function () { clearTimeout(resumeTimer); hold.touch = true; }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (name) {
      slider.addEventListener(name, function () { resumeTimer = setTimeout(function () { hold.touch = false; }, 4000); }, { passive: true });
    });
    slider.addEventListener('focusin', function (e) { hold.focus = e.target.matches(':focus-visible'); });
    slider.addEventListener('focusout', function (e) { if (!slider.contains(e.relatedTarget)) hold.focus = false; });
    if ('IntersectionObserver' in window) {
      onScreen = false;
      new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; }, { threshold: 0.25 }).observe(slider);
    }
    if (!reducedMotion) {
      setInterval(function () {
        var paused = hold.hover || hold.touch || hold.focus;
        if (!paused && onScreen && !document.hidden && !document.querySelector('.modal.is-open')) goTo(index + 1);
      }, OFFER.autoSlideMs);
    }

    window.addEventListener('resize', function () { build(); goTo(index); });
    build();
  })();

  /* ==================== BUILT-IN VERSION (WHEN MAIN SITE SCRIPTS ARE NOT PRESENT) ==================== */
  function standalone() {
    var config = {
      siteName: 'TsD Technology',
      currency: '৳',
      settings: {
        whatsappNumber: '01580987271', telegramLink: '',
        bkashMerchant: '01791839801', bkashPersonal: '01730484937',
        nagadPersonal: '01730484937', rocketPersonal: '017304849375',
        requireSenderLast4: true
      },
      paymentMethods: {
        bkashMerchant: { label: 'bKash Merchant (Payment)', setting: 'bkashMerchant' },
        bkashPersonal: { label: 'bKash Personal (Send Money)', setting: 'bkashPersonal' },
        nagad: { label: 'Nagad Personal (Send Money)', setting: 'nagadPersonal' },
        rocket: { label: 'Rocket Personal (Send Money)', setting: 'rocketPersonal' }
      }
    };
    function read(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
    }
    function write(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
    }
    function whatsappLink(message) {
      var number = config.settings.whatsappNumber.replace(/\D/g, '').replace(/^0/, '880');
      return 'https://wa.me/' + number + '?text=' + encodeURIComponent(message || 'Hello TsD Technology, I need help!');
    }
    function toast(message, type) {
      var item = document.createElement('div');
      item.className = 'toast toast-' + (type || 'info');
      item.textContent = message;
      $('toastStack').appendChild(item);
      setTimeout(function () { item.remove(); }, 3500);
    }
    var lastFocus = null;
    function openModal(id) {
      var modal = $(id);
      lastFocus = document.activeElement;
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('no-scroll');
      modal.querySelector('.modal-scroll').scrollTop = 0;
      modal.querySelector('.modal-dialog').focus({ preventScroll: true });
    }
    function closeModal() {
      Array.prototype.forEach.call(document.querySelectorAll('.modal.is-open'), function (modal) {
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
      });
      document.body.classList.remove('no-scroll');
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    }

    $('themeToggle').addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('tsd_theme', next); } catch (e) { /* ignore */ }
    });
    document.addEventListener('click', function (event) {
      if (event.target.closest('[data-close]')) closeModal();
      if (event.target.closest('[data-support="telegram"]')) toast('Telegram এখনো যোগ করা হয়নি। WhatsApp-এ মেসেজ করুন।');
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') closeModal(); });
    $('currentYear').textContent = new Date().getFullYear();
    if ('IntersectionObserver' in window) {
      document.documentElement.classList.add('js-reveal');
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
        });
      }, { threshold: 0.08 });
      Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (el) { observer.observe(el); });
    }

    return {
      config: config,
      TsD: {
        db: {
          keys: { guestOrders: 'tsd_guest_orders' },
          read: read,
          write: write,
          settings: function () { return config.settings; },
          orders: function () { return read('tsd_orders', []); },
          addOrder: function (order) { return write('tsd_orders', [order].concat(read('tsd_orders', []))); },
          whatsappLink: whatsappLink
        },
        util: {
          money: function (amount) { return config.currency + Number(amount).toLocaleString('en-US'); },
          escape: function (text) {
            var box = document.createElement('div');
            box.textContent = text;
            return box.innerHTML;
          }
        },
        ui: { toast: toast, openModal: openModal, closeModal: closeModal },
        auth: { current: function () { return null; } }
      }
    };
  }

  /* ==================== CHECKOUT ==================== */
  var hasSite = !!(window.TsD && window.TsD.db && window.TsD.ui && window.TsD.auth && window.TSD_CONFIG);
  var site = hasSite ? { TsD: window.TsD, config: window.TSD_CONFIG } : standalone();
  var TsD = site.TsD, config = site.config;
  var db = TsD.db, util = TsD.util;
  var form = $('checkoutForm'), errorBox = $('checkoutError');

  var INSTRUCTIONS = {
    bkashMerchant: 'bKash অ্যাপে "Payment" বেছে নিন, এই মার্চেন্ট নম্বরে ঠিক ৳২৯৯ পেমেন্ট করুন, তারপর নিচের তথ্য দিন।',
    bkashPersonal: 'bKash অ্যাপে "Send Money" বেছে নিন, এই নম্বরে ঠিক ৳২৯৯ পাঠান, তারপর নিচের তথ্য দিন।',
    nagad: 'Nagad অ্যাপে "Send Money" বেছে নিন, এই নম্বরে ঠিক ৳২৯৯ পাঠান, তারপর নিচের তথ্য দিন।',
    rocket: 'Rocket-এ "Send Money" বেছে নিন, এই নম্বরে ঠিক ৳২৯৯ পাঠান, তারপর নিচের তথ্য দিন।'
  };

  function track(name, extra, options) {
    if (typeof window.fbq !== 'function') return;
    var data = {
      value: OFFER.price, currency: OFFER.currency,
      content_ids: [OFFER.id], content_type: 'product', content_name: 'Productivity Toolkit', num_items: 1
    };
    Object.keys(extra || {}).forEach(function (key) { data[key] = extra[key]; });
    window.fbq('track', name, data, options || {});
  }

  ['customerPhone', 'senderLast4'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      var fixed = this.value.replace(/[০-৯]/g, function (d) { return '০১২৩৪৫৬৭৮৯'.indexOf(d); });
      if (id === 'customerPhone') fixed = fixed.replace(/[\s-]/g, '');
      if (fixed !== this.value) this.value = fixed;
    });
  });

  function openCheckout() {
    form.reset();
    form.hidden = false;
    $('checkoutSuccess').hidden = true;
    errorBox.hidden = true;
    $('paymentPanel').hidden = true;
    $('checkoutItems').innerHTML = '<li><span>' + util.escape(OFFER.title) + ' × 1</span><strong>' + util.money(OFFER.price) + '</strong></li>';
    $('checkoutTotal').textContent = util.money(OFFER.price);
    var user = TsD.auth.current();
    if (user) {
      form.elements.fullName.value = user.name;
      form.elements.phone.value = user.phone;
      form.elements.email.value = user.email;
    }
    var required = db.settings().requireSenderLast4;
    form.elements.senderLast4.required = required;
    $('last4Hint').textContent = required ? '(আবশ্যক)' : '(ঐচ্ছিক)';
    TsD.ui.openModal('checkoutModal');
    track('InitiateCheckout');
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-order]');
    if (!button) return;
    event.preventDefault();
    openCheckout();
  });

  $('paymentOptions').addEventListener('change', function (event) {
    var method = config.paymentMethods[event.target.value];
    if (!method) return;
    $('paymentLabel').textContent = method.label;
    $('paymentNumber').textContent = db.settings()[method.setting];
    $('paymentInstructions').textContent = INSTRUCTIONS[event.target.value] || method.instructions || '';
    $('paymentPanel').hidden = false;
    $('copyNumberBtn').classList.remove('is-copied');
  });

  function copyText(text) {
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      $('checkoutModal').querySelector('.modal-dialog').appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      area.remove();
      return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(fallback);
    return fallback();
  }

  $('copyNumberBtn').addEventListener('click', function () {
    var button = this;
    copyText($('paymentNumber').textContent.trim()).then(function () {
      button.classList.add('is-copied');
      TsD.ui.toast('নম্বর কপি হয়েছে।', 'success');
      setTimeout(function () { button.classList.remove('is-copied'); }, 2000);
    }).catch(function () { TsD.ui.toast('কপি হয়নি। নম্বরটি সিলেক্ট করে কপি করুন।', 'error'); });
  });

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
      '*New Order — ' + config.siteName + '* (Offer Page)',
      'Order ID: ' + order.id,
      '',
      'Product(s):',
      '1. ' + OFFER.title + ' × 1 = ' + util.money(order.total),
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
    ].join('\n');
  }

  function fail(message) {
    errorBox.hidden = true;
    errorBox.textContent = message;
    void errorBox.offsetWidth;
    errorBox.hidden = false;
    errorBox.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (form.hidden) return;
    var f = form.elements;
    var name = f.fullName.value.trim();
    var last4 = f.senderLast4.value.trim();
    var trxId = f.trxId.value.trim().toUpperCase();
    var methodKey = f.paymentMethod.value;
    var method = config.paymentMethods[methodKey];
    if (name.length < 2) return fail('আপনার পুরো নাম লিখুন।');
    if (!method) return fail('পেমেন্ট মাধ্যম বেছে নিন।');
    if ((f.senderLast4.required || last4) && !/^[0-9]{4}$/.test(last4)) return fail('শেষ ৪ ডিজিট সঠিকভাবে লিখুন।');
    if (trxId && db.orders().some(function (o) { return o.trxId === trxId && o.status !== 'Cancelled'; })) {
      return fail('এই Transaction ID দিয়ে আগে একটি অর্ডার করা হয়েছে।');
    }

    var user = TsD.auth.current();
    var order = {
      id: newOrderId(),
      userId: user ? user.id : null,
      createdAt: new Date().toISOString(),
      items: [{ productId: OFFER.id, title: OFFER.title, price: OFFER.price, qty: 1 }],
      total: OFFER.price,
      customer: { name: name, phone: f.phone.value.trim(), email: f.email.value.trim() },
      paymentMethod: methodKey,
      paymentLabel: method.label,
      paymentNumber: db.settings()[method.setting],
      last4: last4,
      trxId: trxId || 'N/A',
      status: 'Pending'
    };
    if (!db.addOrder(order)) return fail('অর্ডার সেভ করা যায়নি। অনুগ্রহ করে WhatsApp-এ মেসেজ করুন।');
    if (!user) db.write(db.keys.guestOrders, db.read(db.keys.guestOrders, []).concat(order.id));

    track('Purchase', { order_id: order.id }, { eventID: order.id });

    var link = db.whatsappLink(orderMessage(order));
    form.hidden = true;
    $('successOrderId').textContent = order.id;
    $('successWhatsapp').href = link;
    $('successOrdersLink').hidden = !hasSite;
    $('successOrdersLink').textContent = user ? 'আমার অর্ডার দেখুন' : 'অর্ডার ট্র্যাক করতে লগইন করুন';
    $('checkoutSuccess').hidden = false;
    $('checkoutModal').querySelector('.modal-scroll').scrollTop = 0;
    var popup = window.open(link, '_blank');
    if (popup) popup.opener = null;
    TsD.ui.toast('অর্ডার সেভ হয়েছে। WhatsApp মেসেজটি পাঠান।', 'success');
  });
});
