/* クエストアプリ 絵と演出の部品（ドット絵）。グローバルは Art だけ。外部の読み込みなし。
   Art.draw(canvas, name, {scale, avatar:{head:0|1, color:0|1|2, weapon:null|'ruler'|'pen', skin:0|1}})
     name: 'avatar','C','B','A','S','yet','item'（item は itemType:'learned'|'experienced'）
   Art.play(container, {kind:'C'|'B'|'A'|'S'|'partial'|'letgo'|'yetToday'|'done', boss, avatar, title, lines, record}) → Promise
     item:{name,itemType}|null があると、最後に落とし物の巻物と名前が出る。
     partial / letgo は任意の monster:'C'|'B'|'A'|'S' で相手を指定できる（省略時は 'B'）。 */
var Art=(function(){
"use strict";
const OUT='#1a1c2c';
function Pix(w,h){
  const g=Array.from({length:h},()=>Array(w).fill(null));
  const p={w,h,g,
    px(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<w&&y<h)g[y][x]=c},
    rect(x,y,a,b,c){for(let j=0;j<b;j++)for(let i=0;i<a;i++)p.px(x+i,y+j,c)},
    oval(cx,cy,rx,ry,c){for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(x-cx)/rx,dy=(y-cy)/ry;if(dx*dx+dy*dy<=1)g[y][x]=c}},
    poly(pts,c){for(let y=0;y<h;y++){const xs=[];for(let i=0;i<pts.length;i++){const[ax,ay]=pts[i],[bx,by]=pts[(i+1)%pts.length];if((ay<=y&&by>y)||(by<=y&&ay>y))xs.push(ax+(y-ay)/(by-ay)*(bx-ax))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)for(let x=Math.ceil(xs[i]);x<=xs[i+1];x++)p.px(x,y,c)}},
    line(x0,y0,x1,y1,c,t=1){const n=Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0)))||1;for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;p.rect(Math.round(x-(t-1)/2),Math.round(y-(t-1)/2),t,t,c)}},
    outline(c=OUT){const add=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!g[y][x]&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>g[y+b]&&g[y+b][x+a]&&g[y+b][x+a]!==c))add.push([x,y]);add.forEach(([x,y])=>g[y][x]=c)},
    canvas(){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');g.forEach((r,j)=>r.forEach((c,i)=>{if(c){x.fillStyle=c;x.fillRect(i,j,1,1)}}));return cv}
  };
  return p;
}
function spline(pts,closed,n=10){
  const P=pts,L=P.length,out=[],segs=closed?L:L-1;
  const at=i=>closed?P[(i+L)%L]:P[Math.max(0,Math.min(L-1,i))];
  for(let i=0;i<segs;i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;
      out.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)))}}
  if(!closed)out.push(P[L-1]);
  return out;
}
function loopAt(cx,cy,rx,ry,deg){const r=deg*Math.PI/180;return Array.from({length:8},(_,i)=>{const a=i/8*6.283,x=Math.cos(a)*rx,y=Math.sin(a)*ry*(i%3?1:1.12);return[cx+x*Math.cos(r)-y*Math.sin(r),cy+x*Math.sin(r)+y*Math.cos(r)]})}

