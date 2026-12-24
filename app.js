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
   +''+ibtn("pathBtn","Share link",SHARE)+'<span class="msg" id="msg" role="status"></span></div>'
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
  var h=location.hash.slice(1),it=null;
  if(h.indexOf("g-")===0)h=h.slice(2);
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
  var t=e.target.closest("[data-tab],[data-tag],[data-clear],[data-h]");
  if(!t)return;
  if(t.dataset.tab){state.tab=t.dataset.tab;state.tag=null;toList()}
  else if(t.dataset.tag){state.tag=t.dataset.tag;state.tab="all";toList()}
  else if(t.dataset.h){search(false);if(location.hash==="#"+t.dataset.h)$("app").classList.add("reading");else location.hash=t.dataset.h}
});
var timer;
$("q").addEventListener("input",function(e){clearTimeout(timer);timer=setTimeout(function(){state.q=e.target.value;renderResults()},120)});
document.addEventListener("keydown",function(e){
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
