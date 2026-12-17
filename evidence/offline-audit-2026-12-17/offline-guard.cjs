// Audit-only safety guard: production HTTPS calls fail immediately.
const https=require('node:https');
https.request=()=>{throw Error('AUDIT: outbound HTTPS disabled');};
https.get=()=>{throw Error('AUDIT: outbound HTTPS disabled');};
const f=globalThis.fetch;
globalThis.fetch=(url,...args)=>{const u=new URL(url);if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname))throw Error('AUDIT: external fetch disabled');return f(url,...args);};