const HEAD_COLORS=[['#2a8089','#1d5c63'],['#a34452','#75303c'],['#6d5ca6','#4a3e75']];
const SKINS=[
  {tunic:'#2f4b7c',back:'#24406c',arm:'#3a5a92',belt:'#c9962f',buckle:'#f0c75e',scarf:'#e08a2e',tail:'#c46f1c'},
  {tunic:'#e9e2cf',back:'#c9bfa3',arm:'#d8cfb6',belt:'#7a4b30',buckle:'#f0c75e',scarf:'#b8443a',tail:'#8f302b'}
];
function normAvatar(a){a=a||{};return{head:a.head===1?1:0,color:[0,1,2].includes(a.color)?a.color:0,weapon:a.weapon==='ruler'||a.weapon==='pen'?a.weapon:null,skin:a.skin===1?1:0}}
const DOT={
  avatar(av){
    const p=Pix(48,50),[hc,cape]=HEAD_COLORS[av.color],k=SKINS[av.skin];
    p.poly([[12,19],[24,19],[24,38],[18,36],[14,40],[8,37]],cape);
    p.rect(15,36,4,8,'#3b4256');p.rect(23,36,4,8,'#4a5270');
    p.rect(14,43,6,4,'#6b4a35');p.rect(23,43,7,4,'#80593f');
    p.poly([[15,23],[28,23],[29,37],[13,37]],k.tunic);
    if(av.skin){p.line(22,25,22,36,'#b8443a',1);p.rect(14,36,15,1,'#b8443a');[25,28].forEach(y=>p.px(24,y,'#7a4b30'))}
    p.rect(14,32,15,2,k.belt);p.rect(22,32,3,3,k.buckle);
    if(av.head===0){
      p.oval(21,13,11,11,hc);p.poly([[11,12],[7,22],[16,21]],hc);
      p.oval(24,15,7,7,'#e2ab82');
      p.poly([[17,11],[22,7],[30,9],[31,13],[27,11],[24,13],[21,11],[18,17]],'#4a3328');
    }else{
      /* ニット帽と短い髪 */
      p.oval(21,13,8,6,'#4a3328');
      p.oval(24,15,7,7,'#e2ab82');
      p.poly([[16,11],[31,11],[31,13],[27,12],[24,14],[21,12],[18,18],[16,18]],'#4a3328');
      p.poly([[13,10],[15,5],[20,2],[27,2],[31,5],[33,10]],hc);
      p.rect(13,9,21,3,cape);for(let x=15;x<33;x+=3)p.px(x,10,hc);
      p.rect(21,0,5,3,'#f1ead8');
    }
    p.rect(24,15,2,3,OUT);p.rect(29,15,1,3,OUT);p.px(27,20,'#9c5f48');p.px(28,20,'#9c5f48');
    p.poly([[14,21],[29,21],[28,25],[15,25]],k.scarf);p.poly([[15,24],[10,31],[14,32],[18,25]],k.tail);
    p.line(27,26,31,30,k.back,3);
    p.line(17,26,20,31,k.arm,3);p.line(20,31,31,30,k.arm,3);
    p.outline();
    const w=Pix(48,50);
    if(av.weapon==='ruler'){
      w.poly([[31,29],[40,4],[44,3],[45,7],[36,31]],'#e9d27a');
      w.line(42,5,34,28,'#f9eeb4',1);
      for(let i=0;i<6;i++)w.line(40.3-i*1.45,7+i*4,42.3-i*1.45,7.8+i*4,'#6d5a1c');
      w.line(29,27,39,31,'#8a93a8',2);w.line(33,30,31,36,'#5b3b2a',2);
    }else if(av.weapon==='pen'){
      w.line(27,44,40,12,'#7a4b30',2);
      w.poly([[37,13],[45,1],[45,9],[42,16]],'#cfd8e6');w.line(44,3,41,11,'#5a6580');w.px(41,11,OUT);
      w.line(37,13,43,16,'#e0a63a',2);w.line(36,18,34,27,'#2a8089',1);
    }
    w.rect(30,29,4,4,'#e2ab82');
    w.outline();
    const c=p.canvas();c.getContext('2d').drawImage(w.canvas(),0,0);return c;
  },
  c(){const p=Pix(28,24);
    [[8,17,3,22],[13,18,12,22],[19,17,23,22],[7,13,2,15],[21,13,26,15]].forEach(a=>p.line(...a,'#4b4f63'));
    p.line(10,7,7,2,'#4b4f63');p.line(17,7,20,2,'#4b4f63');p.rect(6,1,2,2,'#e0662e');p.rect(20,1,2,2,'#e0662e');
    p.poly([[6,6],[22,6],[22,15],[18,19],[6,19]],'#f2d352');p.poly([[22,15],[18,19],[18,15]],'#b8932a');
    p.rect(8,8,12,1,'#fbe98f');p.rect(9,11,3,3,OUT);p.rect(15,11,3,3,OUT);p.px(9,11,'#fff');p.px(15,11,'#fff');p.rect(12,16,3,1,OUT);
    p.outline();return p.canvas();},
  b(){const p=Pix(42,36);
    [[12,27,6,34],[16,29,13,34],[27,29,30,34],[31,27,37,34]].forEach(a=>p.line(...a,'#9a4a3c',2));
    p.line(10,23,6,16,'#b95a48',3);p.line(32,23,36,16,'#b95a48',3);
    p.poly([[1,8],[5,4],[6,11],[10,6],[11,13],[7,18],[2,16]],'#d2705a');
    p.poly([[41,9],[38,5],[37,11],[33,8],[32,14],[35,18],[40,15]],'#d2705a');
    p.poly([[11,18],[16,13],[27,13],[32,18],[31,30],[12,30]],'#31508f');
    p.rect(17,9,10,5,'#4a6db0');p.rect(16,5,12,5,'#b98a55');p.rect(18,6,3,2,'#d9ad74');
    p.rect(14,18,3,8,'#7d9cd8');p.rect(14,27,2,1,'#7d9cd8');
    p.rect(17,20,5,4,'#fff');p.rect(24,20,5,4,'#fff');p.rect(18,21,2,3,OUT);p.rect(25,21,2,3,OUT);p.line(17,18,22,20,OUT);p.line(29,18,24,20,OUT);
    p.rect(26,10,2,9,'#141a33');p.px(27,19,'#141a33');
    p.outline();return p.canvas();},
  a(){const p=Pix(60,48);
    p.rect(20,36,7,9,'#4d6b4a');p.rect(45,36,8,9,'#4d6b4a');
    p.poly([[50,30],[59,37],[50,37]],'#4d6b4a');
    /* 本の甲羅 */
    const book=(x,y,w,c)=>{p.rect(x,y,w,6,c);p.rect(x+1,y+1,w-2,1,'#ffffff55');p.rect(x+3,y,2,6,'#e8c66a');p.rect(x+w-4,y+1,3,4,'#f1ead8')};
    book(17,29,38,'#8c2f39');book(20,23,33,'#2f5d7c');book(23,17,29,'#6b4c8a');book(26,11,21,'#3e6b4f');book(31,5,14,'#a5572a');
    p.poly([[28,11],[31,4],[32,11]],'#cfd3de');p.poly([[45,11],[50,6],[48,13]],'#cfd3de');p.poly([[52,23],[58,19],[55,27]],'#cfd3de');
    p.rect(17,35,37,4,'#5b7d55');
    /* 頭 */
    p.poly([[3,24],[9,19],[18,21],[22,28],[20,40],[8,42],[2,35]],'#6d9463');
    p.poly([[8,21],[2,10],[13,19]],'#e6dcc4');p.poly([[16,20],[20,9],[21,23]],'#cbbf9f');
    p.poly([[4,25],[13,24],[18,28],[6,28]],'#3f5a3a');p.rect(6,28,4,3,'#ffcf3f');p.rect(7,28,1,3,OUT);p.rect(14,28,4,3,'#ffcf3f');p.rect(15,28,1,3,OUT);
    p.line(4,37,17,37,OUT);p.px(6,36,'#fff');p.px(7,36,'#fff');p.px(14,36,'#fff');p.px(15,36,'#fff');p.px(10,38,'#fff');
    p.rect(9,39,3,8,'#d9483b');
    p.rect(9,40,8,6,'#587a52');p.rect(36,38,8,8,'#587a52');
    [9,12,15,36,39,42].forEach(x=>p.rect(x,45,2,2,'#e6dcc4'));
    p.outline();return p.canvas();},
  s(){const p=Pix(68,72);
    const st='#6f7389',st2='#9094ac',dk='#4b4e66';
    /* 脚 */
    p.poly([[22,54],[32,54],[30,70],[18,70]],dk);p.poly([[37,54],[47,54],[51,70],[39,70]],dk);
    /* 腕と拳 */
    p.line(16,28,8,44,dk,6);p.line(52,28,60,44,dk,6);
    p.oval(8,50,7.5,8,st);p.oval(60,50,7.5,8,st);
    for(const x of[4,8,12,56,60,64])p.rect(x,55,2,4,st2);
    /* 胴=砂時計 */
    p.poly([[20,26],[49,26],[36,41],[49,56],[20,56],[33,41]],'#bfe3ee');
    p.poly([[27,31],[42,31],[35,39],[34,39]],'#e9b44c');p.line(34,39,34,52,'#e9b44c',1);p.poly([[34,46],[46,55],[23,55]],'#e9b44c');
    p.line(23,29,27,33,'#fff',1);
    p.rect(17,23,35,4,'#c99a3b');p.rect(17,55,35,4,'#c99a3b');
    /* 肩 */
    p.poly([[5,24],[12,15],[24,18],[23,30],[9,32]],st);p.poly([[63,24],[56,15],[44,18],[45,30],[59,32]],st);
    p.poly([[8,19],[3,6],[15,16]],'#e6dcc4');p.poly([[60,19],[65,6],[53,16]],'#e6dcc4');
    p.line(11,20,21,21,st2,2);p.line(47,21,57,20,st2,2);
    /* 頭と針の冠 */
    p.poly([[25,9],[43,9],[46,18],[40,24],[28,24],[22,18]],st);p.rect(28,10,12,2,st2);
    p.line(27,9,19,1,'#c99a3b',2);p.line(34,8,34,0,'#c99a3b',2);p.line(41,9,49,1,'#c99a3b',2);
    p.rect(26,14,6,3,'#ff5a3c');p.rect(36,14,6,3,'#ff5a3c');p.line(25,12,32,14,OUT);p.line(43,12,36,14,OUT);
    p.line(29,20,39,20,OUT);p.px(31,21,'#e6dcc4');p.px(37,21,'#e6dcc4');
    p.line(46,42,42,48,dk);p.line(13,24,16,28,dk);
    p.outline();return p.canvas();},
  yet(){const p=Pix(76,72);
    const cord=(pts,c,hi,t)=>{const q=spline(pts,true,14);const l=Pix(76,72);q.forEach((a,i)=>{const b=q[(i+1)%q.length];l.line(a[0],a[1],b[0],b[1],c,t)});l.outline();q.forEach((a,i)=>{const b=q[(i+1)%q.length];l.line(a[0]-1,a[1]-1,b[0]-1,b[1]-1,hi,1)});l.g.forEach((r,y)=>r.forEach((v,x)=>{if(v)p.g[y][x]=v}))};
    /* 垂れる端 */
    [[[18,48],[8,58],[12,66],[3,69]],[[56,50],[68,57],[63,66],[73,70]],[[36,56],[32,64],[40,69]],[[60,22],[72,14],[68,5],[74,2]],[[16,22],[5,17],[9,7],[3,3]]].forEach(e=>{for(let i=0;i+1<e.length;i++)p.line(...e[i],...e[i+1],'#54386f',4)});
    p.outline();
    p.oval(38,36,16,15,'#2d2045');
    cord(loopAt(38,36,31,14,-38),'#54386f','#8561ad',6);
    cord(loopAt(38,36,31,14,38),'#a8433a','#d9735f',6);
    cord(loopAt(38,35,31,17,92),'#7d57a3','#b28ed6',5);
    cord(loopAt(38,37,32,16,2),'#6a4790','#9b76c4',5);
    p.oval(37,35,12,10,OUT);p.oval(37,35,10,8,'#f4efe2');p.oval(34,36,4.5,6,'#e8552d');p.rect(33,32,3,9,OUT);p.px(35,33,'#fff');
    p.poly([[25,27],[37,22],[50,26],[50,30],[37,28],[25,32]],'#54386f');p.line(25,32,37,28,OUT);p.line(37,28,50,30,OUT);
    return p.canvas();}

};

