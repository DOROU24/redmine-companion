import assert from 'node:assert/strict';
import { readFile as read } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const base='http://127.0.0.1:8765';
const js=await read(new URL('../dist/redmine-companion.fixture.user.js',import.meta.url));
const jq=await read(new URL('../dist/jquery-fixture.js',import.meta.url));
const select2=await read(new URL('../dist/select2-fixture.js',import.meta.url));
const issue='/issues/123';
const form=issue+'/time_entries/new';
const previewMode=process.argv.includes('--preview');
const customHeader=process.argv.includes('--custom-header');
let profileReads=0;
let status='открыто', assigned=false, assignCount=0, startCount=0, logCount=0, outcome='reject', spent='';
const html=(main,flash='') => '<!doctype html><meta charset="utf-8"><title>Redmine — локальный стенд</title>'+
  '<meta name="csrf-token" content="synthetic-only">'+(customHeader ? '<header><span>Тестовая шапка</span></header>' : '<div id="loggedas"><a href="/users/7">Test</a></div>')+
  '<a class="my-account">Моя учётная запись</a><div id="content">'+flash+main+'</div>'+
  '<script src="/jquery.js"></script><script src="/select2.js"></script><script src="/shim.js"></script>'+
  '<script src="/companion.js"></script>';
const issuePage=()=>html('<div class="contextual"></div><div class="issue tracker-1"><div class="subject"><h3>'+(previewMode?'Проверить форму обратной связи':'Синтетическая задача &lt;img&gt;')+'</h3></div>'+
  '<div class="status"><div class="value">'+status+'</div></div><div class="assigned-to"><div class="value"><a href="/users/'+(assigned?'7':'8')+'">Test</a></div></div></div>'+
  '<form id="issue-form" method="POST" action="'+issue+'"><input name="_method" value="patch"><textarea name="issue[notes]">draft not for submission</textarea><select name="issue[status_id]" id="issue_status_id"><option value="1">New</option><option value="2">In Progress</option></select></form>');
const entryPage=(error='')=>html('<form id="new_time_entry" method="POST" action="'+issue+'/time_entries">'+
  '<label>Hours <input id="time_entry_hours" name="time_entry[hours]" required></label>'+
  '<button>Списать в Redmine</button></form>',error);
