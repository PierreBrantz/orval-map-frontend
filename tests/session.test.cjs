const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(file, deps) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  new Function('require','exports',code)(name => { if (!(name in deps)) throw Error(name); return deps[name]; },exports);
  return exports;
}
function harness(secureOverrides = {}) {
  const stored = new Map();
  const storage = {getItem:async k=>stored.get(k)||null,setItem:async(k,v)=>{stored.set(k,v);},removeItem:async k=>{stored.delete(k);}};
  const session = load('src/api/session.ts', {
    '@react-native-async-storage/async-storage':storage,
    'expo-secure-store':{getItemAsync:storage.getItem,setItemAsync:storage.setItem,deleteItemAsync:storage.removeItem,...secureOverrides},
    'react-native':{Platform:{OS:'android'}}, '../config':{API_BASE_URL:'https://example.test'}, './errors':require('./helpers/errors.cjs'),
  });
  return {session,stored,storage};
}
test('secure storage failures show a translated local error without exposing native details', async () => {
  const {session,stored} = harness({setItemAsync:async()=>{throw Error('sensitive native details');}});
  await assert.rejects(session.saveSession('access','refresh'), error => {
    assert.match(error.message, /Impossible d’enregistrer votre session/);
    const {getErrorMessage}=require('./helpers/errors.cjs');
    assert.match(getErrorMessage('en',error,'Impossible de vous connecter pour le moment. Réessayez dans un instant.'),/Unable to save your session/);
    return true;
  });
  assert.equal(stored.has('jwtToken'),false);
});
test('login distinguishes malformed successful responses from invalid credentials and accepts legacy tokens', async () => {
  const {HttpError}=require('./helpers/errors.cjs');
  let saved;
  const {useLoginUser}=load('src/hooks/useLoginUser.ts',{
    '../api/errors':{HttpError},
    '../context/AuthContext':{useAuth:()=>({login:async(...args)=>{saved=args;}})},
  });
  const original=global.fetch;
  try {
    for (const data of [null,{}, {token:123}, {token:'access',refreshToken:123}]) {
      global.fetch=async()=>({ok:true,json:async()=>data});
      await assert.rejects(useLoginUser().loginUser('https://example.test','user','password'),/La réponse du serveur/);
    }
    global.fetch=async()=>({ok:true,json:async()=>{throw Error('html response');}});
    await assert.rejects(useLoginUser().loginUser('https://example.test','user','password'),/La réponse du serveur/);
    assert.equal(saved,undefined);
    global.fetch=async()=>({ok:false,status:401});
    await assert.rejects(useLoginUser().loginUser('https://example.test','user','password'),e=>e instanceof HttpError && e.status===401);
    global.fetch=async()=>({ok:true,json:async()=>({token:'access'})});
    await useLoginUser().loginUser('https://example.test','user','password');
    assert.deepEqual(saved,['access',undefined]);
  } finally {global.fetch=original;}
});
test('concurrent requests share one renewal and persist the new token', async () => {
  const {session,stored}=harness(); await session.saveSession('old','refresh');
  const original=global.fetch; let calls=0, updated;
  session.setSessionListener(token=>updated=token);
  global.fetch=async()=>{calls++;return {ok:true,status:200,json:async()=>({token:'new'})};};
  try {
    assert.deepEqual(await Promise.all([session.refreshSession(),session.refreshSession()]),['new','new']);
    assert.equal(calls,1);assert.equal(stored.get('jwtToken'),'new');assert.equal(updated,'new');
  } finally {global.fetch=original;}
});
test('server/network errors retain the session; rejected credentials require login', async()=>{
  const {session,stored}=harness();await session.saveSession('old','refresh');const original=global.fetch;
  try {
    global.fetch=async()=>({ok:false,status:503});await assert.rejects(session.refreshSession());
    assert.equal(stored.get('orval.refreshToken'),'refresh');
    global.fetch=async()=>{throw Error('offline');};await assert.rejects(session.refreshSession(),/offline/);
    global.fetch=async()=>({ok:false,status:401});assert.equal(await session.refreshSession(),null);
  } finally {global.fetch=original;}
});
test('logout prevents a pending refresh from restoring the user', async()=>{
  const {session,stored}=harness();await session.saveSession('old','refresh');const original=global.fetch;
  let resolve, started; const ready=new Promise(r=>started=r);
  global.fetch=async url=>{if(url.endsWith('/logout'))return {status:204};started();return new Promise(r=>resolve=r);};
  try {
    const pending=session.refreshSession();await ready;await session.clearSession();
    resolve({ok:true,status:200,json:async()=>({token:'new'})});
    await assert.rejects(pending,/SESSION_CHANGED/);assert.equal(stored.has('jwtToken'),false);
  } finally {global.fetch=original;}
});
test('JSON and multipart retry once after refresh; transient refresh errors do not log out', async()=>{
  const {storage}=harness();await storage.setItem('jwtToken','old');
  const api=load('src/api/api.ts',{'@react-native-async-storage/async-storage':storage,'../config':{API_BASE_URL:'https://example.test'},'./errors':require('./helpers/errors.cjs')});
  let logouts=0;api.setUnauthorizedHandler(()=>{logouts++;});
  const original=global.fetch;
  try {
    for(const method of ['authenticatedFetch','authenticatedFetchMultipart']) {
      let calls=0;const body={photo:'test'};
      global.fetch=async(_,options)=>{calls++;assert.equal(options.body,body);if(calls===2){assert.equal(options.headers.Authorization,'Bearer new');if(method.endsWith('Multipart'))assert.equal(options.headers['Content-Type'],undefined);}return {status:calls===1?401:200};};
      api.setRefreshHandler(async()=>'new');assert.equal((await api[method]('/test',{method:'POST',body})).status,200);assert.equal(calls,2);
    }
    global.fetch=async()=>({status:401});api.setRefreshHandler(async()=>{throw Error('offline');});
    await assert.rejects(api.authenticatedFetch('/test'),/offline/);assert.equal(logouts,0);
  } finally {global.fetch=original;}
});
