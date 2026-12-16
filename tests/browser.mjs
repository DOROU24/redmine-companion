import assert from 'node:assert/strict';
import { readFile as read } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const base='http://127.0.0.1:8765';
const js=await read(new URL('../dist/redmine-companion.fixture.user.js',import.meta.url));
const jq=await read(new URL('../dist/jquery-fixture.js',import.meta.url));
const select2=await read(new URL('../dist/select2-fixture.js',import.meta.url));
const issue='/issues/123';
const openedFrom=issue+'?tab=history&issue_count=3#note-2';
const form=issue+'/time_entries/new';
let inlineCount=0, inlineOutcome='reject';
const ownTimeRows=[{id:500,user:{id:7},issue:{id:123},hours:1.25,comments:''}];
let nextTimeId=501;
const previewMode=process.argv.includes('--preview');
const customHeader=process.argv.includes('--custom-header');
let profileReads=0, activityCount=0, reportMode='ok';
let status='открыто', statusId=1, assigned=false, assignCount=0, startCount=0, takeCount=0, logCount=0, outcome='reject', spent='';
const html=(main,flash='') => '<!doctype html><meta charset="utf-8"><title>Redmine — локальный стенд</title>'+
  '<meta name="csrf-token" content="synthetic-only">'+(customHeader ? '<header><span>Тестовая шапка</span></header>' : '<div id="loggedas"><a href="/users/7">Test</a></div>')+
  '<a class="my-account">Моя учётная запись</a><div id="content">'+flash+main+'</div>'+
  '<script src="/jquery.js"></script><script src="/select2.js"></script><script src="/shim.js"></script>'+
  '<script src="/companion.js"></script>';
