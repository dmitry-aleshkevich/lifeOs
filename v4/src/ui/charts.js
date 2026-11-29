/* ---------- графики для Главной и Итогов: плавная линия с заливкой, кольцо, полоски. Цвета — из токенов ---------- */
const svgNS="http://www.w3.org/2000/svg";
/* сглаженная линия через точки без «выбросов» за соседние значения */
function smoothPath(pts){
  let d="M"+pts[0][0].toFixed(1)+" "+pts[0][1].toFixed(1);
  for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(i-1,0)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(i+2,pts.length-1)];
    const lo=Math.min(p1[1],p2[1]),hi=Math.max(p1[1],p2[1]),cl=(v)=>Math.min(hi,Math.max(lo,v));
    const c1=[p1[0]+(p2[0]-p0[0])/6,cl(p1[1]+(p2[1]-p0[1])/6)],c2=[p2[0]-(p3[0]-p1[0])/6,cl(p2[1]-(p3[1]-p1[1])/6)];
    d+=" C"+c1[0].toFixed(1)+" "+c1[1].toFixed(1)+" "+c2[0].toFixed(1)+" "+c2[1].toFixed(1)+" "+p2[0].toFixed(1)+" "+p2[1].toFixed(1)}
  return d}
let CH_ID=0;
/* series: [{vals,color}], opts: {h, max, lines:[{v,color,label}], labels:[…], dots:(v,i,s)=>цвет|null} */
function lineChart(series,opts){opts=opts||{};const W=600,H=opts.h||150,n=series[0].vals.length;
  const max=opts.max||Math.max(1,...series.flatMap((s)=>s.vals))*1.15;
  const w=el("div","ch");const svg=document.createElementNS(svgNS,"svg");svg.setAttribute("viewBox","-4 -8 "+(W+8)+" "+(H+12));svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("height",String(H+12));svg.setAttribute("width","100%");
  let h="";
  [.25,.5,.75,1].forEach((k)=>{const y=H-k*H/1.15;h+='<line x1="0" x2="'+W+'" y1="'+y.toFixed(0)+'" y2="'+y.toFixed(0)+'" stroke="var(--line)" stroke-dasharray="3 5"/>'});
  (opts.lines||[]).forEach((l)=>{const y=H-l.v/max*H;h+='<line x1="0" x2="'+W+'" y1="'+y.toFixed(0)+'" y2="'+y.toFixed(0)+'" stroke="'+l.color+'" stroke-opacity=".6" stroke-dasharray="5 5"/>'});
  series.forEach((s)=>{const id="g"+(++CH_ID),pts=s.vals.map((v,i)=>[n>1?i*W/(n-1):W/2,H-v/max*H]),d=smoothPath(pts);
    h+='<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+s.color+'" stop-opacity=".32"/><stop offset="1" stop-color="'+s.color+'" stop-opacity="0"/></linearGradient><filter id="'+id+'f"><feGaussianBlur stdDeviation="4"/></filter></defs>';
    h+='<path d="'+d+" L"+W+" "+H+" L0 "+H+'Z" fill="url(#'+id+')"/><path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="6" opacity=".3" filter="url(#'+id+'f)"/><path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="2.5" vector-effect="non-scaling-stroke"/>';
    if(opts.dots)pts.forEach(([x,y],i)=>{const c=opts.dots(s.vals[i],i,s);if(c)h+='<circle cx="'+x.toFixed(0)+'" cy="'+y.toFixed(0)+'" r="4" fill="'+c+'" stroke="var(--surface-2)" stroke-width="2"/>'})});
  svg.innerHTML=h;w.appendChild(svg);
  (opts.lines||[]).forEach((l)=>{if(!l.label)return;const s=el("span","ch-l",l.label);s.style.color=l.color;s.style.top=((H-l.v/max*H+8)/(H+12)*100)+"%";w.appendChild(s)});
  if(opts.labels){const x=el("div","ch-x");opts.labels.forEach((t)=>x.appendChild(el("small",null,t)));w.appendChild(x)}
  return w}
/* кольцо: pct 0..1 */
function ringChart(pct,label,sub,color,size){size=size||120;const C=2*Math.PI*46,id="r"+(++CH_ID);
  const w=el("div","ring");w.innerHTML='<svg viewBox="0 0 120 120" width="'+size+'" height="'+size+'"><defs><filter id="'+id+'"><feGaussianBlur stdDeviation="3"/></filter></defs>'+
    '<circle cx="60" cy="60" r="46" fill="none" stroke="var(--soft)" stroke-width="11"/>'+
    (pct>0?'<circle cx="60" cy="60" r="46" fill="none" stroke="'+color+'" stroke-width="11" stroke-linecap="round" stroke-dasharray="'+(C*Math.min(1,pct)).toFixed(1)+" "+C.toFixed(1)+'" transform="rotate(-90 60 60)" opacity=".45" filter="url(#'+id+')"/>'+
    '<circle cx="60" cy="60" r="46" fill="none" stroke="'+color+'" stroke-width="11" stroke-linecap="round" stroke-dasharray="'+(C*Math.min(1,pct)).toFixed(1)+" "+C.toFixed(1)+'" transform="rotate(-90 60 60)"/>':"")+
    '<text x="60" y="'+(sub?62:68)+'" text-anchor="middle" fill="var(--ink)" font-size="24" font-weight="700">'+label+'</text>'+(sub?'<text x="60" y="80" text-anchor="middle" fill="var(--muted)" font-size="10">'+sub+'</text>':"")+'</svg>';
  return w}
