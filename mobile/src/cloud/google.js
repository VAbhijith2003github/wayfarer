import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
export const googleAvailable = Platform.OS !== 'web' && !Constants.expoGoConfig;
export async function getGoogleCredential() {
  if (!googleAvailable) throw Error('Google sign-in uses the app’s secure return link. Try it in an Android development build; Expo Go does not register that link.');
  const random = async () => Array.from(await Crypto.getRandomBytesAsync(32), n => n.toString(16).padStart(2, '0')).join('');
  const verifier = await random(), state = await random();
  const challenge = (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const start = new URL('https://wayfarer-website.vercel.app/sign-in.html');
  start.searchParams.set('challenge', challenge); start.searchParams.set('state', state); start.searchParams.set('scheme', 'wayfarer-test');
  const result = await WebBrowser.openAuthSessionAsync(start.href, 'wayfarer-test://auth/complete');
  if (result.type !== 'success') throw Error('Google sign-in was canceled.');
  const url = new URL(result.url);
  if (result.url.length > 2000 || url.username || url.password || url.hash || url.port || url.protocol !== 'wayfarer-test:' || url.hostname !== 'auth' || url.pathname !== '/complete' || url.searchParams.get('state') !== state || !/^[a-f0-9]{64}$/.test(url.searchParams.get('request') || '') || !/^[a-f0-9]{64}$/.test(url.searchParams.get('code') || '')) throw Error('The sign-in return link did not match this request.');
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 15000);
  let response;
  try { response = await fetch('https://wayfarer-website.vercel.app/api/auth/exchange', { method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: url.searchParams.get('request'), state, code: url.searchParams.get('code'), verifier }) }); }
  finally { clearTimeout(timeout); }
  const value = await response.json();
  if (!response.ok || typeof value.customToken !== 'string') throw Error(value.error || 'Google sign-in could not complete.');
  return value.customToken;
}
