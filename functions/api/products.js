export async function onRequest({request,env}){
  const url=new URL('/products.json',request.url);
  const r=await env.ASSETS.fetch(url);
  if(!r.ok) return Response.json({error:'PRODUCTS_NOT_FOUND'},{status:404});
  return new Response(r.body,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=300'}});
}
