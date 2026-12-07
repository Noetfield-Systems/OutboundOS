import {test,expect} from '@playwright/test';
test('independent product surfaces use the same workspace and isolate sales recommendations',async({page,browser})=>{
 await page.goto('/sales-agent');
 await expect(page.getByRole('heading',{name:'Sales Agent'})).toBeVisible();
 await expect(page.locator('#status')).toContainText('Add or import a prospect');
 const id=await page.evaluate(async()=>{
  const r=await fetch('/api/prospects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({company:'Synthetic Acceptance Company',signal:'Test input only'})});
  if(!r.ok)throw Error('Fixture insert failed');
  return (await (await fetch('/api/state')).json()).leads.find((p:any)=>p.company==='Synthetic Acceptance Company').id;
 });
 await page.reload();
 await expect(page.locator('#prospect_id option')).toHaveText('Synthetic Acceptance Company');
 await page.locator('#offer').fill('Integration engineering');
 await page.locator('#scope').fill('Compatibility QA');
 await page.locator('#price').fill('299');
 await page.getByRole('button',{name:'Prepare recommendation'}).click();
 await expect(page.locator('#result')).toContainText('CUSTOMER_SUPPLIED');
 await expect(page.locator('#result')).toContainText('NOT_SENT');
 const other=await browser.newContext();const p=await other.newPage();await p.goto('/sales-agent');
 await expect(p.locator('#status')).toContainText('Add or import a prospect');
 const denied=await p.evaluate(async id=>(await fetch('/api/sales-agent/recommend',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prospect_id:id,offer:'x',scope:'y'})})).status,id);
 expect(denied).toBe(404);await other.close();
 await page.goto('/lead-agent');await expect(page.getByRole('heading',{name:'Lead Agent'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Discover opportunities'})).toBeVisible();
});