/* 落とし物。learned は縦に開いた巻物、experienced は横に丸めて紐で結んだ巻物（形で見分ける） */
const ITEMS={
  learned(){const p=Pix(24,24);
    p.rect(5,5,14,14,'#f4ecd6');p.rect(17,5,2,14,'#d9cba6');
    [8,11,14].forEach(y=>p.rect(8,y,y===14?4:8,1,'#4a5266'));p.rect(14,14,3,3,'#c2412d');
    [2,18].forEach(y=>{p.rect(4,y,16,4,'#8a5a36');p.rect(5,y+1,14,1,'#b98a55');p.rect(1,y+1,3,2,'#e0a63a');p.rect(20,y+1,3,2,'#e0a63a')});
    p.outline();return p.canvas()},
  experienced(){const p=Pix(24,24);
    p.rect(4,7,15,10,'#e7d6ae');p.rect(4,8,15,2,'#f6ebcd');p.rect(4,15,15,2,'#c2ab7c');
    p.oval(19,11.5,3,5,'#c2ab7c');p.oval(19,11.5,1.6,3,'#f6ebcd');p.px(19,11,'#8a5a36');p.px(19,12,'#8a5a36');
    p.oval(4,11.5,2,5,'#e7d6ae');
    p.rect(9,7,3,10,'#2a8089');p.line(10,17,7,21,'#2a8089',2);p.line(11,17,14,22,'#2a8089',2);p.rect(9,11,3,2,'#7fc4c0');
    p.outline();return p.canvas()}
};
const ITEM_WORD={learned:'できるようになったこと',experienced:'経験したこと'};
const KEY={C:'c',B:'b',A:'a',S:'s',c:'c',b:'b',a:'a',s:'s',yet:'yet'};
const NAMES={c:'付箋の虫',b:'インク壺の蟹',a:'積本の甲羅獣',s:'砂時計の番人',yet:'結び目の主'};
const cache={};
function image(k,av){
  const key=k==='avatar'?'av'+av.head+av.color+av.weapon+av.skin:k;
  return cache[key]||(cache[key]=k==='avatar'?DOT.avatar(av):ITEMS[k]?ITEMS[k]():DOT[k]());
}
function draw(canvas,name,opt){
  opt=opt||{};
  const k=name==='avatar'?'avatar':name==='item'?(opt.itemType==='experienced'?'experienced':'learned'):KEY[name];
  if(!canvas||!k)return;
  const img=image(k,normAvatar(opt.avatar)),scale=opt.scale>0?opt.scale:3,dpr=window.devicePixelRatio||1;
  const w=Math.round(img.width*scale),h=Math.round(img.height*scale);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  canvas.style.width=w+'px';canvas.style.height='auto';canvas.style.maxWidth='100%';canvas.style.imageRendering='pixelated';
  const x=canvas.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(img,0,0,canvas.width,canvas.height);
}

