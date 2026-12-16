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
let status='открыто', statusId=1, assigned=false, assignCount=0, startCount=0, takeCount=0, logCount=0, outcome='reject', spent='';
const html=(main,flash='') => '<!doctype html><meta charset="utf-8"><title>Redmine — локальный стенд</title>'+
  '<meta name="csrf-token" content="synthetic-only">'+(customHeader ? '<header><span>Тестовая шапка</span></header>' : '<div id="loggedas"><a href="/users/7">Test</a></div>')+
  '<a class="my-account">Моя учётная запись</a><div id="content">'+flash+main+'</div>'+
  '<script src="/jquery.js"></script><script src="/select2.js"></script><script src="/shim.js"></script>'+
  '<script src="/companion.js"></script>';
const issuePage=()=>html('<div class="contextual"></div><div class="issue tracker-1 status-'+statusId+'"><div class="subject"><h3>'+(previewMode?'Проверить форму обратной связи':'Синтетическая задача &lt;img&gt;')+'</h3></div>'+
  '<div class="status"><div class="value">'+status+'</div></div><div class="assigned-to"><div class="value"><a href="/users/'+(assigned?'7':'8')+'">Test</a></div></div></div>'+
  '<form id="issue-form" method="POST" action="'+issue+'"><input name="_method" value="patch"><textarea name="issue[notes]">draft not for submission</textarea><div id="update"></div><select name="issue[status_id]" id="issue_status_id"><option value="1"' + (statusId===1?' selected':'') + '>New</option><option value="2"' + (statusId===2?' selected':'') + '>In Progress</option></select></form>');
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
  if(req.url?.startsWith('/issues/') && req.method==='POST' && !req.url.endsWith('/time_entries')) {
    const chunks=[];for await(const c of req)chunks.push(c);
    const body=Buffer.concat(chunks).toString();
    assert.ok(!body.includes('draft not for submission'));
    if(body.includes('name="issue[assigned_to_id]"\r\n\r\n7')) {
      assert.ok(!body.includes('name="issue[status_id]"'));
      assignCount++;
      if(assignCount===1)return reply(html('','<div id="errorExplanation">Отказ</div>'),'text/html',422);
      assigned=true;return redirect(issue);
    }
    if (body.includes('name="issue[status_id]"\r\n\r\n2')) {
      assert.ok(!body.includes('name="issue[notes]"') && !body.includes('name="issue[assigned_to_id]"') && !body.includes('name="time_entry[hours]"'));
      takeCount++;
      if (takeCount === 1) return reply(html('','<div id="errorExplanation">Отказ</div>'),'text/html',422);
      status='В работе';statusId=2;return redirect(issue);
    }
    startCount++;
    return reply(html('','<div id="errorExplanation">Unexpected status write</div>'),'text/html',422);
  }
  if(req.url===issue || req.url==='/issues/456')return reply(issuePage());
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
  const ctx=await browser.newContext({viewport:null});
  await ctx.route('**/*',route=>new URL(route.request().url()).origin===base ? route.continue() : route.abort());
  const page=await ctx.newPage(), other=await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-01-01T10:00:00Z'));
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
  await page.getByRole('link',{name:'Запустить таймер',exact:true}).waitFor();
  assert.equal(assigned,true);
  assert.equal(assignCount,2);
  assert.equal(await panel(other).isVisible(),false);
  console.log('ASSIGN_OK: localized card, strict CSP, failure and retry');
  const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('redmine-companion:timer:v1:7')));
  const newPage=async action=>{
    const opened=ctx.waitForEvent('page');
    await action.click();
    return opened;
  };
  const launch=p=>button(p,'Показать таймер');
  const pipOf=async (opener,action)=>{
    const pip=await newPage(action);
    await opener.waitForFunction(()=>window.documentPictureInPicture?.window?.document.querySelector('[data-companion-clock]'));
    assert.equal(pip.url(),'about:blank');
    return pip;
  };
  const preview=async(p,name)=>{
    if (previewMode) await panel(p).screenshot({path:'dist/v045-'+name+'.png'});
  };
  const browserSession=await browser.newBrowserCDPSession();
  const windowId=async tab=>{
    const session=await ctx.newCDPSession(tab);
    const {targetInfo:{targetId}}=await session.send('Target.getTargetInfo');
    await session.detach();
    return (await browserSession.send('Browser.getWindowForTarget',{targetId})).windowId;
  };

  const start=page.getByRole('link',{name:'Запустить таймер',exact:true});
  let pip=await pipOf(page,start);
  assert.equal(await panel(page).isVisible(),false);
  await launch(other).waitFor();
  assert.equal(await panel(other).locator('[data-companion-clock]').count(),0);
  assert.equal(ctx.pages().length,3);
  assert.equal(startCount,0);
  assert.equal(page.url(),base+issue);
  assert.match(await panel(pip).innerText(),previewMode ? /Проверить форму обратной связи/ : /Синтетическая задача <img>/);
  assert.equal(await start.isVisible(),false);
  assert.equal(await panel(pip).locator('img').count(),0);
  await preview(pip,'timer-running');
  const original=await state(page);
  await page.clock.setFixedTime(new Date(original.since+3601000));
  const issueLink=panel(pip).getByRole('link',{name:'Открыть задачу #123'});
  const issueTab=await newPage(issueLink);
  await issueTab.waitForURL(base+issue);
  assert.equal(await windowId(page),await windowId(issueTab));
  assert.equal(await issueTab.evaluate(()=>window.opener),null);
  assert.equal(await page.evaluate(()=>!!documentPictureInPicture.window),true);

  const fill=p=>p.locator('#redmine-companion-hours').getByRole('button',{name:'Заполнить',exact:true});
  const hours=p=>p.locator('input[name="time_entry[hours]"]');
  const reveal=p=>p.evaluate(()=>{
    document.querySelector('#update').innerHTML='<p><label for="time_entry_hours">Часы</label> <input id="time_entry_hours" name="time_entry[hours]" type="text"></p>';
  });
  const unrelated=await ctx.newPage();
  await unrelated.goto(base+'/issues/456');
  await reveal(unrelated);
  assert.equal(await fill(unrelated).isVisible(),false);
  await unrelated.close();
  assert.equal(await fill(issueTab).count(),0);
  await reveal(issueTab);
  await hours(issueTab).fill('2.25');
  await fill(issueTab).click();
  assert.equal(await hours(issueTab).inputValue(),'2.25');
  await issueTab.locator('#redmine-companion-hours [role=status]').getByText(/уже заполнено/).waitFor();
  await hours(issueTab).clear();
  await fill(issueTab).click();
  assert.equal(await hours(issueTab).inputValue(),'1.00');
  assert.equal(await issueTab.locator('textarea[name="issue[notes]"]').inputValue(),'draft not for submission');
  assert.equal(await issueTab.locator('select#issue_status_id').inputValue(),'1');
  assert.equal((await state(issueTab)).phase,'running');
  assert.equal(startCount,0);
  assert.equal(logCount,0);
  await button(pip,'Пауза').click();
  await button(pip,'Продолжить').waitFor();
  const frozen=await state(page);
  assert.equal(frozen.phase,'paused');
  assert.equal(frozen.ms,3601000);
  await preview(pip,'timer-paused');
  await page.clock.setFixedTime(new Date(original.since+10001000));
  await reveal(issueTab); // Replace an already initialized field, as Redmine can do.
  await fill(issueTab).click();
  assert.equal(await hours(issueTab).inputValue(),'1.00');
  assert.deepEqual(await state(issueTab),frozen);
  assert.equal(startCount,0);
  assert.equal(logCount,0);
  if (previewMode) await issueTab.locator('#issue-form #update').screenshot({path:'dist/v045-hours.png'});
  console.log('FILL_OK: running/paused, dynamic field, mismatched issue, protected existing value and no writes');

  await issueTab.goto(base+'/projects'); // A different tab can navigate.
  assert.equal(await page.evaluate(()=>!!documentPictureInPicture.window),true);
  await issueTab.close();
  await button(pip,'Скрыть').click();
  await launch(page).waitFor();
  assert.equal(pip.isClosed(),true);
  assert.deepEqual(await state(page),frozen);
  pip=await pipOf(page,launch(page));
  await button(pip,'Продолжить').click();
  await button(pip,'Пауза').waitFor();
  await page.reload(); // Chromium closes PiP when its opener navigates.
  assert.equal(pip.isClosed(),true);
  assert.equal((await state(page)).phase,'running');
  assert.equal((await state(page)).id,original.id);
  pip=await pipOf(other,launch(other));
  await button(pip,'Завершить').click();
  await button(pip,'Не списывать').waitFor();
  await preview(pip,'timer-decision');
  const before=await state(other);
  const stale=await newPage(panel(pip).getByRole('link',{name:'К списанию'}));
  await stale.waitForFunction(()=>document.querySelector('#time_entry_hours')?.value);
  assert.equal(stale.url(),base+form);
  assert.equal(await windowId(other),await windowId(stale));
  assert.equal(await stale.evaluate(()=>window.opener),null);
  assert.equal(await other.evaluate(()=>!!documentPictureInPicture.window),true);
  console.log('PIP_OK: direct start, trusted Hide/Restore, opener reload, task and form in normal tabs');

  await button(pip,'Не списывать').click();
  await preview(pip,'timer-discard');
  await pip.keyboard.press('Escape');
  assert.deepEqual(await state(other),before);
  await button(pip,'Не списывать').click();
  await button(pip,'Назад').click();
  assert.deepEqual(await state(other),before);
  await button(pip,'Не списывать').click();
  await button(pip,'Удалить замер').click();
  await panel(pip).getByText('Таймер остановлен').waitFor();
  assert.equal(await state(other),null);
  await stale.getByRole('button',{name:'Списать в Redmine'}).click();
  await panel(stale).getByText(/Списание недоступно/).waitFor();
  await stale.close();
  const closed=pip.waitForEvent('close');
  await button(pip,'Закрыть окно').click();
  await closed;
  assert.equal(logCount,0);
  assert.equal(startCount,0);
  assert.equal(status,'открыто');
  console.log('DISCARD_OK: cancel, Escape, confirm, old form blocked, no extra POST');

  await start.waitFor();
  await page.evaluate(()=>{
    Object.defineProperty(documentPictureInPicture,'requestWindow',{configurable:true,value:()=>Promise.reject(new Error('blocked'))});
  });
  await start.click();
  await panel(page).getByText(/не открыл окно/).waitFor();
  assert.equal((await state(page)).phase,'running');
  assert.equal(ctx.pages().length,2);
  assert.equal(await panel(page).getByRole('button',{name:'Пауза'}).count(),0);
  assert.equal(await panel(page).locator('[data-companion-clock]').count(),0);
  await page.evaluate(()=>{delete documentPictureInPicture.requestWindow});
  pip=await pipOf(page,launch(page));
  await page.clock.setFixedTime(new Date((await state(page)).since+45000));
  await button(pip,'Завершить').click();
  assert.equal(startCount,0);
  assert.equal(logCount,0);
  console.log('FALLBACK_OK: PiP rejection retains state with minimal restore only');

  const entry=await newPage(panel(pip).getByRole('link',{name:'К списанию'}));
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
  await button(pip,'Нет записи').waitFor();
  assert.equal(await button(pip,'Не списывать').count(),0);
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await panel(entry).getByText(/Списание недоступно/).waitFor();
  assert.equal(logCount,2);
  await reveal(page);
  await fill(page).waitFor({state:'hidden'});
  page.once('dialog',dialog=>dialog.accept());
  await button(pip,'Нет записи').click();
  await panel(pip).getByText('Готово к списанию',{exact:true}).waitFor();
  assert.equal((await state(entry)).ms,ready.ms);
  outcome='ok';
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await entry.waitForURL('**/123/time_entries');
  assert.equal(logCount,3); assert.ok(Number(spent) >= 0.01);
  assert.equal(await state(other),null);
  await fill(page).waitFor({state:'hidden'});
  await page.goto(base+issue);
  assert.equal(takeCount,0);
  const take=page.getByRole('link',{name:'Взять в работу',exact:true});
  await take.click();
  await panel(page).getByText(/не подтвердил переход/).waitFor();
  assert.equal(await state(page),null);
  assert.equal(statusId,1);
  pip=await pipOf(page,take);
  assert.equal(statusId,2);
  assert.equal(takeCount,2);
  assert.equal(startCount,0);
  assert.equal(logCount,3);
  assert.equal(await page.locator('textarea[name="issue[notes]"]').inputValue(),'draft not for submission');
  assert.equal(await page.locator('select#issue_status_id').inputValue(),'2');
  await take.waitFor({state:'hidden'});
  console.log('TAKE_OK: only explicit status submit, preserves draft, refusal and success');
  const notes=page.locator('textarea[name="issue[notes]"]');
  const comment=page.locator('.rc-comment');
  const cb=name=>comment.getByRole('button',{name,exact:true});
  await notes.fill('Проверено  снова ,без ошибок.');
  await cb('Грамматика').click();
  await comment.getByText('Проверено снова, без ошибок.',{exact:true}).waitFor();
  assert.equal(await notes.inputValue(),'Проверено  снова ,без ошибок.');
  await cb('Применить к черновику').click();
  assert.equal(await notes.inputValue(),'Проверено снова, без ошибок.');
  await cb('Отменить правку').click();
  assert.equal(await notes.inputValue(),'Проверено  снова ,без ошибок.');
  await notes.fill('На данный момент ошибок нет.');
  await cb('Формулировки').click();
  await comment.getByText('Сейчас ошибок нет.',{exact:true}).waitFor();
  await notes.fill('Правка пользователя!');
  await cb('Применить к черновику').waitFor({state:'hidden'});
  assert.equal(await notes.inputValue(),'Правка пользователя!');
  await notes.fill('Проверено ');
  await cb('Разметка').click();
  await cb('Применить к черновику').click();
  assert.equal(await notes.inputValue(),'Проверено');
  await notes.fill('Изменил после применения');
  assert.equal(await cb('Отменить правку').isDisabled(),true);
  await notes.clear();
  await cb('Грамматика').click();
  await comment.getByText(/Нужен комментарий/).waitFor();
  assert.equal(logCount,3);
  assert.equal(startCount,0);
  assert.equal(takeCount,2);
  console.log('COMMENT_OK: all modes, preview/apply/undo, later edit protected, validation, no POST');

  assert.deepEqual(errors,[]);
  assert.equal(profileReads > 0,customHeader);
  if (customHeader) console.log('PROFILE_OK: own account resolved without a profile link in the page header');
  console.log('BROWSER_OK: local start, PiP only, click-to-fill, failure/ambiguity, manual log');
} finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }
