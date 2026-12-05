import {test,expect} from "bun:test";
import {parsePortfolioRoutes, routeSenderMatches,runIndependent} from "../server/portfolio-worker.ts";
const make=(i:number,daily_limit=5)=>({workspace_id:"ws-"+i,venture:"venture-"+i,sender:"sender"+i+"@example.org",daily_limit});
test("twenty ventures share one hundred daily slots",()=>{
 const rows=Array.from({length:20},(_,i)=>make(i));
 expect(parsePortfolioRoutes(JSON.stringify(rows))).toEqual(rows);
 expect(()=>parsePortfolioRoutes(JSON.stringify([...rows,make(21)]))).toThrow();
 expect(()=>parsePortfolioRoutes(JSON.stringify([make(0,60),make(1,41)]))).toThrow();
});
test("rejects duplicate workspaces or venture names",()=>{
 expect(()=>parsePortfolioRoutes(JSON.stringify([make(0),make(0)]))).toThrow();
 expect(()=>parsePortfolioRoutes(JSON.stringify([make(0),{...make(1),venture:"venture-0"}]))).toThrow();
});
test("only explicit workspace credential and matching sender",()=>{
 const route=make(0);
 expect(routeSenderMatches(route,"Venture <sender0@example.org>",true)).toBe(true);
 expect(routeSenderMatches(route,"sender0@example.org",false)).toBe(false);
 expect(routeSenderMatches(route,"sender1@example.org",true)).toBe(false);
});
test("one failure does not stop other workspaces and concurrency stays bounded",async()=>{
 let active=0,max=0;
 const result=await runIndependent([0,1,2,3,4],async i=>{
  active++;max=Math.max(active,max);
  try{await Promise.resolve();if(i===1)throw Error("failed");return i;}finally{active--;}
 },2);
 expect(max).toBe(2);
 expect(result.map(x=>x.ok)).toEqual([true,false,true,true,true]);
});
test("unconfigured installation retains existing mode",()=>expect(parsePortfolioRoutes(undefined)).toEqual([]));
