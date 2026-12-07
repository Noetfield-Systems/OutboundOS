// Deployment credentials are never implicitly available to a customer workspace.
// Internal workspace grants are provisioned by the deployment owner, not the customer.
export function internalWorkspace(id:string,env:Record<string,string|undefined>){
 const ids=(env.NOETFIELD_INTERNAL_WORKSPACE_IDS||"").split(",").map(s=>s.trim()).filter(s=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s));
 return !!id&&ids.includes(id);
}
export function legacyWebhookWorkspace(env:Record<string,string|undefined>){
 const id=env.NOETFIELD_INTERNAL_WEBHOOK_WORKSPACE_ID||"";
 return internalWorkspace(id,env)?id:"";
}
export function resolveCredential(id:string,provider:string,own:{key:string,from?:string}|null,env:Record<string,string|undefined>){
 if(own)return {key:own.key||"",from:provider==="resend"?own.from||"":"",origin:"workspace"};
 if(!internalWorkspace(id,env))return {key:"",from:"",origin:"unconfigured"};
 const keys:Record<string,string>={openai:"OPENAI_API_KEY",apollo:"APOLLO_API_KEY",resend:"RESEND_API_KEY",webhook:"RESEND_WEBHOOK_SECRET"};
 return {key:env[keys[provider]]||"",from:provider==="resend"?env.MAIL_FROM||"":"",origin:"internal"};
}
