import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import * as SecureStore from 'expo-secure-store';
import { firebaseConfig } from './config';

// Public Firebase client identifiers. No admin credentials belong in this app.
const secureKey = key => 'wayfarer.auth.' + Array.from(key, char => char.charCodeAt(0).toString(16).padStart(4, '0')).join('');
const storage = {
  getItem: key => SecureStore.getItemAsync(secureKey(key)),
  setItem: (key, value) => SecureStore.setItemAsync(secureKey(key), value),
  removeItem: key => SecureStore.deleteItemAsync(secureKey(key)),
};
const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, { persistence: getReactNativePersistence(storage) });
// React Native's JS SDK has a memory cache. The workspace file/outbox supplies
// durable offline recovery; never clear an operation until server confirmation.
export const db = initializeFirestore(app, {});
