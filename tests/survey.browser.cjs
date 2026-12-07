const {chromium}=require('../.cache/ui-tests/node_modules/playwright');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const names=new Set(['index.html','app.js','style.css','vocabulary.js','survey.js']);
  const server=http.createServer((req,res)=>{
    const name=req.url==='/'?'index.html':req.url.slice(1);
    if (!names.has(name)) {res.writeHead(404);return res.end();}
    res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html');
    res.end(fs.readFileSync(path.join(__dirname,'../deploy/site',name)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:'msedge',headless:true});
    const page=await browser.newPage(); const errors=[];const cameraCalls=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(req.url().includes('/api/camera/'))cameraCalls.push(req.url())});
    await page.route('**/api/status',route=>route.fulfill({json:{models:{dino:true,ram:true,ram_download_mb:5626,ram_total_mb:5626},camera:{state:'disconnected'},busy:false,phase:'idle',device:'cuda'}}));
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForFunction(()=>document.getElementById('usbTab').classList.contains('selected'));
    assert(await page.locator('#ipTab').isHidden());
    assert(await page.locator('#usbFields').isVisible());
    assert((await page.locator('#usbFields').innerText()).includes('Ảnh chụp được gửi'));
    assert.deepEqual(cameraCalls,[]);assert.deepEqual(errors,[]);
    console.log('Survey UI: webcam default, DroidCam hidden, disclosure visible, no camera API calls or JS errors.');
  } finally {if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
