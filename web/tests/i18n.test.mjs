import assert from 'node:assert/strict';
import test from 'node:test';
import handler, {countryLanguage} from '../api/locale.mjs';

let version=0;
async function fresh({saved=null, browser='tr-TR', blocked=false}={}) {
  const values=new Map(saved ? [['akilvoltasi.language',saved]] : []);
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{language:browser}});
  globalThis.localStorage={getItem:key=>{if(blocked)throw Error('blocked');return values.get(key)??null;},setItem:(key,value)=>{if(blocked)throw Error('blocked');values.set(key,value);}};
  const mod=await import(`../src/lib/i18n.js?test=${++version}`);
  return {...mod,values};
}
test('country endpoint uses country, not browser language, and prevents caching',()=>{
  for(const [country,language] of [['TR','tr'],['US','en'],['DE','en'],[undefined,null],['XX',null],['ZZ',null],['tr',null],['TR,US',null]]) {
    assert.equal(countryLanguage(country),language);
    const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(body){this.body=JSON.parse(body);}};
    handler({method:'GET',headers:{'x-vercel-ip-country':country}},res);
    assert.equal(res.statusCode,200);assert.equal(res.body.language,language);
    assert.equal(res.headers['Cache-Control'],'private, no-store');
  }
  const res={setHeader(){},end(body){this.body=JSON.parse(body);}};
  handler({method:'POST',headers:{}},res);assert.equal(res.statusCode,405);
});
test('first visits use English without geolocation or saving a choice',async()=>{
  for(const browser of ['tr-TR','fr-FR','en-US']) {
    const m=await fresh({browser});
    assert.equal(m.getLanguage(),'en');
    await m.initializeLanguage();
    assert.equal(m.getLanguage(),'en');
    assert.equal(m.getLanguagePreference(),null);
    assert.equal(m.values.size,0);
  }
});
test('stored Turkish survives a reload and has priority over the account',async()=>{
  const stored=await fresh({saved:'tr'});
  await stored.initializeLanguage();
  stored.applyAccountLanguage('en');assert.equal(stored.getLanguage(),'tr');
  stored.setLanguage('en');assert.equal(stored.values.get(stored.LANGUAGE_KEY),'en');
  stored.setLanguage('unsupported');assert.equal(stored.getLanguage(),'en');
});
test('account language beats automatic locale and preserves explicit choice',async()=>{
  const m=await fresh({browser:'en-US'});
  m.applyAccountLanguage('tr');
  await m.initializeLanguage();
  assert.equal(m.getLanguage(),'tr');m.setLanguage('en');m.applyAccountLanguage('tr');assert.equal(m.getLanguage(),'en');
});
test('offline and unavailable storage preserve usable session preferences',async()=>{
  const m=await fresh({blocked:true,browser:'tr-TR'});
  await m.initializeLanguage();assert.equal(m.getLanguage(),'en');
  m.setLanguage('tr');assert.equal(m.getLanguage(),'tr');
  m.setLanguage('en');assert.equal(m.getLanguage(),'en');
  assert.equal(m.t('{count} soru','{count} questions',{count:3}),'3 questions');
  assert.equal(m.getLocale(),'en-US');
});
