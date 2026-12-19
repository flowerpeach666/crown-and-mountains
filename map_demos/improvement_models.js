(function(){
  var PI=Math.PI, ROT=PI/6;
  function srgb(c){ c/=255; return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4); }
  function hx(h){ var n=parseInt(h.slice(1),16); return [srgb((n>>16)&255),srgb((n>>8)&255),srgb(n&255)]; }
  function tn(c,m){ return [c[0]*m,c[1]*m,c[2]*m]; }
  function ring(cx,cz,y,r,n,rot){ var p=[]; for(var i=0;i<n;i++){ var a=rot+i/n*PI*2; p.push([cx+Math.cos(a)*r,y,cz+Math.sin(a)*r]); } return p; }
  function rc(rp){ var x=0,y=0,z=0; for(var i=0;i<rp.length;i++){x+=rp[i][0];y+=rp[i][1];z+=rp[i][2];} return [x/rp.length,y/rp.length,z/rp.length]; }
  function prism(bm,cx,cz,y0,r0,y1,r1,n,col,rot){ var A=ring(cx,cz,y0,r0,n,rot||0),B=ring(cx,cz,y1,r1,n,rot||0); for(var i=0;i<n;i++){var j=(i+1)%n; bm.quad(A[i],A[j],B[j],B[i],col);} return B; }
  function cap(bm,R,col){ var c=rc(R); for(var i=0;i<R.length;i++) bm.tri(R[i],R[(i+1)%R.length],c,col); }
  function box(bm,cx,cz,y0,w,h,d,col,rot){
    var A=ring(cx,cz,y0,Math.sqrt(w*w+d*d)/2,4,(rot||0)+PI/4); var B=ring(cx,cz,y0+h,Math.sqrt(w*w+d*d)/2,4,(rot||0)+PI/4);
    for(var i=0;i<4;i++){var j=(i+1)%4; bm.quad(A[i],A[j],B[j],B[i],col);} cap(bm,B,col); return B;
  }
  function roof(bm,cx,cz,y,w,h,d,col,rot){ var R=[[-1,-1],[1,-1],[1,1],[-1,1]],c=Math.cos(rot||0),s=Math.sin(rot||0),pts=[]; for(var i=0;i<4;i++){var x=R[i][0]*w/2,z=R[i][1]*d/2; pts.push([cx+x*c-z*s,y,cz+x*s+z*c]);} var ap=[cx,y+h,cz]; for(i=0;i<4;i++) bm.tri(pts[i],pts[(i+1)%4],ap,col); }
  function road(bm,pts,width,col,yFn){
    for(var i=0;i<pts.length-1;i++){
      var a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1,px=-dz/len, pz=dx/len, hw=width/2;
      var p0=[a[0],yFn(a[0],a[1]),a[1]],p1=[b[0],yFn(b[0],b[1]),b[1]];
      var q0=[a[0]+px*hw,0,a[1]+pz*hw],q1=[a[0]-px*hw,0,a[1]-pz*hw],q2=[b[0]-px*hw,0,b[1]-pz*hw],q3=[b[0]+px*hw,0,b[1]+pz*hw];
      q0[1]=yFn(q0[0],q0[2]);q1[1]=yFn(q1[0],q1[2]);q2[1]=yFn(q2[0],q2[2]);q3[1]=yFn(q3[0],q3[2]);
      bm.quad(q0,q1,q2,q3,col);
    }
  }
  function foundation(bm,cx,cz,rad,topY,col,yFn){
    var n=12,top=[],out=[];
    for(var i=0;i<n;i++){
      var a=ROT+i/n*PI*2;
      top.push([cx+Math.cos(a)*rad,topY,cz+Math.sin(a)*rad]);
      var ox=cx+Math.cos(a)*rad*1.38,oz=cz+Math.sin(a)*rad*1.38;
      var gy=yFn?yFn(ox,oz):0;
      out.push([ox,Math.min(topY-0.05,gy-0.05),oz]);
    }
    for(i=0;i<n;i++){var j=(i+1)%n; bm.quad(out[i],out[j],top[j],top[i],tn(col||hx('#8f8470'),0.88));}
    cap(bm,top,tn(col||hx('#9c917c'),0.98));
  }
  function bridge(bm,a,b,width,yFn){
    var pts=[a,[(a[0]+b[0])/2,(a[1]+b[1])/2],b];
    road(bm,pts,width*1.05,hx('#6f5b3f'),function(x,z){ return yFn(x,z)+0.12; });
    var dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1,px=-dz/len,pz=dx/len;
    for(var s=-1;s<=1;s+=2){
      for(var t=0.25;t<=0.76;t+=0.5){
        var x=a[0]+dx*t+px*width*0.52*s,z=a[1]+dz*t+pz*width*0.52*s,y=yFn(x,z);
        box(bm,x,z,y,0.045,0.22,0.045,hx('#5a462d'));
      }
      var r0=[a[0]+dx*0.2+px*width*0.52*s,yFn(a[0]+dx*0.2,a[1]+dz*0.2)+0.3,a[1]+dz*0.2+pz*width*0.52*s];
      var r1=[a[0]+dx*0.8+px*width*0.52*s,yFn(a[0]+dx*0.8,a[1]+dz*0.8)+0.3,a[1]+dz*0.8+pz*width*0.52*s];
      bm.quad(r0,r1,[r1[0],r1[1]-0.06,r1[2]],[r0[0],r0[1]-0.06,r0[2]],hx('#7a6242'));
    }
  }
  var ivory=hx('#e6d9bd'), wood=hx('#7a5c38'), woodD=hx('#5c4328'), stone=hx('#b7ad98'), stoneD=hx('#8d8472'), dark=hx('#3b352c'), roofC=hx('#a85b3c'), gold=hx('#c9a25a');
  function sheep(bm,x,z,y,s){ prism(bm,x,z,y+0.12*s,0.10*s,y+0.25*s,0.075*s,6,hx('#efe9da'),0.3); box(bm,x+0.13*s,z,y+0.2*s,0.07*s,0.09*s,0.07*s,dark,0); }
  function fence(bm,x,z,y,r,col,rnd){
    var pts=[[-r,-r],[r,-r],[r,r],[-r,r]]; for(var i=0;i<4;i++){ var x1=x+pts[i][0],z1=z+pts[i][1],x2=x+pts[(i+1)%4][0],z2=z+pts[(i+1)%4][1]; box(bm,x1,z1,y,0.05,0.3,0.05,col,0); for(var t=0.25;t<1;t+=0.25){ var mx=x1+(x2-x1)*t,mz=z1+(z2-z1)*t; box(bm,mx,mz,y+0.12,0.04,0.045,(Math.hypot(x2-x1,z2-z1)/4)*0.9,col,Math.atan2(z2-z1,x2-x1)); } }
  }
  function hay(bm,x,z,y,s){ prism(bm,x,z,y,0.17*s,y+0.26*s,0.04*s,7,hx('#cfb266'),0.2); }
  function build(bm,kind,id,cx,cz,baseY,sc,civCol,yFn){
    var s=sc, col=civCol||hx('#c9a25a');
    if(kind==='improvement'){
      if(id==='farm'){
        var ang = ((cx * 3.1 + cz * 5.7) % 1) * 1.2 - 0.6, ca = Math.cos(ang), sa = Math.sin(ang);
        function fieldQuad(px, pz, w, d, col) {
          var raw = [[-w, -d], [w, -d], [w, d], [-w, d]], pts = [];
          for (var fi = 0; fi < 4; fi++) {
            var lx = raw[fi][0], lz = raw[fi][1];
            var X = cx + px + lx * ca - lz * sa, Z = cz + pz + lx * sa + lz * ca;
            var Y = (yFn ? yFn(X, Z) : baseY) + 0.012;
            pts.push([X, Y, Z]);
          }
          bm.quad(pts[0], pts[1], pts[2], pts[3], col);
        }
        // 深色耕地底 + 金黄/青绿作物条带 + 田埂，直接贴地、不放土台
        fieldQuad(0, 0, 0.46 * s, 0.34 * s, hx('#6d5b3f'));
        var rowCols = [hx('#d9b65d'), hx('#aab260'), hx('#d4ae52'), hx('#93a657'), hx('#c9a34d')];
        for (var r = 0; r < 5; r++) fieldQuad(0, (r - 2) * 0.115 * s, 0.40 * s, 0.044 * s, rowCols[r]);
        fieldQuad(0.03 * s, 0, 0.035 * s, 0.30 * s, hx('#806c4a'));
      } else if(id==='pasture'){
        fence(bm,cx,cz,baseY,0.36*s,wood); sheep(bm,cx-0.12*s,cz-0.05*s,baseY,s); sheep(bm,cx+0.14*s,cz+0.12*s,baseY,s); box(bm,cx+0.22*s,cz-0.25*s,baseY,0.22*s,0.2*s,0.18*s,ivory,0.2); roof(bm,cx+0.22*s,cz-0.25*s,baseY+0.2*s,0.27*s,0.16*s,0.23*s,roofC,0.2);
      } else if(id==='mine'){
        prism(bm,cx+0.10*s,cz+0.10*s,baseY,0.30*s,baseY+0.28*s,0.12*s,7,stoneD,0.4);
        box(bm,cx-0.16*s,cz,baseY,0.05*s,0.34*s,0.05*s,wood,0.2); box(bm,cx+0.04*s,cz,baseY,0.05*s,0.34*s,0.05*s,wood,0.2); box(bm,cx-0.06*s,cz,baseY+0.28*s,0.26*s,0.06*s,0.07*s,woodD,0.2);
        box(bm,cx-0.06*s,cz+0.02*s,baseY,0.14*s,0.22*s,0.06*s,dark,0.2);
      } else if(id==='lumber'){
        for(var l=0;l<3;l++){ box(bm,cx-0.22*s+l*0.13*s,cz+0.12*s,baseY,0.12*s,0.12*s,0.32*s,tn(wood,0.8+l*0.08),0.4); }
        prism(bm,cx+0.22*s,cz-0.16*s,baseY,0.09*s,baseY+0.12*s,0.07*s,6,woodD,0.2);
        box(bm,cx-0.18*s,cz-0.22*s,baseY,0.24*s,0.20*s,0.24*s,ivory,0.2); roof(bm,cx-0.18*s,cz-0.22*s,baseY+0.20*s,0.3*s,0.17*s,0.3*s,roofC,0.2);
      } else if(id==='fort'){
        prism(bm,cx,cz,baseY,0.26*s,baseY+0.14*s,0.22*s,8,stoneD,0.2); prism(bm,cx,cz,baseY+0.14*s,0.20*s,baseY+0.52*s,0.16*s,8,stone,0.2);
        prism(bm,cx,cz,baseY+0.52*s,0.20*s,baseY+0.62*s,0.28*s,8,stoneD,0.2);
        for(var b=0;b<4;b++){ var a=ROT+b*PI/2; box(bm,cx+Math.cos(a)*0.20*s,cz+Math.sin(a)*0.20*s,baseY+0.62*s,0.09*s,0.09*s,0.09*s,stone,0.2); }
        prism(bm,cx,cz,baseY+0.62*s,0.013*s,baseY+1.05*s,0.010*s,4,dark,0); bm.tri([cx,baseY+1.05*s,cz],[cx+0.28*s,baseY+0.96*s,cz],[cx,baseY+0.88*s,cz],col);
      } else if(id==='ironworks'){
        prism(bm,cx-0.10*s,cz,baseY,0.26*s,baseY+0.42*s,0.15*s,6,stoneD,0.3); prism(bm,cx+0.10*s,cz-0.08*s,baseY+0.20*s,0.075*s,baseY+0.82*s,0.045*s,6,stone,0.2);
        prism(bm,cx+0.22*s,cz+0.16*s,baseY,0.16*s,baseY+0.15*s,0.05*s,6,dark,0.3);
        box(bm,cx-0.06*s,cz+0.02*s,baseY+0.26*s,0.12*s,0.10*s,0.05*s,hx('#d8743f'),0.2);
      } else if(id==='horsefarm'){
        fence(bm,cx,cz,baseY,0.38*s,wood); box(bm,cx-0.20*s,cz-0.18*s,baseY,0.26*s,0.22*s,0.26*s,ivory,0.2); roof(bm,cx-0.20*s,cz-0.18*s,baseY+0.22*s,0.32*s,0.18*s,0.32*s,roofC,0.2);
        box(bm,cx+0.18*s,cz+0.10*s,baseY+0.10*s,0.20*s,0.14*s,0.09*s,hx('#7b5638'),0.4); box(bm,cx+0.26*s,cz+0.10*s,baseY+0.22*s,0.07*s,0.10*s,0.07*s,hx('#7b5638'),0.4);
      } else if(id==='saltwell'){
        box(bm,cx-0.12*s,cz,baseY,0.05*s,0.38*s,0.05*s,wood,0.2); box(bm,cx+0.12*s,cz,baseY,0.05*s,0.38*s,0.05*s,wood,0.2); box(bm,cx,cz,baseY+0.38*s,0.34*s,0.05*s,0.06*s,woodD,0.2);
        for(var h=0;h<3;h++){ prism(bm,cx+0.26*s-(h%2)*0.20*s,cz+(h-1)*0.18*s,baseY,0.17*s,baseY+0.16*s,0.03*s,7,hx('#e8e2d0'),0.2); }
        box(bm,cx,cz,baseY,0.16*s,0.16*s,0.16*s,stone,0.2);
      } else if(id==='stategranary'){
        prism(bm,cx,cz,baseY,0.24*s,baseY+0.10*s,0.28*s,8,stoneD,0.2); prism(bm,cx,cz,baseY+0.10*s,0.24*s,baseY+0.48*s,0.24*s,8,ivory,0.2);
        var rr=ring(cx,cz,baseY+0.48*s,0.30*s,8,ROT); var ap=[cx,baseY+0.80*s,cz]; for(var q=0;q<8;q++) bm.tri(rr[q],rr[(q+1)%8],ap,roofC);
        box(bm,cx-0.20*s,cz+0.22*s,baseY,0.10*s,0.06*s,0.26*s,wood,0.5);
      } else if(id==='shuyuan'){
        box(bm,cx,cz,baseY,0.44*s,0.24*s,0.32*s,ivory,0.1); roof(bm,cx,cz,baseY+0.24*s,0.54*s,0.22*s,0.42*s,hx('#49697b'),0.1);
        box(bm,cx-0.26*s,cz+0.24*s,baseY,0.09*s,0.42*s,0.09*s,stoneD,0); box(bm,cx+0.26*s,cz+0.24*s,baseY,0.09*s,0.42*s,0.09*s,stoneD,0);
      }
    } else {
      if(id==='pass'){
        for(var pt=0;pt<2;pt++){ var px=cx+(pt?0.26:-0.26)*s, pz=cz+(pt?0.06:-0.06)*s;
          prism(bm,px,pz,baseY,0.17*s,baseY+0.12*s,0.13*s,8,stoneD,0.2);
          prism(bm,px,pz,baseY+0.12*s,0.14*s,baseY+0.58*s,0.11*s,8,stone,0.2);
          prism(bm,px,pz,baseY+0.58*s,0.15*s,baseY+0.65*s,0.20*s,8,stoneD,0.2);
          for(var pc=0;pc<4;pc++){ var ca=ROT+pc*PI/2; box(bm,px+Math.cos(ca)*0.15*s,pz+Math.sin(ca)*0.15*s,baseY+0.65*s,0.065*s,0.07*s,0.065*s,stone,0.2); }
          roof(bm,px,pz,baseY+0.65*s,0.24*s,0.14*s,0.24*s,hx('#8c5a3e'),0.2);
        }
        box(bm,cx,cz,baseY+0.16*s,0.44*s,0.24*s,0.14*s,stoneD,0.2);
        box(bm,cx,cz+0.08*s,baseY,0.18*s,0.22*s,0.10*s,dark,0.2);
        prism(bm,cx,cz-0.08*s,baseY+0.40*s,0.012*s,baseY+0.82*s,0.009*s,4,dark,0); bm.tri([cx,baseY+0.82*s,cz-0.08*s],[cx+0.24*s,baseY+0.74*s,cz-0.08*s],[cx,baseY+0.67*s,cz-0.08*s],col);
      } else if(id==='ford'){
        for(var f=0;f<2;f++) for(var f2=0;f2<4;f2++) box(bm,cx+(f2-1.5)*0.20*s,cz+(f?0.17:-0.17)*s,baseY,0.055*s,0.30*s,0.055*s,woodD,0.2);
        for(var fp=0;fp<3;fp++) box(bm,cx,cz+(fp-1)*0.17*s,baseY+0.28*s,0.78*s,0.045*s,0.09*s,wood,0.2);
        for(var fs=0;fs<5;fs++) box(bm,cx+(fs-2)*0.16*s,cz,baseY,0.10*s,0.03*s,0.24*s,hx('#b7b0a0'),0.2);
      } else if(id==='iron'){
        prism(bm,cx-0.12*s,cz+0.06*s,baseY,0.24*s,baseY+0.26*s,0.07*s,7,hx('#665e53'),0.3);
        prism(bm,cx+0.16*s,cz-0.04*s,baseY,0.18*s,baseY+0.18*s,0.05*s,6,hx('#796f61'),0.3);
        prism(bm,cx+0.02*s,cz+0.20*s,baseY,0.14*s,baseY+0.12*s,0.04*s,5,hx('#9b5b42'),0.3);
        for(var ir=0;ir<2;ir++) box(bm,cx+(ir?0.22:-0.22)*s,cz-0.16*s,baseY,0.035*s,0.08*s,0.34*s,woodD,0.2);
        box(bm,cx+0.04*s,cz-0.16*s,baseY+0.04*s,0.18*s,0.10*s,0.12*s,wood,0.2);
      } else if(id==='horse'){
        fence(bm,cx,cz,baseY,0.32*s,wood);
        for(var hs=0;hs<2;hs++){ var hx0=cx+(hs?0.13:-0.12)*s, hz0=cz+(hs?-0.10:0.12)*s;
          box(bm,hx0,hz0,baseY+0.14*s,0.20*s,0.11*s,0.08*s,hx('#7b5638'),0.3);
          box(bm,hx0+0.09*s,hz0,baseY+0.20*s,0.06*s,0.13*s,0.06*s,hx('#7b5638'),0.3);
          box(bm,hx0+0.14*s,hz0,baseY+0.25*s,0.075*s,0.075*s,0.07*s,hx('#7b5638'),0.3);
          for(var hl=0;hl<4;hl++) box(bm,hx0+(hl<2?-0.07:0.07)*s,hz0+(hl%2?0.03:-0.03)*s,baseY,0.025*s,0.14*s,0.025*s,dark,0.2);
        }
        box(bm,cx-0.20*s,cz+0.22*s,baseY,0.16*s,0.07*s,0.10*s,woodD,0.2);
      } else if(id==='salt'){
        for(var sp=0;sp<4;sp++){ var sx0=cx+(sp%2?0.24:-0.24)*s, sz0=cz+((sp>>1)?0.20:-0.20)*s;
          box(bm,sx0,sz0,baseY,0.20*s,0.025*s,0.15*s,hx('#e8e2d0'),0.2);
          prism(bm,sx0,sz0,baseY+0.025*s,0.13*s,baseY+0.16*s,0.025*s,7,hx('#f0ebdd'),0.2);
        }
        for(var sr=0;sr<2;sr++) box(bm,cx+(sr?0.18:-0.18)*s,cz,baseY+0.02*s,0.035*s,0.035*s,0.34*s,wood,0.2);
      } else if(id==='grain'){
        for(var g=0;g<3;g++){ var gx=cx+(g-1)*0.23*s, gz=cz+((g%2)?0.10:-0.08)*s;
          prism(bm,gx,gz,baseY,0.16*s,baseY+0.30*s,0.10*s,8,hx('#cfb266'),0.2);
          roof(bm,gx,gz,baseY+0.30*s,0.26*s,0.14*s,0.26*s,hx('#b99a54'),0.2);
        }
        box(bm,cx-0.30*s,cz+0.22*s,baseY,0.12*s,0.14*s,0.12*s,woodD,0.2);
      } else if(id==='scholar'){
        box(bm,cx,cz,baseY,0.34*s,0.07*s,0.30*s,stoneD,0);
        for(var cl=0;cl<4;cl++) box(bm,cx+(cl<2?-0.12:0.12)*s,cz+(cl%2?0.10:-0.10)*s,baseY+0.07*s,0.045*s,0.26*s,0.045*s,wood,0.2);
        box(bm,cx,cz,baseY+0.33*s,0.32*s,0.05*s,0.28*s,stoneD,0.2);
        roof(bm,cx,cz,baseY+0.38*s,0.42*s,0.15*s,0.38*s,hx('#49697b'),0.2);
        roof(bm,cx,cz,baseY+0.50*s,0.28*s,0.13*s,0.25*s,hx('#587b8c'),0.2);
        box(bm,cx,cz+0.20*s,baseY,0.09*s,0.20*s,0.04*s,ivory,0.2);
      }
    }
  }
  window.LCProps={build:build,road:road,bridge:bridge,foundation:foundation};
})();
