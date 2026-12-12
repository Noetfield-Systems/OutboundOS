async function fillFounderDecision(form:any){
 await form.locator('details[data-founder-decision] summary').click();
 await form.locator('[name="economic_actor_role"]').selectOption('BUYER');
 await form.locator('[name="economic_classification"]').selectOption('QUALIFIED_BUYER');
 await form.locator('[name="economic_money_value_direction"]').selectOption('COUNTERPARTY_TO_COMPANY');
 await form.locator('[name="economic_new_material_evidence_ref"]').fill('e2e:synthetic-buyer-request-001');
 await form.locator('[name="economic_new_material_evidence_summary"]').fill('Synthetic buyer request used only for regression testing.');
 await form.locator('[name="economic_decision_or_deadline"]').fill('Synthetic buyer decision deadline for regression.');
 await form.locator('[name="economic_decision_authority"]').fill('Synthetic decision owner explicitly stated in test fixture.');
 await form.locator('[name="economic_incremental_value_basis"]').fill('Tested action can advance the synthetic buyer decision.');
 await form.locator('[name="economic_credible_outcome_delta"]').fill('Without the test action, the fixture remains unadvanced.');
 await form.locator('[name="economic_attention_minutes"]').fill('10');
 await form.locator('[name="economic_no_action_comparison"]').fill('NO_ACTION would not advance this synthetic test case.');
 await form.locator('[name="economic_stop_condition"]').fill('Stop after the single synthetic action or rejection.');
}

import { test, expect } from '@playwright/test';

test('Persian pilot: real-data-only empty state and no admin barrier', async ({ page }) => {
  await page.goto('/fa');
  await expect(page).toHaveTitle(/OutboundOS/);
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await expect(page.locator('#connection')).toContainText('فضای کاری متصل');
  await expect(page.locator('#screen')).toContainText('مخاطب');
  await expect(page.locator('#goalFraction')).toContainText('۰ / ۱۰');
  await expect(page.locator('#screen')).not.toContainText('ADMIN_TOKEN');
});

