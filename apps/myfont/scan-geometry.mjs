export const pageCount=4;
export const fullFrame=[[.025,.025],[.975,.025],[.975,.975],[.025,.975]];
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export function validQuad(q){
  if(q.length!==4 || q.some(p=>p.length!==2||p.some(n=>!Number.isFinite(n)||n<0||n>1)))return false;
  let area=0;
  for(let i=0;i<4;i++){
    const [ax,ay]=q[i], [bx,by]=q[(i+1)%4], [cx,cy]=q[(i+2)%4];
    if((bx-ax)*(cy-by)-(by-ay)*(cx-bx)<.006)return false;
    area+=ax*by-ay*bx;
  }
  return area>.1;
}
export function detectPage({data,width:w,height:h}){
  const total=w*h, gray=new Uint8Array(total),hist=new Uint32Array(256);
  for(let i=0;i<total;i++){const j=i*4;const v=(data[j]*77+data[j+1]*150+data[j+2]*29)>>8;gray[i]=v;hist[v]++;}
  function q(t){let n=0;for(let i=0;i<256;i++){n+=hist[i];if(n>=total*t)return i;}return 255;}
  const dark=q(.17),bright=q(.76);
  if(bright-dark<30||bright<120)return null;
  const cut=Math.max(115,dark+(bright-dark)*.66);
  const seen=new Uint8Array(total),queue=new Int32Array(total);
  let best=null,bestN=0;
  for(let root=0;root<total;root++){
    if(seen[root]||gray[root]<cut)continue;
    let n=1;queue[0]=root;seen[root]=1;
    const v=[Infinity,-Infinity,-Infinity,Infinity], out=[null,null,null,null];
    function tryAdd(i){if(!seen[i]&&gray[i]>=cut){seen[i]=1;queue[n++]=i;}}
    for(let j=0;j<n;j++){
      const i=queue[j],x=i%w,y=(i/w)|0;
      const a=x+y,b=x-y;
      if(a<v[0]){v[0]=a;out[0]=[x/(w-1),y/(h-1)];}
      if(b>v[1]){v[1]=b;out[1]=[x/(w-1),y/(h-1)];}
      if(a>v[2]){v[2]=a;out[2]=[x/(w-1),y/(h-1)];}
      if(b<v[3]){v[3]=b;out[3]=[x/(w-1),y/(h-1)];}
      if(x)tryAdd(i-1);if(x+1<w)tryAdd(i+1);if(y)tryAdd(i-w);if(y+1<h)tryAdd(i+w);
    }
    if(n>bestN){bestN=n;best=out;}
  }
  if(bestN<total*.19||bestN>total*.96||!best||!validQuad(best))return null;
  if(best.some(([x,y])=>x<.012||y<.012||x>.988||y>.988))return null;
  return best;
}
export function squareToQuad(q){
  if(!validQuad(q))throw Error('จัดมุมกระดาษใหม่ให้ครบทั้งสี่มุม');
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q;
  const dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2;
  const sx=x0-x1+x2-x3,sy=y0-y1+y2-y3,det=dx1*dy2-dx2*dy1;
  const g=(sx*dy2-dx2*sy)/det,h=(dx1*sy-sx*dy1)/det;
  const a=x1-x0+g*x1,b=x3-x0+h*x3,d=y1-y0+g*y1,e=y3-y0+h*y3;
  return (u,v)=>{const s=g*u+h*v+1;return [(a*u+b*v+x0)/s,(d*u+e*v+y0)/s];};
}
export function straighten(src,dst,q){
  const project=squareToQuad(q), w=src.width,h=src.height,out=new Uint8ClampedArray(dst.width*dst.height*4);
  for(let y=0,i=0;y<dst.height;y++)for(let x=0;x<dst.width;x++,i+=4){
    const [u,v]=project(x/(dst.width-1),y/(dst.height-1));
    const px=clamp(u*(w-1),0,w-1),py=clamp(v*(h-1),0,h-1);
    const a=Math.floor(px),b=Math.floor(py),t=px-a,s=py-b;
    const b00=4*(b*w+a),b10=4*(b*w+Math.min(w-1,a+1)),b01=4*(Math.min(h-1,b+1)*w+a),b11=4*(Math.min(h-1,b+1)*w+Math.min(w-1,a+1));
    for(let c=0;c<3;c++)out[i+c]=(1-s)*((1-t)*src.data[b00+c]+t*src.data[b10+c])+s*((1-t)*src.data[b01+c]+t*src.data[b11+c]);
    out[i+3]=255;
  }
  return out;
}
