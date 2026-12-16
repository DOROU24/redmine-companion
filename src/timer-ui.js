// Browser bridge. No automatic time entries, all requests same-origin.
const companionBrowser = (() => {
  const C = CompanionTimer;
  let storage, mount, pip, pipMount, account, beginning, syncHours, note = '';
  let startLink, starting = false, opening;
  const unavailable = 'Chrome не открыл окно поверх остальных. Замер не потерян: попробуй «Показать таймер» ещё раз.';
  const noPip = 'Этот браузер не поддерживает окно поверх остальных. Замер сохранён в этом браузере.';
  function stylePanel(d) {
    const style = d.createElement('style');
    style.textContent = companionResource('timer_CSS');
    d.head.append(style);
  }
  async function openPip() {
    if (pip && !pip.closed) { pip.focus(); return; }
    if (opening) return opening;
    const api = window.documentPictureInPicture;
    if (!api) throw Error(noPip);
    const task = async () => {
      // requestWindow must run in the same gesture, before waiting for storage.
      let opened;
      try { opened = await api.requestWindow({width:288,height:150,preferInitialWindowPlacement:true}); }
      catch { throw Error(unavailable); }
      pip=opened;
      const d = opened.document;
      d.title = 'Таймер Redmine';
      d.documentElement.lang = 'ru';
      d.body.classList.add('rc-pip-shell');
      stylePanel(d);
      pipMount=d.createElement('main');
      pipMount.id='redmine-companion-timer';
      pipMount.setAttribute('aria-label','Таймер Redmine');
      d.body.append(pipMount);
      opened.addEventListener('pagehide',()=>{
        if (pip===opened) {pip=null; pipMount=null; render();}
      },{once:true});
      if (note === unavailable || note === noPip) note = '';
      render();
    };
    opening = task();
    try { await opening; } finally { opening = null; }
  }
  const issuePath = id => '/issues/' + id;
  const trackedLocation = id => C.issueLocation(location.href,id,location.origin);
  const timePath = id => issuePath(id) + '/time_entries/new';
  function userLinkId(link) {
    const href=link?.getAttribute('href');
    if (!href) return null;
    const url=new URL(href,location.origin);
    return url.origin===location.origin ? url.pathname.match(/^\/users\/([1-9]\d*)\/?$/)?.[1] || null : null;
  }
  function userId(d) {
    for (const selector of ['#loggedas a[href]', '#account a.user[href]', '#top-menu .user-menu a.user[href]']) {
      const ids=[...new Set([...d.querySelectorAll(selector)].map(userLinkId).filter(Boolean))];
      if (ids.length===1) return ids[0];
      if (ids.length>1) return null;
    }
    return null;
  }
  async function resolveAccount() {
    const linked = userId(document);
    if (linked) return linked;
    // Standard HTML profile is tied to the current session, not the current issue or assignee.
    // The REST endpoint in recent Redmine uses a separate API session; never read an API key here.
    const response = await fetch('/users/current', {
      credentials:'same-origin', mode:'same-origin', cache:'no-store', signal:AbortSignal.timeout(6000),
      headers:{Accept:'text/html'}
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return null;
    const url=new URL(response.url);
    if (url.origin!==location.origin || !/^\/users\/(?:current|[1-9]\d*)\/?$/.test(url.pathname)) return null;
    const page=new DOMParser().parseFromString(await response.text(),'text/html');
    if (errors(page)) return null;
    if (url.pathname !== '/users/current' && url.pathname !== '/users/current/') {
      const id=url.pathname.match(/^\/users\/([1-9]\d*)\/?$/)?.[1];
      if (id) return id;
    }
    const headerId=userId(page);
    if (headerId) return headerId;
    const ids=[...new Set([...page.querySelectorAll('#content table.issue-report a[href]')].map(link=>{
      const target=new URL(link.getAttribute('href'),location.origin);
      if (target.origin!==location.origin || target.pathname!=='/issues') return null;
      const author=target.searchParams.get('author_id');
      return author && /^[1-9]\d*$/.test(author) ? author : null;
    }).filter(Boolean))];
    return ids.length===1 ? ids[0] : null;
  }
  const assignee = d => userLinkId(d.querySelector('div.assigned-to > div.value a[href]'));
  function statusId(d) {
    const cls=d.querySelector('#content div.issue')?.className || '';
    const id=cls.match(/(?:^|\s)status-(\d+)(?:\s|$)/)?.[1] ||
      d.querySelector('select#issue_status_id option[selected]')?.value;
    if (id && /^\d+$/.test(id)) return Number(id);
    const label=d.querySelector('div.status > div.value')?.textContent?.trim().toLowerCase();
    return ({new:1,'открыто':1,'новая':1,'новый':1,'in progress':2,'в работе':2,'в процессе':2})[label] || null;
  }
  const user = () => account;
  function ready() {
    if (!beginning) beginning = (async () => {
      try { account = await resolveAccount(); } catch { account = null; }
      if (!account) {
        if (/^\/issues\/[1-9]\d*\/?$/.test(location.pathname)) {
          mountPanel();
          notify('Companion не смог определить текущего пользователя. Обнови страницу после входа в Redmine.');
        }
        return null;
      }
      init();
      return account;
    })();
    return beginning;
  }
  function mountPanel() {
    if (mount) return;
    stylePanel(document);
    mount = document.createElement('section');
    mount.id = 'redmine-companion-timer';
    mount.setAttribute('aria-label','Таймер Redmine');
    mount.className = 'rc-dock';
    document.body.append(mount);
  }
  function bindStart(link) {
    startLink = link;
    render();
  }
  function init() {
    if (storage || !user()) return;
    storage=C.store(localStorage,navigator.locks,user(),{emit:render});
    mountPanel();
    window.addEventListener('storage', e => { if (e.key === storage.key || e.key === null) render(); });
    window.addEventListener('pageshow',render);
    setInterval(() => {
      const clock=pipMount?.querySelector('[data-companion-clock]');
      if (clock) refreshClock(clock);
    },250);
    syncHours = prepareIssueHours();
    prepareTimeForm();
    render();
  }
  function refreshClock(el) {
    try {
      const s = storage.read();
      if (s) {
        const value = C.clock(C.elapsed(s, Date.now()));
        if (el.textContent !== value) el.textContent = value;
      }
    } catch { el.textContent = '—'; }
  }
  function notify(message) { note = message; render(); }
  function safe(action) {
    return async event => {
      if (!event.isTrusted) return;
      try { await action(event); } catch (error) { notify(error.message || 'Операция не выполнена'); }
    };
  }
  function render() {
    if (!mount) return;
    let s;
    try { s = storage?.read(); } catch { note = 'Не удалось прочитать состояние таймера; данные не удалены.'; }
    if (startLink) startLink.style.display = s ? 'none' : '';
    syncHours?.();
    const floating = pipMount && pip && !pip.closed;
    mount.hidden = floating || (!s && !note);
    renderPanel(mount,s,false);
    if (floating) renderPanel(pipMount,s,true);
  }
  const glyphs = {
    pause:'M8 5v14M16 5v14', play:'M6 4l13 8-13 8Z', finish:'M5 12l5 5L20 6',
    open:'M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5',
    popup:'M3 5h18v14H3ZM12 11h6v5h-6Z', close:'M6 6l12 12M18 6L6 18', hide:'M5 12h14'
  };
  function renderPanel(root,s,floating) {
    const d = root.ownerDocument;
    const hadFocus = root.contains(d.activeElement);
    root.replaceChildren();
    function add(parent,tag,cls,text) {
      const el = d.createElement(tag);
      el.className='rc-'+cls;
      if (text) el.textContent=text;
      parent.append(el);
      return el;
    }
    function icon(parent,key) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg=d.createElementNS(ns,'svg'), path=d.createElementNS(ns,'path');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      path.setAttribute('d',glyphs[key]);
      svg.append(path);
      parent.prepend(svg);
    }
    function btn(to,text,action,cls='secondary',glyph) {
      const b=add(to,'button',cls,text);
      b.type='button';
      if (glyph) icon(b,glyph);
      b.addEventListener('click',safe(action));
      return b;
    }
    function link(to,text,path,cls='link') {
      const a=add(to,'a',cls,text);
      a.href=location.origin+path;
      a.target='_blank';
      a.rel='noopener';
      return a;
    }
    function change(op) {
      return () => {
        note='';
        return storage.lock(t => t.update(op,s));
      };
    }
    function confirmDiscard(show) {
      root.dataset.discard=show ? s.id : '';
      render();
      root.querySelector(show ? '.rc-back' : '.rc-skip')?.focus();
    }
    if (!s || s.phase !== 'ready') delete root.dataset.discard;
    const confirming=s && s.phase==='ready' && root.dataset.discard===s.id;
    root.onkeydown=e=>{
      if (e.key==='Escape' && confirming) {
        e.preventDefault();
        confirmDiscard(false);
      }
    };
    const card=add(root,'div',floating ? 'window' : 'mini');
    const label={running:'Отсчёт идёт',paused:'Пауза',ready:'Готово к списанию',uncertain:'Проверь списание'}[s?.phase];
    card.dataset.phase=s?.phase || 'idle';
    if (!floating) {
      if (s) {
        const launch=btn(card,'Показать таймер',openPip,'launch','popup');
        launch.title=label+' · #'+s.issue;
      }
    } else if (s) {
      const top=add(card,'div','top');
      const source=C.issueLocation(s.location,s.issue,location.origin) ?? issuePath(s.issue);
      const issue=link(top,'#'+s.issue,source,'link rc-issue');
      issue.setAttribute('aria-label','Открыть задачу #'+s.issue);
      issue.title='Открыть задачу #'+s.issue+' в новой вкладке'+(s.title ? ': '+s.title : '');
      icon(issue,'open');
      const title=add(top,'div','title',s.title);
      if (s.title) title.title=s.title;
      const hide=btn(top,'',()=>d.defaultView.close(),'quiet','hide');
      hide.setAttribute('aria-label','Скрыть');
      hide.title='Скрыть таймер, не сбрасывая время';
      const metric=add(card,'div','metric');
      const timer=add(metric,'div','clock',C.clock(C.elapsed(s,Date.now())));
      timer.dataset.companionClock='';
      timer.setAttribute('role','timer');
      add(metric,'span','status',label);
      if (confirming) card.dataset.review='discard';
      if (confirming) {
        add(card,'div','help','Удалить замер? Время не спишется, статус задачи не изменится.').setAttribute('role','alert');
      } else if (s.phase==='uncertain') {
        add(card,'div','help','Сначала проверь журнал трудозатрат в Redmine.');
      }
      const row=add(card,'div','row');
      if (s.phase==='running' || s.phase==='paused') {
        if (s.phase==='running') btn(row,'Пауза',change('pause'),'primary','pause');
        else btn(row,'Продолжить',change('resume'),'primary','play');
        btn(row,'Завершить',change('finish'),'secondary','finish');
      } else if (confirming) {
        btn(row,'Назад',()=>confirmDiscard(false),'back');
        btn(row,'Удалить замер',change('discard'),'danger');
      } else if (s.phase==='ready') {
        const entry=link(row,'К списанию',timePath(s.issue),'link rc-primary');
        entry.title='Открыть форму списания в новой вкладке';
        icon(entry,'open');
        btn(row,'Не списывать',()=>confirmDiscard(true),'skip');
      } else if (s.phase==='uncertain') {
        btn(row,'Уже списано',() => {
          if (window.confirm('В Redmine уже есть запись времени для этой работы?')) return change('saved')();
        });
        btn(row,'Нет записи',() => {
          if (window.confirm('Проверь журнал Redmine. Подтверждаешь, что запись не появилась?')) return change('retryAfterReview')();
        });
      }
      if (hadFocus && !confirming) row.querySelector('button,a')?.focus();
    } else if (starting && !note) {
      add(card,'div','empty','Запускаем таймер…');
    } else {
      add(card,'div','empty','Таймер остановлен');
      add(card,'div','help','Новый отсчёт можно начать из задачи в Redmine.');
      btn(card,'Закрыть окно',()=>d.defaultView.close(),'secondary','close');
    }
    if (note) {
      const message=add(card,'div','note',note);
      message.setAttribute('role','status');
      btn(message,'',()=>notify(''),'quiet','close').setAttribute('aria-label','Закрыть уведомление');
    }
  }
  async function submit(form, opts = {}) {
    if (!form) throw Error('Форма редактирования Redmine недоступна. Проверь права на задачу.');
    const url = new URL(form.action, location.href);
    if (url.origin !== location.origin || form.method.toLowerCase() !== 'post' || !opts.path.test(url.pathname)) {
      throw Error('Неожиданный адрес формы Redmine; запрос не отправлен');
    }
    const original = opts.submitter ? new FormData(form,opts.submitter) : new FormData(form);
    const body = opts.issueFields ? new FormData() : original;
    if (opts.issueFields) {
      for (const key of ['_method','authenticity_token','utf8','lock_version','issue[lock_version]']) {
        for (const value of original.getAll(key)) body.append(key,value);
      }
      if (!body.has('authenticity_token')) {
        const csrf = document.querySelector('meta[name=csrf-token]')?.content;
        if (csrf) body.set('authenticity_token',csrf);
      }
      for (const [key,value] of Object.entries(opts.issueFields)) body.set(key,value);
    }
    const response = await fetch(url,{method:'POST',body,credentials:'same-origin',mode:'same-origin',signal:AbortSignal.timeout(18000)});
    const html = await response.text();
    const page = new DOMParser().parseFromString(html, 'text/html');
    return { response, page };
  }
  function errors(page) { return Boolean(page.querySelector('#errorExplanation, .flash.error, #flash_error')); }
  let assigning = false;
  async function assign(form,issue,id) {
    if (assigning) return;
    assigning = true;
    try {
      await ready();
      if (!/^[1-9]\d*$/.test(issue) || user() !== id || !id) throw Error('Не удалось определить задачу или пользователя');
      const {response,page}=await submit(form,{path:new RegExp('^'+issuePath(issue)+'/?$'),issueFields:{'issue[assigned_to_id]':id}});
      if (!response.ok || !response.redirected || new URL(response.url).pathname !== issuePath(issue) ||
        errors(page) || assignee(page) !== id) {
        throw Error('Redmine не подтвердил назначение. Проверь исполнителя в карточке и права на редактирование.');
      }
      location.assign(issuePath(issue));
    } catch (error) { notify(error.message || 'Не удалось назначить задачу'); }
    finally { assigning = false; }
  }
  function progressTarget(form) {
    const select = form?.querySelector('#issue_status_id, select[name="issue[status_id]"]');
    if (!select || select.matches(':disabled')) return null;
    const matches = [...select.options].filter(o =>
      !o.matches(':disabled') && /^[1-9]\d*$/.test(o.value) &&
      /^(in progress|в работе|в процессе)$/iu.test(o.textContent.trim()));
    return matches.length === 1 ? matches[0].value : null;
  }
  async function take(form, issue, title) {
    if (starting) return false;
    starting = true;
    const wasOpen = pip && !pip.closed;
    let display;
    try {
      if (!storage || !/^[1-9]\d*$/.test(issue)) throw Error('Проверь задачу и вход в Redmine');
      const target = progressTarget(form);
      if (!target || statusId(document) === Number(target)) throw Error('Redmine не предлагает переход «В работе» из текущего состояния.');
      const prior=storage.read();
      if (prior && prior.issue!==issue) throw Error('Сначала заверши таймер по задаче #'+prior.issue);
      const oldStatus = statusId(document);
      const lockVersion = form.querySelector('input[name="issue[lock_version]"], input[name=lock_version]');
      const oldLock = lockVersion?.value;
      note = '';
      display = openPip().then(()=>null,error=>error);
      await storage.lock(async t => {
        const current=t.get();
        if (current && current.issue!==issue) throw Error('В другой вкладке уже запущен таймер по задаче #'+current.issue);
        const {response,page}=await submit(form,{
          path:new RegExp('^'+issuePath(issue)+'/?$'),issueFields:{'issue[status_id]':target}
        });
        if (!response.ok || !response.redirected || new URL(response.url).pathname!==issuePath(issue) ||
            errors(page) || !page.querySelector('#content div.issue') || statusId(page)!==Number(target)) {
          throw Error('Redmine не подтвердил переход «В работе». Проверь статус задачи. Новый таймер не запущен.');
        }
        // Keep the original document and any unsent comment. Refresh only the
        // displayed status and the unchanged status input/optimistic lock.
        const actual=page.querySelector('div.status > div.value')?.textContent?.trim();
        const label=document.querySelector('div.status > div.value');
        if (label && actual) label.textContent=actual;
        const card=document.querySelector('#content div.issue');
        if (card?.classList.contains('status-'+oldStatus)) card.classList.replace('status-'+oldStatus,'status-'+target);
        const field=form.querySelector('select[name="issue[status_id]"], #issue_status_id');
        if (field && field.value===String(oldStatus)) field.value=target;
        const newLock=page.querySelector('form#issue-form input[name="issue[lock_version]"], form#issue-form input[name=lock_version]')?.value;
        if (lockVersion?.value===oldLock && /^\d+$/.test(oldLock ?? '') && Number(newLock)===Number(oldLock)+1) {
          lockVersion.value=newLock;
        }
        if (!current) {
          try { t.update('start',{issue,title,id:crypto.randomUUID(),location:trackedLocation(issue)}); }
          catch { throw Error('Статус изменён, но таймер не сохранён. Проверь локальное хранилище браузера.'); }
        }
      });
      const error=await display;
      if (error) notify(error.message);
      return true;
    } catch (error) {
      if (display && !wasOpen) await display;
      if (!wasOpen && pip && !pip.closed) {
        try { if (!storage.read()) pip.close(); } catch {}
      }
      notify(error.message || 'Не удалось взять задачу в работу');
      return false;
    } finally { starting=false; render(); }
  }
  async function start(issue, title) {
    if (starting) return;
    starting = true;
    try {
      if (!storage || !/^[1-9]\d*$/.test(issue)) throw Error('Проверь задачу и вход в Redmine');
      const prior = storage.read();
      if (prior?.issue === issue) { await openPip(); return; }
      if (prior) throw Error('Сначала заверши таймер по задаче #' + prior.issue);
      note = '';
      // Capture activation immediately; a blocked window must not stop the clock.
      const display = openPip().then(()=>null, error=>error);
      try {
        await storage.lock(t => t.update('start',{issue,title,id:crypto.randomUUID(),location:trackedLocation(issue)}));
      } catch (error) {
        void display.then(()=>{ if (!storage.read() && pip && !pip.closed) pip.close(); }).catch(()=>{});
        throw error;
      }
      const error = await display;
      if (error) notify(error.message);
    } catch (error) {
      notify(error.message || 'Не удалось начать работу');
    } finally { starting = false; render(); }
  }
  function prepareIssueHours() {
    const issue = location.pathname.match(/^\/issues\/([1-9]\d*)\/?$/)?.[1];
    if (!issue) return () => {};
    const fieldSelector = 'input#time_entry_hours, input[name="time_entry[hours]"]';
    const find = () => {
      const field = document.querySelector('#issue-form')?.querySelector(fieldSelector);
      return field && ['text','number','search','tel'].includes(field.type) ? field : null;
    };
    const tools = document.createElement('span');
    tools.id = 'redmine-companion-hours';
    tools.hidden = true;
    const fill = document.createElement('button');
    fill.type = 'button';
    fill.textContent = 'Заполнить';
    fill.title = 'Вставить часы из таймера этой задачи, не отправляя форму';
    const message = document.createElement('span');
    message.setAttribute('role','status');
    tools.append(fill,message);
    let attached;
    const sync = () => {
      const field = find();
      if (field !== attached || (field && field.nextElementSibling !== tools)) {
        attached = field;
        message.textContent = '';
        if (field) field.after(tools); else tools.remove();
      }
      const active = current(issue);
      tools.hidden = !(field && !field.disabled && !field.readOnly && active && active.phase !== 'uncertain');
    };
    fill.addEventListener('click', event => {
      if (!event.isTrusted) return;
      const field = find(), s = current(issue);
      if (!field || field !== attached || field.disabled || field.readOnly || !s || s.phase === 'uncertain') { sync(); return; }
      if (field.validity.badInput || field.value.trim()) {
        message.textContent='Поле уже заполнено. Чтобы подставить время, сначала очисти его.';
        return;
      }
      const hours = C.hours(C.elapsed(s, Date.now()));
      if (!hours) { message.textContent='Таймер ещё не накопил время.'; return; }
      field.value = hours;
      field.focus();
      message.textContent='Подставлено: '+hours+' ч. Форма не отправлена.';
    });
    sync();
    const observer = new MutationObserver(records => {
      if (records.some(record => record.target === attached || [...record.addedNodes, ...record.removedNodes]
        .some(node => node.nodeType === 1 && (node === tools || node.matches('#issue-form,'+fieldSelector) || node.querySelector('#issue-form,'+fieldSelector))))) sync();
    });
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','readonly']});
    return sync;
  }
  function prepareTimeForm() {
    const id = location.pathname.match(/^\/issues\/([1-9]\d*)\/time_entries\/new\/?$/)?.[1];
    if (!id) return;
    const form = document.querySelector('form#new_time_entry');
    if (!form) return;
    const field = form.querySelector('#time_entry_hours');
    let original;
    try { original = storage.read(); } catch { return; }
    if (original?.issue !== id || !field || !['ready','uncertain'].includes(original.phase)) return;
    field.value = C.hours(original.ms);
    form.addEventListener('submit', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.isTrusted) return;
      const submitter = event.submitter;
      storage.lock(async t => {
        const s = t.get();
        if (s?.id !== original.id || s.phase !== 'ready') throw Error('Списание недоступно: проверь состояние таймера');
        if (!field.value || !(Number(field.value.replace(',','.')) > 0)) throw Error('Укажи ненулевое время');
        // If the tab is closed mid-request, another tab sees uncertain and cannot resubmit.
        t.update('uncertain',s);
        let result;
        try {
          result = await submit(form,{path:new RegExp('^(?:'+issuePath(id)+'/time_entries|/time_entries)/?$'),submitter});
        } catch { throw Error('Ответ не получен. Перед повтором обязательно проверь журнал Redmine.'); }
        const { response,page }=result;
        if (errors(page) && !response.redirected) {
          t.update('retryAfterReview',s);
          throw Error('Redmine отклонил списание. Проверь обязательные поля; время сохранено.');
        }
        if (!response.ok || !response.redirected || errors(page) || !page.querySelector('.flash.notice,#flash_notice')) {
          throw Error('Списание не подтверждено. Перед повтором проверь журнал Redmine.');
        }
        t.update('saved',s);
        location.assign(response.url);
      }).catch(error => notify(error.message));
    },true);
  }
  function current(issue) {
    try { const s=storage?.read(); return s?.issue===issue ? s : null; } catch { return null; }
  }
  function pause(issue) {
    const s = current(issue);
    if (s?.phase === 'running') storage.lock(t=>t.update('pause',s)).catch(error=>notify(error.message));
  }
  async function finish(issue) {
    const s=current(issue);
    if (!s) return;
    const display = navigator.userActivation?.isActive ? openPip().then(()=>null,error=>error) : null;
    if (['paused','running'].includes(s.phase)) await storage.lock(t=>t.update('finish',s));
    const error = await display;
    if (error) notify(error.message);
  }
  document.addEventListener('DOMContentLoaded',ready,{once:true});
  if (document.readyState !== 'loading') ready();
  return {bindStart,init,ready,start,assign,take,progressTarget,userId,assignee,statusId,current,pause,finish,notify};
})();
