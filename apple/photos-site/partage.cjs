// node partage.cjs <img du site> <sortie> [langue...]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');const [I,O,...L]=process.argv.slice(2);
const T={fr:'Le meilleur pour coder avec l’IA',en:'The best of AI coding',es:'Lo mejor para programar con IA',de:'Das Beste zum Coden mit KI',ja:'AIでコードを書くなら',ko:'AI로 코딩할 때 최고의 선택'};
const d=f=>{const e=path.extname(f).slice(1);return `data:${e==='svg'?'image/svg+xml':'image/'+e};base64,`+fs.readFileSync(path.join(I,f)).toString('base64')};
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1200,height:630}});const font=fs.readFileSync(path.join(I,'../outfit.woff2')).toString('base64');
for(const l of (L.length?L:Object.keys(T))){const s=l==='fr'?'':'-'+l;
await p.setContent(`<style>@font-face{font-family:O;src:url(data:font/woff2;base64,${font})}*{margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;background:radial-gradient(60% 80% at 70% 55%,#2b40b0,#18236a 45%,#0d1333 75%,#070a18);font-family:O,"Noto Sans CJK JP",sans-serif;color:#fff}
.m{position:absolute;width:930px;left:420px;top:92px}.b{position:absolute;width:400px;left:26px;bottom:-34px}h1{position:absolute;left:56px;top:52px;font-size:66px;font-weight:600;letter-spacing:-.02em;line-height:1}p{position:absolute;left:58px;top:134px;width:350px;font-size:30px;line-height:1.2;color:#c3ccf0;text-wrap:balance;word-break:keep-all}</style><img class="m" src="${d(`workingbob-atelier${s}.webp`)}"><img class="b" src="${d('guerrier.webp')}"><h1>Working Bob</h1><p lang="${l}">${T[l]}</p>`);
await p.evaluate(()=>Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode())]));await p.screenshot({path:path.join(O,`partage-workingbob${s}.jpg`),type:'jpeg',quality:86});}await b.close()})();
