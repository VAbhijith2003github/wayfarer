const test=require('node:test'),assert=require('node:assert/strict');
const {createHostedSignIn}=require('../src/desktop/cloud/hosted-sign-in');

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
test('hosted sign-in exchanges the custom token and persists the verified Firebase identity',async()=>{
 const {createCloudAccount}=require('../src/desktop/cloud/cloud-account');let saved;
 const account=createCloudAccount({apiKey:'fixture',projectId:'fixture'},'user',async url=>({ok:true,json:async()=>url.includes('lookup')?{users:[{localId:'user',email:'user@example.com'}]}:{localId:'user',idToken:'id-token',refreshToken:'refresh',expiresIn:'3600'}}),{storage:{load:()=>null,save:s=>saved=s}});
 const result=await account.signInHosted(async()=>({customToken:'one-time-custom-token'}));assert.equal(result.user.email,'user@example.com');assert.equal(saved.uid,'user');assert.equal(saved.refreshToken,'refresh');assert.equal(JSON.stringify(result).includes('refresh'),false);
});
test('failed profile verification does not leave a partially signed-in hosted session',async()=>{
 const {createCloudAccount}=require('../src/desktop/cloud/cloud-account');
 const account=createCloudAccount({apiKey:'fixture',projectId:'fixture'},'user',async url=>({ok:!url.includes('lookup'),json:async()=>url.includes('lookup')?{}:{localId:'user',idToken:'id-token',refreshToken:'refresh',expiresIn:'3600'}}));
 await assert.rejects(account.signInHosted(async()=>({customToken:'fixture'})),/verify/);assert.equal(account.status().user,null);
});