/* ---------- 演出 ---------- */
const CSS=`
.artfx{position:absolute;inset:0;z-index:1000;background:#fff;color:#1d2433;overflow:hidden;touch-action:manipulation;font-family:"Hiragino Sans","Hiragino Kaku Gothic ProN",sans-serif;line-height:1.55;text-align:center;-webkit-text-size-adjust:100%}
.artfx.artfx-fixed{position:fixed}
.artfx *{box-sizing:border-box;margin:0;padding:0}
.artfx-in{position:relative;width:100%;max-width:430px;height:100%;margin:0 auto}
.artfx canvas{position:absolute;left:0;top:0}
.artfx p,.artfx h2{overflow-wrap:anywhere;word-break:auto-phrase;line-break:strict}
.artfx-plate{display:inline-block;max-width:100%;background:#fff;border:2px solid #1d2433;border-radius:8px;padding:6px 14px}
.artfx-plate .artfx-ttl{font-size:17px;font-weight:700}
.artfx-plate p+p{font-size:13px}
.artfx-top{position:absolute;left:16px;right:16px;visibility:hidden}
.artfx-top .artfx-plate p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.artfx-bot{position:absolute;left:16px;right:16px;bottom:calc(74px + env(safe-area-inset-bottom));overflow-y:auto;visibility:hidden}
.artfx-done{position:absolute;left:0;right:0;top:0;bottom:calc(74px + env(safe-area-inset-bottom));overflow-y:auto;overflow-x:hidden}
.artfx-body{position:relative;padding:max(52px,7%) 16px 16px}
.artfx-done h2{font-size:22px;margin-bottom:16px;visibility:hidden}
.artfx-rec{margin-left:44px;text-align:left;background:#fff;border:1.5px solid #98a0b3;border-radius:8px;padding:8px 14px;visibility:hidden}
.artfx-rec .artfx-d{font-size:13px;color:#4a5266}
.artfx-rec .artfx-w{font-size:25px;font-weight:700}
.artfx-rec.artfx-now{border:3px solid #1f5f8b}
.artfx-rec.artfx-now .artfx-w{font-size:28px;color:#1f5f8b}
.artfx-days{margin:14px 0 14px 44px;text-align:left;font-size:15px;font-weight:700;color:#4a5266;visibility:hidden}
.artfx-item{display:flex;align-items:center;gap:10px;text-align:left;width:fit-content;max-width:100%;margin:0 auto 10px;background:#fff;border:2px solid #1d2433;border-radius:8px;padding:6px 14px 6px 10px;visibility:hidden}
.artfx-item canvas{position:static;flex:none;width:48px;height:48px;image-rendering:pixelated}
.artfx-item div{min-width:0}
.artfx-item .artfx-d{font-size:13px;color:#4a5266}
.artfx-item .artfx-ttl{font-size:16px;font-weight:700}
.artfx-done .artfx-item{margin-top:12px}
.artfx-after{margin-top:16px;visibility:hidden}
.artfx .artfx-show{visibility:visible}
.artfx-btn{position:absolute;font:inherit;font-weight:700;color:#1d2433;background:#fff;border:1.5px solid #98a0b3;border-radius:8px;min-height:44px;cursor:pointer}
.artfx-btn:focus-visible{outline:3px solid #d9480f;outline-offset:2px}
.artfx-skip{right:10px;top:calc(10px + env(safe-area-inset-top));font-size:13px;font-weight:400;padding:0 10px}
.artfx-close{left:16px;right:16px;bottom:calc(14px + env(safe-area-inset-bottom));display:none}
.artfx.artfx-end .artfx-close{display:block}
.artfx.artfx-end .artfx-skip{display:none}
`;
function addCss(){if(document.getElementById('artfx-css'))return;const s=document.createElement('style');s.id='artfx-css';s.textContent=CSS;document.head.appendChild(s)}
/* 文字はすべて textContent で入れる（HTMLとして解釈させない） */
function el(tag,cls,text,parent){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined&&text!==null)e.textContent=String(text);if(parent)parent.appendChild(e);return e}
function plate(parent,title,lines){const d=el('div','artfx-plate',null,parent);if(title)el('p','artfx-ttl',title,d);lines.forEach(l=>el('p','',l,d));return d}
const md=v=>{const m=/^\d{4}-(\d{2})-(\d{2})/.exec(String(v||''));return m?Number(m[1])+'/'+Number(m[2]):String(v||'')};

const clamp=v=>Math.max(0,Math.min(1,v));
const seg=(t,a,b)=>clamp((t-a)/(b-a));
const ease=v=>1-Math.pow(1-v,3);
const rnd=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)};
const DUR={C:1.1,B:2,A:3,S:4,partial:1.8,letgo:1.8,yetToday:1.8,done:7.2};
const BOSS=2.2,DROP=.9,SLASH='#e08a2e';

