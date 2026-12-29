export async function api(action:string,data:Record<string,unknown>={}){
 const res=await fetch('/api/app',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
 const body=await res.json();if(!res.ok)throw Error(body.error||'Request failed');return body
}

