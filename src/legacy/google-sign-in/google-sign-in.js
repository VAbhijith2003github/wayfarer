'use strict';

const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function googleBrowserSignIn(config, openBrowser, options = {}) {
  const state = crypto.randomBytes(32).toString('base64url');
  const route = '/sign-in/' + crypto.randomBytes(24).toString('base64url');
  const assets = {
    '/': ['text/html; charset=utf-8', fs.readFileSync(path.join(__dirname, 'google-sign-in.html'), 'utf8')],
    '/sign-in.js': ['text/javascript; charset=utf-8', fs.readFileSync(path.join(__dirname, 'google-sign-in-browser.js'), 'utf8')],
    '/style.css': ['text/css; charset=utf-8', fs.readFileSync(path.join(__dirname, 'google-sign-in.css'), 'utf8')]
  };
  const signal = options.signal;
  return new Promise((resolve, reject) => {
    let finished = false;
    let origin;
    const server = http.createServer(async (request, response) => {
      if (request.headers.host !== 'localhost:' + server.address()?.port) { response.writeHead(403).end(); return; }
      const url = new URL(request.url, origin);
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Referrer-Policy', 'no-referrer');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' https://www.gstatic.com https://apis.google.com; style-src 'self'; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src https://" + config.authDomain + "; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
      response.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
      if (request.method === 'GET' && url.pathname.startsWith(route)) {
        const suffix = url.pathname.slice(route.length);
        if (suffix === '/config.js') {
          response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end(
            'export const firebaseConfig=' + JSON.stringify(config) + ';\nexport const callbackUrl=' + JSON.stringify(origin + route + '/complete') +
            ';\nexport const state=' + JSON.stringify(state) + ';');
          return;
        }
        const asset = assets[suffix];
        if (asset) { response.writeHead(200, { 'Content-Type': asset[0] }).end(asset[1]); return; }
      }
      if (request.method !== 'POST' || url.pathname !== route + '/complete') { response.writeHead(404).end(); return; }
      if (request.headers.origin !== origin || request.headers['x-wayfarer-state'] !== state ||
          !request.headers['content-type']?.startsWith('application/json')) { response.writeHead(403).end(); return; }
      try {
        let body = '';
        for await (const chunk of request) {
          body += chunk;
          if (body.length > 20000) { response.writeHead(413).end(); return; }
        }
        if (finished) { response.writeHead(409).end(); return; }
        const value = JSON.parse(body);
        if (value.error) {
          response.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
          const message = value.error === 'auth/unauthorized-domain' ? 'Allow localhost in Firebase Authentication → Settings → Authorized domains.' :
            value.error === 'auth/popup-closed-by-user' ? 'Google sign-in was canceled.' :
              'Google sign-in could not finish. Check the message in your browser and try again.';
          finish(Error(message));
          return;
        }
        if (typeof value.idToken !== 'string' || value.idToken.length < 20 || value.idToken.length > 16000) {
          response.writeHead(400).end(); return;
        }
        response.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
        finish(null, { idToken: value.idToken, requestUri: origin + route + '/' });
      } catch { if (!response.headersSent) response.writeHead(400).end(); }
    });
    const finish = (error, value) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      signal?.removeEventListener('abort', cancel);
      server.close();
      server.closeIdleConnections();
      if (error) reject(error); else resolve(value);
    };
    const cancel = () => finish(Error('Google sign-in was canceled.'));
    const timeout = setTimeout(() => finish(Error('Google sign-in timed out. Try again.')), options.timeoutMs ?? 180000);
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) { cancel(); return; }
    server.on('error', () => finish(Error('Could not open the browser sign-in page.')));
    server.listen(0, '127.0.0.1', () => {
      if (finished) return;
      origin = 'http://localhost:' + server.address().port;
      Promise.resolve().then(() => openBrowser(origin + route + '/'))
        .catch(() => finish(Error('Could not open your browser for Google sign-in.')));
    });
  });
}

module.exports = { googleBrowserSignIn };
