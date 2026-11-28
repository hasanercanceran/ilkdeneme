const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const [n,w,h] of [['ceran-logo',1500,500],['ceran-logo-dark',1500,500],['ceran-icon',300,300]]){
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});
 await p.setContent('<body style="margin:0">'+fs.readFileSync(n+'.svg','utf8')+'</body>');
 await p.screenshot({path:n+'.png'});}
await b.close();})();
