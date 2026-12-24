(function(){
var KIND={principles:"Principles",elements:"Elements",appendix:"Appendix"};
var ORDER=["principles","elements","appendix"];
var TABS=[["all","All"]].concat(ORDER.map(function(f){return [f,KIND[f]]}));
var items=[],byPath={},back={},fwd={},state={tab:"all",q:"",tag:null},cur=null;
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function hashOf(it){return it.id||"x"+it.i}
function resolve(from,href){
  var h=href.replace(/^<|>$/g,"").replace(/#.*$/,"");
  try{h=decodeURIComponent(h)}catch(e){}
  var dir=from.indexOf("/")>-1?from.slice(0,from.lastIndexOf("/")).split("/"):[];
  var out=dir.slice();
  h.split("/").forEach(function(s){if(s==="..")out.pop();else if(s&&s!==".")out.push(s)});
  return out.join("/");
}
function hasTag(it,t){return it.tg.some(function(x){return x===t||x.indexOf(t+"/")===0})}
function label(it){return (KIND[it.f]||"")+(it.f==="principles"?" "+it.n:"")}
function retired(it){return it.st==="retired"}
function flag(it){return it.st==="draft"?" · Draft":retired(it)?" · Retired":""}
function counts(){var c={all:0};items.forEach(function(it){if(retired(it))return;c.all++;c[it.f]=(c[it.f]||0)+1});return c}
function order(a,b){return ORDER.indexOf(a.f)-ORDER.indexOf(b.f)||a.n-b.n||a.t.localeCompare(b.t)}
function matches(it,toks){
  var hay=(it.t+" "+it.al.join(" ")+" "+it.tg.join(" ")+" "+it.sum).toLowerCase(),body=it.b.toLowerCase(),score=0;
  for(var i=0;i<toks.length;i++){
    var t=toks[i],s=0;
    if(it.t.toLowerCase().indexOf(t)>-1)s+=6;
    else if(hay.indexOf(t)>-1)s+=3;
    if(body.indexOf(t)>-1)s+=1;
    if(!s)return 0;
    score+=s;
  }
  return score;
}
function snippet(it,tok){
  var b=it.b.replace(/\[\[|\]\]/g,"").replace(/\]\([^)]*\)/g,"]").replace(/[*_>#`\[\]]/g," ").replace(/\s+/g," "),i=b.toLowerCase().indexOf(tok);
  if(i<0)return "";
  var s=Math.max(0,i-50);
  return (s?"… ":"")+b.slice(s,s+130).trim();
}
//GRAPH-PURE-START
function neigh(p){var s={};(fwd[p]||[]).forEach(function(x){s[x.p]=x});(back[p]||[]).forEach(function(x){s[x.p]=x});return Object.keys(s).map(function(k){return s[k]})}
function collect(it,depth,cap){
  var nodes=[{it:it,d:0}],idx={},edges=[],capped=false,frontier=[it];
  idx[it.p]=0;
  for(var d=1;d<=depth;d++){
    var next=[];
    frontier.forEach(function(a){neigh(a.p).forEach(function(b){
      if(b.p in idx)return;
      if(nodes.length>=cap){capped=true;return}
      idx[b.p]=nodes.length;nodes.push({it:b,d:d});next.push(b);
    })});
    frontier=next;
  }
  nodes.forEach(function(n,i){n.i=i;n.deg=0});
  nodes.forEach(function(n,i){neigh(n.it.p).forEach(function(b){
    var j=idx[b.p];if(j!==undefined&&j>i){edges.push([i,j]);nodes[i].deg++;nodes[j].deg++}
  })});
  return {nodes:nodes,edges:edges,capped:capped};
}
function seed(nodes){
  nodes.forEach(function(n){
    var ring=nodes.filter(function(m){return m.d===n.d}),k=ring.indexOf(n),a=2*Math.PI*k/Math.max(ring.length,1)+n.d;
    n.x=n.d?Math.cos(a)*n.d*120:0;n.y=n.d?Math.sin(a)*n.d*120:0;n.ax=0;n.ay=0;n.fixed=false;
  });
}
function tick(nodes,edges,al){
  var i,j,e,mv=0,K=2600+nodes.length*45;
  nodes.forEach(function(n){n.ax=0;n.ay=0});
  for(i=0;i<nodes.length;i++)for(j=i+1;j<nodes.length;j++){
    var a=nodes[i],b=nodes[j],dx=a.x-b.x,dy=a.y-b.y,d2=dx*dx+dy*dy+0.01,d=Math.sqrt(d2),f=K/d2;
    a.ax+=dx/d*f;a.ay+=dy/d*f;b.ax-=dx/d*f;b.ay-=dy/d*f;
  }
  for(e=0;e<edges.length;e++){
    var p=nodes[edges[e][0]],q=nodes[edges[e][1]],ex=q.x-p.x,ey=q.y-p.y,ed=Math.sqrt(ex*ex+ey*ey)+0.01,ef=(ed-95)*0.06;
    p.ax+=ex/ed*ef;p.ay+=ey/ed*ef;q.ax-=ex/ed*ef;q.ay-=ey/ed*ef;
  }
  nodes.forEach(function(n){
    n.ax-=n.x*0.012;n.ay-=n.y*0.012;
    if(n.fixed)return;
    var mx=Math.max(-12,Math.min(12,n.ax*(0.4+al))),my=Math.max(-12,Math.min(12,n.ay*(0.4+al)));
    n.x+=mx;n.y+=my;mv=Math.max(mv,Math.abs(mx)+Math.abs(my));
  });
  return mv;
}
function layout(nodes,edges){seed(nodes);for(var it=0;it<300;it++)tick(nodes,edges,1-it/300)}
//GRAPH-PURE-END
var GKIND={principles:["var(--g-hub)","Principle"],elements:["var(--g-note)","Element"],appendix:["var(--g-src)","Appendix"]};
function gcol(it){return (GKIND[it.f]||GKIND.elements)[0]}
var RM=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var vb=null,sim=null,pan=null,drag=null,moved=false,touches={},pinch=null;
function stopSim(){if(sim&&sim.raf)cancelAnimationFrame(sim.raf);sim=null;vb=null;pan=null;drag=null;pinch=null}
function draw(){
  if(!sim)return;
  sim.lEls.forEach(function(l,k){
    var e=sim.edges[k],a=sim.nodes[e[0]],b=sim.nodes[e[1]];
    l.setAttribute("x1",a.x.toFixed(1));l.setAttribute("y1",a.y.toFixed(1));l.setAttribute("x2",b.x.toFixed(1));l.setAttribute("y2",b.y.toFixed(1));
  });
  sim.gEls.forEach(function(el,k){var n=sim.nodes[k];el.setAttribute("transform","translate("+n.x.toFixed(1)+","+n.y.toFixed(1)+")")});
}
function step(){
  if(!sim||$("gsvg")!==sim.svg){sim=null;return}
  var mv=tick(sim.nodes,sim.edges,sim.al);
  sim.al*=0.985;sim.n++;draw();
  if((mv<0.05&&!sim.drag)||sim.n>400){sim.raf=0;return}
  sim.raf=requestAnimationFrame(step);
}
function reheat(){
  if(!sim)return;
  sim.n=0;
  if(RM){for(var i=0;i<6;i++)tick(sim.nodes,sim.edges,0.3);draw();return}
  sim.al=0.6;
  if(!sim.raf)sim.raf=requestAnimationFrame(step);
}
function showGraph(it){
  stopSim();
  cur=it;
  var depth=state.depth||1,g=collect(it,depth,90);
  layout(g.nodes,g.edges);
  var minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  g.nodes.forEach(function(n){minx=Math.min(minx,n.x);miny=Math.min(miny,n.y);maxx=Math.max(maxx,n.x);maxy=Math.max(maxy,n.y)});
  var pad=110,w=Math.max(maxx-minx+pad*2,400),h=Math.max(maxy-miny+pad*2,300),x0=(minx+maxx)/2-w/2,y0=(miny+maxy)/2-h/2;
  vb={x:x0,y:y0,w:w,h:h,x0:x0,y0:y0,w0:w,h0:h};
  var lines=g.edges.map(function(){return "<line/>"}).join("");
  var dots=g.nodes.map(function(n){
    var r=n.d===0?11:4.5+Math.sqrt(n.deg)*1.6,lab=true;
    var t=n.it.t.length>40?n.it.t.slice(0,39)+"…":n.it.t;
    return '<g class="gn'+(n.d===0?" c":"")+(lab?" lab":"")+'" data-g="'+hashOf(n.it)+'" tabindex="0" role="button" aria-label="'+esc(n.it.t)+'"><title>'+esc(n.it.t)+'</title>'
      +'<circle r="'+r.toFixed(1)+'" fill="'+gcol(n.it)+'"/><text x="'+(r+4).toFixed(1)+'" y="4">'+esc(t)+'</text></g>';
  }).join("");
  var dbtn=[1,2,3].map(function(d){return '<button type="button" class="btn" data-depth="'+d+'" aria-pressed="'+(depth===d)+'">'+d+'</button>'}).join("");
  $("main").innerHTML='<div class="graphwrap"><div class="ghead"><a class="btn" href="#'+hashOf(it)+'">← Page</a>'
    +'<h1>Graph: '+esc(it.t)+'</h1>'
    +'<div class="grp" role="group" aria-label="Steps from this page"><span class="msg">Steps</span>'+dbtn+'</div>'
    +'<div class="grp" role="group" aria-label="Zoom"><button type="button" class="btn" data-zoom="0">Reset</button></div></div>'
    +'<svg class="gsvg" id="gsvg" role="group" aria-label="Link graph around '+esc(it.t)+'">'+lines+dots+'</svg>'
    +'<div class="legend">'+Object.keys(GKIND).map(function(k){return '<span><i style="background:'+GKIND[k][0]+'"></i>'+GKIND[k][1]+'</span>'}).join("")+'<span>'+g.nodes.length+' pages shown'+(g.capped?" (capped at 90; closest first)":"")+(g.nodes.length===1?". No links to or from this page yet.":". Pinch or scroll to zoom. Drag a dot to pull on its links, tap one to centre on it.")+'</span></div></div>';
  var svg=$("gsvg");
  sim={nodes:g.nodes,edges:g.edges,svg:svg,lEls:[].slice.call(svg.querySelectorAll("line")),gEls:[].slice.call(svg.querySelectorAll(".gn")),raf:0,al:0,n:0,drag:false};
  draw();applyVb();
  $("app").classList.add("reading");
  renderList();
}
function applyVb(){var s=$("gsvg");if(s&&vb)s.setAttribute("viewBox",vb.x+" "+vb.y+" "+vb.w+" "+vb.h)}
function span(){
  var k=Object.keys(touches);if(k.length<2)return null;
  var a=touches[k[0]],b=touches[k[1]];
  return {d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2};
}
function release(){
  if(drag&&sim){sim.nodes[drag.k].fixed=false;sim.drag=false;sim.gEls[drag.k].classList.remove("hot");if(moved)reheat()}
  drag=null;pan=null;
  var s=$("gsvg");if(s)s.classList.remove("drag");
}
function toSvg(e){
  var r=sim.svg.getBoundingClientRect(),sc=Math.min(r.width/vb.w,r.height/vb.h),ox=(r.width-vb.w*sc)/2,oy=(r.height-vb.h*sc)/2;
  return {x:vb.x+(e.clientX-r.left-ox)/sc,y:vb.y+(e.clientY-r.top-oy)/sc,sc:sc};
}
function zoom(f,cx,cy){
  if(!vb)return;
  if(!f){vb.x=vb.x0;vb.y=vb.y0;vb.w=vb.w0;vb.h=vb.h0;applyVb();return}
  f=vb.w/Math.min(Math.max(vb.w/f,vb.w0/8),vb.w0*4);
  var nw=vb.w/f,nh=vb.h/f;
  if(cx===undefined){cx=vb.x+vb.w/2;cy=vb.y+vb.h/2}
  vb.x=cx-(cx-vb.x)*nw/vb.w;vb.y=cy-(cy-vb.y)*nh/vb.h;vb.w=nw;vb.h=nh;applyVb();
}
document.addEventListener("pointerdown",function(e){
  var s=e.target.closest&&e.target.closest("#gsvg");if(!s||!sim)return;
  if(e.isPrimary)touches={};
  touches[e.pointerId]={x:e.clientX,y:e.clientY};
  /* a second finger turns a drag or pan into a pinch */
  if(!e.isPrimary){release();moved=true;pinch=span();return}
  pinch=null;moved=false;
  var gn=e.target.closest(".gn");
  if(gn){
    var k=sim.gEls.indexOf(gn);
    drag={k:k,x:e.clientX,y:e.clientY};sim.drag=true;sim.nodes[k].fixed=true;gn.classList.add("hot");
  }else{
    pan={x:e.clientX,y:e.clientY,vx:vb.x,vy:vb.y};s.classList.add("drag");
  }
});
document.addEventListener("pointermove",function(e){
  if(!sim||!vb)return;
  if(touches[e.pointerId])touches[e.pointerId]={x:e.clientX,y:e.clientY};
  if(pinch){
    var now=span();if(!now)return;
    var at=toSvg({clientX:pinch.x,clientY:pinch.y});
    zoom(now.d/pinch.d,at.x,at.y);
    var sc2=toSvg({clientX:now.x,clientY:now.y}).sc;
    vb.x-=(now.x-pinch.x)/sc2;vb.y-=(now.y-pinch.y)/sc2;applyVb();
    pinch=now;return;
  }
  if(drag){
    if(Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>4)moved=true;
    if(moved){var p=toSvg(e),n=sim.nodes[drag.k];n.x=p.x;n.y=p.y;reheat()}
  }else if(pan){
    var sc=toSvg(e).sc;
    if(Math.abs(e.clientX-pan.x)+Math.abs(e.clientY-pan.y)>4)moved=true;
    vb.x=pan.vx-(e.clientX-pan.x)/sc;vb.y=pan.vy-(e.clientY-pan.y)/sc;applyVb();
  }
});
function lift(e){delete touches[e.pointerId];if(Object.keys(touches).length<2)pinch=null;release()}
document.addEventListener("pointerup",lift);
document.addEventListener("pointercancel",lift);
document.addEventListener("wheel",function(e){
  var s=e.target.closest&&e.target.closest("#gsvg");if(!s||!sim||!vb)return;
  e.preventDefault();
  var p=toSvg(e);
  zoom(e.deltaY<0?1.15:0.87,p.x,p.y);
},{passive:false});
document.addEventListener("mouseover",function(e){
  var gn=e.target.closest&&e.target.closest(".gn");
  if(gn&&gn.parentNode&&gn.parentNode.lastChild!==gn&&!drag)gn.parentNode.appendChild(gn);
});
function renderTabs(){
  var c=counts();
  $("tabs").innerHTML=TABS.map(function(t){
    if(t[0]!=="all"&&!c[t[0]])return "";
    return '<button type="button" data-tab="'+t[0]+'" aria-pressed="'+(!state.tag&&state.tab===t[0])+'"><span>'+t[1]+'</span><span class="n">'+(c[t[0]]||0)+'</span></button>';
  }).join("");
}
function renderTags(){
  var c={};
  items.forEach(function(it){if(!retired(it))it.tg.forEach(function(t){c[t]=(c[t]||0)+1})});
  $("tagList").innerHTML=Object.keys(c).sort().map(function(t){
    return '<button type="button" data-tag="'+esc(t)+'" aria-pressed="'+(state.tag===t)+'"><span>'+esc(t)+'</span><span class="n">'+c[t]+'</span></button>';
  }).join("");
}
function preview(it){return it.sum}
var thumbs={};
function thumbUrl(k){return thumbs[k]||(thumbs[k]=ZK.blob(k).then(function(b){return b?URL.createObjectURL(b):""}))}
function rowsHtml(rows,toks,heads){
  var last="";
  return rows.map(function(r){
    var it=r.it,h="";
    if(heads&&it.f!==last){last=it.f;h='<h2 class="sec">'+KIND[it.f]+'</h2>'}
    var sn=toks.length&&it.t.toLowerCase().indexOf(toks[0])<0?snippet(it,toks[0]):"",m=/\]\(images:([^)]+)\)/.exec(it.b);
    return h+'<button type="button" class="row" data-h="'+hashOf(it)+'"'+(cur===it?' aria-current="true"':"")+'>'
      +'<span class="t">'+esc(it.t)+'</span><span class="s">'+esc(sn||preview(it))+'</span>'
      +(m?'<img class="thumb" alt="" data-thumb="'+esc(m[1])+'">':"")
      +'<span class="k">'+esc(label(it)+flag(it))+'</span></button>';
  }).join("");
}
function fillThumbs(el){el.querySelectorAll("img[data-thumb]").forEach(function(i){thumbUrl(i.dataset.thumb).then(function(u){if(u)i.src=u;else i.remove()})})}
function plural(n){return n+(n===1?" item":" items")}
function renderList(){
  var rows=[];
  items.forEach(function(it){
    if(retired(it))return;
    if(state.tab!=="all"&&it.f!==state.tab)return;
    if(state.tag&&!hasTag(it,state.tag))return;
    rows.push({it:it});
  });
  rows.sort(function(a,b){return order(a.it,b.it)});
  var name=state.tag?state.tag:state.tab==="all"?"Office Manual":TABS.filter(function(t){return t[0]===state.tab})[0][1];
  if(state.tab==="all"&&!state.tag)name="Office Manual";
  $("viewName").textContent=name;
  $("count").textContent=plural(rows.length);
  $("list").innerHTML=rows.length?rowsHtml(rows,[],state.tab==="all"&&!state.tag):'<div class="empty">Nothing here.</div>';
  fillThumbs($("list"));
}
function renderResults(){
  var toks=state.q.toLowerCase().split(/\s+/).filter(Boolean),rows=[];
  if(toks.length)items.forEach(function(it){var sc=matches(it,toks);if(sc)rows.push({it:it,sc:sc})});
  rows.sort(function(a,b){return b.sc-a.sc||order(a.it,b.it)});
  $("scount").textContent=toks.length?plural(rows.length):"";
  $("results").innerHTML=rows.length?rowsHtml(rows,toks):'<div class="empty">'+(toks.length?"Nothing matches. Try fewer words.":"Titles, tags and text.")+'</div>';
  $("results").scrollTop=0;
  fillThumbs($("results"));
}
function drawer(open){
  $("drawer").classList.toggle("open",open);$("drawer").inert=!open;$("scrim").hidden=!open;
  $("menuBtn").setAttribute("aria-expanded",open);
}
function search(open){
  $("search").hidden=!open;$("app").inert=open;
  if(open){renderResults();$("q").focus();$("q").select()}
}
function toList(){
  drawer(false);renderTabs();renderTags();
  if(location.hash)location.hash="";
  $("app").classList.remove("reading");renderList();$("list").scrollTop=0;
}
var IMG=/\.(jpe?g|png|webp|gif)$/i,urls=[];
function prep(md){
  return md.replace(/!\[([^\]]*)\]\((?!images:|https?:)[^)]*\)/g,function(m,c){return "<span class=\"img\">[image"+(c?": "+esc(c):"")+" not shown]</span>"})
           .replace(/\[\[([^\]]+)\]\]/g,'<span class="ghost" title="No page yet">$1</span>');
}
function show(it){
  cur=it;
  var tags=it.tg.map(function(t){return '<button type="button" class="chip" data-tag="'+esc(t)+'">'+esc(t)+'</button>'}).join("");
  var html='<article class="note"><a class="btn back" href="#">← List</a>'
   +'<div class="kicker">'+esc(label(it)+flag(it))+'</div>'
   +'<h1 class="title">'+esc(it.t)+'</h1>'
   +(tags?'<div class="chips">'+tags+'</div>':"")
   +(it.st==="draft"?'<p class="flag">Draft: not yet agreed.</p>':retired(it)?'<p class="flag">Retired: no longer used.</p>':"")
   +'<div class="tools">'+ibtn("reviewBtn","Copy Claude prompt",ASK)+''
   +'<a class="btn ic" href="#g-'+hashOf(it)+'" aria-label="Graph view" title="Graph view">'+svg(GRAPH)+'</a>'+ibtn("pathBtn","Share link",SHARE)+'<span class="msg" id="msg" role="status"></span></div>'
   +(it.up?'<div class="path">Updated '+esc(it.up)+'</div>':"")+'<div id="fb"></div>'
   +'<div class="body" id="body"></div><div id="links"></div></article>';
  $("main").innerHTML=html;
  var body=$("body");
  urls.forEach(URL.revokeObjectURL);urls=[];
  /* notes hold clipped web text: sanitise, and never load anything from another site */
  var frag=DOMPurify.sanitize(marked.parse(prep(it.b),{gfm:true}),{RETURN_DOM_FRAGMENT:true,FORBID_TAGS:["style","form","input","button","iframe","video","audio","source"],FORBID_ATTR:["style","id","srcset","data-h","data-g","data-tag"],ALLOW_UNKNOWN_PROTOCOLS:true});
  frag.querySelectorAll("img").forEach(function(img){
    var src=img.getAttribute("src")||"";
    if(src.indexOf("images:")!==0){var a=document.createElement("a");a.textContent="[web image: "+(img.alt||"open")+"]";if(/^https?:/i.test(src))a.href=src;img.replaceWith(a);return}
    img.removeAttribute("src");
    ZK.blob(src.slice(7)).then(function(b){if(b){var u=URL.createObjectURL(b);urls.push(u);img.src=u}else img.alt="[image not downloaded]"});
  });
  body.appendChild(frag);
  body.querySelectorAll("a[href]").forEach(function(a){
    var href=a.getAttribute("href");
    if(!/^(https?:|mailto:|#)/i.test(href)&&/^[a-z][a-z0-9+.-]*:/i.test(href)){a.removeAttribute("href");return}
    if(/^(https?:|mailto:)/i.test(href)){a.target="_blank";a.rel="noopener noreferrer";return}
    if(href.charAt(0)==="#"){a.removeAttribute("href");return}
    var t=byPath[resolve(it.p,href)];
    if(t){a.setAttribute("href","#"+hashOf(t))}else{a.removeAttribute("href");a.className="broken";a.title="Not in this app"}
  });
  var bl=back[it.p]||[];
  if(bl.length){
    bl.sort(function(a,b){return a.t.localeCompare(b.t,"en",{numeric:true})});
    $("links").innerHTML='<section class="links"><h2>Linked from '+bl.length+'</h2><ul>'+bl.map(function(s){
      return '<li><a href="#'+hashOf(s)+'"><span class="k">'+esc(label(s))+'</span>'+esc(s.t)+'</a></li>'}).join("")+'</ul></section>';
  }
  $("reviewBtn").onclick=function(){copy('Using the spA Office Manual (spa-manual), about the page "'+it.t+'": ')};
  $("pathBtn").onclick=function(){
    var url=location.origin+location.pathname+"#"+hashOf(it);
    if(!navigator.share)return copy(url);
    navigator.share({title:it.t,url:url}).catch(function(e){if(e.name!=="AbortError")copy(url)});
  };
  $("app").classList.add("reading");
  $("main").scrollTop=0;
  renderList();
  var c=document.querySelector('.row[aria-current="true"]');
  if(c&&c.scrollIntoView)c.scrollIntoView({block:"nearest"});
}
/* icon buttons */
var ASK="M4 5h16v11H11l-5 4v-4H4zM12 7.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z";
var SHARE="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2";
var GRAPH="M6 8a2 2 0 1 0 0-4a2 2 0 1 0 0 4M18 11a2 2 0 1 0 0-4a2 2 0 1 0 0 4M10 21a2 2 0 1 0 0-4a2 2 0 1 0 0 4M7.8 6.6l8.3 1.9M6.4 8l3 9M16.8 10.6L11.2 17.4";
function svg(p){return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+p+'"/></svg>'}
function ibtn(id,label,p){return '<button type="button" class="btn ic" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+svg(p)+'</button>'}
function copy(text){
  var msg=$("msg"),fb=$("fb");
  function fail(){
    fb.innerHTML='<textarea class="fallback" rows="2" readonly aria-label="Text to copy"></textarea>';
    var ta=fb.firstChild;ta.value=text;ta.focus();ta.select();
    msg.textContent="Copy is blocked here. Select the text below and copy it.";
  }
  try{
    navigator.clipboard.writeText(text).then(function(){fb.innerHTML="";msg.textContent="Copied. Paste it into the chat."},fail);
  }catch(e){fail()}
}
function route(){
  stopSim();
  var h=location.hash.slice(1),it=null;
  if(h.indexOf("g-")===0){
    var gb=h.slice(2);
    it=items.find(function(x){return hashOf(x)===gb});
    if(it){showGraph(it);return}
    h="";
  }
  if(h)it=items.find(function(x){return hashOf(x)===h})||null;
  if(!it&&!h&&window.matchMedia("(min-width:821px)").matches)it=items.find(function(x){return x.id==="where-information-goes"})||null;
  if(it){show(it)}
  else{
    cur=null;renderList();
    $("app").classList.remove("reading");
    $("main").innerHTML='<div class="note"><p class="msg">Pick a page from the list.</p></div>';
  }
}
function init(data){
  items=[];byPath={};back={};fwd={};cur=null;
  data.forEach(function(it,i){it.i=i;byPath[it.p]=it});
  items=data;
  var re=/\]\((<[^>]+>|[^)\s]+)\)/g;
  items.forEach(function(it){
    var m,seen={};
    re.lastIndex=0;
    while((m=re.exec(it.b))){
      var raw=m[1];
      if(/^(https?:|mailto:|#)/i.test(raw.replace(/^</,"")))continue;
      var p=resolve(it.p,raw);
      if(p&&p!==it.p&&byPath[p]&&!seen[p]){seen[p]=1;(back[p]=back[p]||[]).push(it);(fwd[it.p]=fwd[it.p]||[]).push(byPath[p])}
    }
  });
  var byId={};items.forEach(function(it){byId[it.id]=it});
  items.forEach(function(it){it.rel.forEach(function(r){
    var o=byId[r];if(!o||o===it||(fwd[it.p]||[]).indexOf(o)>-1)return;
    (back[o.p]=back[o.p]||[]).push(it);(fwd[it.p]=fwd[it.p]||[]).push(o);
  })});
  renderTabs();renderTags();
  route();
}
document.addEventListener("click",function(e){
  var t=e.target.closest("[data-tab],[data-tag],[data-clear],[data-h],[data-g],[data-depth],[data-zoom]");
  if(!t)return;
  if(t.dataset.g){if(!moved)location.hash="g-"+t.dataset.g;return}
  if(t.dataset.depth){state.depth=+t.dataset.depth;showGraph(cur);return}
  if(t.dataset.zoom!==undefined){zoom(+t.dataset.zoom);return}
  if(t.dataset.tab){state.tab=t.dataset.tab;state.tag=null;toList()}
  else if(t.dataset.tag){state.tag=t.dataset.tag;state.tab="all";toList()}
  else if(t.dataset.h){search(false);if(location.hash==="#"+t.dataset.h)$("app").classList.add("reading");else location.hash=t.dataset.h}
});
var timer;
$("q").addEventListener("input",function(e){clearTimeout(timer);timer=setTimeout(function(){state.q=e.target.value;renderResults()},120)});
document.addEventListener("keydown",function(e){
  if((e.key==="Enter"||e.key===" ")&&e.target.dataset&&e.target.dataset.g){e.preventDefault();location.hash="g-"+e.target.dataset.g;return}
  if(e.key==="Escape"){drawer(false);search(false)}
  if(e.key==="/"&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault();drawer(false);search(true)}
});
window.addEventListener("hashchange",function(){if(items.length)route()});
var busy=false;
function status(t){$("status").textContent=t;$("setupMsg").textContent=t;var quiet=!t||/^(Updated|Up to date)$/.test(t);$("notice").hidden=quiet;$("notice").textContent=quiet?"":t}
$("menuBtn").onclick=function(){drawer(true)};
$("scrim").onclick=function(){drawer(false)};
$("searchBtn").onclick=function(){search(true)};
$("cancelBtn").onclick=function(){search(false)};
function screen(signedIn){$("app").hidden=!signedIn;$("setup").hidden=signedIn}
function load(snap){
  screen(true);thumbs={};
  init(snap.items.slice());
  $("built").textContent=snap.date;
}
function refresh(){
  if(busy)return;
  busy=true;$("updBtn").disabled=true;
  return ZK.sync(status).then(function(r){load(r.snap);status(r.changed?"Updated":"Up to date")})
    .catch(function(e){status(e.message)})
    .then(function(){busy=false;$("updBtn").disabled=false});
}
$("updBtn").onclick=refresh;
$("outBtn").onclick=function(){
  if(!confirm("Remove the token and the downloaded manual from this device?"))return;
  ZK.wipe().then(function(){location.hash="";location.reload()});
};
$("setup").addEventListener("submit",function(e){
  e.preventDefault();
  ZK.setToken($("tok").value.trim());$("tok").value="";
  refresh();
});
if(navigator.serviceWorker)navigator.serviceWorker.register("sw.js");
ZK.snapshot().then(function(s){
  if(s&&s.v===2){load(s);status(navigator.onLine?"":"Offline");if(navigator.onLine&&ZK.token())refresh()}
  else{screen(false);if(ZK.token())refresh()}
}).catch(function(e){screen(false);status("Storage is unavailable: "+e.message)});
})();
