(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const canvas=el('art'), ctx=canvas.getContext('2d',{alpha:false});
  const launch=el('launch'), cmd=el('cmdtext'), progress=el('compile-progress'),
        phaseLabel=el('phase'), counter=el('counter'), state=el('state'), command=el('command'),
        wish=el('wish'), line1=el('greeting-one'), line2=el('greeting-two'),
        finalHeart=el('final-heart'), replay=el('replay');
  // The official Telegram bridge is optional, and never delays the artwork on the web.
  function telegramReady(){
    const tg=window.Telegram?.WebApp;
    if(!tg?.initData)return;
    try{tg.setHeaderColor('#08050d');tg.setBackgroundColor('#08050d');tg.ready();tg.expand()}catch(_){try{tg.ready()}catch(__){}}
  }
  telegramReady();el('telegram-sdk')?.addEventListener('load',telegramReady,{once:true});
  const TAU=Math.PI*2, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),
    mix=(a,b,t)=>a+(b-a)*t, ease=t=>{t=clamp(t);return t*t*(3-2*t)},
    smooth=(a,b,t)=>ease((t-a)/(b-a));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seed=142078;
  function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
  let w,h,dpr,scale,cx,cy,emitterY;
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    scale=Math.min(w/580,h/790);cx=w*.5;cy=h*.438;
    emitterY=(document.querySelector('.terminal-header').getBoundingClientRect().bottom-cy)/scale+4;
  }
  addEventListener('resize',resize,{passive:true});resize();

  const palette=[
    '#49102d','#74163f','#a51d58','#cb286e','#e34b8c','#ff71ad','#ff9fc9','#ffd0e3','#fff0ef',
    '#453646','#774538','#a16f4f','#cf985e','#f3ba70','#ffe0aa','#fff3d4',
    '#789c99','#a9e0cb','#be9bdf','#542d49','#9b6686','#dc97ba','#ffc3dd','#ffd9e8','#fff0f5','#ba7fa5','#f1b3d3'
  ];
  const paletteRGB=palette.map(s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)]);
  const codeChars='01{}[]<>/+=*#;:~✦';
  const allChars=Array.from(new Set(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789{}[]<>/+=*#;:~♡·✦')));
  const charIndex=new Map(allChars.map((s,i)=>[s,i]));
  // Rasterize every glyph/color once: individual letter motion stays fast on phones.
  const tileW=22,tileH=26,atlasCols=30;
  const atlas=surface(tileW*atlasCols,tileH*Math.ceil(allChars.length*palette.length/atlasCols));
  atlas.font='600 15px ui-monospace,Consolas,monospace';atlas.textAlign='center';atlas.textBaseline='middle';
  palette.forEach((color,k)=>allChars.forEach((char,j)=>{
    let n=k*allChars.length+j,x=n%atlasCols*tileW,y=Math.floor(n/atlasCols)*tileH;
    atlas.fillStyle=color;
    atlas.fillText(char,x+tileW/2,y+tileH*.5);
  }));
  function glyph(char,color,x,y,size,alpha){
    if(alpha<.022||size<.5)return;
    let id=color*allChars.length+(charIndex.get(char)??0),ax=id%atlasCols*tileW,ay=Math.floor(id/atlasCols)*tileH,sz=size/15;
    ctx.globalAlpha=clamp(alpha);ctx.drawImage(atlas.canvas,ax,ay,tileW,tileH,x-tileW*sz/2,y-tileH*sz/2,tileW*sz,tileH*sz);
  }
  function dot(x,y,r,color,alpha){if(alpha<.015||r<.1)return;ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
  function glow(x,y,r,color,alpha=1){
    if(alpha<.002)return;ctx.globalAlpha=alpha;const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function spark(x,y,r,color,alpha=1){
    if(alpha<.02)return;ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();
    ctx.moveTo(x,y-r);ctx.quadraticCurveTo(x+r*.17,y-r*.13,x+r,y);ctx.quadraticCurveTo(x+r*.15,y+r*.16,x,y+r);
    ctx.quadraticCurveTo(x-r*.15,y+r*.16,x-r,y);ctx.quadraticCurveTo(x-r*.13,y-r*.13,x,y-r);ctx.fill();
  }
  function matchPink(r,g,b){
    let best=0,err=Infinity;
    for(let k=0;k<9;k++){
      let p=paletteRGB[k],v=(r-p[0])**2+(g-p[1])**2+(b-p[2])**2;
      if(v<err){best=k;err=v}
    }
    return best;
  }

  // A procedurally shaded rose is the blueprint, not a displayed bitmap.
  const mask=surface(560,560);
  function petal(angle,dist,wide,high,light,skew){
    mask.save();mask.translate(280,280);mask.rotate(angle);mask.translate(skew*12,-dist);
    const g=mask.createLinearGradient(0,high*.30,wide*.08,-high);
    g.addColorStop(0,'#19050e');g.addColorStop(.22,'#400620');g.addColorStop(.48,light?'#a41751':'#7e073d');
    g.addColorStop(.70,light?'#dd477d':'#bc235f');g.addColorStop(.88,light?'#ffb3cf':'#f25795');
    g.addColorStop(.97,light?'#ffdde5':'#c32964');g.addColorStop(1,'#7e194b');
    mask.beginPath();mask.moveTo(0,high*.3);
    mask.bezierCurveTo(-wide*.52,high*.18,-wide*.66,-high*.27,-wide*.48,-high*.65);
    mask.bezierCurveTo(-wide*.26,-high*1.10,wide*.21+skew*16,-high*1.14,wide*.45,-high*.70);
    mask.bezierCurveTo(wide*.73,-high*.26,wide*.42,high*.20,0,high*.30);
    mask.closePath();mask.fillStyle=g;mask.fill();mask.lineWidth=7.2;mask.strokeStyle='#250817';mask.stroke();
    mask.save();mask.clip();
    let sheen=mask.createRadialGradient(-wide*.25,-high*.70,0,-wide*.25,-high*.70,wide*.60);
    sheen.addColorStop(0,light?'rgba(255,239,243,.86)':'rgba(255,126,169,.36)');sheen.addColorStop(.5,'rgba(248,96,145,.13)');sheen.addColorStop(1,'rgba(255,64,135,0)');
    mask.fillStyle=sheen;mask.fillRect(-wide,-high*1.23,wide*2,high*1.65);mask.restore();mask.restore();
  }
  const rings=[{n:7,d:37,w:186,h:211,ph:.24},{n:6,d:30,w:154,h:165,ph:-.22},
    {n:5,d:18,w:115,h:122,ph:.39},{n:4,d:12,w:80,h:82,ph:-.19},
    {n:3,d:5,w:53,h:54,ph:.72},{n:2,d:1,w:29,h:31,ph:-.66}];
  rings.forEach((r,i)=>{for(let j=0;j<r.n;j++){const v=.90+.15*rng();petal(r.ph+j*TAU/r.n,r.d,r.w*v,r.h*v,j%3===0||j===r.n-1,Math.sin(j*1.7+i))}});
  const pixels=mask.getImageData(0,0,560,560).data, rose=[];
  const roseChars='ILOVEYOU01♡✦';
  for(let y=4;y<556;y+=8.1)for(let x=4;x<556;x+=6.75){
    let p=(Math.floor(y)*560+Math.floor(x))*4;
    if(pixels[p+3]<150||pixels[p]<30||rng()<.018)continue;
    let xx=x-280,yy=y-280,rad=Math.hypot(xx,yy),ang=Math.atan2(yy,xx);
    const color=matchPink(Math.min(255,pixels[p]*1.2+20),Math.min(255,pixels[p+1]*1.15+7),Math.min(255,pixels[p+2]*1.14+9));
    rose.push({x:xx,y:yy,ch:roseChars[(Math.floor(x/6.75)+Math.floor(y/8.1)*3)%roseChars.length],color,size:8.5,alpha:.76+rng()*.21,
      order:clamp(rad/260*.84+(.5+.5*Math.sin(ang*3-rad*.026))*.12),core:true});
  }

  // Every repeated "I LOVE YOU" is a set of individually addressable characters.
  const heart=[];
  function heartXY(a,r){return {x:16*Math.pow(Math.sin(a),3)*r,y:-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*r-13}}
  [14.8,12.7,10.7,8.7,6.7,4.7,2.7,1.15].forEach((r,ring)=>{
    let curve=[],length=0,prev;
    for(let i=0;i<=1100;i++){let p=heartXY(TAU*i/1100,r);if(prev)length+=Math.hypot(p.x-prev.x,p.y-prev.y);curve.push({...p,length});prev=p}
    let font=12.5-ring*.68,phrase='I LOVE YOU ',count=Math.max(phrase.length,Math.round(length/(font*.66*phrase.length))*phrase.length),idx=1;
    for(let j=0;j<count;j++){
      if(phrase[j%phrase.length]===' ')continue;
      let d=length*j/count;while(idx<curve.length-1&&curve[idx].length<d)idx++;
      let p=curve[idx-1],q=curve[idx],f=(d-p.length)/Math.max(.00001,q.length-p.length);
      heart.push({x:mix(p.x,q.x,f),y:mix(p.y,q.y,f),ch:phrase[j%phrase.length],
        color:ring===0?7:ring===7?8:j%13<4?7:ring%2===0?5:4,size:font,alpha:.88+rng()*.12,
        order:clamp(ring*.083+j/count*.39),core:true});
    }
  });

  // Blueprint of a spiralling Christmas tree, the third reconstruction.
  const tree=[];
  for(let j=0;j<1475;j++){
    let h=Math.pow(rng(),.72),angle=rng()*TAU,radial=Math.pow(rng(),.76),
        tier=1+.10*Math.cos(h*TAU*4.4),radius=(8+155*h)*tier,depth=Math.sin(angle);
    let x=Math.cos(angle)*radius*radial,y=-205+h*295+depth*(3+8*h);
    let tone=rng(),color=tone>.95?6:tone>.78?15:tone>.45?14:tone>.17?12:16;
    tree.push({x,y,ch: tone>.94?'✦':tone>.76?'0':tone>.58?'1':'·',color,size:tone>.94?9.5:5+rng()*4.5,
      alpha:(.50+.50*rng())*(.62+.38*(depth+1)/2),order:clamp(1-h),core:true,kind:'light'});
  }
  for(let j=0;j<490;j++){
    let h=j/489,angle=h*TAU*4.45-.60,radius=10+157*h,depth=Math.sin(angle);
    tree.push({x:Math.cos(angle)*radius,y:-205+h*295+depth*(4+11*h),ch:j%8===0?'✦':'·',
      color:depth>0?15:13,size:j%8===0?10.5:depth>0?10:7.6,alpha:.42+.55*(depth+1)/2,order:1-h,core:true,kind:'ribbon'});
  }
  // Star is compiled from its center along eight radiant branches.
  for(let j=0;j<62;j++){
    let arm=j%8,rad=3+Math.floor(j/8)*3.8*(arm%2===0?1:.48),angle=arm*TAU/8;
    tree.push({x:Math.cos(angle)*rad,y:-225+Math.sin(angle)*rad,ch:j%4===0?'✦':'·',color:j<12?8:15,
      size:j%4===0?8:6,alpha:.95,order:.92+Math.floor(j/8)*.01,core:true,kind:'star'});
  }

  // A four-layer, hand-drawn miniature. Every limb has its own moving transform,
  // and the outline is compiled into the same persistent glyph pool as the tree.
  const hugLayers=[
    {id:'right',shapes:[
      ['M 18 -153 C 21 -200 49 -221 91 -215 C 133 -213 152 -183 153 -147 C 154 -117 139 -90 143 -55 C 147 -26 168 3 151 45 Q 126 60 102 42 Q 75 62 40 36 C 12 15 11 -29 18 -72 Z','#402337','#e9a9ca',2.5],
      ['M 48 -95 L 47 -76 C 22 -67 10 -48 5 -15 L 13 83 Q 42 100 78 103 Q 127 102 169 85 L 151 -8 C 145 -47 126 -68 91 -76 L 88 -99 Z','#392339','#f3bdd9',2.8],
      ['M 47 -76 Q 67 -59 91 -76 M 42 -66 Q 67 -44 97 -68 M 145 14 Q 153 40 154 73 M 30 57 Q 62 72 88 67 M 39 83 Q 77 93 110 83',null,'#d798ba',1.45],
      ['M 37 -171 C 51 -189 82 -201 107 -178 C 125 -160 124 -134 112 -114 C 101 -96 88 -91 70 -94 C 52 -97 37 -109 29 -122 Q 25 -131 18 -137 Q 30 -142 31 -152 Z','#503044','#ffd9e9',2.7],
      ['M 23 -149 C 14 -180 36 -207 69 -215 C 106 -225 142 -199 146 -165 Q 154 -132 134 -105 C 126 -88 135 -62 144 -49 C 125 -50 110 -68 111 -92 Q 116 -113 115 -135 C 103 -140 94 -156 91 -174 Q 66 -153 33 -153 L 23 -149 Z','#42243b','#ffd1e4',2.4],
      ['M 26 -164 Q 54 -186 89 -191 M 94 -200 Q 125 -184 133 -157 M 124 -145 Q 137 -122 127 -96 Q 122 -76 131 -60 M 39 -207 Q 66 -216 88 -211 M 138 -51 Q 138 -18 151 7 M 122 -31 Q 119 -5 134 20',null,'#d395b8',1.3],
      ['M 42 -144 Q 52 -136 64 -145 M 42 -144 L 38 -148 M 62 -146 L 66 -150 M 36 -121 Q 43 -115 51 -121 M 40 -157 Q 51 -162 63 -157',null,'#ffe8f1',2.1],
      ['M 67 -127 l 4 -4 M 74 -125 l 4 -4 M 81 -126 l 4 -4',null,'#ffb1ce',2],
      ['M 109 -112 Q 112 -103 106 -99',null,'#f4c4dd',1.4]
    ]},
    {id:'left',shapes:[
      ['M -74 -101 L -75 -76 C -107 -73 -139 -58 -151 -26 L -168 87 Q -125 105 -82 102 Q -35 103 8 85 L 3 -21 C -4 -50 -19 -68 -48 -76 L -49 -99 Z','#342138','#f4c2db',2.8],
      ['M -75 -76 Q -62 -61 -48 -76 M -90 -71 Q -62 -42 -35 -71 M -144 18 L -152 82 M -83 82 Q -57 90 -36 84',null,'#d99bbd',1.5],
      ['M -124 -153 C -128 -183 -105 -207 -76 -205 C -42 -208 -16 -184 -11 -157 Q -9 -145 0 -137 Q -9 -133 -7 -125 C -9 -109 -27 -93 -49 -91 C -89 -92 -114 -113 -124 -153 Z','#503044','#ffd9e9',2.7],
      ['M -130 -143 C -143 -151 -146 -169 -137 -189 Q -122 -215 -94 -218 L -101 -226 Q -86 -224 -77 -219 C -39 -229 -8 -205 -1 -177 Q 3 -165 -6 -153 Q -14 -163 -22 -181 C -39 -165 -57 -161 -69 -172 Q -87 -156 -111 -154 L -118 -134 Q -124 -133 -130 -143 Z','#42263b','#ffd1e4',2.6],
      ['M -136 -175 Q -119 -199 -86 -207 M -77 -207 Q -47 -212 -26 -189 M -109 -165 Q -88 -174 -77 -187 M -70 -171 Q -49 -177 -37 -191 M -25 -184 Q -15 -174 -11 -161',null,'#d797b9',1.55],
      ['M -124 -148 Q -139 -156 -138 -143 Q -136 -131 -123 -132 M -130 -145 Q -135 -140 -129 -137', '#503044','#edb9d4',1.65],
      ['M -47 -145 Q -36 -136 -24 -146 M -48 -156 Q -35 -161 -24 -155 M -16 -121 Q -24 -113 -33 -119',null,'#ffe8f1',2.15],
      ['M -63 -127 l 4 -4 M -56 -125 l 4 -4 M -49 -125 l 4 -4',null,'#ffb1ce',2]
    ]},
    {id:'rightArm',shapes:[
      // The girl's arm rounds his shoulder, with a separate cuff and hand.
      ['M 131 -57 Q 145 -51 143 -35 C 139 -15 118 0 95 3 C 65 6 29 -8 5 -20 L -81 -42 Q -92 -45 -86 -59 L -69 -67 C -28 -57 13 -43 43 -41 Q 103 -65 131 -57 Z','#4a2944','#f7c4dc',2.8],
      ['M -80 -43 Q -83 -52 -75 -65 L -66 -62 Q -73 -53 -70 -43 Z','#64384f','#ffd6e8',1.65],
      ['M -81 -61 Q -93 -75 -106 -71 Q -112 -71 -113 -65 Q -122 -68 -124 -61 Q -125 -56 -119 -51 Q -123 -46 -116 -42 Q -102 -37 -82 -46 Z','#683e52','#ffe1ec',2.1],
      ['M -115 -61 Q -109 -61 -102 -54 M -118 -52 Q -111 -51 -106 -47 M 126 -46 Q 132 -33 119 -21',null,'#e6aac6',1.35]
    ]},
    {id:'leftArm',shapes:[
      // His arm wraps her waist. The hand stays connected while the arm closes.
      ['M -132 -53 C -147 -47 -154 -31 -148 -11 C -140 12 -117 28 -87 39 C -41 57 15 55 56 39 L 103 18 Q 116 12 110 0 Q 105 -13 92 -11 L 47 7 Q 2 22 -40 12 Q -78 4 -95 -24 Q -103 -48 -132 -53 Z','#41263a','#f9cde2',2.85],
      ['M 91 -10 Q 104 -3 104 17 L 94 21 Q 95 4 83 -6 Z','#64384f','#ffdae9',1.65],
      ['M 103 -8 Q 111 -14 121 -12 Q 129 -7 125 -2 Q 134 2 128 10 Q 131 16 122 21 Q 113 26 103 20 Q 108 9 103 -8 Z','#683e52','#ffe5ee',2.1],
      ['M 124 -2 Q 118 2 114 6 M 126 10 Q 120 13 116 15 M -130 -37 Q -137 -14 -114 8 M -113 21 Q -87 37 -60 40',null,'#e5a7c3',1.4]
    ]}
  ];
  for(const layer of hugLayers) layer.shapes=layer.shapes.map(([p,fill,stroke,width])=>({path:new Path2D(p),fill,stroke,width}));
  function drawHugLayer(c,layer){
    c.lineJoin='round';c.lineCap='round';
    for(const shape of layer.shapes){
      if(shape.fill){c.fillStyle=shape.fill;c.fill(shape.path)}
      if(shape.stroke){c.strokeStyle=shape.stroke;c.lineWidth=shape.width;c.stroke(shape.path)}
    }
  }
  const hugW=560,hugH=480,hugOX=280,hugOY=240;
  const hugMasks=hugLayers.map(layer=>{
    const m=surface(hugW,hugH);
    m.translate(hugOX,hugOY);drawHugLayer(m,layer);
    return m.getImageData(0,0,hugW,hugH).data;
  });
  const hug=[];
  function matchBlush(r,g,b){
    let best=19,err=Infinity;
    for(let k=19;k<palette.length;k++){
      let p=paletteRGB[k],v=(r-p[0])**2+(g-p[1])**2+(b-p[2])**2;
      if(v<err){best=k;err=v}
    }
    return best;
  }
  for(let yy=4;yy<hugH;yy+=5.8)for(let xx=4;xx<hugW;xx+=5.2){
    const k=(Math.floor(yy)*hugW+Math.floor(xx))*4;
    let source=-1;
    for(let g=hugMasks.length-1;g>=0;g--)if(hugMasks[g][k+3]>100){source=g;break}
    if(source<0)continue;
    const data=hugMasks[source],luma=(data[k]+data[k+1]+data[k+2])/3,outline=luma>143;
    if(!outline&&rng()<.69)continue;
    const layer=hugLayers[source].id,x=xx-hugOX,y=yy-hugOY;
    const isArm=layer.endsWith('Arm'),color=matchBlush(data[k],data[k+1],data[k+2]);
    hug.push({x,y,ch:outline?(rng()<.2?'✦':'·'):'·',color,size:outline?6.3+rng()*2.7:4.3+rng()*2.3,
      alpha:outline?.80+rng()*.20:.23+rng()*.26,core:true,kind:'hug',group:layer,
      order:clamp(isArm?.56+(y+80)/300:(y+228)/480)});
  }
  // A little heart constellation above the joined heads.
  for(let j=0;j<48;j++){
    const a=TAU*j/48,pt=heartXY(a,1.44);
    hug.push({x:pt.x,y:pt.y-213,ch:j%8===0?'✦':'·',color:22,size:j%8===0?8:6,alpha:.95,
      order:.93,core:true,kind:'hug',group:'heart'});
  }
  function hugPose(t){
    const q=t-HUG_START,closer=smooth(5.2,9.15,q),wrap=smooth(5.7,9.5,q),alive=smooth(8.8,11.4,q),
      breath=2.1*Math.sin((q-9)*1.47)*alive, sway=.006*Math.sin((q-9)*1.1)*alive;
    function motion(px,py,angle,dx,dy){return {px,py,angle,c:Math.cos(angle),s:Math.sin(angle),dx,dy}}
    return {
      left:motion(-65,89,mix(-.035,.009,closer)+sway,-16*(1-closer),breath),
      right:motion(65,89,mix(.035,-.009,closer)+sway,16*(1-closer),breath),
      leftArm:motion(-125,-42,.32*(1-wrap)+sway,-16*(1-closer),breath),
      rightArm:motion(126,-50,-.32*(1-wrap)+sway,16*(1-closer),breath),
      heart:motion(0,-226,0,0,-1.8*Math.sin(q*1.7))
    };
  }
  let hPose=null;
  function hugPoint(target){
    const m=hPose?.[target.group];
    if(!m)return {x:target.x,y:target.y};
    let x=target.x-m.px,y=target.y-m.py;
    return {x:m.px+m.dx+x*m.c-y*m.s,y:m.py+m.dy+x*m.s+y*m.c};
  }
  function coupleArt(t){
    const q=t-HUG_START,appear=smooth(4.8,7.5,q),warm=smooth(5,10,q);
    if(appear<.002)return;
    glow(0,-64,252,'#ffc3e134',warm*.54);
    glow(0,-116,151,'#ffe1ef35',warm*.55);
    // Layered tracing becomes visible only after the particles have formed the figures.
    for(const layer of hugLayers){
      const m=hPose[layer.id];ctx.save();ctx.translate(m.px+m.dx,m.py+m.dy);ctx.rotate(m.angle);ctx.translate(-m.px,-m.py);
      ctx.globalAlpha=appear*.88;
      ctx.shadowColor='#ffc9e493';ctx.shadowBlur=4.4*scale;
      drawHugLayer(ctx,layer);ctx.restore();
    }
  }
  const hugFloat=Array.from({length:40},()=>({angle:rng()*TAU,phase:rng(),size:3+rng()*10,speed:.05+rng()*.08}));
  function smallHeart(x,y,s,color,alpha){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.globalAlpha=alpha;ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(0,4);ctx.bezierCurveTo(-12,-3,-8,-12,0,-6);
    ctx.bezierCurveTo(8,-12,12,-3,0,4);ctx.fill();ctx.restore();
  }
  function hugAtmosphere(t){
    const q=t-HUG_START,a=smooth(4.4,10.6,q);if(a<.002)return;
    for(const p of hugFloat){
      const f=(p.phase+q*p.speed)%1;
      const x=Math.cos(p.angle)*mix(100,247,f)+Math.sin(q*.7+p.phase*TAU)*12;
      const y=mix(104,-258,f)+Math.sin(p.angle)*28,visible=a*Math.sin(Math.PI*f)**1.8;
      if(p.phase>.65){
        glow(x,y,p.size*2.2,'#ffc3df35',visible*.24);
        smallHeart(x,y,p.size/8,'#ffd7e9',visible*.52);
      }else spark(x,y,p.size*.28,'#ffe4ed',visible*.82);
    }
    // A warm shimmer follows their hands as the embrace closes.
    const beat=.57+.43*Math.sin(q*2.5);
    glow(-106,-48,31,'#ffe4f075',a*beat*.7);
    glow(111,12,31,'#ffcce67b',a*beat*.7);
    const arc=smooth(8,10.7,q);
    for(let j=0;j<64;j++){
      let ang=q*.52+j/64*TAU,rr=195+8*Math.sin(j*.47+q*.8),x=Math.cos(ang)*rr,y=Math.sin(ang)*rr*.74-48;
      const v=.5+.5*Math.cos(j*.52-q*1.7);
      if(v>.72)spark(x,y,1.6+v*1.4,'#ffdbec',arc*v*.54);
    }
  }

  const N=Math.max(rose.length,heart.length,tree.length,hug.length);
  function fillTargets(targets,stage){
    let result=targets.slice();
    for(let j=result.length;j<N;j++){
      let a=rng()*TAU,r;
      if(stage==='heart')r=253+Math.pow(rng(),.6)*93;
      else if(stage==='winter')r=225+rng()*130;
      else if(stage==='hug')r=225+rng()*105;
      else r=248+rng()*60;
      result.push({x:Math.cos(a)*r,y:Math.sin(a)*r*.94,ch:j%23===0?'✦':'·',
        color:stage==='winter'?(j%3?13:7):stage==='hug'?(j%3?21:23):(j%5?3:7),size:3.7+rng()*5.2,
        alpha:.09+rng()*.20,order:rng()*.8,core:false,kind:'halo'});
    }
    return result.sort((a,b)=>Math.atan2(a.y,a.x)-Math.atan2(b.y,b.x)||Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y));
  }
  const a=fillTargets(rose,'rose'),b=fillTargets(heart,'heart'),d=fillTargets(tree,'winter'),hTargets=fillTargets(hug,'hug');
  const agents=a.map((p,i)=>({
    rose:p,heart:b[i],tree:d[i],hug:hTargets[i],lane:(rng()-.5)*190, drift:(rng()-.5)*80,
    spin:rng()>.5?1:-1,phi:rng()*TAU,random:rng(),
    born:.95+p.order*7.2+rng()*.65, duration:1.65+rng()*1.45,
    toHeart:.05+b[i].order*4.15+rng()*.65,heartDuration:1.55+rng()*1.6,
    toTree:.06+d[i].order*4.15+rng()*.65,treeDuration:1.75+rng()*1.3,
    toHug:.08+hTargets[i].order*4.05+rng()*.60,hugDuration:1.65+rng()*1.45
  }));
  const stars=Array.from({length:115},()=>({x:(rng()-.5)*780,y:(rng()-.5)*1120,r:.38+rng()*1.2,p:rng()*TAU}));
  const sparks=Array.from({length:84},()=>({a:rng()*TAU,r:234+rng()*104,p:rng()*TAU,r2:.5+rng()*2.5}));
  const snow=Array.from({length:95},()=>({x:(rng()-.5)*780,y:rng()*1120,v:8+rng()*28,r:.55+rng()*1.5,p:rng()*TAU}));
  const fireworkDefs=[[-215,-229,1.4,107,7],[215,-165,2.6,103,14],[-177,-67,4.4,89,6],[187,-272,5.7,80,15]];
  const fireworks=fireworkDefs.map(([x,y,t,r,color])=>({x,y,t,r,color,bits:Array.from({length:56},()=>({a:rng()*TAU,v:.52+rng()*.58,p:rng()*TAU}))}));
  const ROSE_END=12.8,HEART_END=23.0,MSG_START=33.0,MSG_END=36.7,HUG_START=39.3,END=51.3;
  function backdrop(t,winter){
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.fillStyle='#06040a';ctx.fillRect(0,0,w,h);
    const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.68);
    bg.addColorStop(0,winter?'#1a1021':t>=HUG_START?'#221020':'#17091a');bg.addColorStop(.44,'#0c0710');bg.addColorStop(1,'#050309');
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.translate(cx,cy);ctx.scale(scale,scale);
    for(const st of stars)dot(st.x,st.y,st.r,'#ecd8ed',.04+.17*(.5+.5*Math.sin(t*.4+st.p)));
  }
  function emissionGate(t){
    let active=smooth(.35,1.7,t)*(1-smooth(8.1,10.1,t));
    if(active<.001)return;
    ctx.globalAlpha=active*.35;
    const g=ctx.createLinearGradient(-120,emitterY,120,emitterY);g.addColorStop(0,'transparent');g.addColorStop(.25,'#9ee5d5');
    g.addColorStop(.5,'#ffd0ea');g.addColorStop(.75,'#ec7fba');g.addColorStop(1,'transparent');
    ctx.strokeStyle=g;ctx.lineWidth=.75;ctx.beginPath();ctx.moveTo(-120,emitterY+3);ctx.lineTo(120,emitterY+3);ctx.stroke();
    glow(0,emitterY,45,'#f18fc52c',active);
    for(let k=0;k<23;k++){
      let n=(t*.73+k/23)%1,xx=Math.sin(k*2.5)*112+(n*n)*Math.sin(t+k)*44,yy=emitterY+n*(45+20*Math.sin(k));
      glyph(codeChars[k%codeChars.length],k%4===0?17:5,xx,yy,8,.70*active*Math.sin(Math.PI*n));
    }
  }
  function finalSnow(t){
    let a=smooth(28.3,32.1,t)*(1-smooth(HUG_START,HUG_START+3.2,t));
    if(a<.002)return;
    for(const f of snow){
      let y=(f.y+t*f.v)%1120-540,x=f.x+Math.sin(t*.43+f.p)*13;
      dot(x,y,f.r,'#fff3e6',a*(.18+.37*(.5+.5*Math.sin(f.p+t*.8))));
    }
    for(const fw of fireworks){
      let q=(t-29.4-fw.t)%13;if(q<0||q>3.6)continue;
      if(q<.52){
        let y=fw.y+160*(1-q/.52);glyph('✦',fw.color,fw.x,y,10,a);continue;
      }
      let k=(q-.52)/3.08,r=fw.r*(1-Math.exp(-k*3.4)),fade=Math.pow(1-k,1.65);
      for(const bit of fw.bits){
        let x=fw.x+Math.cos(bit.a)*r*bit.v,y=fw.y+Math.sin(bit.a)*r*bit.v+35*k*k;
        ctx.globalAlpha=fade*a*.43;ctx.strokeStyle=palette[fw.color];ctx.lineWidth=.75;ctx.beginPath();
        ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(bit.a)*7,y-Math.sin(bit.a)*7);ctx.stroke();
        glyph(bit.v>.97?'✦':'·',fw.color,x,y,bit.v>1?8:5,fade*a);
      }
    }
  }
  function sceneGlow(t){
    const roseA=smooth(2.5,10,t)*(1-smooth(ROSE_END,ROSE_END+3.8,t));
    const heartA=smooth(ROSE_END+2,ROSE_END+6.9,t)*(1-smooth(HEART_END,HEART_END+3.5,t));
    const treeA=smooth(HEART_END+2,HEART_END+7.1,t)*(1-smooth(HUG_START,HUG_START+3.2,t));
    glow(0,0,317,'#b6246329',roseA*.9);
    glow(0,0,300,'#dd367336',heartA*.9);
    glow(0,-2,89,'#ff5b9b33',heartA);
    glow(0,-47,290,'#e0a75426',treeA);
    glow(0,99,145,'#b67b5e20',treeA);
    if(treeA>.1){
      const st=smooth(HEART_END+5.3,HEART_END+7.8,t)*(1-smooth(HUG_START,HUG_START+3.2,t));
      glow(0,-225,56,'#ffd99555',st);spark(0,-225,18+Math.sin(t*1.9)*2,'#fff0cd',st*.88);
    }
    for(const p of sparks){
      let a=p.a+t*.07,r=p.r+Math.sin(t*.72+p.p)*9,tw=.5+.5*Math.sin(t*2+p.p);
      if(tw>.72)spark(Math.cos(a)*r,Math.sin(a)*r*.89,p.r2,'#ffd1e8',tw*.39*(roseA+heartA));
    }
  }
  // Each letter has a persistent identity across all three blueprints.
  // Its curved flight is continuous: no preassembled artwork is faded in.
  function renderAgent(p,t,stage){
    let from,to,delay,duration,local,spawning=stage===0;
    if(stage===0){
      from={x:p.lane,y:emitterY+3,ch:codeChars[Math.floor(p.random*codeChars.length)],color:p.random>.55?17:5,size:6.5,alpha:.0};
      to=p.rose;delay=p.born;duration=p.duration;local=t;
    }else if(stage===1){from=p.rose;to=p.heart;delay=p.toHeart;duration=p.heartDuration;local=t-ROSE_END}
    else if(stage===2){from=p.heart;to=p.tree;delay=p.toTree;duration=p.treeDuration;local=t-HEART_END}
    else {from=p.tree;to=p.hug;delay=p.toHug;duration=p.hugDuration;local=t-HUG_START}
    let raw=(local-delay)/duration;
    if(raw<=0&&spawning)return 0;
    let u=clamp(raw),e=ease(u),wave=Math.sin(Math.PI*u),settled=raw>=1;
    let targetX=to.x,targetY=to.y;
    if(stage===3){const pt=hugPoint(to);targetX=pt.x;targetY=pt.y;}
    let x=mix(from.x,targetX,e),y=mix(from.y,targetY,e);
    if(u>0&&u<1){
      const dx=targetX-from.x,dy=targetY-from.y,len=Math.max(1,Math.hypot(dx,dy));
      let bend=(spawning?70:112)+p.random*(spawning?78:104);
      // The arc rotates each stream into its destination before the final snap.
      x+=(-dy/len*p.spin*bend+Math.sin(p.phi+u*TAU)*p.drift*.45)*wave;
      y+=(dx/len*p.spin*bend+Math.sin(u*TAU+p.phi)*p.drift*.28)*wave;
    }
    // A micro-pulse of the fixed shapes preserves sharp typography.
    if(stage===1&&settled&&to.core){
      let pz=1+.022*Math.sin((t-ROSE_END)*2.55);x*=pz;y=(y+13)*pz-13;
    }
    if(stage===0&&settled&&to.core){let pz=1+.007*Math.sin(t*1.6);x*=pz;y*=pz}
    let alpha=mix(from.alpha,to.alpha,e);
    if(u>0&&u<1)alpha=Math.max(alpha,(spawning?smooth(0,.16,u):1)*(.63+.32*wave));
    if(settled&&!to.core){x+=Math.sin(t*.66+p.phi)*5;y+=Math.cos(t*.56+p.phi)*4;alpha*=.70+.30*Math.sin(t*1.5+p.phi)}
    let ch=(u>.82?to.ch:u<.03?from.ch:codeChars[(Math.floor(t*15+p.phi*20))%codeChars.length]);
    let clr=u>.67?to.color:u<.12?from.color:stage===3?(p.random>.4?22:23):stage===2?(p.random>.4?14:7):(p.random>.91?17:6);
    let size=mix(from.size,to.size,e);
    if(!settled&&u>0&&p.random>.92){
      const trail=spawning?11:16;
      ctx.strokeStyle=palette[clr];ctx.globalAlpha=alpha*.21;ctx.lineWidth=.7;ctx.beginPath();
      ctx.moveTo(x,y);ctx.lineTo(x-(to.x-from.x)*trail*.003,y-(to.y-from.y)*trail*.003);ctx.stroke();
    }
    if(settled&&to.core){
      const tw=.80+.20*Math.sin(t*2.1+p.phi);
      alpha*=to.kind==='light'?(.6+.4*tw):(.90+.10*tw);
      if(p.random>.982&&tw>.94&&stage!==1){glow(x,y,11,palette[clr]+'43',alpha*.55);spark(x,y,2.8,palette[clr],alpha*.8)}
    }
    glyph(ch,clr,x,y,size,alpha);
    return settled&&to.core?1:0;
  }
  const exactOne='С новым годом Кариша,',exactTwo='я тебя очень сильно люблю<3';
  function typed(t,phrase,speed=18){return phrase.slice(0,Math.max(0,Math.floor(t*speed)))}
  function terminal(t,stage,n){
    const l=typed(t,'python karisha.py',22);if(launch.textContent!==l)launch.textContent=l;
    let local=stage===0?t:stage===1?t-ROSE_END:stage===2?t-HEART_END:t-HUG_START;
    let phrase=stage===0?(t<1.9?'import love':'rose = love.compile_flower()'):stage===1?'heart = rose.morph("I LOVE YOU")':stage===2?'tree = heart.morph(2027)':'hug = winter.to_love()';
    let line=typed(stage===0&&t>=1.9?t-1.9:local,phrase,19);
    if(cmd.textContent!==line)cmd.textContent=line;
    let total=stage===0?rose.length:stage===1?heart.length:stage===2?tree.length:hug.length, frac=clamp(n/total);
    const phase=stage===0?'compiling flower':stage===1?'rearranging glyphs':stage===2?'assembling winter':'compiling an embrace';
    if(phaseLabel.textContent!==phase)phaseLabel.textContent=phase;
    let label=n.toLocaleString('en-US')+' / '+total.toLocaleString('en-US');
    if(counter.textContent!==label)counter.textContent=label;
    progress.style.transform='scaleX('+frac.toFixed(3)+')';
    command.classList.toggle('hide',t>=MSG_START-.6);
    const complete=t>=END;
    if(state.classList.contains('done')!==complete){
      state.classList.toggle('done',complete);state.innerHTML=complete?'<i></i> complete':'<i></i> running';
    }
  }
  function finalText(t){
    let vis=t>=MSG_START;
    if(wish.hidden===vis)wish.hidden=!vis;
    let t1=vis?typed(t-MSG_START,exactOne,15):'';
    let t2=vis?typed(t-MSG_START-1.63,exactTwo,15):'';
    if(line1.textContent!==t1)line1.textContent=t1;
    if(line2.textContent!==t2)line2.textContent=t2;
    finalHeart.classList.remove('reveal');
    let showReplay=t>=END;
    if(replay.hidden===showReplay){replay.hidden=!showReplay;if(showReplay)requestAnimationFrame(()=>replay.classList.add('show'));else replay.classList.remove('show')}
  }
  let start=performance.now(),last=0,hiddenAt=0;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){hiddenAt=performance.now()}else if(hiddenAt){start+=performance.now()-hiddenAt;hiddenAt=0;last=0}
  });
  function frame(now){
    requestAnimationFrame(frame);
    if(now-last<(w<650?25:16))return;
    last=now;
    const t=reduced?END:Math.max(0,(now-start)/1000),
          stage=t<ROSE_END?0:t<HEART_END?1:t<HUG_START?2:3;
    backdrop(t,stage===2);sceneGlow(t);emissionGate(t);
    if(stage===3){hPose=hugPose(t);coupleArt(t)}
    let settled=0;
    for(const p of agents)settled+=renderAgent(p,t,stage);
    ctx.globalAlpha=1;
    finalSnow(t);if(stage===3)hugAtmosphere(t);ctx.globalAlpha=1;
    terminal(t,stage,settled);finalText(t);
  }
  replay.addEventListener('click',()=>{start=performance.now();last=0;replay.classList.remove('show');replay.hidden=true;wish.hidden=true;line1.textContent='';line2.textContent='';finalHeart.classList.remove('reveal')});
  requestAnimationFrame(frame);
})();
