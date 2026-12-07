import {test,expect} from "bun:test";
import {internalWorkspace,legacyWebhookWorkspace,resolveCredential} from "../server/provider-scope.ts";
const a="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",b="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const env={NOETFIELD_INTERNAL_WORKSPACE_IDS:a,NOETFIELD_INTERNAL_WEBHOOK_WORKSPACE_ID:a,APOLLO_API_KEY:"internal-apollo",RESEND_API_KEY:"internal-mail",MAIL_FROM:"owner@example.org",RESEND_WEBHOOK_SECRET:"internal-hook",OPENAI_API_KEY:"internal-ai"};
test("external and anonymous tenants never inherit deployment-wide credentials",()=>{
 for(const provider of ["apollo","openai","resend","webhook"])for(const id of [b,""])expect(resolveCredential(id,provider,null,env)).toEqual({key:"",from:"",origin:"unconfigured"});
});
test("internal explicit grant retains existing permitted provider credentials",()=>{
 expect(internalWorkspace(a,env)).toBe(true);expect(resolveCredential(a,"apollo",null,env).key).toBe("internal-apollo");
 expect(resolveCredential(a,"resend",null,env).from).toBe("owner@example.org");
 expect(legacyWebhookWorkspace(env)).toBe(a);
 expect(legacyWebhookWorkspace({...env,NOETFIELD_INTERNAL_WEBHOOK_WORKSPACE_ID:b})).toBe("");
});
test("owned sender and key cannot mix with corporate fallback",()=>{
 expect(resolveCredential(b,"resend",{key:"customer-key"},env)).toEqual({key:"customer-key",from:"",origin:"workspace"});
 expect(resolveCredential(a,"resend",{key:"own",from:"own@example.net"},env)).toEqual({key:"own",from:"own@example.net",origin:"workspace"});
});
