// Bob, la mascotte : l'image d'origine, déformée en douceur par la carte graphique.
// États : (rien) repos, think réflexion (l'étoile s'allume), listen écoute, salut accueil, invite montre du bras ce qui est en dessous.
// Quand on le touche, il rit et se tortille, comme sous des chatouilles.
const VS = 'attribute vec2 a;varying vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;varying vec2 p;uniform sampler2D s;uniform float t,e,b,v,m,j,i;uniform vec2 z;
mat2 r(float x){float c=cos(x),d=sin(x);return mat2(c,-d,d,c);}
vec2 plier(vec2 u,vec2 c,float x,float w){return mix(u,c+r(x)*(u-c),w);}
vec2 oeil(vec2 u,vec2 c,float f){vec2 d=(u-c)/vec2(.042,.047);float w=1.-smoothstep(.75,1.35,length(d));u.y=mix(u.y,c.y+(u.y-c.y)/max(f,.09),w);return u;}
float bras(vec2 u){return smoothstep(.70,.77,u.x+.25*(u.y-.52))*smoothstep(.36,.43,u.y)*smoothstep(.66,.60,u.y);}
// Le bras seul, à droite du bord du corps ; d le fait commencer plus à l'intérieur, f adoucit la coupe.
float coupe(vec2 u,float d,float f){float x=u.x-(.735+(u.y-.47)*.36+d);return smoothstep(-f,f,x)*smoothstep(.712,.735,u.x)*smoothstep(.415,.440,u.y)*smoothstep(.645,.615,u.y);}
// œil qui rit : le pelage voisin recouvre l'œil, puis un petit arc ^ est tracé
vec4 rire(vec4 k,vec2 u,vec2 c){vec2 d=r(-.28)*(u-c);float w=j*smoothstep(1.45,1.1,length(d/vec2(.030,.036)));
 k=mix(k,texture2D(s,u-vec2(.02,.085)),w);
 float a=abs(d.y+.008-d.x*d.x*22.),l=smoothstep(.0075,.0045,a/sqrt(1.+1936.*d.x*d.x)*1.15)*smoothstep(.031,.027,abs(d.x));
 return mix(k,vec4(.06,.05,.10,1.),l*smoothstep(.4,.9,j));}
