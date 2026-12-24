// Cloudflare Pages Function: NEO assistant.
// Secrets (enter values in Cloudflare Pages settings, never commit):
// GROQ_API_KEY, NVIDIA_API_KEY, GEMINI_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY
// Optional non-secret vars: OPENAI_API_BASE, AI_MODEL, OPENROUTER_MODEL
const CORS = new Set([
  'https://aidreamweaver.store','https://www.aidreamweaver.store',
  'https://mindweave.store','https://www.mindweave.store',
  'https://aifableforge.site','https://www.aifableforge.site',
  'https://neo-pulse-hub.it.com','https://neo-pulse-hub.it.com'
]);
function corsHeaders(req){
  const o=req.headers.get('Origin')||'';
  return CORS.has(o)?{'Access-Control-Allow-Origin':o,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'}:{};
}
function json(req,obj,status=200){return new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8',...corsHeaders(req)}});}
// Canonical contract: request {message,language?,history?} -> {answer}.
// Compat: {prompt} or {messages:[{role,content}]} in, reply/content aliases out.
function answerJson(req,answer,extra={}){return json(req,{success:true,answer,reply:answer,content:answer,...extra});}
function parseChat(body){
  let message=String(body.message||body.prompt||'').trim();
  const clean=v=>Array.isArray(v)?v.map(e=>({role:e?.role==='assistant'?'assistant':'user',content:String(e?.content||'').trim().slice(0,1000)})).filter(e=>e.content):[];
  let history=clean(body.history).slice(-6);
  if(!message&&Array.isArray(body.messages)){
    const turns=clean(body.messages);
    const i=turns.map(t=>t.role).lastIndexOf('user');
    if(i>=0){message=turns[i].content;if(!history.length)history=turns.slice(0,i).slice(-6);}
  }
  return {message:message.slice(0,1400),history};
}
function providers(env){
  // Free-first chain; OpenAI last. Only providers whose secret is set are tried.
  const list=[];
  if(env.GROQ_API_KEY) list.push({key:env.GROQ_API_KEY,base:'https://api.groq.com/openai/v1',model:'openai/gpt-oss-20b'});
  if(env.NVIDIA_API_KEY) list.push({key:env.NVIDIA_API_KEY,base:'https://integrate.api.nvidia.com/v1',model:'nvidia/llama-3.1-nemotron-70b-instruct'});
  if(env.GEMINI_API_KEY) list.push({key:env.GEMINI_API_KEY,base:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-2.0-flash'});
  if(env.OPENROUTER_API_KEY) list.push({key:env.OPENROUTER_API_KEY,base:'https://openrouter.ai/api/v1',model:env.OPENROUTER_MODEL||'openai/gpt-oss-20b:free'});
  if(env.OPENAI_API_KEY) list.push({key:env.OPENAI_API_KEY,base:(env.OPENAI_API_BASE||'https://api.openai.com/v1').replace(/\/$/,''),model:env.AI_MODEL||'gpt-4o-mini'});
  return list;
}
export async function onRequestOptions({request}){return new Response(null,{status:204,headers:corsHeaders(request)});}
export async function onRequestPost({request,env}){
  const t0=Date.now();
  let body={}; try{body=await request.json();}catch{}
  const {message,history:parsedHistory}=parseChat(body);
  if(!message) return json(request,{success:false,error:'INVALID_MESSAGE',message:'اكتب سؤالك أولاً.'},400);
  const site=['weaver','fable','neo','mindweave'].includes(body.site)?body.site:'neo';
  const language=['ar','en','es','fr'].includes(body.language)?body.language:'ar';
  if(site==='fable' && /اسمي|عمري|عنواني|مدرستي|رقم هاتفي|كلمة السر|my name is|my address|my school|my phone|my password|قتل|سلاح|انتحار|kill|weapon|suicide|porn/i.test(message)){
    return answerJson(request,language==='ar'?'لا تشارك معلوماتك الشخصية. اسألني عن الدرس وسأساعدك خطوة بخطوة.':'Do not share personal information. Ask me about the lesson and I will help step by step.',{fallback:true,safety:true});
  }
  const history=parsedHistory;
  let catalogNames=[]; let grounded=false;
  if(site==='neo'){
    try{
      const cr=await fetch(new URL('/products.json',request.url),{signal:AbortSignal.timeout(8000)});
      if(cr.ok){const items=await cr.json(); catalogNames=(Array.isArray(items)?items:items.products||[]).filter(x=>x&&x.image_exact).map(x=>(x.name&&(x.name.en||x.name.ar))||x.name).filter(Boolean).slice(0,140); grounded=catalogNames.length>0;}
    }catch{/* catalog unavailable: stay ungrounded and honest */}
  }
  const system=`You are the ${site} assistant. Reply in language code ${language}. Be helpful, concise, truthful. Never invent prices, ratings, or availability. For shopping, tell users to check the retailer.`+(grounded?` When recommending or comparing products, ONLY recommend from this exact NEO catalog list and never invent or recommend products outside it: ${catalogNames.join(' | ')}. If the user asks about a product not in the list, say it is not in the NEO catalog. Do not state technical specifications you are not certain of; keep reasons general and tell users to verify specs with the retailer.`:'');
  for(const p of providers(env)){
    try{
      const r=await fetch(`${p.base}/chat/completions`,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${p.key}`},body:JSON.stringify({model:p.model,messages:[{role:'system',content:system},...history,{role:'user',content:message}],max_tokens:500,temperature:0.4}),signal:AbortSignal.timeout(25000)});
      if(!r.ok) continue;
      const data=await r.json();
      const answer=data?.choices?.[0]?.message?.content?.trim();
      if(answer) return answerJson(request,answer,{model:p.model,grounded,latencyMs:Date.now()-t0});
    }catch{/* try next provider */}
  }
  return answerJson(request,language==='ar'?'المساعد غير متاح مؤقتاً. تصفح الصفحات المتاحة وحاول لاحقاً.':'The assistant is temporarily unavailable. Please browse the available pages and try later.',{fallback:true,latencyMs:Date.now()-t0});
}
