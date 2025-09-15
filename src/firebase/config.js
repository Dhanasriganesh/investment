import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Your Firebase configuration
// Replace with your actual Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyCvn4NjtLsKjxhuqKOcX44IHEhFSLfOqTU",
  authDomain: "gold-khaatha.firebaseapp.com",
  projectId: "gold-khaatha",
  storageBucket: "gold-khaatha.firebasestorage.app",
  messagingSenderId: "735173778350",
  appId: "1:735173778350:web:5c25186fb3aab20a11463f",
  measurementId: "G-D44L3G3KG4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app; 