test('Persian pilot: campaign → contact → draft → manual send → reply → outcome → handoff → evidence', async ({ page }) => {
  await page.goto('/fa');
  await expect(page.locator('#connection')).toContainText('فضای کاری متصل');

  await page.locator('#nav [data-view="campaigns"]').click();
  await page.locator('#campaignForm [name="name"]').fill('Synthetic Pilot Outreach');
  await page.locator('#campaignForm [name="target_audience"]').fill('Synthetic pilot founder ICP');
  await page.locator('#campaignForm [name="goal"]').fill('Test one booked conversation');
  await page.locator('#campaignForm [name="subject"]').fill('Hello {first_name}');
  await page.locator('#campaignForm [name="body"]').fill('I noticed {company}. Would you like to talk?');
  await page.locator('#campaignForm button[type="submit"]').click();
  await expect(page.locator('#screen')).toContainText('Synthetic Pilot Outreach');

  await page.locator('.topactions [data-new-contact]').click();
  await page.locator('#contactForm [name="name"]').fill('Synthetic Test Contact');
  await page.locator('#contactForm [name="company"]').fill('Synthetic QA Ltd');
  await page.locator('#contactForm [name="email"]').fill('qa-contact@example.net');
  await page.locator('#contactForm [name="source"]').fill('manual-e2e');
  await page.locator('#contactForm [name="signal"]').fill('Explicitly synthetic QA-only record');
  await page.locator('#contactForm [name="next_action"]').fill('Prepare first message');
  await fillFounderDecision(page.locator('#contactForm'));
  await page.locator('#contactForm [name="campaign_id"]').selectOption({ index: 1 });
  await page.locator('#contactForm button[type="submit"]').click();
  await expect(page.locator('#drawerTitle')).toContainText('Synthetic Test Contact');

  await page.locator('[data-detail-tab="draft"]').click();
  await page.locator('#draftForm button[type="submit"]').click();
  await expect(page.locator('#sendForm')).toBeVisible();
  await expect(page.locator('#sendForm [name="actual_body"]')).toContainText('Synthetic QA Ltd');
  await page.locator('#sendForm [name="actual_body"]').fill('Actually sent synthetic audit text (NOT real delivery).');
  await page.locator('#sendForm button[type="submit"]').click();
  await expect(page.locator('#drawerBody')).toContainText('ارسال دستی گزارش‌شده');

  await page.locator('[data-detail-tab="reply"]').click();
  await page.locator('#replyForm [name="body"]').fill('Synthetic test reply, recorded manually.');
  await page.locator('#replyForm button[type="submit"]').click();
  await expect(page.locator('#drawerBody')).toContainText('پاسخ ثبت دستی');

  await page.locator('[data-detail-tab="outcome"]').click();
  await page.locator('#outcomeForm [name="outcome"]').selectOption('converted');
  await page.locator('#outcomeForm [name="summary"]').fill('Test conversion is a self-report; NOT independently verified.');
  await page.locator('#outcomeForm button[type="submit"]').click();
  await expect(page.locator('#drawerBody')).toContainText('conversion');
  await expect(page.locator('#goalFraction')).toContainText('۰ / ۱۰'); // reported conversion is NOT a verified real user

  await page.locator('[data-detail-tab="handoff"]').click();
  await page.locator('#handoffForm [name="handoff_type"]').selectOption('human');
  await page.locator('#handoffForm [name="handoff_to"]').fill('QA Human');
  await page.locator('#handoffForm [name="next_action"]').fill('Review QA-only outcome');
  await fillFounderDecision(page.locator('#handoffForm'));
  const [handoffResponse]=await Promise.all([page.waitForResponse(r=>r.url().includes('/api/fa/handoff')),page.locator('#handoffForm button[type="submit"]').click()]);
  expect(handoffResponse.ok()).toBe(true);
  await expect.poll(async()=>{const r=await page.request.get('/api/fa/state');return (await r.json()).contacts[0].owner}).toBe('QA Human');

  const state = await page.request.get('/api/fa/state');
  expect(state.ok()).toBeTruthy();
  const json = await state.json();
  expect(json.metrics.contacts).toBe(1);
  expect(json.metrics.contacted).toBe(1);
  expect(json.metrics.replied).toBe(1);
  expect(json.metrics.converted_reported).toBe(1);
  expect(json.metrics.converted_verified).toBe(0);
  expect(json.contacts[0].owner).toBe('QA Human');
  expect(json.messages.find((m:any) => m.status==='manually_sent').provenance).toBe('self_reported');
  expect(json.messages.find((m:any) => m.status==='reported_received').provenance).toBe('self_reported');
  expect(json.evidence.some((e:any) => e.kind==='conversion' && e.verification==='self_reported')).toBe(true);

  await page.locator('[data-close]').click();
  await page.locator('#nav [data-view="analytics"]').click();
  await expect(page.locator('#screen')).toContainText('تأیید مستقل');
  await page.locator('#nav [data-view="evidence"]').click();
  await expect(page.locator('#screen')).toContainText('conversion');
});

test('Persian pilot: another guest workspace cannot read first workspace records', async ({ browser }) => {
  const one=await browser.newContext();
  const two=await browser.newContext();
  try {
    const a=await one.newPage(),b=await two.newPage();
    await a.goto('/fa'); await b.goto('/fa');
    await expect(a.locator('#connection')).toContainText('فضای کاری متصل');
    await expect(b.locator('#connection')).toContainText('فضای کاری متصل');
    await a.locator('.topactions [data-new-contact]').click();
    await a.locator('#contactForm [name="company"]').fill('Synthetic Workspace Isolation');
    await a.locator('#contactForm [name="source"]').fill('e2e-only');
    const [newContactResponse]=await Promise.all([
      a.waitForResponse(r=>r.url().includes('/api/fa/contacts')&&r.request().method()==='POST'),
      a.locator('#contactForm button[type="submit"]').click()
    ]);
    expect(newContactResponse.status()).toBe(201);
    await expect.poll(async()=>{
      const state=await (await a.request.get('/api/fa/state')).json();
      return state.contacts.some((c:any)=>c.company==='Synthetic Workspace Isolation');
    }).toBe(true);
    const aState=await (await a.request.get('/api/fa/state')).json();
    const bState=await (await b.request.get('/api/fa/state')).json();
    expect(aState.contacts.some((c:any)=>c.company==='Synthetic Workspace Isolation')).toBe(true);
    expect(bState.contacts.some((c:any)=>c.company==='Synthetic Workspace Isolation')).toBe(false);
  } finally {await one.close();await two.close()}
});


