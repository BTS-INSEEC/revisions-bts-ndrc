/* Colle ici le bloc « firebaseConfig » donné par la console Firebase (Paramètres du projet → Vos applications → Web).
   Ces clés sont publiques par nature : la sécurité vient des règles Firestore (firestore.rules).
   Tant que c'est null, le site marche en « mode local » (sans comptes).
   Dès que c'est rempli, il faut se connecter pour accéder au site (voir js/acces.js). */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCKi0DuqR_Ngz9ma-ax5kH2MraF1QYU2r8",
  authDomain: "bts-inseec.firebaseapp.com",
  projectId: "bts-inseec",
  storageBucket: "bts-inseec.firebasestorage.app",
  messagingSenderId: "691318064878",
  appId: "1:691318064878:web:1237813507d333946ad5ff"
};

/* Boutons affichés sur la page de connexion. N'active ici que ce qui est activé dans Firebase. */
window.CONNEXIONS = { email: true, google: true, microsoft: false };
