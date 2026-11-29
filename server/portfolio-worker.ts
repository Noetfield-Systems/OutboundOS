// Operator-configured portfolio workspaces only; no customer or credential data.
export type PortfolioRoute = {workspace_id:string; venture:string; sender:string; daily_limit:number};
export function parsePortfolioRoutes(raw:string|undefined):PortfolioRoute[]{
 if(!raw)return [];
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows)||rows.length>20)throw Error("Portfolio routes must be an array of at most 20 workspaces");
 const ids=new Set<string>(), ventures=new Set<string>();let sum=0;
 for(const r of rows){
  if(!r||typeof r.workspace_id!=="string"||!r.workspace_id.trim()||typeof r.venture!=="string"||!r.venture.trim()||
   typeof r.sender!=="string"||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(r.sender)||
   !Number.isInteger(r.daily_limit)||r.daily_limit<1||r.daily_limit>100)throw Error("Invalid portfolio route");
  if(ids.has(r.workspace_id)||ventures.has(r.venture))throw Error("Duplicate portfolio workspace or venture");
  ids.add(r.workspace_id);ventures.add(r.venture);sum+=r.daily_limit;
 }
 if(sum>100)throw Error("Portfolio daily allocation exceeds 100");
 return rows;
}
export function mailboxAddress(value:string):string{
 const v=value.trim();return (v.match(/<([^<>]+)>$/)?.[1]||v).toLowerCase();
}
export function routeSenderMatches(route:PortfolioRoute,from:string,workspaceCredential:boolean):boolean{
 return workspaceCredential&&mailboxAddress(from)===route.sender.toLowerCase();
}
export async function runIndependent<T,R>(items:T[],work:(item:T)=>Promise<R>,parallel=4){
 const results:({ok:true;value:R}|{ok:false;error:string})[]=new Array(items.length);
 let cursor=0;
 await Promise.all(Array.from({length:Math.min(items.length,Math.max(1,parallel))},async()=>{
  while(cursor<items.length){
   const i=cursor++;
   try{results[i]={ok:true,value:await work(items[i])}}catch{results[i]={ok:false,error:"Workspace execution failed; inspect native logs"}}
  }
 }));
 return results;
}
