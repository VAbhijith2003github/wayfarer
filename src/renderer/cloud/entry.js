import { initializeApp } from 'firebase/app';
import { initializeAuth, signInWithEmailAndPassword, signInWithCustomToken, sendPasswordResetEmail, signOut, onAuthStateChanged } from 'firebase/auth';
import { initializeFirestore, enableMultiTabIndexedDbPersistence, disableNetwork, enableNetwork,
  doc, collection, query, limit, onSnapshot, writeBatch, serverTimestamp, getDoc, getDocFromCache, getDocFromServer, runTransaction, waitForPendingWrites } from 'firebase/firestore';
import { createCloudClient } from './client';
import config from '../../config/firebase-config.json';

if (window.wayfarerCloudHost) window.wayfarerCloudAccount = createCloudClient(
  window.wayfarerCloudHost.preview ? { ...config, allowedUids: [config.allowedUid] } : config, {
  initializeApp, initializeAuth, signInWithEmailAndPassword, signInWithCustomToken, sendPasswordResetEmail, signOut, onAuthStateChanged,
  initializeFirestore, enableMultiTabIndexedDbPersistence, disableNetwork, enableNetwork,
  doc, collection, query, limit, onSnapshot, writeBatch, serverTimestamp, getDoc, getDocFromCache, getDocFromServer, runTransaction, waitForPendingWrites
}, window.wayfarerCloudHost);