const server=createServer(async (req,res)=>{
  const reply=(body,type='text/html; charset=utf-8',code=200)=>{ res.writeHead(code,{'Content-Type':type,'Content-Security-Policy':"script-src 'self'; object-src 'none'"});res.end(body); };
  const redirect=location=>{res.writeHead(303,{Location:location});res.end();};
  if(req.url==='/shim.js')return reply('window.unsafeWindow=window; window.GM_getValue=(k,v)=>({user_role:"back_dev",version_4:true,is_reviewer:false})[k]??v; window.GM_setValue=()=>{};window.GM_getResourceText=()=>"";window.GM_addStyle=css=>{const el=document.createElement("style");el.textContent=css;document.head.append(el)};window.GM_registerMenuCommand=()=>{};','application/javascript');
  if(req.url==='/jquery.js')return reply(jq,'application/javascript');
  if(req.url==='/select2.js')return reply(select2,'application/javascript');
  if(req.url==='/companion.js')return reply(js,'application/javascript');
  if(req.url==='/users/current') {
    profileReads++;
    return reply(html('<table class="issue-report"><tr><td><a href="/issues?author_id=7">Profile report</a></td></tr></table>'));
  }
  if(req.url==='/my/api_key')return reply('<pre>'+ 'a'.repeat(40)+'</pre>');
  if(req.url?.startsWith('/time_entries.json'))return reply('{"time_entries":[]}', 'application/json');
  if(req.url===issue && req.method==='POST') {
    const chunks=[];for await(const c of req)chunks.push(c);
    const body=Buffer.concat(chunks).toString();
    assert.ok(!body.includes('draft not for submission'));
    if(body.includes('name="issue[assigned_to_id]"\r\n\r\n7')) {
      assert.ok(!body.includes('name="issue[status_id]"'));
      assignCount++;
      if(assignCount===1)return reply(html('','<div id="errorExplanation">Отказ</div>'),'text/html',422);
      assigned=true;return redirect(issue);
    }
    startCount++;
    if(!body.includes('name="issue[status_id]"\r\n\r\n2') || startCount===1) return reply(html('','<div id="errorExplanation">Отказ</div>'),'text/html',422);
    status='В работе';return redirect(issue);
  }
  if(req.url===issue)return reply(issuePage());
  if(req.url===form)return reply(entryPage());
  if(req.url===issue+'/time_entries' && req.method==='POST'){
    logCount++;
    const chunks=[];for await(const c of req)chunks.push(c);
    spent=Buffer.concat(chunks).toString().match(/name="time_entry\[hours\]"\r\n\r\n([^\r\n]+)/)?.[1];
    if(outcome==='reject')return reply(entryPage('<div id="errorExplanation">Отказ</div>'),'text/html',422);
    if(outcome==='lost'){res.writeHead(200,{'Content-Type':'text/html','Content-Length':500});res.write('partial response');setTimeout(()=>res.destroy(),40);return;}
    return redirect(issue+'/time_entries');
  }
  if(req.url===issue+'/time_entries')return reply(html('<div class="flash notice">Списано</div>'));
  return reply(html('<p>Локальный Redmine</p>'));
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(8765,'127.0.0.1',ok)});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:!process.argv.includes('--headed'),args:['--disable-background-networking']});
  const ctx=await browser.newContext();
  await ctx.route('**/*',route=>new URL(route.request().url()).origin===base ? route.continue() : route.abort());
  const page=await ctx.newPage(), other=await ctx.newPage();
  const errors=[];
  ctx.setDefaultTimeout(7500);
  const watch=p=>p.on('pageerror',error=>errors.push(error.message));
  ctx.on('page',watch);
  [page,other].forEach(watch);
  const panel=p=>p.locator('#redmine-companion-timer');
  const button=(p,name)=>panel(p).getByRole('button',{name,exact:true});
  await other.goto(base+'/projects');
  await page.goto(base+issue);
  const assign=page.getByRole('link',{name:/назначить на ме/i});
  await assign.click();
  await panel(page).getByText(/не подтвердил назначение/).waitFor();
  assert.equal(assigned,false);
  await assign.click();
  await page.getByRole('link',{name:'Начать работу',exact:true}).waitFor();
  assert.equal(assigned,true);
  assert.equal(assignCount,2);
  assert.equal(await panel(other).isVisible(),false);
  console.log('ASSIGN_OK: localized card, strict CSP, failure and retry');
  const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('redmine-companion:timer:v1:7')));
  const popup=async action=>{
    const opened=ctx.waitForEvent('page');
    await action.click();
    return opened;
  };
  const launch=p=>button(p,'Открыть таймер в отдельном окне');
  const preview=async(p,name)=>{
    if (previewMode) await panel(p).screenshot({path:'dist/'+name+'.png'});
  };
  const start=page.getByRole('link',{name:'Начать работу',exact:true});
  await start.click();
  await panel(page).getByText(/не подтвердил/).waitFor();
  assert.equal(await panel(other).isVisible(),false);
  assert.equal(ctx.pages().length,2);
  let host=await popup(start);
  await button(host,'Пауза').waitFor();
  await launch(other).waitFor();
  await launch(page).waitFor();
  assert.equal(startCount,2);
  assert.equal(await page.url(),base+issue);
  assert.match(await panel(host).innerText(),previewMode ? /Проверить форму обратной связи/ : /Синтетическая задача <img>/);
  assert.equal(await page.getByRole('link',{name:'Запустить таймер',exact:true}).isVisible(),false);
  assert.equal(await host.evaluate(()=>document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight),true);
  assert.equal(await panel(host).locator('img').count(),0);
  await preview(host,'timer-running');
  await preview(page,'timer-launcher');
  await button(host,'Пауза').click();
  await button(host,'Продолжить').waitFor();
  await preview(host,'timer-paused');
  const frozen=(await state(other)).ms;
  await other.reload();assert.equal((await state(other)).ms,frozen);
  assert.equal((await state(other)).phase,'paused');
  await button(host,'Продолжить').click();
  await panel(host).getByText('В работе',{exact:true}).waitFor();
  if (process.argv.includes('--pip')) {
    await button(host,'Поверх окон').click();
    await host.waitForFunction(()=>window.documentPictureInPicture?.window?.document.querySelector('[data-companion-clock]'));
    await page.goto(base+'/projects');
    assert.equal(await host.evaluate(()=>!!documentPictureInPicture.window),true);
    await host.evaluate(()=>documentPictureInPicture.window.close());
    await button(host,'Поверх окон').waitFor();
    assert.equal((await state(other)).phase,'running');
    await button(host,'Поверх окон').click();
    await host.waitForFunction(()=>!!documentPictureInPicture.window);
    await host.close();
    assert.equal((await state(page)).phase,'running');
    host=await popup(launch(page));
    console.log('PIP_OK: opener retention, close, reopen');
  }
  await button(host,'Завершить').click();
  await button(host,'Не списывать').waitFor();
  await preview(host,'timer-decision');
  const before=await state(host);
  const stale=await popup(button(host,'К списанию'));
  await stale.waitForFunction(()=>document.querySelector('#time_entry_hours')?.value);
  assert.equal(await stale.url(),base+form);
  assert.ok(host.url().endsWith('#redmine-companion-timer'));
  await button(host,'Не списывать').click();
  await preview(host,'timer-discard');
  assert.equal(await host.evaluate(()=>document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight),true);
  await host.keyboard.press('Escape');
  assert.deepEqual(await state(host),before);
  await button(host,'Не списывать').click();
  await button(host,'Назад').click();
  assert.deepEqual(await state(host),before);
  await button(host,'Не списывать').click();
  await button(host,'Удалить замер').click();
  await panel(host).getByText('Таймер остановлен').waitFor();
  assert.equal(await state(other),null);
  await stale.getByRole('button',{name:'Списать в Redmine'}).click();
  await panel(stale).getByText(/Списание недоступно/).waitFor();
  await stale.close();
  await host.close();
  assert.equal(logCount,0);
  assert.equal(startCount,2);
  assert.equal(status,'В работе');
  console.log('DISCARD_OK: cancel, Escape, confirm, old form blocked, no extra POST');
  await page.goto(base+issue);
  const restart=page.getByRole('link',{name:'Запустить таймер',exact:true});
  await restart.waitFor();
  await page.evaluate(()=>{window.originalOpen=window.open;window.open=()=>null});
  await restart.click();
  await panel(page).getByText(/Окно заблокировано/).waitFor();
  await button(page,'Пауза').click();
  await button(page,'Продолжить').click();
  await button(page,'Завершить').click();
  await button(page,'К списанию').click();
  await panel(page).getByRole('link',{name:'Открыть форму в новой вкладке'}).waitFor();
  await page.evaluate(()=>{window.open=window.originalOpen});
  host=await popup(button(page,'Открыть окно'));
  assert.equal(startCount,2);
  assert.equal(logCount,0);
  console.log('FALLBACK_OK: restart without status POST, popup blocked, recovery');
  const entry=await popup(button(host,'К списанию'));
  assert.equal(logCount,0);
  await entry.waitForFunction(()=>document.querySelector('#time_entry_hours')?.value);
  assert.ok(Number(await entry.locator('#time_entry_hours').inputValue()) >= 0.01);
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await panel(entry).getByText(/Redmine отклонил/).waitFor();
  const ready=await state(entry);
  assert.equal(ready.phase,'ready');assert.ok(ready.ms>0);
  outcome='lost';
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await panel(entry).getByText(/Ответ не получен/).waitFor();
  assert.equal((await state(other)).phase,'uncertain');
  await button(host,'Нет записи').waitFor();
  assert.equal(await button(host,'Не списывать').count(),0);
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await panel(entry).getByText(/Списание недоступно/).waitFor();
  assert.equal(logCount,2);
  host.once('dialog',dialog=>dialog.accept());
  await button(host,'Нет записи').click();
  await panel(host).getByText('Готово к списанию',{exact:true}).waitFor();
  assert.equal((await state(entry)).ms,ready.ms);
  outcome='ok';
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await entry.waitForURL('**/123/time_entries');
  assert.equal(logCount,3); assert.ok(Number(spent) >= 0.01);
  assert.equal(await state(other),null);
  assert.deepEqual(errors,[]);
  assert.equal(profileReads > 0,customHeader);
  if (customHeader) console.log('PROFILE_OK: own account resolved without a profile link in the page header');
  console.log('BROWSER_OK: confirmed start, 2 tabs, reload, pause, failure/ambiguity, successful manual log');
} finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }
