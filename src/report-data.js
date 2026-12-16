// Read-only Redmine transport; no unbounded scans, external requests or storage.
const CompanionReportData = (() => {
  const M=CompanionReport;
  const PAGE=50, MAX_PAGES=4, ACTIVITIES=5, MAX_ISSUES=24;
  function endpoint(origin,path,params={}) {
    if (!/^\/(?:my\/api_key|users\/current\.json|time_entries\.json|issue_statuses\.json|issues(?:\/[1-9]\d*)?\.json|issues\/[1-9]\d*|activity)$/.test(path)) {
      throw Error('Недопустимый источник отчёта.');
    }
    const url=new URL(path,origin);
    url.search=new URLSearchParams(params);
    return url;
  }
  async function fetchData(url,type,signal,apiKey) {
    const headers={Accept:type==='json'?'application/json':'text/html'};
    if (apiKey) headers['X-Redmine-API-Key']=apiKey;
    let response;
    try {
      response=await fetch(url,{
        method:'GET',mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',
        signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),headers
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw Error('Нет ответа или требуется вход в Redmine.');
    }
    if (!response.ok) {
      if ([401,403].includes(response.status)) throw Error('Нет доступа. Проверь вход в Redmine и разрешения.');
      throw Error('Источник недоступен (HTTP '+response.status+').');
    }
    if (!response.headers.get('Content-Type')?.toLowerCase().includes(type==='json'?'application/json':'text/html')) {
      throw Error('Redmine вернул неожиданный тип страницы.');
    }
    if (type==='json') {
      try { return await response.json(); } catch { throw Error('Redmine вернул некорректный JSON.'); }
    }
    // A disconnected template is inert: no scripts or rendered remote media.
    const parsing=document.createElement('template');
    parsing.innerHTML=await response.text();
    return parsing.content;
  }
  function paginationValue(value) {
    return Number.isSafeInteger(value) && value>=0 ? value : null;
  }
  async function pages(get,field,path,params) {
    const data=[], keys=new Set();
    let offset=0;
    for (let i=0;i<MAX_PAGES;i++) {
      let payload;
      try { payload=await get(path,{...params,limit:PAGE,offset}); }
      catch (error) { return {data,ok:i>0,warning:error.message}; }
      const batch=payload?.[field];
      if (!Array.isArray(batch)) return {data,ok:i>0,warning:'Не получен список '+field+'.'};
      for (const entry of batch) {
        const id=M.numericId(entry?.id);
        if (!id || keys.has(id)) continue;
        keys.add(id);
        data.push(entry);
      }
      const total=paginationValue(payload.total_count), receivedOffset=paginationValue(payload.offset);
      if (receivedOffset!==null && receivedOffset!==offset) {
        return {data,ok:true,warning:'Redmine не подтвердил смещение страницы.'};
      }
      offset+=batch.length;
      if (total!==null && offset>=total) return {data,ok:true};
      if (!batch.length) return {data,ok:true,warning:total ? 'Redmine завершил выдачу раньше ожидаемого.' : 'Размер списка не подтверждён.'};
      if (total===null) return {data,ok:true,warning:'Redmine не вернул сведения о полноте списка.'};
    }
    return {data,ok:true,warning:'Достигнут предел '+MAX_PAGES+' страниц на источник.'};
  }
  function exactHref(anchor,origin,path) {
    const href=anchor?.getAttribute('href');
    if (!href) return null;
    try {
      const url=new URL(href,new URL(path,origin));
      return url.origin===origin ? url : null;
    } catch { return null; }
  }
  async function activity(readHtml,origin,user,range) {
    const ids=new Set(), links={};
    let from=M.shiftDay(range.to,2), warning;
    for (let i=0;i<ACTIVITIES;i++) {
      let html;
      try { html=await readHtml('/activity',{user_id:user,from,show_issues:'1'}); }
      catch (error) { warning=error.message; break; }
      const activity=html.querySelector('#activity');
      if (!activity) { warning='Лента активности не распознана.'; break; }
      for (const dt of activity.querySelectorAll('dt')) {
        const dd=dt.nextElementSibling;
        const author=dd?.matches('dd') && exactHref(dd.querySelector('.author a[href]'),origin,'/activity');
        if (author?.pathname!=='/users/'+user && !dt.classList.contains('me')) continue;
        for (const a of dt.querySelectorAll('a[href]')) {
          const url=exactHref(a,origin,'/activity');
          const issueId=url?.pathname.match(/^\/issues\/([1-9]\d*)\/?$/)?.[1];
          if (!issueId) continue;
          ids.add(issueId);
          const journal=url.hash.match(/^#change-([1-9]\d*)$/)?.[1];
          if (journal) links[issueId+':'+journal]=url.hash;
        }
      }
      const previous=exactHref(html.querySelector('li.previous.page a[href], a[rel=prev][href]'),origin,'/activity');
      const earlier=previous?.searchParams.get('from');
      if (previous?.pathname!=='/activity' || !earlier || M.shiftDay(earlier,0)!==earlier || earlier>=from) {
        warning='Не удалось подтвердить, какой период покрывает лента.';
        break;
      }
      if (earlier<M.shiftDay(range.from,-2)) return {ids,links};
      from=earlier;
    }
    return {ids,links,warning:warning || 'Достигнут предел страниц ленты активности.'};
  }
  async function parallel(items,handler) {
    let next=0;
    await Promise.all(Array.from({length:Math.min(3,items.length)},async ()=>{
      while (next<items.length) await handler(items[next++]);
    }));
  }
  async function openReader({origin,user,signal}) {
    if (!M.numericId(user)) throw Error('Не удалось определить текущий аккаунт Redmine.');
    const make=(key=null)=>({
      html:(path,params)=>fetchData(endpoint(origin,path,params),'html',signal),
      json:(path,params)=>fetchData(endpoint(origin,path,params),'json',signal,key)
    });
    let key;
    try {
      const page=await make().html('/my/api_key');
      const matches=[...new Set([...page.querySelectorAll('pre')].map(e=>e.textContent.trim()).filter(v=>/^[a-z0-9]{40}$/i.test(v)))];
      if (matches.length!==1) throw Error('Redmine не показал API-ключ в настройках аккаунта.');
      key=matches[0];
    } catch (error) { throw Error('Нужен доступ к REST API текущего аккаунта. '+error.message); }
    const {html,json}=make(key);
    const identity=await json('/users/current.json');
    if (M.numericId(identity?.user?.id)!==user) throw Error('Сессия или аккаунт изменились. Обнови страницу Redmine.');
    return {html,json};
  }
  async function collect({origin,user,range,signal}) {
    const {html,json}=await openReader({origin,user,signal});
    // The creation query uses a two-day margin in either timezone. The actual
    // inclusion check below uses browser-local days and an exact author id.
    const [time, created, feed] = await Promise.all([
      pages(json,'time_entries','/time_entries.json',{user_id:user,from:range.from,to:range.to}),
      pages(json,'issues','/issues.json',{author_id:user,status_id:'*',
        created_on:'><'+M.shiftDay(range.from,-2)+'|'+M.shiftDay(range.to,2),sort:'created_on:desc'}),
      activity(html,origin,user,range)
    ]);
    const warnings=[];
    if (time.warning) warnings.push('Трудозатраты: '+time.warning);
    if (created.warning) warnings.push('Созданные задачи: '+created.warning);
    if (feed.warning) warnings.push('Лента активности: '+feed.warning+' Комментарии и статусы могут быть неполными.');
    const ownTime=time.data.filter(e=>M.numericId(e?.user?.id)===user && M.inPeriod(e.spent_on,range));
    const ownCreates=created.data.filter(e=>M.numericId(e?.author?.id)===user && M.inPeriod(e.created_on,range,true));
    const keys=new Set([...feed.ids]);
    for (const e of [...ownCreates.map(it=>it.id),...ownTime.map(it=>it.issue?.id)]) {
      const id=M.numericId(e);
      if (id) keys.add(id);
    }
    if (keys.size>MAX_ISSUES) warnings.push('Истории задач: проверено не больше '+MAX_ISSUES+' карточек. Комментарии и статусы могут быть неполными.');
    const details=[], anchors={...feed.links};
    let historyMissing=0, noteAnchorMissing=0;
    await parallel([...keys].slice(0,MAX_ISSUES),async id=>{
      let value;
      try { value=(await json('/issues/'+id+'.json',{include:'journals'}))?.issue; }
      catch { historyMissing++; return; }
      if (M.numericId(value?.id)!==id || !Array.isArray(value.journals)) { historyMissing++; return; }
      details.push(value);
      const notes=value.journals.filter(j=>M.numericId(j?.user?.id)===user && M.inPeriod(j.created_on,range,true) && M.clean(j.notes));
      if (!notes.length) return;
      let page;
      try { page=await html('/issues/'+id,{tab:'history'}); } catch {}
      for (const note of notes) {
        const journalId=M.numericId(note.id);
        if (!journalId) continue;
        const key=id+':'+journalId;
        const wrapper=page?.getElementById('change-'+journalId);
        const child=wrapper?.querySelector('[id^="note-"]');
        if (/^note-\d+$/.test(child?.id ?? '')) anchors[key]='#'+child.id;
        else if (wrapper) anchors[key]='#change-'+journalId;
        else if (!anchors[key]) noteAnchorMissing++;
      }
    });
    if (signal.aborted) throw Error('Сбор отменён.');
    if (historyMissing) warnings.push('История '+historyMissing+' задач недоступна или не содержит журналов.');
    if (noteAnchorMissing) warnings.push('Для '+noteAnchorMissing+' комментариев не удалось проверить адрес; оставлена ссылка на задачу.');
    const statuses={};
    if (details.some(i=>i.journals.some(j=>Array.isArray(j?.details) && j.details.some(d=>d?.name==='status_id')))) {
      try {
        const result=await json('/issue_statuses.json');
        for (const status of (Array.isArray(result?.issue_statuses)?result.issue_statuses:[])) {
          const id=M.numericId(status.id);
          if (id) statuses[id]=status.name;
        }
      } catch {
        warnings.push('Имена статусов недоступны; показаны их номера.');
      }
    }
    const rows=M.rowsOf({user,range,time:ownTime,issues:ownCreates,details,anchors,statuses});
    return {rows,range,origin,warnings,partial:warnings.length>0,timeKnown:time.ok};
  }
  return {collect,openReader};
})();
