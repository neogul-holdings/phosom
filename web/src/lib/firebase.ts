import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";

// Firebase 설정값 (화면에서 가져옴)
const firebaseConfig = {
  apiKey: "AIzaSyBk8jRh597Pkgo2PVx3Y5g9z9HudpZYZIk",
  authDomain: "ga4-phosom-1c5da.firebaseapp.com",
  projectId: "ga4-phosom-1c5da",
  storageBucket: "ga4-phosom-1c5da.firebasestorage.app",
  messagingSenderId: "475139903322",
  appId: "1:475139903322:web:96e46959b8be009db72d63",
  measurementId: "G-16CPW99B6J"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export default app;
