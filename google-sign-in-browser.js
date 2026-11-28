import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, inMemoryPersistence, setPersistence, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { firebaseConfig, callbackUrl, state } from './config.js';

const button = document.querySelector('#google');
const status = document.querySelector('#status');
const auth = getAuth(initializeApp(firebaseConfig));
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });
const send = value => fetch(callbackUrl, { method: 'POST', headers: {
  'Content-Type': 'application/json', 'X-Wayfarer-State': state
}, body: JSON.stringify(value) });

await setPersistence(auth, inMemoryPersistence);
button.disabled = false;
status.textContent = 'Choose your Google account to continue.';

button.addEventListener('click', async () => {
  button.disabled = true;
  status.textContent = 'Waiting for Google sign-in…';
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.idToken) throw Error('Missing Google credential');
    const response = await send({ idToken: credential.idToken });
    if (!response.ok) throw Error('App connection failed');
    await signOut(auth);
    status.textContent = 'Returned to Wayfarer. Check the app for your sign-in result. You can close this tab.';
    button.hidden = true;
  } catch (error) {
    if (error.code === 'auth/popup-blocked') {
      status.textContent = 'Allow the Google sign-in popup, then try again.';
      button.disabled = false;
      return;
    }
    status.textContent = error.code === 'auth/unauthorized-domain' ? 'Add localhost to Firebase Authentication → Settings → Authorized domains, then try again.' :
      error.code === 'auth/popup-closed-by-user' ? 'Sign-in canceled. Return to Wayfarer to try again.' :
      'Sign-in could not finish. Return to Wayfarer and try again.';
    await send({ error: error.code ?? 'sign-in-failed' }).catch(() => {});
    await signOut(auth).catch(() => {});
  }
});
