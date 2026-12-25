/* GitHub -> IndexedDB. Read-only: only GET requests. */
var ZK=(function(){
var REPO="SpaceagencyArchitects/office-manual",BRANCH="main";
var dbp;
function db(){
  return dbp||(dbp=new Promise(function(ok,no){
    var r=indexedDB.open("om",1);
    r.onupgradeneeded=function(){r.result.createObjectStore("blobs");r.result.createObjectStore("meta")};
    r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)};
  }));
}
function op(store,mode,fn){
  return db().then(function(d){return new Promise(function(ok,no){
    var t=d.transaction(store,mode),q=fn(t.objectStore(store));
    t.oncomplete=function(){ok(q&&q.result)};t.onerror=t.onabort=function(){no(t.error)};
  })});
}
var get=function(s,k){return op(s,"readonly",function(o){return o.get(k)})};
var put=function(s,k,v){return op(s,"readwrite",function(o){return o.put(v,k)})};
function token(){return localStorage.getItem("om-token")||""}
function api(path,raw){
  return fetch("https://api.github.com/repos/"+REPO+path,{cache:"no-store",headers:{Authorization:"Bearer "+token(),Accept:raw?"application/vnd.github.raw+json":"application/vnd.github+json"}})
  .catch(function(){throw new Error("No connection. Showing the saved copy.")})
  .then(function(r){
    if(r.ok)return raw?r.blob():r.json();
    if(r.status===401)throw new Error("GitHub rejected the token. It may have expired. Sign out and paste a new one.");
    if(r.status===404)throw new Error("The token can't see the repository.");
    if(r.status===403||r.status===429)throw new Error("GitHub refused or rate-limited the request. Try again later.");
    throw new Error("GitHub error "+r.status);
  });
}
function pool(list,n,fn){
  var i=0;
  function next(){return i<list.length?fn(list[i++]).then(next):Promise.resolve()}
  var w=[];for(var k=0;k<n;k++)w.push(next());
  return Promise.all(w);
}
/* page headers: one "key: value" a line, lists and quoted strings written as JSON */
function parse(text){
  var meta={},body=text,m=/^---\n([\s\S]*?)\n---\n?/.exec(text);
  if(m){
    body=text.slice(m[0].length);
    m[1].split("\n").forEach(function(line){
      var i=line.indexOf(":");if(i<0)return;
      var v=line.slice(i+1).trim(),out=v;
      if(v[0]==="["||v[0]==='"'){try{out=JSON.parse(v)}catch(e){out=v.replace(/^[\["]|[\]"]$/g,"")}}
      meta[line.slice(0,i).trim()]=out;
    });
  }
  return {meta:meta,body:body};
}
function join(base,href){
  var out=base?base.split("/"):[];
  try{href=decodeURIComponent(href)}catch(e){}
  href.split("/").forEach(function(s){if(s==="..")out.pop();else if(s&&s!==".")out.push(s)});
  return out.join("/").normalize("NFC");
}
function folderOf(p){
  var m=/^(principles|elements|appendix)\/[^\/]+\.md$/.exec(p);return m?m[1]:null;
}
function sync(status){
  if(!token())return Promise.reject(new Error("No token."));
  var old,head,tree={},wanted=[],skills=[],version="",images={},have;
  status("Checking GitHub…");
  return get("meta","snap").then(function(s){old=s;return api("/commits/"+BRANCH)}).then(function(c){
    head=c;
    if(old&&old.v===3&&old.sha===c.sha&&old.skills)return {snap:old,changed:false};
    return api("/git/trees/"+c.commit.tree.sha+"?recursive=1").then(function(t){
      if(t.truncated)throw new Error("The repository listing was cut short, so nothing was changed.");
      t.tree.forEach(function(e){
        if(e.type!=="blob")return;
        var p=e.path.normalize("NFC");tree[p]=e.sha;
        if(folderOf(p))wanted.push(p);
        var z=/^skills\/([^\/]+)\.zip$/.exec(p);if(z)skills.push({name:z[1],sha:e.sha});
      });
      return op("blobs","readonly",function(o){return o.getAllKeys()});
    }).then(function(keys){
      have=new Set(keys);
      return download(wanted.map(function(p){return tree[p]}),status,"pages");
    }).then(function(){
      wanted.sort();
      return Promise.all(wanted.map(function(p){
        return get("blobs",tree[p]).then(function(b){return b.text()}).then(function(text){return item(p,text.replace(/\r\n/g,"\n"))});
      }));
    }).then(function(items){
      var imgs=Object.keys(images).map(function(p){return images[p]});
      var v=tree["skills/VERSION.txt"];
      return download(imgs.concat(v?[v]:[]),status,"images").then(function(){
        return v?get("blobs",v).then(function(b){return b.text()}).then(function(x){version=x.trim().split(" ").pop()}):0;
      }).then(function(){
        skills.sort(function(a,b){return a.name.localeCompare(b.name)});
        var snap={v:3,sha:head.sha,items:items,images:images,skills:skills,version:version,date:"Manual as of "+new Date(head.commit.committer.date).toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"})};
        var keep=new Set(wanted.map(function(p){return tree[p]}).concat(imgs,v?[v]:[]));
        return put("meta","snap",snap).then(function(){
          return op("blobs","readwrite",function(o){o.getAllKeys().onsuccess=function(ev){ev.target.result.forEach(function(k){if(!keep.has(k))o.delete(k)})}});
        }).then(function(){return {snap:snap,changed:true}});
      });
    });
  });
  function download(shas,status,what){
    var need=Array.from(new Set(shas)).filter(function(s){return !have.has(s)}),done=0;
    return pool(need,6,function(sha){
      return api("/git/blobs/"+sha,true).then(function(b){return put("blobs",sha,b)}).then(function(){have.add(sha);status("Downloading "+what+" "+(++done)+" of "+need.length)});
    });
  }
  function item(p,text){
    var f=folderOf(p),x=parse(text),h=x.meta,base=p.slice(0,p.lastIndexOf("/"));
    var body=x.body.replace(/^\s*# .*\n/,"").replace(/^\n+/,"");
    function list(v){return Array.isArray(v)?v.map(String):[]}
    body=body.replace(/!\[([^\]]*)\]\((<[^>]+>|[^)\s]+)\)/g,function(m,alt,href){
      href=href.replace(/^<|>$/g,"");
      if(/^(https?:|data:)/.test(href))return m;
      var rel=join(base,href),type=/\.(jpe?g|png|webp|gif)$/i.exec(rel);
      if(!type||!tree[rel])return m;
      images[rel]=tree[rel];
      return "!["+alt+"](images:"+tree[rel]+"."+type[1].toLowerCase()+")";
    });
    var id=h.id||p.split("/").pop().slice(0,-3),series=[];
    if(f==="elements"){
      var where=/## Where it goes\n([\s\S]*?)(\n## |$)/.exec(body);
      if(where)series=Array.from(new Set(where[1].match(/\bA\d\d\b/g)||[])).sort();
    }
    return {f:f,p:p,id:id,n:+h.order||0,g:h.group||"",t:h.title||id,ty:f,st:h.status||"",up:h.updated||"",sum:h.summary||"",
      tg:series,al:[id].concat(list(h.aliases),list(h.keys)),rel:[],b:body.replace(/\s+$/,"")+"\n"};
  }
}
var MIME={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif"};
return {
  token:token,
  setToken:function(t){localStorage.setItem("om-token",t);if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()},
  sync:sync,
  zip:function(sha){return api("/git/blobs/"+sha,true)},
  snapshot:function(){return get("meta","snap")},
  blob:function(key){var p=key.split(".");return get("blobs",p[0]).then(function(b){return b&&new Blob([b],{type:MIME[p[1]]})})},
  wipe:function(){
    localStorage.removeItem("om-token");
    return op("blobs","readwrite",function(o){return o.clear()}).then(function(){return op("meta","readwrite",function(o){return o.clear()})});
  }
};
})();