/* 描画の道具。s は再生1回分の状態 */
function tools(s){
  const ctx=s.ctx;
  function sprite(k,cx,by,scale,{alpha=1,flash=false,rot=0,squash=1,rim=0,flip=false}={}){
    if(alpha<=0||scale<=0)return;
    let img=image(k,s.av);const w=img.width,h=img.height;
    const tint=(color,a)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(img,0,0);x.globalCompositeOperation='source-atop';x.globalAlpha=a;x.fillStyle=color;x.fillRect(0,0,w,h);return c};
    if(flash)img=tint('#fff',.85);
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(cx),Math.round(by));ctx.rotate(rot);ctx.scale(flip?-1:1,squash);
    if(rim>0){const c=tint('#fff4d6',1);ctx.globalAlpha=alpha*rim;[[4,0],[-4,0],[0,4],[0,-4],[4,4],[-4,-4],[4,-4],[-4,4]].forEach(([i,j])=>ctx.drawImage(c,-w*scale/2+i,-h*scale+j,w*scale,h*scale))}
    ctx.globalAlpha=alpha;ctx.drawImage(img,-w*scale/2,-h*scale,w*scale,h*scale);ctx.restore();
  }
  function ground(y,col){ctx.fillStyle=col||'#98a0b3';for(let i=0;i<s.W;i+=16)ctx.fillRect(i,y+((i/16)%3===0?4:0),12,4)}
  /* 武器があれば斬撃、なければ当たった所に十字の衝撃 */
  function slash(cx,cy,r,p,dir){
    if(p<=0||p>=1)return;
    ctx.save();ctx.globalAlpha=1-seg(p,.6,1);
    const dot=(x,y,z)=>{x=Math.round(x/6)*6;y=Math.round(y/6)*6;ctx.fillStyle=SLASH;ctx.fillRect(x-z/2,y-z/2,z,z);ctx.fillStyle='#fff';ctx.fillRect(x-z/4,y-z/4,z/2,z/2)};
    if(s.av.weapon){const a0=dir>0?-2.4:-.7,a1=a0+dir*2.6*ease(clamp(p*1.8));
      for(let i=0;i<=26;i++){const a=a0+(a1-a0)*i/26;dot(cx+Math.cos(a)*r,cy+Math.sin(a)*r,4+Math.round(Math.sin(i/26*Math.PI)*3)*4)}}
    else{const e=ease(clamp(p*1.8));for(let i=0;i<8;i++){const a=i*Math.PI/4+(dir>0?0:.39);for(let j=0;j<3;j++){const d=r*e*(.35+j*.22);dot(cx+Math.cos(a)*d,cy+Math.sin(a)*d,8+j*4)}}}
    ctx.restore();
  }
  function burst(cx,cy,p,n,spread,cols,seed=0,shape){
    if(p<=0||p>=1)return;
    ctx.save();ctx.globalAlpha=1-seg(p,.55,1);
    for(let i=0;i<n;i++){const a=rnd(i+seed)*6.283,v=(.35+rnd(i+seed+50)*.65)*spread;
      const x=cx+Math.cos(a)*v*ease(p),y=cy+Math.sin(a)*v*ease(p)+spread*.5*p*p,q=Math.max(4,Math.round((5+rnd(i+seed+99)*9)/4)*4);
      ctx.fillStyle=cols[i%cols.length];
      const X=Math.round(x/4)*4,Y=Math.round(y/4)*4;
      if(shape==='book'){ctx.fillRect(X,Y,q*2,q);ctx.fillStyle='#f1ead8';ctx.fillRect(X+q*2-4,Y,4,q)}else ctx.fillRect(X,Y,q,q)}
    ctx.restore();
  }
  const shake=(t,hits,a)=>hits.reduce((v,h,i)=>t>h&&t<h+.2?Math.sin((t-h)*120)*(i===hits.length-1?a*2:a):v,0);
  const lunge=(t,hits)=>hits.reduce((v,h)=>v+Math.max(0,1-Math.abs(t-h)*4),0);
  const flashes=(t,hits)=>hits.some(h=>t>h&&t<h+.09);
  return{sprite,ground,slash,burst,shake,lunge,flashes};
}

