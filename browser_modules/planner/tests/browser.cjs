// Exercise the unchanged register controls and new import math in a clean browser.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http');
const root=path.resolve(__dirname,'../../..');
const output=path.resolve(process.argv[2]);
fs.mkdirSync(output,{recursive:false});
const prefix='/biometrics-ai-portfolio/';
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const f=path.resolve(root,url.pathname.slice(prefix.length));
  if(!url.pathname.startsWith(prefix)||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){
    res.writeHead(404).end();return;
  }
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(f)]||'application/octet-stream')+'; charset=utf-8');
  fs.createReadStream(f).pipe(res);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
  try{
    const errors=[],external=[];
    for(const [width,scheme] of [[1440,'light'],[390,'dark']]){
      const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:scheme,acceptDownloads:true});
      await ctx.route('**/*',route=>{
        const u=route.request().url();
        if(!u.startsWith(base)){external.push(u);return route.abort();}
        return route.continue();
      });
      const page=await ctx.newPage();
      page.setDefaultTimeout(7000);
      page.on('dialog',d=>d.accept());
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url());});
      const q=s=>page.locator(s);
      const source=path.join(root,'browser_modules/planner');
      await page.goto(base+'browser_modules/register/index.html');
      await q('#starter').focus();
      await page.keyboard.press('Enter');
      await page.getByText('180 of 180 rows',{exact:true}).waitFor();
      const examples=fs.readdirSync(path.join(source,'examples')).filter(n=>n.endsWith('.json'));
      for(const name of examples){
        const expected=JSON.parse(fs.readFileSync(path.join(source,'ready',name),'utf8'));
        await q('#import').setInputFiles(path.join(source,'examples',name));
        await page.waitForFunction(s=>document.getElementById('study').value===s,expected.study);
        assert.equal(await q('#count').innerText(),expected.rows.length+' of '+expected.rows.length+' rows');
        const designResults={
          'cluster-clinics.json':/36 clusters and 720 evaluable participants per arm/,
          'adaptive-response.json':/Fisher combination p = 0\.081086461/,
          'sequential-survival.json':/Power 81\.098668%/
        };
        if(designResults[name]){
          await q('[data-id="P1-SIZE"]').click();
          assert.match(await q('#row-description').inputValue(),designResults[name]);
          const invalid=JSON.parse(fs.readFileSync(path.join(source,'examples',name)));
          invalid.stages[0].sizing={target:12,yield:90};
          await q('#import').setInputFiles({name:'mixed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});
          await q('#error').waitFor();
          assert.match(await q('#error').innerText(),/Part 1/);
          assert.equal(await q('#study').inputValue(),expected.study);
        }
        if(name.startsWith('oncology')){
          await q('[data-id="P2-SIZE"]').click();
          assert.match(await q('#row-description').inputValue(),/At least 6 responses in 25/);
          await q('[data-id="P3-SIZE"]').click();
          assert.match(await q('#row-description').inputValue(),/380 events total/);
          await q('#import').setInputFiles({name:'invalid.json',mimeType:'application/json',
            buffer:Buffer.from(JSON.stringify({kind:'toolkit-study-plan',schema:1,
              stages:[{label:'III',design:'cluster',endpoint:'survival',sizing:{target:.7,yield:60}}]}))});
          await q('#error').waitFor();
          assert.match(await q('#error').innerText(),/Part 1/);
          assert.equal(await q('#count').innerText(),'38 of 38 rows');
          await q('#stage').selectOption({label:'Regulatory review'});
          assert.equal(await q('#count').innerText(),'3 of 38 rows');
        }
        const download=page.waitForEvent('download');
        await q('#json').click();
        const file=await download;
        await file.saveAs(path.join(output,width+'-'+name));
        const json=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
        assert.deepEqual(json.rows,expected.rows);
        assert.equal(json.study,expected.study);
        await q('#reset').click();
        await q('#import').setInputFiles(path.join(source,'ready',name));
        await page.waitForFunction(s=>document.getElementById('study').value===s,expected.study);
        assert.equal(await q('#records button').count(),expected.rows.length);
      }
      await ctx.close();
      console.log(width,scheme,examples.length,'studies, failures, filtered download and legacy imports passed');
    }
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
