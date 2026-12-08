import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyD7gkMCQJFwyVJOInZNCkbhBVTlCws1MGA",
  authDomain: "lista-mercadona-b8b92.firebaseapp.com",
  projectId: "lista-mercadona-b8b92",
  storageBucket: "lista-mercadona-b8b92.firebasestorage.app",
  messagingSenderId: "662147710733",
  appId: "1:662147710733:web:d860924f9e71d56d937a44"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);