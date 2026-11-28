const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const [n,w,h] of [['ceran-logo',1000,280],['ceran-logo-dark',1000,280],['ceran-icon',240,240]]){
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});
 await p.setContent('<body style="margin:0">'+fs.readFileSync(n+'.svg','utf8')+'</body>');
 await p.screenshot({path:n+'.png'});}
await b.close();})();