/* 各場面。t は秒 */
const SCENES={
  C(s,g,t){
    const{W,H,fs}=s,gy=H*.56,dash=ease(seg(t,.05,.35))-seg(t,.65,.95)*.35,home=ease(seg(t,.7,1.05));
    g.ground(gy);
    g.sprite('avatar',(W*.22+dash*W*.2)*(1-home)+W*.5*home,gy,fs*.95);
    g.sprite('c',W*.74,gy,fs*1.15,{flash:t>.38&&t<.5,alpha:t<.5?1:0,squash:t>.38?.8:1});
    g.slash(W*.72,gy-42,52,seg(t,.3,.68),1);
    g.burst(W*.74,gy-40,seg(t,.48,1.1),18,110,['#f2d352','#b8932a','#fbe98f']);
  },
  B(s,g,t){
    const{W,H,fs}=s,gy=H*.56,hits=[.6,1.05],home=ease(seg(t,1.4,1.85));
    g.ground(gy);
    const hop=Math.sin(seg(t,.8,1.3)*Math.PI);
    g.sprite('avatar',(W*.2+g.lunge(t,hits)*W*.18+hop*W*.08)*(1-home)+W*.5*home,gy-hop*90,fs*.95);
    g.sprite('b',W*.72+g.shake(t,hits,5),gy,fs*1.05,{flash:g.flashes(t,hits),alpha:t<1.18?1:0,squash:t>1.05?.75:1});
    g.slash(W*.7,gy-55,60,seg(t,.52,.92),1);g.slash(W*.72,gy-70,75,seg(t,.95,1.4),-1);
    g.burst(W*.72,gy-55,seg(t,1.12,2),34,160,['#31508f','#4a6db0','#d2705a','#141a33'],5);
  },
  A(s,g,t){
    const{W,H,fs}=s,gy=H*.58,hits=[.9,1.35,2.0],home=ease(seg(t,2.4,2.85));
    g.ground(gy);
    const rise=ease(seg(t,0,.5)),jump=Math.sin(seg(t,1.65,2.3)*Math.PI);
    g.sprite('a',W*.66+g.shake(t,hits,5)+(1-rise)*80,gy,fs*.95,{alpha:t<2.12?rise:0,flash:g.flashes(t,hits),squash:t>2?.8:1});
    g.sprite('avatar',(W*.18+g.lunge(t,hits)*W*.13+jump*W*.1)*(1-home)+W*.5*home,gy-jump*120,fs*.9);
    g.slash(W*.6,gy-70,70,seg(t,.8,1.2),1);g.slash(W*.64,gy-90,80,seg(t,1.25,1.65),-1);g.slash(W*.62,gy-85,110,seg(t,1.9,2.4),1);
    hits.forEach((h,i)=>g.burst(W*.6,gy-80,seg(t,h,h+.5),12,100,['#ffd86b','#f1ead8',SLASH],i*40));
    g.burst(W*.66,gy-80,seg(t,2.08,3),34,200,['#8c2f39','#2f5d7c','#6b4c8a','#3e6b4f','#a5572a'],9,'book');
  },
  S(s,g,t){
    const{W,H,fs,ctx}=s,gy=H*.6,hits=[1.35,1.8,2.45];
    const dark=seg(t,0,.4)*(1-seg(t,3.1,3.5));
    ctx.fillStyle=`rgba(27,35,64,${dark*.93})`;ctx.fillRect(0,0,W,H);
    g.ground(gy,dark>.5?'#c9cede':'#98a0b3');
    const rise=ease(seg(t,.3,1)),fall=seg(t,2.65,3.3),jump=Math.sin(seg(t,2.1,2.75)*Math.PI),home=ease(seg(t,3.1,3.7));
    g.sprite('s',W*.64+g.shake(t,hits,5),gy+(1-rise)*60,fs*.98,{alpha:rise*(1-fall),flash:g.flashes(t,hits),rot:fall*.18,squash:1-fall*.35,rim:dark});
    g.sprite('avatar',W*(.2+.3*home)+g.lunge(t,hits)*W*.14+jump*W*.1,gy-jump*130,fs*.9,{rim:dark});
    g.slash(W*.6,gy-110,70,seg(t,1.25,1.65),1);g.slash(W*.64,gy-130,82,seg(t,1.7,2.1),-1);g.slash(W*.62,gy-130,125,seg(t,2.32,2.9),1);
    hits.forEach((h,i)=>g.burst(W*.6,gy-120,seg(t,h,h+.6),i===2?30:14,i===2?190:100,['#ffd86b','#fff',SLASH],i*40));
    g.burst(W*.64,gy-100,seg(t,2.8,3.9),60,240,['#6f7389','#9094ac','#e9b44c','#c99a3b'],7);
    if(t>2.45&&t<2.6){ctx.fillStyle=`rgba(255,255,255,${1-seg(t,2.45,2.6)})`;ctx.fillRect(0,0,W,H)}
  },
  /* 追い払う: 一太刀で敵がひるみ、奥へ逃げる */
  partial(s,g,t){
    const{W,H,fs}=s,gy=H*.56,flee=seg(t,.85,1.7);
    g.ground(gy);
    g.sprite('avatar',W*.22+g.lunge(t,[.55])*W*.18+ease(flee)*W*.1,gy,fs*.95);
    const hop=Math.abs(Math.sin(flee*Math.PI*3))*22;
    g.sprite(s.monster,W*.68+g.shake(t,[.55],6)+flee*flee*W*.55,gy-hop,fs*.95,{flash:g.flashes(t,[.55]),rot:flee*.15,flip:flee>0,alpha:1-seg(t,1.5,1.7)});
    g.slash(W*.64,gy-60,62,seg(t,.45,.9),1);
  },
  /* 手放す: 敵が歩いて立ち去る。攻撃はしない */
  letgo(s,g,t){
    const{W,H,fs}=s,gy=H*.56,go=seg(t,.45,1.75);
    g.ground(gy);
    g.sprite('avatar',W*.24,gy,fs*.95);
    g.sprite(s.monster,W*.66+go*W*.5,gy-Math.abs(Math.sin(go*Math.PI*5))*7,fs*.95,{flip:t>.3,alpha:1-seg(t,1.35,1.75)});
  },
  /* 当日のやり直し: 結び目の主はひるむが、残る */
  yetToday(s,g,t){
    const{W,H,fs}=s,gy=H*.56,hits=[.6],back=ease(seg(t,.6,1));
    g.ground(gy);
    g.sprite('avatar',W*.2+g.lunge(t,hits)*W*.16,gy,fs*.9);
    g.sprite('yet',W*.64+back*W*.04+g.shake(t,hits,7),gy,fs*.85,{flash:g.flashes(t,hits),squash:1-Math.sin(seg(t,.62,1.5)*Math.PI)*.16});
    g.slash(W*.58,gy-95,75,seg(t,.5,.95),1);
    g.burst(W*.62,gy-100,seg(t,.62,1.3),10,100,['#6d5ca6','#d9735f'],3);
  },
  /* できた: 結び目がほどけて、2つの日付を結ぶ線になる */
  done(s,g,t){
    const{W,H,fs,ctx}=s,gy=H*.6,thread='#6a4790';
    const scroll=s.scroll.scrollTop,y1=(s.y1||H*.3)-scroll,y2=(s.y2||H*.6)-scroll;
    if(t<3.7){
      const gone=seg(t,3.2,3.55),hits=[1.9,2.35,2.95],appear=ease(seg(t,0,.7));
      g.ground(gy);
      g.sprite('yet',W*.62+g.shake(t,hits,6),gy+(1-appear)*30,fs*.96*(1+gone*.15),{alpha:appear*(1-gone),flash:g.flashes(t,hits)});
      const jump=Math.sin(seg(t,2.6,3.25)*Math.PI);
      g.sprite('avatar',W*.18+g.lunge(t,hits)*W*.14+jump*W*.12,gy-jump*150,fs*.9,{alpha:1-gone});
      g.slash(W*.58,gy-105,75,seg(t,1.8,2.2),1);g.slash(W*.64,gy-120,90,seg(t,2.25,2.65),-1);g.slash(W*.6,gy-115,140,seg(t,2.85,3.45),1);
      hits.forEach((h,i)=>g.burst(W*.6,gy-110,seg(t,h,h+.6),i===2?34:16,i===2?200:110,[SLASH,'#ffd86b',thread],i*60));
    }
    const m=seg(t,3.6,5.3),al=seg(t,3.2,3.5),x=30;
    if(al>0&&s.hasRecord){
      const cx=W*.6,cy=gy-105,N=220,pts=[];
      for(let i=0;i<=N;i++){const u=i/N,a=u*6.283;
        const kx=cx+Math.sin(a*3+.6)*78+Math.sin(a*7)*26,ky=cy+Math.cos(a*4)*70+Math.sin(a*5+1)*24;
        const mm=ease(clamp(m*1.7-u*.7));
        pts.push([kx+(x-kx)*mm,ky+(y1+(y2-y1)*u-ky)*mm])}
      ctx.save();ctx.globalAlpha=al;ctx.lineJoin=ctx.lineCap='round';
      const line=(w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();pts.forEach((p,i)=>{const a=Math.round(p[0]/4)*4,b=Math.round(p[1]/4)*4;i?ctx.lineTo(a,b):ctx.moveTo(a,b)});ctx.stroke()};
      line(10,OUT);line(5,m>.95?'#1f5f8b':thread);ctx.restore();
    }
    const dot=(y,filled)=>{ctx.fillStyle=filled?'#1f5f8b':'#fff';ctx.strokeStyle=OUT;ctx.lineWidth=4;ctx.beginPath();ctx.rect(x-10,y-10,20,20);ctx.fill();ctx.stroke()};
    if(s.hasRecord){if(t>4)dot(y1,false);if(t>5.6)dot(y2,true);g.burst(x,y2,seg(t,5.6,6.6),34,200,['#1f5f8b',SLASH,'#ffd86b'],300)}
    if(t>3.3&&t<3.75){ctx.fillStyle=`rgba(255,255,255,${1-Math.abs(t-3.45)/.3})`;ctx.fillRect(0,0,W,H)}
    /* 文章が短く、下に余白があるときだけアバターを立たせる */
    if(t>=6.3&&s.afterEnd){const fy=H-92,room=fy-(s.afterEnd-scroll)-14,sc=Math.min(fs*.8,room/50);
      if(sc>=1.2){ctx.save();ctx.globalAlpha=ease(seg(t,6.3,6.8));g.ground(fy);ctx.restore();g.sprite('avatar',W*.5,fy,sc,{alpha:ease(seg(t,6.3,6.8))})}}
  }
};
/* 節目のボス: 既存の敵を大きく描く */
function bossScene(s,g,t){
  const{W,H}=s,gy=H*.6,img=image(s.boss,s.av),sc=Math.min(W*.74/img.width,H*.4/img.height);
  const hits=[.85,1.25,1.65],rise=ease(seg(t,0,.55)),fall=seg(t,1.72,2.1),cx=W*.62,mid=gy-img.height*sc/2;
  g.ground(gy);
  g.sprite(s.boss,cx+g.shake(t,hits,6),gy,sc*(.55+.45*rise),{alpha:rise*(1-fall),flash:g.flashes(t,hits),squash:1-fall*.4});
  g.sprite('avatar',W*.16+g.lunge(t,hits)*W*.14,gy,s.fs*.8);
  g.slash(cx-20,mid,70,seg(t,.75,1.15),1);g.slash(cx,mid-10,85,seg(t,1.15,1.55),-1);g.slash(cx-10,mid,120,seg(t,1.55,2.05),1);
  g.burst(cx,mid,seg(t,1.7,2.2),48,210,['#ffd86b',SLASH,'#6d5ca6','#1f5f8b'],11);
}