test('Owner decision survives stale replies, drafts, outcomes and agent handoff', async ({page,browser})=>{
  await page.goto('/fa');
  await expect(page.locator('#connection')).toContainText('فضای کاری متصل');
  const result=await page.evaluate(async()=>{
    const request=async(path:string,method='GET',data?:any)=>{
      const r=await fetch('/api/fa/'+path,{method,headers:{'content-type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
      return {status:r.status,data:await r.json()};
    };
    const campaign=await request('campaigns','POST',{name:'Decision regression',subject:'Fixture subject',body:'Fixture body for QA'});
    const economic_decision={schema:'noetfield.founder-economic-attention-decision.v1',action:'ACT',actor_role:'BUYER',classification:'QUALIFIED_BUYER',money_value_direction:'COUNTERPARTY_TO_COMPANY',new_material_evidence_ref:'e2e:closed-fixture-buyer-request',new_material_evidence_summary:'Synthetic buyer request fixture.',decision_or_deadline:'Synthetic decision point.',decision_authority:'Fixture buyer decision authority.',incremental_value_basis:'One synthetic action advances regression fixture.',credible_outcome_delta:'Creates fixture record for closure test.',attention_minutes:5,no_action_comparison:'NO_ACTION would skip the explicit test setup.',stop_condition:'Close fixture immediately after setup.'};
    const contact=await request('contacts','POST',{name:'QA only',company:'Fixture company',email:'closed-regression@example.net',source:'synthetic-fixture',next_action:'Prepare message',campaign_id:campaign.data.id,economic_decision});
    const pid=contact.data.id;
    const draft=await request('drafts','POST',{prospect_id:pid,campaign_id:campaign.data.id});
    const decision=await request('contacts/'+pid+'/decision','POST',{decision:'DO_NOT_REENGAGE',reason:'Founder closed synthetic recruitment after quoted fee',evidence_url:'https://example.net/fixture',expected_decision_id:null});
    const stale=await request('contacts/'+pid+'/decision','POST',{decision:'ARCHIVE',reason:'Stale old decision',expected_decision_id:null});
    const edit=await request('contacts/'+pid,'PATCH',{status:'qualified',next_action:'Restart'});
    const draftAgain=await request('drafts','POST',{prospect_id:pid,campaign_id:campaign.data.id});
    const confirm=await request('messages/'+draft.data.id+'/confirm','POST',{actual_body:'Never sent'});
    const reply=await request('replies','POST',{prospect_id:pid,body:'Historical positive reply received late'});
    const outcome=await request('outcomes','POST',{prospect_id:pid,outcome:'qualified',summary:'Stale positive outcome'});
    const handoff=await request('handoff','POST',{prospect_id:pid,handoff_type:'agent',handoff_to:'Fixture agent',next_action:'Restart'});
    const context=await request('contacts/'+pid+'/context');
    const state=await request('state');
    return {campaign,contact,draft,decision,stale,edit,draftAgain,confirm,reply,outcome,handoff,context,state,pid};
  });
  expect(result.campaign.status).toBe(201);
  expect(result.contact.status).toBe(201);
  expect(result.draft.status).toBe(201);
  expect(result.decision.status).toBe(200);
  for(const x of [result.stale,result.edit,result.draftAgain,result.confirm,result.outcome])expect(x.status).toBe(409);
  expect(result.handoff.status).toBeGreaterThanOrEqual(400);
  expect(result.reply.status).toBe(201);
  expect(result.context.data.relationship.status).toBe('lost');
  expect(result.context.data.routing_state).toBe('CLOSED_HISTORY_ONLY');
  expect(result.context.data.decision.summary).toContain('quoted fee');
  expect(result.context.data.decision.reference).toBe('https://example.net/fixture');
  expect(result.context.data.history.some((m:any)=>m.body.includes('Historical positive reply'))).toBe(true);
  expect(result.context.data.relationship.next_action).toBe('');
  expect(result.state.data.metrics.pending_drafts).toBe(0);
  const other=await browser.newContext();
  try{
    const p=await other.newPage();await p.goto('/fa');
    await expect(p.locator('#connection')).toContainText('فضای کاری متصل');
    expect((await p.request.get('/api/fa/contacts/'+result.pid+'/context')).status()).toBe(404);
  }finally{await other.close()}
});
