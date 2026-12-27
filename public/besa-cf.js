/* Besa su Cloudflare: sostituisce window.claude (sample, db, user) con le API del sito. */
(function(){
  const TOKEN_KEY="besa-admin";
  const token=()=>{try{return localStorage.getItem(TOKEN_KEY)||""}catch(_){return ""}};
  // Accesso proprietaria: apri il sito con #admin (oppure #visite per andare dritta ai visitatori)
  const vis=location.hash==="#visite";
  if(location.hash==="#admin"||(vis&&!token())){
    const pw=window.prompt("Password di amministrazione Besa");
    if(pw){fetch("/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({password:pw})})
      .then(r=>{if(r.ok){localStorage.setItem(TOKEN_KEY,pw);history.replaceState(null,"",location.pathname+(vis?"#visite":""));location.reload()}else alert("Password errata")})}
  }
  if(location.hash==="#logout"){try{localStorage.removeItem(TOKEN_KEY)}catch(_){}history.replaceState(null,"",location.pathname)}
  // Conta la visita una volta al giorno per browser. Le visite della proprietaria non contano.
  const K="besa-visita";let ultima=null; // "ultima" serve se il browser non permette di salvare dati
  const leggi=()=>{try{return localStorage.getItem(K)||ultima}catch(_){return ultima}};
  const scrivi=v=>{ultima=v;try{v?localStorage.setItem(K,v):localStorage.removeItem(K)}catch(_){}};
  function contaVisita(){
    if(document.visibilityState==="hidden"||token()||vis||location.hash==="#admin")return;
    const d=new Date().toLocaleDateString("en-CA",{timeZone:"Europe/Rome"}),prima=leggi();
    if(prima===d)return;
    scrivi(d);
    // Se il conteggio non riesce si rimette il valore di prima: si riprova alla prossima apertura.
    fetch("/api/visite",{method:"POST",keepalive:true,headers:{"content-type":"application/json"},body:JSON.stringify({nuovo:!prima})})
      .then(r=>r.json()).then(r=>{if(!r.ok)scrivi(prima)}).catch(()=>scrivi(prima));
  }
  contaVisita();
  // Sul telefono la pagina resta spesso aperta: conta anche chi ci torna sopra un altro giorno.
  document.addEventListener("visibilitychange",contaVisita);
  window.addEventListener("pageshow",e=>{if(e.persisted)contaVisita()});
  const err=(code,text)=>{const e=new Error(code);e.code=code;if(text)e.text=text;return e};

  async function sample(messages,opts){
    opts=opts||{};
    const tools=(opts.tools||[]).map(t=>({name:t.name,description:t.description,input_schema:t.inputSchema}));
    const byName=Object.fromEntries((opts.tools||[]).map(t=>[t.name,t]));
    const msgs=messages.map(m=>({role:m.role,content:m.content}));
    let full="";
    for(let round=0;round<8;round++){
      let r;
      try{r=await fetch("/api/chat",{method:"POST",signal:opts.signal,headers:{"content-type":"application/json"},body:JSON.stringify({messages:msgs,tools})})}
      catch(e){if(e&&e.name==="AbortError")throw err("cancelled",full||undefined);throw err("network",full||undefined)}
      if(r.status===429)throw err("rate_limited",full||undefined);
      if(!r.ok)throw err("server",full||undefined);
      const res=await r.json();
      const blocks=res.content||[];
      const txt=blocks.filter(b=>b.type==="text").map(b=>b.text).join("");
      if(txt){full+=(full&&!full.endsWith("\n")?"\n\n":"")+txt;opts.onText&&opts.onText({text:full})}
      const uses=blocks.filter(b=>b.type==="tool_use");
      if(res.stop_reason!=="tool_use"||!uses.length)return {text:full,truncated:res.stop_reason==="max_tokens"};
      msgs.push({role:"assistant",content:blocks});
      const results=[];
      for(const u of uses){
        const t=byName[u.name];let out,isErr=false;
        try{if(!t)throw new Error("strumento sconosciuto");out=await t.execute(u.input||{})}catch(e){out=String(e&&e.message||e);isErr=true}
        results.push({type:"tool_result",tool_use_id:u.id,content:typeof out==="string"?out:JSON.stringify(out),is_error:isErr});
      }
      msgs.push({role:"user",content:results});
    }
    return {text:full,truncated:true};
  }
  sample.limits=async()=>({tools:{maxCount:32}});

  function collection(name){
    const base="/api/"+name;
    const auth=()=>({"content-type":"application/json","authorization":"Bearer "+token()});
    const listeners=[];
    async function refresh(){
      try{const r=await fetch(base,{cache:"no-store"});if(!r.ok)throw new Error(r.status);const rows=await r.json();
        const snap={metadata:{fromCache:false},docs:rows.map(x=>({id:x.id,data:()=>{const d={...x};delete d.id;return d}}))};
        listeners.forEach(l=>l.ok(snap))}
      catch(e){listeners.forEach(l=>l.ko&&l.ko(e))}
    }
    const check=async r=>{if(!r.ok){const e=new Error("save");e.code=r.status===429?"quota_exceeded":"error";throw e}refresh()};
    return {
      orderBy(){return this},
      onSnapshot(ok,ko){listeners.push({ok,ko});refresh();return()=>{}},
      async add(data){return check(await fetch(base,{method:"POST",headers:auth(),body:JSON.stringify(data)}))},
      doc(id){const u=base+"/"+encodeURIComponent(id);return{
        async set(data){return check(await fetch(u,{method:"PUT",headers:auth(),body:JSON.stringify(data)}))},
        async delete(){return check(await fetch(u,{method:"DELETE",headers:auth()}))}}}
    };
  }
  const db={collection};
  const user={isOwner:()=>!!token()};
  window.claude={use:async cap=>cap==="sample"?sample:cap==="db"?db:cap==="user"?user:null};
})();