const issuePage=(flash='')=>html('<div class="contextual"></div><div class="issue tracker-1 status-'+statusId+'"><div class="subject"><h3>'+(previewMode?'Проверить форму обратной связи':'Синтетическая задача &lt;img&gt;')+'</h3></div>'+
  '<div class="status"><div class="value">'+status+'</div></div><div class="assigned-to"><div class="value"><a href="/users/'+(assigned?'7':'8')+'">Test</a></div></div></div>'+
  '<form id="issue-form" method="POST" action="'+issue+'"><input name="_method" value="patch"><textarea name="issue[notes]">draft not for submission</textarea><div id="update"></div><select name="issue[status_id]" id="issue_status_id"><option value="1"' + (statusId===1?' selected':'') + '>New</option><option value="2"' + (statusId===2?' selected':'') + '>In Progress</option></select><button>Сохранить задачу</button></form>',flash);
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
  const url = new URL(req.url,base);
  const key='a'.repeat(40);
  if (req.url==='/my/api_key') {
    if (reportMode==='unauthorized') return reply('<p>Вход</p>','text/html',401);
    return reply('<pre>'+key+'</pre>');
  }
  if (url.pathname==='/users/current.json') {
    assert.equal(req.headers['x-redmine-api-key'],key);
    return reply(JSON.stringify({user:{id:reportMode==='wrong-user'?8:7}}),'application/json');
  }
  if (url.pathname==='/activity') {
    assert.equal(req.headers['x-redmine-api-key'],undefined);
    assert.equal(url.searchParams.get('user_id'),'7');
    assert.equal(url.searchParams.get('show_issues'),'1');
    activityCount++;
    const second=url.searchParams.get('from')==='2026-01-01';
    const baseLink='/activity?user_id=7&amp;show_issues=1&amp;from=';
    return reply(html('<div id="activity"><dl>'+
      '<dt class="issue-note me"><a href="/issues/987#change-55">Задача с комментарием</a></dt><dd><span class="author"><a href="/users/7">Я</a></span></dd>'+
      '<dt><a href="/issues/321#change-6">Чужая задача</a></dt><dd><span class="author"><a href="/users/8">Другой пользователь</a></span></dd></dl></div>'+
      '<li class="previous page"><a href="'+baseLink+(second?'2025-12-01':'2026-01-01')+'">Предыдущая</a></li>'));
  }
  const project={id:1,name:'Синтетический проект'};
  const created={id:123,project,author:{id:7},subject:'Регистрация инцидента',created_on:'2026-01-01T10:00:00Z'};
  const ownNotes=[
    {id:55,user:{id:7},created_on:'2026-01-01T12:00:00Z',notes:'Проверен сценарий оплаты.',details:[{property:'attr',name:'status_id',old_value:'1',new_value:'2'}]},
    {id:56,user:{id:7},created_on:'2026-01-01T13:00:00Z',notes:'Внутренний черновой комментарий.',private_notes:true,details:[]},
    {id:57,user:{id:8},created_on:'2026-01-01T13:00:00Z',notes:'Чужой текст.',details:[]},
    {id:58,user:{id:7},created_on:'2026-01-02T13:00:00Z',notes:'За пределами периода.',details:[]}
  ];
  if (url.pathname==='/issues.json') {
    assert.equal(req.headers['x-redmine-api-key'],key);
    assert.equal(url.searchParams.get('author_id'),'7');
    assert.equal(url.searchParams.get('status_id'),'*');
    return reply(JSON.stringify({issues:[created,{...created,id:321,author:{id:9}}],offset:0,total_count:2}), 'application/json');
  }
  if (url.pathname==='/issue_statuses.json') {
    return reply(JSON.stringify({issue_statuses:[{id:1,name:'Открыто'},{id:2,name:'В работе'}]}),'application/json');
  }
  if (url.pathname==='/issues/987' && url.searchParams.get('tab')==='history') {
    return reply(html('<div id="change-55"><div id="note-4">Мой комментарий</div></div><div id="change-56"><div id="note-5">Внутренний</div></div>'));
  }
  if (url.pathname==='/issues/987.json' || url.pathname==='/issues/123.json') {
    assert.equal(req.headers['x-redmine-api-key'],key);
    assert.equal(url.searchParams.get('include'),'journals');
    if (reportMode==='partial' && url.pathname==='/issues/987.json') return reply('{}','application/json',403);
    const issue=url.pathname==='/issues/987.json'
      ? {id:987,project,subject:'Проверка оплаты',author:{id:8},journals:ownNotes} : {...created,journals:[]};
    return reply(JSON.stringify({issue}),'application/json');
  }
  if (url.pathname==='/time_entries.json' && url.searchParams.has('from')) {
    assert.equal(req.headers['x-redmine-api-key'],key);
    assert.equal(url.searchParams.get('user_id'),'7');
    assert.equal(url.searchParams.get('from'),'2026-01-01');
    assert.equal(url.searchParams.get('to'),'2026-01-01');
    const withIssue={id:101,user:{id:7},project,issue:{id:987},hours:1.75,spent_on:'2026-01-01',comments:'Тест оплаты'};
    const noIssue={id:102,user:{id:7},project,hours:.25,spent_on:'2026-01-01',comments:'Дежурство'};
    const offset=Number(url.searchParams.get('offset'));
    const time_entries=offset ? [noIssue,withIssue] : [withIssue,{...withIssue,id:103,user:{id:8},hours:5},{...withIssue,id:104,spent_on:'2026-01-02',hours:6}];
    return reply(JSON.stringify({time_entries,offset,total_count:5}),'application/json');
  }
  if (url.pathname==='/time_entries.json' && url.searchParams.has('issue_id')) {
    assert.equal(req.headers['x-redmine-api-key'],key);
    assert.equal(url.searchParams.get('issue_id'),'123');
    assert.equal(url.searchParams.get('user_id'),'7');
    return reply(JSON.stringify({time_entries:ownTimeRows,offset:0,total_count:ownTimeRows.length}),'application/json');
  }
  if(req.url?.startsWith('/time_entries.json'))return reply('{"time_entries":[]}', 'application/json');
  if(req.url?.startsWith('/issues/') && req.method==='POST' && !req.url.endsWith('/time_entries')) {
    const chunks=[];for await(const c of req)chunks.push(c);
    const body=Buffer.concat(chunks).toString();
    const inlineHours=body.match(/name="time_entry\[hours\]"\r\n\r\n([^\r\n]+)/)?.[1];
    if (inlineHours) {
      inlineCount++;
      assert.ok(body.includes('Отправка от пользователя'));
      if (inlineOutcome==='reject') return reply(issuePage('<div id="errorExplanation">Отказ</div>'),'text/html',422);
      if (inlineOutcome==='lost') {
        res.writeHead(200,{'Content-Type':'text/html','Content-Length':500});
        res.write('partial response');setTimeout(()=>res.destroy(),40);return;
      }
      if (inlineOutcome==='ok') ownTimeRows.push({id:nextTimeId++,user:{id:7},issue:{id:123},hours:Number(inlineHours),comments:''});
      return redirect(issue+'?inline-updated=1');
    }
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
  if(url.pathname===issue || req.url==='/issues/456')return reply(issuePage(url.searchParams.has('inline-updated')?'<div class="flash notice">Задача обновлена</div>':''));
  if(req.url===form)return reply(entryPage());
  if(req.url===issue+'/time_entries' && req.method==='POST'){
    logCount++;
    const chunks=[];for await(const c of req)chunks.push(c);
    spent=Buffer.concat(chunks).toString().match(/name="time_entry\[hours\]"\r\n\r\n([^\r\n]+)/)?.[1];
    if(outcome==='reject')return reply(entryPage('<div id="errorExplanation">Отказ</div>'),'text/html',422);
    if(outcome==='lost'){res.writeHead(200,{'Content-Type':'text/html','Content-Length':500});res.write('partial response');setTimeout(()=>res.destroy(),40);return;}
    if(outcome==='ok') ownTimeRows.push({id:nextTimeId++,user:{id:7},issue:{id:123},hours:Number(spent),comments:''});
    return redirect(issue+'/time_entries');
  }
  if(req.url===issue+'/time_entries')return reply(html('<div class="flash notice">Списано</div>'));
  return reply(html('<p>Локальный Redmine</p>'));
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(8765,'127.0.0.1',ok)});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:!process.argv.includes('--headed'),args:['--disable-background-networking']});
  const ctx=await browser.newContext({viewport:null,timezoneId:'Europe/Moscow'});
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
  const navigated=page.waitForEvent('framenavigated',frame=>frame===page.mainFrame());
  await assign.click();
  await navigated;
  await page.getByRole('link',{name:'Запустить таймер',exact:true}).waitFor();
  assert.equal(assigned,true);
  assert.equal(assignCount,2);
  assert.equal(await panel(other).isVisible(),false);
  console.log('ASSIGN_OK: localized card, strict CSP, failure and retry');
  const rawState=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('redmine-companion:timer:v1:7')));
  const state=async p=>{const s=await rawState(p);return s?.v===2?s.active:s;};
  const recovery=async p=>{const s=await rawState(p);return s?.v===2?s.recovery:null;};
  const noPip=async p=>assert.equal(await p.evaluate(()=>!!documentPictureInPicture.window),false);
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
    if (previewMode) await panel(p).screenshot({path:'dist/compact-'+name+'.png'});
  };
  const measure=async(pip,phase)=>{
    const view=await pip.evaluate(()=>{
      const body=document.querySelector('#redmine-companion-timer');
      const ctrl=[...body.querySelectorAll('button,a')].map(e=>{
        const r=e.getBoundingClientRect();
        return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight+0.5 &&
          r.right <= innerWidth+0.5 && r.width >= 24 && r.height >= 24;
      });
      return {width:innerWidth,height:innerHeight,horizontal:document.documentElement.scrollWidth>innerWidth,
        clipped:ctrl.includes(false),controls:ctrl.length,content:Math.ceil(body.getBoundingClientRect().height)};
    });
    assert.ok(view.width<=300 && view.height<=165,JSON.stringify(view));
    assert.equal(view.horizontal,false,JSON.stringify(view));
    assert.equal(view.clipped,false,phase+' '+JSON.stringify(view));
    assert.ok(view.controls>=4,phase+' '+JSON.stringify(view));
    console.log('COMPACT_'+phase+': '+JSON.stringify(view));
  };
  const browserSession=await browser.newBrowserCDPSession();
  const windowId=async tab=>{
    const session=await ctx.newCDPSession(tab);
    const {targetInfo:{targetId}}=await session.send('Target.getTargetInfo');
    await session.detach();
    return (await browserSession.send('Browser.getWindowForTarget',{targetId})).windowId;
  };

  const start=page.getByRole('link',{name:'Запустить таймер',exact:true});
  await page.goto(base+openedFrom);
  let pip=await pipOf(page,start);
  assert.equal(await panel(page).isVisible(),false);
  await launch(other).waitFor();
  assert.equal(await panel(other).locator('[data-companion-clock]').count(),0);
  assert.equal(ctx.pages().length,3);
  assert.equal(startCount,0);
  assert.equal(page.url(),base+openedFrom);
  assert.match(await panel(pip).innerText(),previewMode ? /Проверить форму обратной связи/ : /Синтетическая задача <img>/);
  assert.equal(await start.isVisible(),false);
  assert.equal(await panel(pip).locator('img').count(),0);
  await measure(pip,'RUNNING');
  await preview(pip,'timer-running');
  const original=await state(page);
  await page.clock.setFixedTime(new Date(original.since+3601000));
  const issueLink=panel(pip).getByRole('link',{name:'Открыть задачу #123'});
  const issueTab=await newPage(issueLink);
  await issueTab.waitForURL(base+openedFrom);
  assert.equal(page.url(),base+openedFrom);
  assert.equal((await state(page)).location,openedFrom);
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
  assert.equal((await state(issueTab)).phase,'running');
  assert.equal(logCount,0);
  assert.equal(inlineCount,0);
  const kbPause=button(pip,'Пауза');
  await kbPause.focus();
  assert.ok(await kbPause.evaluate(e=>e===e.ownerDocument.activeElement));
  await kbPause.press('Space');
  await button(pip,'Продолжить').waitFor();
  const frozen=await state(page);
  assert.equal(frozen.phase,'paused');
  assert.equal(frozen.ms,3601000);
  await measure(pip,'PAUSED');
  await preview(pip,'timer-paused');
  await page.clock.setFixedTime(new Date(original.since+10001000));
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
  await measure(pip,'READY');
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
  await measure(pip,'DISCARD');
  await preview(pip,'timer-discard');
  await pip.keyboard.press('Escape');
  assert.deepEqual(await state(other),before);
  await button(pip,'Не списывать').click();
  await button(pip,'Назад').click();
  assert.deepEqual(await state(other),before);
  await button(pip,'Не списывать').click();
  let closing=pip.waitForEvent('close');
  await button(pip,'Удалить замер').click();
  await closing;
  assert.equal(await state(other),null);
  await stale.getByRole('button',{name:'Списать в Redmine'}).click();
  await stale.getByText(/Списание недоступно/).waitFor();
  await stale.close();
  await panel(other).waitFor({state:'hidden'});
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

  let entry=await newPage(panel(pip).getByRole('link',{name:'К списанию'}));
  assert.equal(logCount,0);
  await entry.waitForFunction(()=>document.querySelector('#time_entry_hours')?.value);
  assert.ok(Number(await entry.locator('#time_entry_hours').inputValue()) >= 0.01);
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await entry.getByText(/Redmine отклонил/).waitFor();
  const ready=await state(entry);
  assert.equal(ready.phase,'ready');assert.ok(ready.ms>0);
  if (pip.isClosed()) pip=await pipOf(page,launch(page));
  outcome='lost';
  closing=pip.waitForEvent('close');
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await entry.getByText(/Ответ не получен/).waitFor();
  await closing;
  assert.equal((await state(other)).phase,'uncertain');
  await noPip(page);
  await other.reload(); // Raw v1 pending timer with no fillId, as v0.5.1 stored it.
  await button(other,'Проверить списание').waitFor();
  await noPip(other);
  pip=await pipOf(other,button(other,'Проверить списание'));
  await button(pip,'Нет записи').waitFor();
  await measure(pip,'UNCERTAIN');
  assert.equal(await button(pip,'Не списывать').count(),0);
  closing=pip.waitForEvent('close');
  await button(pip,'Скрыть').click();
  await closing;
  assert.deepEqual(await state(other),{...ready,phase:'uncertain'});
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await entry.getByText(/Списание недоступно/).waitFor();
  assert.equal(logCount,2);
  await reveal(page);
  await fill(page).waitFor({state:'hidden'});
  pip=await pipOf(other,button(other,'Проверить списание'));
  closing=pip.waitForEvent('close');
  await button(pip,'Нет записи').click();
  await closing;
  await button(other,'Вернуть замер').waitFor();
  assert.equal(await state(entry),null);
  assert.equal((await recovery(entry)).ms,ready.ms);
  assert.equal(logCount,2);
  await page.reload();
  await noPip(page);
  await start.waitFor();
  pip=await pipOf(page,start); // A parked measurement doesn't block the next timer.
  const second=await state(page);
  assert.notEqual(second.id,ready.id);
  assert.equal((await recovery(page)).id,ready.id);
  await button(pip,'Завершить').click();
  await button(pip,'Не списывать').click();
  closing=pip.waitForEvent('close');
  await button(pip,'Удалить замер').click();
  await closing;
  await button(page,'Вернуть замер').click();
  await launch(page).waitFor();
  await noPip(page);
  assert.equal((await state(entry)).ms,ready.ms);
  assert.notEqual((await state(entry)).id,ready.id);
  assert.equal(await recovery(entry),null);
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await entry.getByText(/Списание недоступно/).waitFor(); // Stale dedicated form did not write.
  await entry.close();
  pip=await pipOf(page,launch(page));
  outcome='ok';
  entry=await newPage(panel(pip).getByRole('link',{name:'К списанию'}));
  closing=pip.waitForEvent('close');
  await entry.getByRole('button',{name:'Списать в Redmine'}).click();
  await entry.waitForURL('**/123/time_entries');
  await closing;
  assert.equal(logCount,3); assert.ok(Number(spent) >= 0.01);
  assert.equal(await state(other),null);
  await fill(page).waitFor({state:'hidden'});
  await panel(page).waitFor({state:'hidden'});
  await panel(other).waitFor({state:'hidden'});
  await entry.close();
  console.log('QUIET_DEDICATED_OK: legacy pending + reload, X, park without POST, new timer, restore, stale form blocked, confirmed success clears all');
  // Inline hours are parked, and are not cleared by an issue-update banner alone.
  await page.goto(base+openedFrom);
  pip=await pipOf(page,start);
  const inlineIssue=await newPage(panel(pip).getByRole('link',{name:'Открыть задачу #123'}));
  await inlineIssue.waitForURL(base+openedFrom);
  assert.equal(await windowId(page),await windowId(inlineIssue));
  await page.clock.setFixedTime(new Date((await state(page)).since+4500000));
  await reveal(inlineIssue);
  await hours(inlineIssue).evaluate(el=>{el.type='number';el.max='0.5';});
  await fill(inlineIssue).click();
  await inlineIssue.getByText('Поле Redmine не приняло значение. Таймер не изменён.').waitFor();
  assert.equal(await hours(inlineIssue).inputValue(),'');
  assert.equal((await state(page)).phase,'running');
  assert.equal(pip.isClosed(),false);
  await reveal(inlineIssue); // A theme may replace the hours input dynamically.
  let closure=pip.waitForEvent('close');
  await fill(inlineIssue).click();
  await closure;
  assert.equal(await hours(inlineIssue).inputValue(),'1.25');
  const parked=await state(page);
  assert.equal(parked.phase,'filled');
  assert.equal(parked.ms,4500000);
  assert.equal(inlineCount,0);
  assert.equal(page.url(),base+openedFrom);
  await page.clock.setFixedTime(new Date(await page.evaluate(()=>Date.now())+3600000));
  await inlineIssue.reload();
  await reveal(inlineIssue);
  const restore=button(inlineIssue,'Вернуть замер');
  await restore.waitFor();
  assert.deepEqual(await state(other),parked);
  pip=await pipOf(inlineIssue,restore);
  assert.equal(await panel(pip).locator('[data-companion-clock]').innerText(),'01:15:00');
  const duplicateTab=await newPage(panel(pip).getByRole('link',{name:'Открыть задачу #123'}));
  await duplicateTab.waitForURL(base+openedFrom);
  await reveal(duplicateTab);
  closure=pip.waitForEvent('close');
  await fill(duplicateTab).click();
  await closure;
  await fill(inlineIssue).click();
  await inlineIssue.getByText('Подставлено: 1.25 ч. Замер остановлен; форма не отправлена.').waitFor();
  assert.equal(await hours(inlineIssue).inputValue(),'1.25');
  await inlineIssue.locator('textarea[name="issue[notes]"]').fill('Отправка от пользователя');
  await duplicateTab.locator('textarea[name="issue[notes]"]').fill('Отправка от пользователя');
  const inlineSubmit=p=>p.getByRole('button',{name:'Сохранить задачу',exact:true});
  await inlineSubmit(inlineIssue).click();
  await inlineIssue.getByText('Redmine отклонил форму. Черновик и замер сохранены.').waitFor();
  assert.equal((await state(page)).phase,'filled');
  assert.equal(await inlineIssue.locator('textarea[name="issue[notes]"]').inputValue(),'Отправка от пользователя');
  assert.equal(inlineCount,1);
  inlineOutcome='ok';
  await inlineSubmit(inlineIssue).click();
  await inlineIssue.waitForURL(base+issue+'?inline-updated=1');
  assert.equal(await state(page),null);
  assert.equal(inlineCount,2);
  await inlineSubmit(duplicateTab).click();
  await duplicateTab.getByText(/Замер изменился. Очисти часы/).waitFor();
  assert.equal(inlineCount,2);
  await duplicateTab.close();
  await inlineIssue.close();

  pip=await pipOf(page,start);
  await page.clock.setFixedTime(new Date((await state(page)).since+4500000));
  await reveal(page);
  closure=pip.waitForEvent('close');
  await fill(page).click();
  await closure;
  await page.locator('textarea[name="issue[notes]"]').fill('Отправка от пользователя');
  inlineOutcome='notice';
  await inlineSubmit(page).click();
  await page.waitForURL(base+issue+'?inline-updated=1');
  const unknown=await state(page);
  assert.equal(unknown.phase,'uncertain');
  assert.equal(unknown.ms,4500000);
  assert.equal(inlineCount,3);
  assert.equal(ownTimeRows.length,3);
  await noPip(page);
  await other.reload();
  await button(other,'Проверить списание').waitFor();
  await noPip(other);
  pip=await pipOf(other,button(other,'Проверить списание'));
  closing=pip.waitForEvent('close');
  await button(pip,'Нет записи').click();
  await closing;
  await button(page,'Вернуть замер').waitFor();
  assert.equal((await recovery(other)).ms,unknown.ms);
  await button(page,'Вернуть замер').click();
  await launch(page).waitFor();
  await noPip(page);
  pip=await pipOf(other,launch(other));
  await reveal(page);
  const lostClosure=pip.waitForEvent('close');
  await fill(page).click();
  await lostClosure;
  await page.locator('textarea[name="issue[notes]"]').fill('Отправка от пользователя');
  inlineOutcome='lost';
  await inlineSubmit(page).click();
  await page.getByText(/Ответ не получен. Перед повтором обязательно проверь журнал Redmine./).first().waitFor();
  assert.equal((await state(other)).phase,'uncertain');
  assert.equal(inlineCount,4);
  await inlineSubmit(page).click();
  await page.getByText(/повторная отправка может создать дубль/).waitFor();
  assert.equal(inlineCount,4);
  await noPip(page);
  await noPip(other);
  await button(page,'Проверить списание').waitFor();
  pip=await pipOf(page,button(page,'Проверить списание'));
  closing=pip.waitForEvent('close');
  await button(pip,'Уже списано').click();
  await closing;
  await page.waitForFunction(()=>!localStorage.getItem('redmine-companion:timer:v1:7'));
  assert.equal(await state(page),null);
  assert.equal(await recovery(page),null);
  await panel(other).waitFor({state:'hidden'});
  await page.reload();
  await panel(page).waitFor({state:'hidden'});
  await noPip(page);
  assert.equal(inlineCount,4);
  console.log('FILL_OK: exact original URL, invalid/occupied field no change, cross-tab hide, freeze, reload, rejection, positive new-record proof, stale submit blocked, generic notice/lost response retained');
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

  await button(pip,'Скрыть').click();
  const openReport=page.getByRole('button',{name:'Отчёт о смене',exact:true});
  await openReport.click();
  const report=page.getByRole('dialog',{name:'Отчёт о смене'});
  assert.deepEqual(await report.locator('input[type=date]').evaluateAll(inputs=>inputs.map(e=>e.value)),['2026-01-01','2026-01-01']);
  const text=report.locator('#rc-report-draft');
  const get=report.getByRole('button',{name:'Получить данные'});
  await get.click();
  await text.waitFor();
  assert.equal(activityCount,2);
  assert.match(await text.inputValue(),/Регистрация инцидента/);
  assert.match(await text.inputValue(),/https?:\/\/127\.0\.0\.1:8765\/issues\/987#note-4/);
  assert.match(await text.inputValue(),/Проверен сценарий оплаты/);
  assert.match(await text.inputValue(),/Изменён статус: Открыто → В работе/);
  assert.match(await text.inputValue(),/Итого списано: 2 ч/);
  assert.doesNotMatch(await text.inputValue(),/Чужой текст|Чужая задача|Внутренний черновой|За пределами периода/);
  assert.equal(await report.getByRole('link',{name:'К комментарию'}).first().getAttribute('href'),base+'/issues/987#note-4');
  const pay=report.getByRole('checkbox',{name:/Тест оплаты/});
  await pay.uncheck();
  assert.match(await text.inputValue(),/Итого списано: 0,25 ч/);
  assert.doesNotMatch(await text.inputValue(),/Тест оплаты/);
  await text.fill('Ручной текст');
  await pay.check();
  assert.equal(await text.inputValue(),'Ручной текст');
  const copy=report.getByRole('button',{name:'Скопировать'});
  assert.equal(await copy.isDisabled(),true);
  page.once('dialog',d=>d.accept());
  await report.getByRole('button',{name:'Пересобрать текст'}).click();
  assert.match(await text.inputValue(),/Итого списано: 2 ч/);
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.testCopied=text;}}});
  });
  await text.fill((await text.inputValue())+'\nПроверено вручную.');
  await copy.click();
  await report.getByText('Готовый отчёт скопирован.').waitFor();
  assert.equal(await page.evaluate(()=>window.testCopied),await text.inputValue());
  if (previewMode) await report.screenshot({path:'dist/v050-report.png'});
  await report.getByRole('button',{name:'Закрыть'}).click();
  reportMode='partial';
  await openReport.click();
  await get.click();
  await report.getByText(/История 1 задач недоступна/).waitFor();
  assert.match(await text.inputValue(),/Итого по доступным включённым записям: 2 ч/);
  assert.doesNotMatch(await text.inputValue(),/Проверен сценарий оплаты/);
  await report.getByRole('button',{name:'Закрыть'}).click();
  reportMode='unauthorized';
  await openReport.click();
  await get.click();
  await report.getByText(/Проверь вход в Redmine/).waitFor();
  assert.equal(await text.isVisible(),false);
  await report.getByRole('button',{name:'Закрыть'}).click();
  reportMode='wrong-user';
  await openReport.click();
  await get.click();
  await report.getByText(/аккаунт изменились/).waitFor();
  assert.equal(await text.isVisible(),false);
  assert.equal(takeCount,2);
  assert.equal(logCount,3);
  assert.equal(startCount,0);
  console.log('REPORT_OK: own account/session, dates, pagination, #note, dedup and hours, edit/exclude/copy, unavailable sources, no POST');
  assert.deepEqual(errors,[]);
  assert.equal(profileReads > 0,customHeader);
  if (customHeader) console.log('PROFILE_OK: own account resolved without a profile link in the page header');
  console.log('BROWSER_OK: local start, PiP only, click-to-fill, failure/ambiguity, manual log');
} finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }
