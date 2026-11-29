/* =====================================================================
   TsD Technology — Central Configuration
   File: js/config.js   (loaded FIRST on every page)

   Edit the values below, save, and refresh the browser.
   Support and payment settings can also be changed in the Admin Panel.
   ===================================================================== */

window.TSD_CONFIG = {
  /* ==================== SITE ==================== */
  "siteName": "TsD Technology",
  "domain": "tsdtechnology.com",
  "currency": "৳",

  /* ==================== IMAGES (change the path to use your own .png / .jpg) ==================== */
  "images": {
    "logo": "./assets/images/logo.svg",
    "heroBanner": "./assets/images/hero-banner.svg",
    "defaultAvatar": "./assets/images/default-avatar.svg"
  },

  /* ==================== ADMIN ACCOUNT ==================== */
  /* The password is used only to create the account on first visit.
     Change it afterwards in Profile > Change Password. */
  "admin": {
    "name": "TsD Admin",
    "email": "tsdtarekofficial@gmail.com",
    "defaultPassword": "123456"
  },

  /* ==================== SUPPORT & PAYMENT NUMBERS ==================== */
  "settings": {
    "whatsappNumber": "01580987271",
    "telegramLink": "",
    "bkashMerchant": "01791839801",
    "bkashPersonal": "01730484937",
    "nagadPersonal": "01730484937",
    "rocketPersonal": "017304849375",
    "requireSenderLast4": true
  },

  /* ==================== LIVE CHAT GREETING ==================== */
  "liveChatMessage": "Hello TsD Technology, I need help!",

  /* ==================== PAYMENT METHOD TEXTS ==================== */
  /* "setting" points to the number in "settings" above */
  "paymentMethods": {
    "bkashMerchant": {
      "label": "bKash Merchant (Payment)",
      "setting": "bkashMerchant",
      "instructions": "Open bKash, choose \"Payment\", enter this merchant number, pay the exact total, then fill in the payment details below."
    },
    "bkashPersonal": {
      "label": "bKash Personal (Send Money)",
      "setting": "bkashPersonal",
      "instructions": "Open bKash, choose \"Send Money\", send the exact total to this number, then fill in the payment details below."
    },
    "nagad": {
      "label": "Nagad Personal (Send Money)",
      "setting": "nagadPersonal",
      "instructions": "Open Nagad, choose \"Send Money\", send the exact total to this number, then fill in the payment details below."
    },
    "rocket": {
      "label": "Rocket Personal (Send Money)",
      "setting": "rocketPersonal",
      "instructions": "Open Rocket, choose \"Send Money\", send the exact total to this number, then fill in the payment details below."
    }
  }
};
/* ==================== FIREBASE CONFIGURATION ==================== */
const firebaseConfig = {
  apiKey: "AIzaSyBpO6uiGkHKv8KMSGpVPTfTdPiI6crfqlk",
  authDomain: "tsd-technology-final.firebaseapp.com",
  projectId: "tsd-technology-final",
  storageBucket: "tsd-technology-final.firebasestorage.app",
  messagingSenderId: "191738195606",
  appId: "1:191738195606:web:9ad4aba1b865617c959cb7",
  measurementId: "G-188C8GMRHY"
};

// Firebase চালু করার কোড
if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  window.TSD_AUTH = firebase.auth();
  window.TSD_DB = firebase.firestore();
  console.log("Firebase সফলভাবে কানেক্ট হয়েছে!");
}