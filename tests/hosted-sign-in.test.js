const test=require('node:test'),assert=require('node:assert/strict');
const {createHostedSignIn}=require('../src/desktop/cloud/hosted-sign-in');

test('installed sign-in uses its production protocol and rejects a test-app handoff',async()=>{
 let page;
 const controller=new AbortController();
 const flow=createHostedSignIn({scheme:'wayfarer',openBrowser:async url=>{page=new URL(url)}});
 const signingIn=flow.signIn(controller.signal);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(page.searchParams.get('scheme'),'wayfarer');
 assert.equal(flow.handleUrl('wayfarer-test://auth/complete?request='+'a'.repeat(64)+'&state='+page.searchParams.get('state')+'&code='+'b'.repeat(64)),false);
 controller.abort();await assert.rejects(signingIn,/canceled/);
});

test('sign-in opens the public page immediately without waiting for a backend request', async () => {
 let opened,requests=0;const controller=new AbortController();
 const flow=createHostedSignIn({openBrowser:url=>{opened=new URL(url);controller.abort()},
  request:async()=>{requests++;throw Error('unreachable backend')}});
 await assert.rejects(flow.signIn(controller.signal),/canceled/);
 assert.equal(opened.origin,'https://wayfarer-website.vercel.app');
 assert.equal(opened.pathname,'/sign-in.html');assert.equal(requests,0);
 assert.equal(opened.searchParams.get('challenge').length,43);
 assert.equal(opened.searchParams.has('verifier'),false);
});

test('public sign-in returns using the one-time code and secret verifier, with state checks',async()=>{
 let opened,resolveOpen;const ready=new Promise(r=>resolveOpen=r),calls=[];
 const flow=createHostedSignIn({baseUrl:'https://wayfarer.example',openBrowser:async url=>{opened=new URL(url);resolveOpen()},request:async(url,options)=>{calls.push(JSON.parse(options.body));return{ok:true,json:async()=>url.pathname.endsWith('begin')?{requestId:'a'.repeat(64),expiresAt:Date.now()+300000}:{customToken:'verified-custom-token-for-firebase'}}}});
 const signingIn=flow.signIn();await ready;
 const url=new URL('wayfarer-test://auth/complete');url.searchParams.set('request','a'.repeat(64));url.searchParams.set('state','wrong');url.searchParams.set('code','b'.repeat(64));
 assert.equal(flow.handleUrl(url.href),false);url.searchParams.set('state',opened.searchParams.get('state'));
 assert.equal(flow.handleUrl(url.href),true);assert.equal(flow.handleUrl(url.href),false);
 assert.equal((await signingIn).customToken,'verified-custom-token-for-firebase');assert.equal(calls[0].verifier.length,43);
 assert.equal(opened.searchParams.get('challenge'),require('node:crypto').createHash('sha256').update(calls[0].verifier).digest('base64url'));
});
test('cancellation and timeout release the pending request; invalid origins are rejected',async()=>{
 assert.throws(()=>createHostedSignIn({baseUrl:'http://localhost',openBrowser(){}}),/HTTPS/);
 const flow=createHostedSignIn({baseUrl:'https://wayfarer.example',openBrowser(){},request:async()=>({ok:true,json:async()=>({requestId:'a'.repeat(64),expiresAt:Date.now()+300000})}),timeoutMs:30});
 const controller=new AbortController();const first=flow.signIn(controller.signal);controller.abort();await assert.rejects(first,/canceled/);await assert.rejects(flow.signIn(),/timed out/);
});