const running=new WeakMap();
function play(container,opt){
  opt=opt||{};
  const kind=Object.prototype.hasOwnProperty.call(DUR,opt.kind)?opt.kind:'C';
  container=container||document.body;
  if(running.has(container))running.get(container)();
  addCss();
  return new Promise(resolve=>{
    const av=normAvatar(opt.avatar);
    const boss=['C','B','A'].includes(opt.boss)?KEY[opt.boss]:null;
    const monster=KEY[opt.monster]&&opt.monster!=='yet'?KEY[opt.monster]:'b';
    const title=opt.title==null?'':String(opt.title);
    const lines=(Array.isArray(opt.lines)?opt.lines:[]).filter(v=>v!=null&&v!=='').map(String);
    const rec=kind==='done'&&opt.record?opt.record:null;
    const itemName=opt.item&&opt.item.name!=null?String(opt.item.name):'';
    const item=itemName?{name:itemName,type:opt.item.itemType==='experienced'?'experienced':'learned'}:null;
    const itemBox=parent=>{const d=el('div','artfx-item',null,parent),c=el('canvas','',null,d);c.setAttribute('aria-hidden','true');draw(c,'item',{scale:2,itemType:item.type});c.style.width=c.style.height='48px';
      const w=el('div','',null,d);el('p','artfx-d','落とし物（'+ITEM_WORD[item.type]+'）',w);el('p','artfx-ttl',item.name,w);return d};

    const whole=container===document.body||container===document.documentElement||container.clientWidth<280||container.clientHeight<480;
    const root=el('div','artfx'+(whole?' artfx-fixed':''));
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',title||'演出');
    const oldPos=container.style.position;
    if(!whole&&getComputedStyle(container).position==='static')container.style.position='relative';
    const inner=el('div','artfx-in',null,root);
    const canvas=el('canvas','',null,inner);canvas.setAttribute('aria-hidden','true');

    const reveals=[];/* [要素, 出す時刻, 消す時刻] 時刻は場面の秒 */
    let scroller=null,cards=null,after=null;
    const add=(e,from,to)=>(reveals.push([e,from,to===undefined?1e9:to]),e);
    let topBox=null,bot=null,drop=null;
    if(kind==='done'){
      /* 文章は HTML の流れで組み、長くてもはみ出さず縦に送れるようにする */
      scroller=el('div','artfx-done',null,inner);
      const body=el('div','artfx-body',null,scroller);
      add(el('h2','','できるようになった',body),4.4);
      if(rec){
        const card=(cls,date,word,sub)=>{const c=el('div','artfx-rec'+cls,null,body);el('p','artfx-d',md(date),c);el('p','artfx-w',word,c);if(sub)el('p','artfx-d',sub,c);return c};
        const c1=add(card('',rec.stopDate,'止まった',rec.text),4);
        const days=Number(rec.days);
        add(el('p','artfx-days',Number.isFinite(days)?'この間、'+days+'日':' ',body),5.6);
        const c2=add(card(' artfx-now',rec.doneDate,'できた',rec.note),5.6);
        cards=[c1,c2];
      }
      after=el('div','artfx-after',null,body);
      if(title||lines.length)plate(after,title,lines);
      add(after,6.3);
      if(item)add(itemBox(body),6.7);
      const top=el('div','artfx-top',null,inner);plate(top,'結び目の主',rec&&rec.text?[String(rec.text)]:[]);
      top.style.top='max(56px,8%)';add(top,.5,3.4);
    }else{
      bot=el('div','artfx-bot',null,inner);
      if(item)drop=itemBox(bot);
      if(title||lines.length)plate(bot,title,lines);
      if(kind==='S'){topBox=el('div','artfx-top',null,inner);plate(topBox,'ランクS　'+NAMES.s,title?[title]:[]);topBox.style.top='max(64px,10%)';add(topBox,.6,2.4)}
    }
    let bossTop=null;
    if(boss){bossTop=el('div','artfx-top',null,inner);plate(bossTop,'節目のボス',[NAMES[boss]+'（大）']);bossTop.style.top='max(64px,10%)'}
    const skip=el('button','artfx-btn artfx-skip','飛ばす',inner);skip.type='button';
    const close=el('button','artfx-btn artfx-close','閉じる',inner);close.type='button';
    container.appendChild(root);

    const s={ctx:canvas.getContext('2d'),av,boss,monster,hasRecord:!!rec,scroll:scroller||{scrollTop:0},W:0,H:0};
    const g=tools(s);
    const main=DUR[kind],base=main+(boss?BOSS:0),total=base+(item?(kind==='done'?.5:DROP):0),cut=kind==='done'?3.2:main;
    let now=0,raf=0,timer=0,ended=false,over=false,held=false;

    function layout(){
      const r=inner.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
      s.W=r.width||390;s.H=r.height||700;s.fs=Math.min(3.2,s.W/122,s.H/200);
      canvas.width=Math.round(s.W*dpr);canvas.height=Math.round(s.H*dpr);canvas.style.width=s.W+'px';canvas.style.height=s.H+'px';
      s.dpr=dpr;
      if(bot){const gy=s.H*(kind==='S'?.6:kind==='A'?.58:.56);bot.style.top=Math.round(gy+30)+'px'}
      if(cards){const base=inner.getBoundingClientRect().top-s.scroll.scrollTop;[s.y1,s.y2]=cards.map(c=>{const b=c.getBoundingClientRect();return b.top+b.height/2-base})}
      if(after)s.afterEnd=(inner.querySelector('.artfx-done .artfx-item')||after).getBoundingClientRect().bottom-inner.getBoundingClientRect().top+s.scroll.scrollTop;
    }
    function frame(T){
      const inBoss=boss&&T>=cut&&T<cut+BOSS;
      const u=!boss||T<cut?T:inBoss?cut:T-BOSS;
      const t=kind==='done'?u:Math.min(u,main);
      s.ctx.setTransform(1,0,0,1,0,0);s.ctx.clearRect(0,0,canvas.width,canvas.height);s.ctx.setTransform(s.dpr,0,0,s.dpr,0,0);
      if(inBoss)bossScene(s,g,T-cut);
      else if(boss&&kind!=='done'&&T>=cut+BOSS){g.ground(s.H*(kind==='S'?.6:kind==='A'?.58:.56));g.sprite('avatar',s.W*.5,s.H*(kind==='S'?.6:kind==='A'?.58:.56),s.fs*.95)}
      else SCENES[kind](s,g,t);
      /* 落とし物は敵のいた所へ落ちて着地する。「できた」は記録の下の欄に出す */
      if(drop){const p=seg(T,base,base+.45),gy=s.H*(kind==='S'?.6:kind==='A'?.58:.56);
        if(T>=base)g.sprite(item.type,s.W*.79,gy-(1-p*p)*120-Math.sin(seg(T,base+.45,base+.7)*Math.PI)*12,s.fs*.9);
        drop.classList.toggle('artfx-show',ended||T>=base+.35)}
      reveals.forEach(([e,a,b])=>e.classList.toggle('artfx-show',!inBoss&&t>=a&&t<b));
      if(bossTop)bossTop.classList.toggle('artfx-show',inBoss&&T-cut<1.8);
      if(bot)bot.classList.toggle('artfx-show',ended||T>=base-(boss?0:main*.35));
    }
    function end(){
      if(ended)return;ended=true;cancelAnimationFrame(raf);
      now=total+.7;root.classList.add('artfx-end');frame(now);close.focus({preventScroll:true});
      /* 「できた」は記録を読めるよう、閉じるまで残す。ほかは文の長さに合わせて自動で閉じる */
      if(kind!=='done'&&!held)timer=setTimeout(finish,Math.min(6000,1800+60*(title+lines.join('')+itemName).length));
    }
    function finish(){
      if(over)return;over=true;cancelAnimationFrame(raf);clearTimeout(timer);
      window.removeEventListener('resize',onResize);document.removeEventListener('keydown',onKey);
      root.remove();container.style.position=oldPos;running.delete(container);resolve();
    }
    const onResize=()=>{layout();frame(now)};
    const onKey=e=>{if(e.key==='Escape'){ended?finish():end()}};
    root.addEventListener('click',e=>{
      e.stopPropagation();
      if(e.target===close)return finish();
      if(!ended)return end();
      if(kind!=='done')finish();
    });
    root.addEventListener('touchmove',()=>{held=true;clearTimeout(timer)},{passive:true});
    root.addEventListener('wheel',()=>{held=true;clearTimeout(timer)},{passive:true});
    [scroller,bot].forEach(b=>b&&b.addEventListener('scroll',()=>{if(ended)frame(now)},{passive:true}));
    window.addEventListener('resize',onResize);document.addEventListener('keydown',onKey);
    running.set(container,finish);
    layout();
    if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){end();return}
    skip.focus({preventScroll:true});
    let start=null;
    const loop=ts=>{if(start===null)start=ts;now=(ts-start)/1000;if(now>=total+.6)return end();frame(now);raf=requestAnimationFrame(loop)};
    frame(0);raf=requestAnimationFrame(loop);
  });
}
return{draw,play};
})();
