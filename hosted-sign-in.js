'use strict';
const crypto = require('node:crypto');
function createHostedSignIn({ baseUrl = 'https://wayfarer-website.vercel.app', openBrowser, request = fetch, scheme = 'wayfarer-test', timeoutMs = 180000 }) {
  const base = new URL(baseUrl);
  if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) throw Error('Hosted sign-in needs an HTTPS website origin.');
  if (!['wayfarer', 'wayfarer-test'].includes(scheme)) throw Error('Invalid app protocol.');
  let pending = null;
  async function post(endpoint, body, signal) {
    let response;
    try { response = await request(new URL('/api/auth/' + endpoint, base), { method: 'POST', redirect: 'error', signal,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { throw Error('Could not reach the sign-in service. Check your connection and try again.'); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(typeof data.error === 'string' ? data.error : 'Sign-in could not finish. Start again.');
    return data;
  }
  return {
    signIn(signal) {
      if (pending) return Promise.reject(Error('Sign-in is already in progress.'));
      return new Promise((resolve, reject) => {
        const controller = new AbortController();
        const verifier = crypto.randomBytes(32).toString('base64url'), state = crypto.randomBytes(32).toString('base64url');
        const attempt = { verifier, state, controller, requestId: null, exchanging: false };
        const finish = (error, value) => {
          if (pending !== attempt) return;
          pending = null; clearTimeout(timer); signal?.removeEventListener('abort', cancel); controller.abort();
          error ? reject(error) : resolve(value);
        };
        const cancel = () => finish(Error('Google sign-in was canceled.'));
        const timer = setTimeout(() => finish(Error('Sign-in timed out. Start again.')), timeoutMs);
        attempt.finish = finish; pending = attempt;
        signal?.addEventListener('abort', cancel, { once: true });
        if (signal?.aborted) { cancel(); return; }
        (async () => {
          const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
          // Open first. The public page prepares the server request and can
          // display connection failures rather than silently blocking launch.
          // The secret verifier stays in this process throughout the flow.
          const page = new URL('/sign-in.html', base);
          page.searchParams.set('challenge', challenge); page.searchParams.set('state', state); page.searchParams.set('scheme', scheme);
          await openBrowser(page.href);
        })().catch(error => finish(error));
      });
    },
    handleUrl(value) {
      const attempt = pending;
      if (!attempt || attempt.exchanging || typeof value !== 'string' || value.length > 4096) return false;
      let url; try { url = new URL(value); } catch { return false; }
      if (url.protocol !== scheme + ':' || url.hostname !== 'auth' || url.pathname !== '/complete' || url.username || url.password || url.port || url.hash ||
          !/^[a-f0-9]{64}$/.test(url.searchParams.get('request') ?? '') ||
          (attempt.requestId !== null && url.searchParams.get('request') !== attempt.requestId) ||
          url.searchParams.get('state') !== attempt.state || !/^[a-f0-9]{64}$/.test(url.searchParams.get('code') ?? '')) return false;
      attempt.requestId = url.searchParams.get('request');
      attempt.exchanging = true;
      post('exchange', { requestId: attempt.requestId, state: attempt.state, code: url.searchParams.get('code'), verifier: attempt.verifier }, attempt.controller.signal)
        .then(data => { if (typeof data.customToken !== 'string' || data.customToken.length < 20 || data.customToken.length > 16000) throw Error('Invalid sign-in response.'); attempt.finish(null, { customToken: data.customToken }); })
        .catch(error => attempt.finish(error));
      return true;
    }
  };
}
module.exports = { createHostedSignIn };
