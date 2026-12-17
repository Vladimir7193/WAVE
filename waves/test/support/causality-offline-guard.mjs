// Test-only preload. No network or external data is permitted, including loopback.
import net from 'node:net';import tls from 'node:tls';import http from 'node:http';import https from 'node:https';import dns from 'node:dns';import dgram from 'node:dgram';
import {syncBuiltinESMExports} from 'node:module';
const deny=()=>{throw Error('OFFLINE_GUARD: network forbidden');};
net.connect=net.createConnection=net.Socket.prototype.connect=deny;tls.connect=deny;
http.request=http.get=https.request=https.get=deny;dgram.createSocket=deny;
for(const key of Object.keys(dns))if(/^(lookup|resolve|reverse)/.test(key)&&typeof dns[key]==='function')dns[key]=deny;
for(const key of Object.keys(dns.promises))if(typeof dns.promises[key]==='function')dns.promises[key]=deny;
globalThis.fetch=deny;globalThis.WebSocket=class{constructor(){deny();}};syncBuiltinESMExports();