void main(){
 vec2 u=(p-vec2(.5,.965))/.86+vec2(.5,.955);
 float h=clamp(.95-u.y,0.,1.);
 float q=sin(t*1.9)*.012;                                  // respiration
 u=vec2(.46+(u.x-.46)*(1.+q),.95+(u.y-.95)*(1.-q));
 // chatouilles : petits sauts de rire, tortillement, et le corps fuit le doigt en se creusant dessous
 float s1=sin(t*27.),s2=sin(t*13.5+.6);
 u=vec2(.46+(u.x-.46)*(1.-j*s1*.018),.95+(u.y-.95)*(1.+j*(.02+s1*.022)));
 u.x-=j*(h*s2*.035+sin(h*9.-t*22.)*.007*h);
 u.x-=j*h*h*z.x*.07;
 vec2 a=u-vec2(z.x*.5+.5,z.y);
 u-=j*a*exp(-dot(a,a)*70.)*(.16+.12*s1);
 u.x-=h*h*(sin(t*1.15)*.022+m*sin(t*2.3)*.02);             // balancement
 float k=smoothstep(.33,.04,u.y+.18*(.62-u.x));            // mèche
 u=plier(u,vec2(.58,.27),(sin(t*1.7-h*2.)*.10+m*sin(t*3.1)*.05+j*sin(t*21.-h*4.)*.09)*k,k);
 float o=smoothstep(.115,.03,distance(u,vec2(.262,.31)));  // petite mèche
 u=plier(u,vec2(.255,.40),sin(t*2.1+1.)*.12*o,o);
 float g=bras(u)*step(i,.01);                               // bras droit
 u=plier(u,vec2(.735,.565),(sin(t*1.4)*.05+v*(1.-j)*sin(t*8.)*.26+j*sin(t*24.)*.20)*g,g);
 u=oeil(u,vec2(.381,.483),b);u=oeil(u,vec2(.610,.419),b);
 vec4 c=texture2D(s,u);
 if(i>.01){ // le bras quitte sa place et se tourne vers le bas, en insistant par petits coups
  vec2 pv=vec2(.742,.555);float tape=max(sin(t*7.),0.)*smoothstep(-.2,.3,sin(t*1.75));
  vec2 w=pv+r(i*(1.75+.28*tape)+(1.-i)*sin(t*1.4)*.05)*(u-pv)/(1.+.22*i);
  vec4 x=texture2D(s,w);float M=x.a*coupe(w,-.030,.022)*smoothstep(.086,.074,abs(dot(w-pv,vec2(.5,.866)))); // sans la joue voisine
  c.a*=1.-coupe(u,.0,.006);
  float al=M+c.a*(1.-M);c=vec4((x.rgb*M+c.rgb*c.a*(1.-M))/max(al,.001),al);
 }
 if(j>.01){c=rire(c,u,vec2(.381,.483));c=rire(c,u,vec2(.610,.419));}
 if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)c=vec4(0.);
 c.rgb*=c.a;
 // rire : la bouche s'ouvre sous le sourire, les joues rosissent
 vec2 y=r(-.28)*(u-vec2(.514,.492));float n=y.x/.036;
 float haut=.007-n*n*.013,bas=haut+(.040+.007*s1)*j*sqrt(max(1.-n*n,0.));
 float bo=smoothstep(-.002,.002,y.y-haut)*smoothstep(.002,-.002,y.y-bas)*step(abs(n),1.)*smoothstep(.05,.3,j);
 vec3 rouge=mix(vec3(.25,.07,.16),vec3(.96,.45,.53),smoothstep(.024,.019,length((y-vec2(0.,.047))*vec2(.9,1.))));
 c.rgb=mix(c.rgb,rouge*c.a,bo);
 vec2 j1=u-vec2(.355,.540),j2=u-vec2(.660,.460);
 c.rgb=mix(c.rgb,vec3(1.,.55,.70)*c.a,j*.45*(exp(-dot(j1,j1)*700.)+exp(-dot(j2,j2)*700.)));
 vec2 d=u-vec2(.5367,.638);float l=length(d);              // étoile brodée
 float et=smoothstep(.0,.07,c.r-c.b+.01)*smoothstep(.075,.055,l);
 float f=e*(.62+.38*sin(t*3.4));
 float ray=exp(-abs(d.x)*120.)*exp(-abs(d.y)*15.)+exp(-abs(d.y)*120.)*exp(-abs(d.x)*15.);
 float halo=clamp(exp(-l*l*170.)*.55+exp(-l*l*32.)*.26+ray*.5,0.,1.);
 c.rgb=mix(c.rgb,vec3(1.,.86,.46)*c.a,halo*f*(1.-et));
 c.rgb=mix(c.rgb,vec3(1.,.985,.86)*c.a*(.9+.1*c.r),et*f*.85);
 c.rgb=min(c.rgb,vec3(c.a));
 gl_FragColor=c;}`;

const mouvement = matchMedia('(prefers-reduced-motion:reduce)');
const calme = { get matches() { return mouvement.matches || document.documentElement.classList.contains('calme'); } };
const N = 480, toile = document.createElement('canvas');
toile.width = toile.height = N;
let gl, loc, pret = false, image;
const etats = new WeakMap();

const img = new Image();
img.src = new URL('../img/bob.webp', import.meta.url).href;
img.decode().then(() => {
  image = img;
  const o = { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }, gl2 = toile.getContext('webgl2', o);
  gl = gl2 || toile.getContext('webgl', o);
  if (gl) {
    const pr = gl.createProgram();
    for (const [t, c] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, c); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (gl2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } // net en petit
    loc = Object.fromEntries([...'tebvmjzi'].map(k => [k, gl.getUniformLocation(pr, k)]));
    toile.addEventListener('webglcontextlost', () => { gl = null; });
  }
  pret = true;
  requestAnimationFrame(image_);
}).catch(e => console.error(e));

const cil = t => { const x = t % 4.3, y = (t + 1.1) % 11.7, f = z => z < .2 ? Math.abs(z - .1) / .1 : 1; return Math.min(f(x), f(y)); };
let avant = 0, lum = 0;                         // l'éclat passe d'un écran à l'autre sans saut
function image_(ms) {
  requestAnimationFrame(image_);
  const l = document.querySelectorAll('canvas.bob');
  if (!l.length || document.hidden || ms - avant < (calme.matches ? 400 : 15)) return;
  const dt = Math.min((ms - avant) / 1000, .1), t = calme.matches ? 0 : ms / 1000;
  avant = ms;
  for (const c of l) {
    const r = c.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    const n = Math.min(N, Math.round(r.width * Math.min(devicePixelRatio, 2)));
    if (c.width !== n) c.width = c.height = n;
    const pense = c.classList.contains('think'), ecoute = c.classList.contains('listen');
    let e = etats.get(c);
    if (!e) etats.set(c, e = { ne: t, m: 0, l: lum, i: 0, j: 0, fin: 0, x: 0, y: .6 });
    lum = e.l += ((pense ? 1 : ecoute ? .45 : 0) - e.l) * (1 - Math.exp(-dt * 5));
    e.m += ((pense || ecoute ? 1 : 0) - e.m) * (1 - Math.exp(-dt * 4));
    const rit = ms < e.fin ? 1 : 0;
    e.j = calme.matches ? rit : e.j + (rit - e.j) * (1 - Math.exp(-dt * (rit ? 16 : 5)));
    const montre = c.classList.contains('invite') ? 1 : 0;
    e.i = calme.matches ? montre : e.i + (montre - e.i) * (1 - Math.exp(-dt * 4));
    const age = t - e.ne, salue = c.classList.contains('salut') ? Math.sin(Math.PI * Math.min(Math.max((age % 9) - .5, 0) / 2.2, 1)) : 0;
    const g = c.getContext('2d');
    g.clearRect(0, 0, n, n);
    if (gl) {
      gl.viewport(0, N - n, n, n);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(loc.t, t); gl.uniform1f(loc.e, calme.matches ? +pense : lum); gl.uniform1f(loc.b, (calme.matches ? 1 : cil(t)) * (1 - e.j) + e.j); gl.uniform1f(loc.v, salue); gl.uniform1f(loc.m, e.m);
      gl.uniform1f(loc.j, e.j); gl.uniform1f(loc.i, e.i); gl.uniform2f(loc.z, calme.matches ? 0 : e.x, e.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      g.drawImage(toile, 0, 0, n, n, 0, 0, n, n);
    } else g.drawImage(image, n * .07, n * .1, n * .86, n * .86);
  }
}

// Le doigt qui touche ou qui frotte relance le rire. Dans un bouton, la mascotte laisse le bouton faire son travail.
// L'application décide quand : seulement une fois la personne connectée.
let permis = () => true;
export const chatouilleSi = f => { permis = f; };
const chatouille = ev => {
  const c = ev.target;
  if (!permis() || !c.matches?.('canvas.bob') || c.closest('button') || ev.type === 'pointermove' && !ev.buttons) return;
  const e = etats.get(c), r = c.getBoundingClientRect();
  if (!e || !r.width) return;
  // Mêmes repères que l'image : x de -1 (gauche) à 1 (droite), y de 0 (haut) à 1 (bas).
  e.x = ((ev.clientX - r.left) / r.width - .5) / .43; e.y = ((ev.clientY - r.top) / r.height - .965) / .86 + .955;
  e.fin = performance.now() + 1300;
};
for (const n of ['pointerdown', 'pointermove']) document.addEventListener(n, chatouille, { passive: true });
// Sur iPhone, un appui long ouvrirait la loupe et surlignerait la page : le toucher reste à la mascotte.
document.addEventListener('touchstart', e => { if (e.target.matches?.('canvas.bob') && !e.target.closest('button') && e.cancelable) e.preventDefault(); }, { passive: false });
export const bob = (c = '') => `<canvas class="bob ${c}" width="2" height="2" aria-hidden="true"></canvas>`;
