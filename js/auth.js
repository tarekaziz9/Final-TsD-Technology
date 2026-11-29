/* =====================================================================
   TsD Technology — Accounts, Sessions & Profile (Firebase Connected)
   File: js/auth.js   (loaded THIRD on every page)
   ===================================================================== */
(function () {
  'use strict';
  var TsD = window.TsD;
  var db = TsD.db;
  var util = TsD.util;
  var config = window.TSD_CONFIG;
  var ADMIN_EMAIL = config.admin.email.toLowerCase();
  var MIN_PASSWORD = 6; // Firebase requires at least 6 characters

  var fbAuth = window.TSD_AUTH;
  var fbDb = window.TSD_DB;

  /* ==================== PART 1: ACCOUNT & FIREBASE SYNC ==================== */
  function normalizePhone(value) {
    var phone = String(value || '').replace(/[\s()-]/g, '');
    return phone.replace(/^(\+?88)(?=01)/, '');
  }
  function validPhone(phone) { return /^01[3-9]\d{8}$/.test(phone); }
  function validEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

  function current() {
    var session = db.read(db.keys.session, null);
    if (!session) return null;
    return db.users().filter(function (u) { return u.id === session.userId; })[0] || null;
  }

  function isAdmin(user) {
    user = user === undefined ? current() : user;
    return !!user && (user.role === 'admin' || (user.email && user.email.toLowerCase() === ADMIN_EMAIL));
  }

  function upsertLocalUser(userObj) {
    var users = db.users();
    var idx = -1;
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === userObj.id || (userObj.email && users[i].email === userObj.email)) {
        idx = i;
        break;
      }
    }
    if (idx > -1) users[idx] = Object.assign({}, users[idx], userObj);
    else users.push(userObj);
    db.saveUsers(users);
  }

  function claimGuestOrders(user) {
    if (isAdmin(user)) return;
    var ids = db.read(db.keys.guestOrders, []);
    if (!ids.length) return;
    var orders = db.orders();
    orders.forEach(function (o) {
      if (!o.userId && ids.indexOf(o.id) > -1) {
        o.userId = user.id;
        if (fbDb) fbDb.collection('orders').doc(o.id).set(o, { merge: true }).catch(function () {});
      }
    });
    db.write(db.keys.orders, orders);
    db.write(db.keys.guestOrders, []);
  }

  function startSession(user) {
    upsertLocalUser(user);
    db.write(db.keys.session, { userId: user.id });
    claimGuestOrders(user);
    return user;
  }

  /* Syncs Firebase User with Firestore 'users' collection */
  async function syncFirebaseUser(fbUser, extraData) {
    extraData = extraData || {};
    var email = (fbUser.email || extraData.email || '').toLowerCase();
    var role = email === ADMIN_EMAIL ? 'admin' : 'customer';
    var docRef = fbDb.collection('users').doc(fbUser.uid);
    var snap = await docRef.get();

    var userProfile;
    if (snap.exists) {
      userProfile = snap.data();
      userProfile.id = fbUser.uid;
      if (role === 'admin') userProfile.role = 'admin';
      if (extraData.name) userProfile.name = extraData.name;
      if (extraData.phone) userProfile.phone = extraData.phone;
      await docRef.set(userProfile, { merge: true });
    } else {
      userProfile = {
        id: fbUser.uid,
        role: role,
        name: extraData.name || fbUser.displayName || 'Customer',
        phone: extraData.phone || '',
        email: email,
        address: '',
        avatar: fbUser.photoURL || '',
        provider: extraData.provider || 'password',
        createdAt: new Date().toISOString()
      };
      await docRef.set(userProfile);
    }
    return startSession(userProfile);
  }

  /* Register with Firebase Auth + Firestore */
  async function register(input) {
    if (!fbAuth || !fbDb) throw new Error('Firebase is not connected properly.');
    var name = String(input.name || '').trim();
    var phone = normalizePhone(input.phone);
    var email = String(input.email || '').trim().toLowerCase();
    var password = String(input.password || '');

    if (name.length < 2) throw new Error('Please enter your full name.');
    if (!validPhone(phone)) throw new Error('Enter a valid mobile number, e.g. 01712345678.');
    if (email && !validEmail(email)) throw new Error('Enter a valid email address or leave it empty.');
    if (password.length < MIN_PASSWORD) throw new Error('Password must be at least ' + MIN_PASSWORD + ' characters.');

    // Check if phone already exists in Firestore
    var phoneCheck = await fbDb.collection('users').where('phone', '==', phone).get();
    if (!phoneCheck.empty) throw new Error('This phone number already has an account. Please log in.');

    // Firebase Auth requires an email; if user omitted email, generate a phone-based internal email
    var authEmail = email || (phone + '@tsdtechnology.local');
    var cred = await fbAuth.createUserWithEmailAndPassword(authEmail, password);
    await cred.user.updateProfile({ displayName: name });

    return await syncFirebaseUser(cred.user, {
      name: name,
      phone: phone,
      email: email,
      provider: 'password'
    });
  }

  /* Login with Email or Phone */
  async function login(identifier, password) {
    if (!fbAuth || !fbDb) throw new Error('Firebase is not connected properly.');
    var value = String(identifier || '').trim().toLowerCase();
    var phone = normalizePhone(value);
    var authEmail = value;

    if (!value || !password) throw new Error('Please enter your email/phone and password.');

    // If user entered a phone number, find their email in Firestore first
    if (validPhone(phone)) {
      var snap = await fbDb.collection('users').where('phone', '==', phone).limit(1).get();
      if (!snap.empty) {
        var found = snap.docs[0].data();
        authEmail = found.email || (phone + '@tsdtechnology.local');
      } else {
        authEmail = phone + '@tsdtechnology.local';
      }
    }

    try {
      var cred = await fbAuth.signInWithEmailAndPassword(authEmail, password);
      return await syncFirebaseUser(cred.user);
    } catch (err) {
      throw new Error('Wrong phone/email or password.');
    }
  }

  /* Real Google Sign-In Popup */
  async function social(providerName) {
    if (!fbAuth || !fbDb) throw new Error('Firebase is not connected properly.');
    if (providerName !== 'google') {
      throw new Error('Only Google Sign-In is enabled right now.');
    }
    var provider = new firebase.auth.GoogleAuthProvider();
    var cred = await fbAuth.signInWithPopup(provider);
    return await syncFirebaseUser(cred.user, { provider: 'google' });
  }

  function logout() {
    db.write(db.keys.session, null);
    if (fbAuth) fbAuth.signOut().catch(function () {});
  }

  async function updateProfile(patch) {
    var me = current();
    if (!me) throw new Error('Please log in again.');
    var name = String(patch.name || '').trim();
    var phone = normalizePhone(patch.phone);
    var email = isAdmin(me) ? me.email : String(patch.email || '').trim().toLowerCase();

    if (name.length < 2) throw new Error('Please enter your name.');
    if (phone && !validPhone(phone)) throw new Error('Enter a valid mobile number.');
    if (email && !validEmail(email)) throw new Error('Enter a valid email address.');
    if (!phone && !email) throw new Error('Keep at least a phone number or an email.');

    var updated = Object.assign({}, me, {
      name: name,
      phone: phone,
      email: email,
      address: String(patch.address || '').trim()
    });
    if (patch.avatar !== undefined) updated.avatar = patch.avatar;

    if (fbDb) {
      await fbDb.collection('users').doc(me.id).set(updated, { merge: true });
    }
    upsertLocalUser(updated);
    return updated;
  }

  async function changePassword(oldPassword, newPassword) {
    var me = current();
    if (!me || !fbAuth || !fbAuth.currentUser) throw new Error('Please log in again.');
    if (String(newPassword || '').length < MIN_PASSWORD) {
      throw new Error('New password must be at least ' + MIN_PASSWORD + ' characters.');
    }
    if (me.provider === 'password' && oldPassword) {
      var cred = firebase.auth.EmailAuthProvider.credential(fbAuth.currentUser.email, oldPassword);
      await fbAuth.currentUser.reauthenticateWithCredential(cred);
    }
    await fbAuth.currentUser.updatePassword(newPassword);
  }

  /* Keep session synced if Firebase Auth state changes */
  if (fbAuth && fbDb) {
    fbAuth.onAuthStateChanged(function (fbUser) {
      if (fbUser && !current()) {
        syncFirebaseUser(fbUser).then(function () {
          if (TsD.ui && TsD.ui.refreshUser) TsD.ui.refreshUser();
        }).catch(function () {});
      }
    });
  }

  TsD.auth = {
    current: current,
    isAdmin: isAdmin,
    register: register,
    login: login,
    social: social,
    logout: logout,
    updateProfile: updateProfile,
    changePassword: changePassword,
    normalizePhone: normalizePhone,
    usesDefaultPassword: function () { return false; }
  };

  /* ==================== PART 2: LOGIN / SIGNUP PAGE (auth.html) ==================== */
  function nextPage(user) {
    var next = new URLSearchParams(window.location.search).get('next') || '';
    var hash = window.location.hash;
    if (/^(index|profile|admin)\.html(#[\w-]+)?$/.test(next)) {
      if (next === 'profile.html' && /^#(profile|orders|security)$/.test(hash)) next += hash;
      return './' + next;
    }
    return isAdmin(user) ? './admin.html' : './index.html';
  }

  function initAuthPage() {
    var root = document.getElementById('authPage');
    if (!root) return;
    var tabs = root.querySelectorAll('[data-auth-tab]');
    var forms = { login: document.getElementById('loginForm'), signup: document.getElementById('signupForm') };
    var error = document.getElementById('authError');

    function show(name) {
      tabs.forEach(function (tab) {
        var active = tab.dataset.authTab === name;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      forms.login.hidden = name !== 'login';
      forms.signup.hidden = name !== 'signup';
      error.hidden = true;
    }

    async function attempt(action) {
      try {
        error.hidden = true;
        root.classList.add('is-busy');
        var user = await action();
        TsD.ui.toast('Welcome, ' + user.name + '!', 'success');
        setTimeout(function () { window.location.href = nextPage(user); }, 600);
      } catch (e) {
        root.classList.remove('is-busy');
        error.textContent = e.message || 'Authentication failed.';
        error.hidden = false;
      }
    }

    tabs.forEach(function (tab) { tab.addEventListener('click', function () { show(tab.dataset.authTab); }); });

    forms.login.addEventListener('submit', function (event) {
      event.preventDefault();
      var f = forms.login.elements;
      attempt(function () { return login(f.identifier.value, f.password.value); });
    });

    forms.signup.addEventListener('submit', function (event) {
      event.preventDefault();
      var f = forms.signup.elements;
      attempt(function () {
        return register({ name: f.fullName.value, phone: f.phone.value, email: f.email.value, password: f.password.value });
      });
    });

    root.querySelectorAll('[data-social]').forEach(function (button) {
      button.addEventListener('click', function () {
        attempt(function () { return social(button.dataset.social); });
      });
    });

    var me = current();
    var signedIn = document.getElementById('signedInNotice');
    if (me && signedIn) {
      signedIn.hidden = false;
      document.getElementById('signedInName').textContent = me.name;
      document.getElementById('signedInContinue').href = nextPage(me);
    }
    show(window.location.hash === '#signup' ? 'signup' : 'login');
  }

  /* ==================== PART 3: PROFILE DASHBOARD (profile.html) ==================== */
  function initProfilePage() {
    var root = document.getElementById('profilePage');
    if (!root) return;
    var me = current();
    var tabName = (window.location.hash || '#profile').slice(1);
    if (!me) {
      window.location.replace('./auth.html?next=profile.html' + (/^(orders|security)$/.test(tabName) ? '#' + tabName : ''));
      return;
    }
    root.hidden = false;
    var form = document.getElementById('profileForm');
    var preview = document.getElementById('avatarPreview');
    var pendingAvatar;

    function fill() {
      me = current();
      form.elements.fullName.value = me.name || '';
      form.elements.phone.value = me.phone || '';
      form.elements.email.value = me.email || '';
      form.elements.address.value = me.address || '';
      form.elements.email.readOnly = isAdmin(me);
      preview.src = me.avatar || config.images.defaultAvatar;
      document.getElementById('sideName').textContent = me.name;
      document.getElementById('sideContact').textContent = me.phone || me.email;
      document.getElementById('sideAvatar').src = me.avatar || config.images.defaultAvatar;
      var isPassUser = me.provider === 'password';
      document.getElementById('currentPasswordField').hidden = !isPassUser;
      document.getElementById('currentPassword').required = isPassUser;
      document.getElementById('adminShortcut').hidden = !isAdmin(me);
    }

    function renderOrders() {
      var list = document.getElementById('orderList');
      var orders = db.orders().filter(function (o) { return o.userId === me.id; });
      document.getElementById('ordersEmpty').hidden = orders.length > 0;
      list.innerHTML = orders.map(function (o) {
        var status = o.status || 'Pending';
        return '<li class="order-card">' +
          '<div class="order-card-head"><div><strong>' + util.escape(o.id) + '</strong><small>' + util.escape(util.date(o.createdAt)) + '</small></div>' +
          '<span class="status status-' + util.escape(status.toLowerCase()) + '">' + util.escape(status) + '</span></div>' +
          '<ul class="order-lines">' + o.items.map(function (i) {
            return '<li><span>' + util.escape(i.title) + ' × ' + Number(i.qty) + '</span><strong>' + util.money(i.price * i.qty) + '</strong></li>';
          }).join('') + '</ul>' +
          '<dl class="order-meta"><div><dt>Total</dt><dd>' + util.money(o.total) + '</dd></div>' +
          '<div><dt>Payment</dt><dd>' + util.escape(o.paymentLabel) + '</dd></div>' +
          '<div><dt>TrxID</dt><dd>' + util.escape(o.trxId) + '</dd></div></dl>' +
          '</li>';
      }).join('');
    }

    function showTab(name) {
      if (!/^(profile|orders|security)$/.test(name)) name = 'profile';
      root.querySelectorAll('[data-panel]').forEach(function (panel) { panel.hidden = panel.dataset.panel !== name; });
      root.querySelectorAll('[data-tab-link]').forEach(function (link) {
        link.classList.toggle('is-active', link.dataset.tabLink === name);
      });
      if (name === 'orders') renderOrders();
    }

    document.getElementById('avatarInput').addEventListener('change', function (event) {
      TsD.ui.readImage(event.target.files[0], 320, function (dataUrl) {
        pendingAvatar = dataUrl;
        preview.src = dataUrl;
        TsD.ui.toast('Picture ready. Press Save Changes.', 'info');
      });
      event.target.value = '';
    });
    document.getElementById('removeAvatar').addEventListener('click', function () {
      pendingAvatar = '';
      preview.src = config.images.defaultAvatar;
    });

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      var f = form.elements;
      try {
        await updateProfile({ name: f.fullName.value, phone: f.phone.value, email: f.email.value, address: f.address.value, avatar: pendingAvatar });
        pendingAvatar = undefined;
        fill();
        TsD.ui.refreshUser();
        TsD.ui.toast('Profile saved to cloud!', 'success');
      } catch (e) { TsD.ui.toast(e.message, 'error'); }
    });

    var passwordForm = document.getElementById('passwordForm');
    passwordForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      var f = passwordForm.elements;
      try {
        if (f.newPassword.value !== f.confirmPassword.value) throw new Error('The new passwords do not match.');
        await changePassword(f.currentPassword.value, f.newPassword.value);
        passwordForm.reset();
        fill();
        TsD.ui.toast('Password updated.', 'success');
      } catch (e) { TsD.ui.toast(e.message, 'error'); }
    });

    document.getElementById('sideLogout').addEventListener('click', function () {
      logout();
      window.location.href = './index.html';
    });

    window.addEventListener('hashchange', function () { showTab(window.location.hash.slice(1)); });
    fill();
    showTab(tabName);
  }

  document.addEventListener('DOMContentLoaded', function () {
    initAuthPage();
    initProfilePage();
  });
})();