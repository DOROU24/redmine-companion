// Browser bridge. No automatic time entries, all requests same-origin.
const companionBrowser = (() => {
  const C = CompanionTimer;
  let storage, mount, pip, pipMount, account, beginning, syncHours, note = '';
  let startLink, starting = false, opening, shownState, lastState;
  const quiet=s=>s && ['filled','uncertain'].includes(s.phase);
  const waiting=s=>s && ['ready','filled'].includes(s.phase);
  const unavailable = 'Chrome не открыл окно поверх остальных. Замер не потерян: попробуй «Показать таймер» ещё раз.';
  const noPip = 'Этот браузер не поддерживает окно поверх остальных. Замер сохранён в этом браузере.';
  function stylePanel(d) {
    const style = d.createElement('style');
    style.textContent = companionResource('timer_CSS');
    d.head.append(style);
  }
  function closePip() {
    const opened=pip;
    pip=null; pipMount=null; shownState=null;
    if (opened && !opened.closed) opened.close();
  }
  function sameView(before,after) {
    return before?.id===after?.id && before?.phase===after?.phase && before?.fillId===after?.fillId;
  }
  async function openPip(explicitRecovery=false) {
    if (pip && !pip.closed) { pip.focus(); return; }
    if (opening) return opening;
    const api = window.documentPictureInPicture;
    if (!api) throw Error(noPip);
    const task = async () => {
      // requestWindow must run in the same gesture, before waiting for storage.
      let opened;
      const before=storage?.read();
      if (quiet(before) && !explicitRecovery) return;
      try { opened = await api.requestWindow({width:288,height:150,preferInitialWindowPlacement:true}); }
      catch { throw Error(unavailable); }
      const after=storage?.read();
      const startingFresh=!before && starting && (!after || after.phase==='running');
      if (!(startingFresh || (after && sameView(before,after)))) { opened.close(); return; }
      pip=opened;
      shownState=after;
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
        if (pip===opened) {pip=null; pipMount=null; shownState=null; render();}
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
    let s,recovery;
    try {
      const snapshot=storage?.snapshot();
      s=snapshot?.active; recovery=snapshot?.recovery;
      if (lastState?.id && lastState.id!==s?.id) note='';
      lastState=s;
    } catch { note = 'Не удалось прочитать состояние таймера; данные не удалены.'; }
    if (startLink) startLink.style.display = s ? 'none' : '';
    syncHours?.();
    const done=!s && !starting;
    const replaced=shownState && s?.id!==shownState.id;
    const parked=quiet(s) && !sameView(shownState,s);
    if (pip && (done || replaced || parked)) closePip();
    const floating=Boolean(pipMount && pip && !pip.closed);
    mount.hidden=floating || (!s && !recovery && !note);
    renderPanel(mount,s,false,recovery);
    if (floating) {
      shownState=s;
      renderPanel(pipMount,s,true);
    }
  }

  const glyphs = {
    pause:'M8 5v14M16 5v14', play:'M6 4l13 8-13 8Z', finish:'M5 12l5 5L20 6',
    open:'M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5',
    popup:'M3 5h18v14H3ZM12 11h6v5h-6Z', close:'M6 6l12 12M18 6L6 18', hide:'M5 12h14'
  };
  function renderPanel(root,s,floating,recovery) {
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
    if (!waiting(s)) delete root.dataset.discard;
    const confirming=waiting(s) && root.dataset.discard===s.id;
    root.onkeydown=e=>{
      if (e.key==='Escape') {
        if (confirming) { e.preventDefault(); confirmDiscard(false); }
        else if (floating) { e.preventDefault(); closePip(); render(); }
      }
    };
    const card=add(root,'div',floating ? 'window' : 'mini');
    const label={running:'Отсчёт идёт',paused:'Пауза',ready:'Готово к списанию',filled:'Время подставлено',uncertain:'Проверь списание'}[s?.phase];
    card.dataset.phase=s?.phase || 'idle';
    if (!floating) {
      if (s) {
        const buttonText=s.phase==='filled' ? 'Вернуть замер' : s.phase==='uncertain' ? 'Проверить списание' : 'Показать таймер';
        const launch=btn(card,buttonText,()=>openPip(true),quiet(s)?'recovery':'launch',quiet(s)?undefined:'popup');
        launch.title=label+' · #'+s.issue;
      }
      if (recovery) {
        const recover=btn(card,s ? 'Отложенный замер #'+recovery.issue : 'Вернуть замер',
          ()=>storage.lock(t=>t.restoreRecovery(recovery.id,crypto.randomUUID())),'recovery');
        recover.disabled=Boolean(s);
        recover.title=(s ? 'Доступен после завершения текущего таймера. ' : '')+
          'Отложенный замер #'+recovery.issue+' · '+C.clock(recovery.ms);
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
      const hide=btn(top,'',()=>{closePip();render();},'quiet','close');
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
      } else if (waiting(s)) {
        const entry=link(row,'К списанию',timePath(s.issue),'link rc-primary');
        entry.title='Открыть форму списания в новой вкладке';
        icon(entry,'open');
        btn(row,'Не списывать',()=>confirmDiscard(true),'skip');
      } else if (s.phase==='uncertain') {
        btn(row,'Уже списано',change('saved')).title='Запись есть в журнале. Убрать местный замер';
        btn(row,'Нет записи',()=>{
          note='';
          closePip();
          render();
          return storage.lock(t=>t.parkAfterReview(s,crypto.randomUUID()));
        }).title='Записи нет в журнале. Скрыть и отложить замер без отправки';
      }
      if (hadFocus && !confirming) row.querySelector('button,a')?.focus();
    } else if (starting && !note) {
      add(card,'div','empty','Запускаем таймер…');
      btn(card,'Скрыть',()=>{closePip();render();},'secondary','close');
    } else {
      add(card,'div','empty','Таймер остановлен');
      add(card,'div','help','Новый отсчёт можно начать из задачи в Redmine.');
      btn(card,'Закрыть окно',()=>{closePip();render();},'secondary','close');
    }
    if (note) {
      const message=add(card,'div','note',note);
      message.setAttribute('role','status');
      btn(message,'',()=>notify(''),'quiet','close').setAttribute('aria-label','Закрыть уведомление');
    }
  }
  function checkSubmit(form,path) {
    if (!form) throw Error('Форма редактирования Redmine недоступна. Проверь права на задачу.');
    const url=new URL(form.action,location.href);
    if (url.origin!==location.origin || url.username || url.password || form.method.toLowerCase()!=='post' || !path.test(url.pathname)) {
      throw Error('Неожиданный адрес формы Redmine; запрос не отправлен');
    }
    return url;
  }
  async function submit(form, opts = {}) {
    const url=checkSubmit(form,opts.path);
    const original=opts.body ?? (opts.submitter ? new FormData(form,opts.submitter) : new FormData(form));
    const body=opts.issueFields ? new FormData() : original;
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
      if (!quiet(prior)) display = openPip().then(()=>null,error=>error);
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
    const issue=location.pathname.match(/^\/issues\/([1-9]\d*)(?:\/edit)?\/?$/)?.[1];
    if (!issue) return ()=>{};
    const fieldSelector='input[name="time_entry[hours]"]';
    const find=()=>{
      const field=document.querySelector('form#issue-form')?.querySelector(fieldSelector);
      return field && ['text','number','search','tel'].includes(field.type) ? field : null;
    };
    const tools=document.createElement('span');
    tools.id='redmine-companion-hours'; tools.hidden=true;
    const fill=document.createElement('button');
    fill.type='button'; fill.textContent='Заполнить';
    fill.title='Подставить часы, остановить отсчёт и скрыть окно; форма не отправляется';
    const message=document.createElement('span');
    message.setAttribute('role','status');
    tools.append(fill,message);
    const tracked=new WeakMap();
    let attached;
    const sync=()=>{
      const field=find();
      if (field!==attached || (field && field.nextElementSibling!==tools)) {
        attached=field; message.textContent='';
        if (field) field.after(tools); else tools.remove();
      }
      const active=current(issue);
      tools.hidden=!(field && !field.matches(':disabled') && !field.readOnly &&
        (tracked.has(field) || (active && active.phase!=='uncertain')));
      fill.hidden=!active || active.phase==='uncertain';
    };
    fill.addEventListener('click',safe(async ()=>{
      try {
        await storage.lock(t=>{
          const field=find(), s=t.get();
          if (!field || field!==attached || field.matches(':disabled') || field.readOnly || s?.issue!==issue || s.phase==='uncertain') return;
          if (field.validity.badInput || field.value.trim()) throw Error('Поле уже заполнено. Чтобы подставить время, сначала очисти его.');
          const ms=C.elapsed(s,Date.now()), hours=C.hours(ms);
          if (!hours) throw Error('Таймер ещё не накопил время.');
          field.value=hours;
          if (field.value!==hours || !field.validity.valid) {
            field.value='';
            throw Error('Поле Redmine не приняло значение. Таймер не изменён.');
          }
          try {
            // Associate only a form actually populated by the explicit gesture.
            const fillId=crypto.randomUUID();
            tracked.set(field,{id:s.id,fillId});
            t.update('fill',{id:s.id,ms,fillId});
          } catch (error) {
            tracked.delete(field);
            field.value='';
            throw error;
          }
          field.focus();
          message.textContent='Подставлено: '+hours+' ч. Замер остановлен; форма не отправлена.';
        });
      } catch (error) { message.textContent=error.message || 'Не удалось подставить часы.'; }
    }));

    document.addEventListener('submit',event=>{
      if (event.defaultPrevented) return;
      const field=find(), form=field?.form;
      if (!field || event.target!==form || field.matches(':disabled') || (!field.value.trim() && !field.validity.badInput)) return;
      const linked=tracked.get(field), active=current(issue);
      if (!linked && !active?.fillId) return; // Normal Redmine submission without an attached timer.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.isTrusted) return;
      if (!linked || linked.id!==active?.id || linked.fillId!==active.fillId || active.phase!=='filled') {
        message.textContent=active?.phase==='uncertain'
          ? 'Сначала проверь журнал трудозатрат; повторная отправка может создать дубль.'
          : 'Замер изменился. Очисти часы и при необходимости снова нажми «Заполнить».';
        tools.hidden=false;
        return;
      }
      const submitter=event.submitter;
      let body;
      try {
        if (submitter && ['formaction','formmethod','formtarget','formenctype'].some(name=>submitter.hasAttribute(name))) {
          throw Error('Нестандартная кнопка отправки. Часы не отправлены.');
        }
        checkSubmit(form,new RegExp('^'+issuePath(issue)+'/?$'));
        body=submitter ? new FormData(form,submitter) : new FormData(form);
        if (body.getAll('time_entry[hours]').length!==1 || C.hourUnits(body.get('time_entry[hours]'))===null) {
          throw Error('Укажи ненулевое время десятичным числом.');
        }
      } catch (error) { message.textContent=error.message; return; }
      let edited=false;
      const laterEdit=()=>{edited=true;};
      form.addEventListener('input',laterEdit,{capture:true});
      form.addEventListener('change',laterEdit,{capture:true});
      storage.lock(async t=>{
        const s=t.get();
        if (s?.id!==linked.id || s.fillId!==linked.fillId || s.phase!=='filled') throw Error('Замер изменился. Списание не отправлено.');
        message.textContent='Проверяю журнал перед отправкой…';
        const baseline=await entryBaseline(issue);
        if (edited || !form.isConnected) throw Error('Черновик изменился. Проверь его и нажми отправку снова.');
        t.update('uncertain',s);
        let result;
        try {
          result=await submit(form,{path:new RegExp('^'+issuePath(issue)+'/?$'),body});
        } catch {
          throw Error('Ответ не получен. Перед повтором обязательно проверь журнал Redmine.');
        }
        const {response,page}=result;
        const validationFailed=!response.redirected && ((response.status===422 && errors(page)) ||
          (response.status===200 && page.querySelector('form#issue-form #errorExplanation')));
        if (validationFailed) {
          t.update('retryAfterReview',s);
          throw Error('Redmine отклонил форму. Черновик и замер сохранены.');
        }
        const savedIssue=response.ok && response.redirected && !errors(page) &&
          C.issueLocation(response.url,issue,location.origin) && page.querySelector('#content div.issue');
        if (!savedIssue) throw Error('Списание не подтверждено. Проверь журнал Redmine перед повтором.');
        const proof=await proveTimeEntry(baseline,issue,body);
        if (proof) t.update('saved',s);
        if (edited) {
          throw Error(proof ? 'Время списано. Новые правки остались в форме; перед новой отправкой очисти поле часов.'
            : 'Redmine ответил, но списание не подтверждено. Новые правки сохранены; проверь журнал.');
        }
        location.assign(C.issueLocation(response.url,issue,location.origin) ?? issuePath(issue));
      }).catch(error=>{
        message.textContent=error.message || 'Списание не подтверждено.';
        tools.hidden=false;
      }).finally(()=>{
        form.removeEventListener('input',laterEdit,true);
        form.removeEventListener('change',laterEdit,true);
      });
    },true);

    sync();
    const observer=new MutationObserver(records=>{
      if (records.some(record=>record.target===attached || [...record.addedNodes,...record.removedNodes]
        .some(node=>node.nodeType===1 && (node===tools || node.matches('#issue-form,'+fieldSelector) || node.querySelector('#issue-form,'+fieldSelector))))) sync();
    });
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','readonly']});
    return sync;
  }
  async function issueTimeEntries(json,issue) {
    // Limit to one complete page; an incomplete baseline cannot prove a new row.
    const all=await json('/time_entries.json',{issue_id:issue,user_id:user(),limit:100,offset:0});
    const rows=all?.time_entries;
    if (!Array.isArray(rows) || rows.length>100 || all.offset!==0 || all.total_count!==rows.length ||
        rows.some(x=>!/^[1-9]\d*$/.test(String(x?.id))) || new Set(rows.map(x=>String(x.id))).size!==rows.length) {
      throw Error('Неполный журнал трудозатрат.');
    }
    return rows;
  }
  async function entryBaseline(issue) {
    try {
      const reader=await CompanionReportData.openReader({origin:location.origin,user:user(),signal:AbortSignal.timeout(10000)});
      return {reader,before:await issueTimeEntries(reader.json,issue)};
    } catch { return null; } // A deliberately submitted form may proceed, but don't assume it succeeded.
  }
  async function proveTimeEntry(baseline,issue,body) {
    if (!baseline) return false;
    try {
      const after=await issueTimeEntries(baseline.reader.json,issue);
      return Boolean(C.confirmedTimeEntry(baseline.before,after,{
        issue,user:user(),hours:body.get('time_entry[hours]'),activity:body.get('time_entry[activity_id]'),
        comments:body.get('time_entry[comments]')
      }));
    } catch { return false; }
  }
  function prepareTimeForm() {
    const id = location.pathname.match(/^\/issues\/([1-9]\d*)\/time_entries\/new\/?$/)?.[1];
    if (!id) return;
    const form = document.querySelector('form#new_time_entry');
    if (!form) return;
    const field = form.querySelector('#time_entry_hours');
    let original;
    try { original = storage.read(); } catch { return; }
    if (original?.issue !== id || !field || !['ready','filled','uncertain'].includes(original.phase)) return;
    if (waiting(original) && !field.value) field.value=C.hours(original.ms);
    const message=document.createElement('p');
    message.setAttribute('role','status');
    form.append(message);
    form.addEventListener('submit', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.isTrusted) return;
      const submitter = event.submitter;
      const path=new RegExp('^(?:'+issuePath(id)+'/time_entries|/time_entries)/?$');
      let body;
      try {
        if (submitter && ['formaction','formmethod','formtarget','formenctype'].some(name=>submitter.hasAttribute(name))) {
          throw Error('Нестандартная кнопка отправки. Часы не отправлены.');
        }
        checkSubmit(form,path);
        body=submitter ? new FormData(form,submitter) : new FormData(form);
        if (body.getAll('time_entry[hours]').length!==1 || C.hourUnits(body.get('time_entry[hours]'))===null) throw Error('Укажи ненулевое время');
      } catch (error) {
        message.textContent=error.message;
        return;
      }
      let edited=false;
      const laterEdit=()=>{edited=true;};
      form.addEventListener('input',laterEdit,{capture:true});
      form.addEventListener('change',laterEdit,{capture:true});
      storage.lock(async t => {
        const s = t.get();
        if (s?.id !== original.id || !waiting(s)) throw Error('Списание недоступно: проверь состояние таймера');
        message.textContent='Проверяю журнал перед отправкой…';
        const baseline=await entryBaseline(id);
        if (edited || !form.isConnected) throw Error('Черновик изменился. Проверь его и нажми отправку снова.');
        // If the tab is closed mid-request, another tab sees uncertain and cannot resubmit.
        t.update('uncertain',s);
        let result;
        try {
          result = await submit(form,{path,body});
        } catch { throw Error('Ответ не получен. Перед повтором обязательно проверь журнал Redmine.'); }
        const { response,page }=result;
        if (errors(page) && !response.redirected) {
          t.update('retryAfterReview',s);
          throw Error('Redmine отклонил списание. Проверь обязательные поля; время сохранено.');
        }
        const target = new URL(response.url);
        if (!response.ok || !response.redirected || errors(page) || target.origin!==location.origin ||
            !(path.test(target.pathname) || C.issueLocation(target.href,id,location.origin))) {
          throw Error('Списание не подтверждено. Перед повтором проверь журнал Redmine.');
        }
        const proof=await proveTimeEntry(baseline,id,body);
        if (proof) t.update('saved',s);
        if (edited) {
          throw Error(proof ? 'Время списано. Новые правки остались в форме.'
            : 'Redmine ответил, но списание не подтверждено. Новые правки сохранены; проверь журнал.');
        }
        location.assign(target.href);
      }).catch(error=>{message.textContent=error.message;})
        .finally(()=>{
          form.removeEventListener('input',laterEdit,true);
          form.removeEventListener('change',laterEdit,true);
        });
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
    if (['paused','running'].includes(s.phase)) await storage.lock(t=>t.update('finish',s));
  }
  document.addEventListener('DOMContentLoaded',ready,{once:true});
  if (document.readyState !== 'loading') ready();
  return {bindStart,init,ready,start,assign,take,progressTarget,userId,assignee,statusId,current,pause,finish,notify};
})();
