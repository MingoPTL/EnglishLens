const {test} = require('node:test');
const assert = require('node:assert/strict');
const {Readable} = require('node:stream');
const handler = require('../deploy/proxy.cjs');
function response() {
  return {headers: {}, setHeader(k,v){this.headers[k]=v}, status(n){this.code=n;return this}, json(v){this.body=v;return this}, send(v){this.body=v;return this}};
}
test('proxy forwards binary image and only server secret; blocks camera routes', async () => {
  process.env.BACKEND_URL='https://test.invalid';
  process.env.ENGLISHLENS_API_TOKEN='test-only-secret';
  const original = global.fetch;
  try {
    let calls=0;
    global.fetch=async (url,options)=>{
      calls++;
      assert.equal(url.pathname, '/api/infer');
      assert.equal(url.searchParams.get('threshold'), '0.3');
      assert.equal(options.headers['X-EnglishLens-Token'], 'test-only-secret');
      assert.deepEqual(options.body, Buffer.from([255,216,255]));
      return new Response(JSON.stringify({detections:[]}), {headers:{'Content-Type':'application/json'}});
    };
    const req=Readable.from([Buffer.from([255,216,255])]);
    req.url='/api/proxy?route=infer&threshold=0.3'; req.method='POST';
    const res=response(); await handler(req,res);
    assert.equal(res.code,200); assert.equal(calls,1);
    const blocked=response(); await handler({url:'/api/proxy?route=camera/connect',method:'POST'},blocked);
    assert.equal(blocked.code,404); assert.equal(calls,1);
    global.fetch=async()=>{throw new Error('network failure')};
    const offline=response(); await handler({url:'/api/proxy?route=status',method:'GET'},offline);
    assert.equal(offline.code,503);
  } finally { global.fetch=original; }
});
