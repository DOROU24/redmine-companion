// Browser bridge. No automatic time entries, all requests same-origin.
const companionBrowser = (() => {
  const C = CompanionTimer;
  let storage, mount, pip, pipMount, account, beginning, note = '';
  const isHost = location.hash === '#redmine-companion-timer';
  let startLink, starting = false, inline = false, formBlocked = false;
  const hostUrl = location.origin + '/#redmine-companion-timer';
  const fallbackMessage = 'Окно заблокировано. Разреши всплывающие окна для Redmine или используй эту панель.';
  // A browser gesture cannot be saved until the status POST returns. Reserve the
  // window now, but do not load a new Redmine document until the start succeeds.
  function reserveHost() {
    try {
      const target = window.open('', 'redmine-companion-host-' + user(), 'popup,width=374,height=300');
      if (!target) return null;
      const fresh = target.location.href === 'about:blank';
      if (fresh) {
        target.document.title = 'Таймер Redmine';
        target.document.body.textContent = 'Запускаем таймер…';
      } else if (target.location.href !== hostUrl) {
        // Never navigate away from unrelated content in a reused named window.
        return null;
      }
      return {target,fresh};
    } catch { return null; }
  }
  function showHost(reserved) {
    try {
      if (!reserved || reserved.target.closed) return false;
      const {target,fresh} = reserved;
      if (fresh) target.location.replace(hostUrl);
      target.focus();
      return true;
    } catch { return false; }
  }
  function openHost() {
    inline = !showHost(reserveHost());
    note = inline ? fallbackMessage : '';
    render();
  }
  function openForm(state) {
    const current = storage.read();
    if (current?.id !== state.id || current.phase !== 'ready') throw Error('Таймер изменился. Проверь его состояние.');
    const formWindow = window.open(timePath(state.issue), '_blank', 'popup,width=920,height=760');
    formBlocked = !formWindow;
    if (formWindow) formWindow.focus();
    render();
  }
  function stylePanel(d) {
    const style = d.createElement('style');
    style.textContent = companionResource('timer_CSS');
    d.head.append(style);
  }
  async function openPip() {
    if (pip && !pip.closed) { pip.focus(); return; }
    if (!window.documentPictureInPicture) throw Error('Этот браузер не поддерживает режим поверх окон.');
    const opened = await window.documentPictureInPicture.requestWindow({width:354,height:266});
    pip=opened;
    const d = opened.document;
    d.title = 'Таймер Redmine';
    d.body.style.margin = '0';
    stylePanel(d);
    pipMount=d.createElement('main');
    pipMount.id='redmine-companion-timer';
    d.body.append(pipMount);
    opened.addEventListener('pagehide',()=>{
      if (pip===opened) {pip=null; pipMount=null; render();}
    },{once:true});
    render();
  }
  const issuePath = id => '/issues/' + id;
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
        if (isHost || /^\/issues\/[1-9]\d*\/?$/.test(location.pathname)) {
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
    if (isHost) {
      document.title='Таймер Redmine';
      document.documentElement.classList.add('rc-window');
      document.body.replaceChildren(mount);
    } else {
      mount.className = 'rc-dock';
      document.body.append(mount);
    }
  }
  function bindStart(link) {
    startLink = link;
    render();
  }
  function init() {
    if (storage || !user()) return;
    storage=C.store(localStorage,navigator.locks,user(),{emit:render});
    mountPanel();
    if (!isHost && sessionStorage.getItem(storage.key + ':inline')) {
      sessionStorage.removeItem(storage.key + ':inline');
      inline = true; note = fallbackMessage;
    }
    window.addEventListener('storage', e => { if (e.key === storage.key || e.key === null) render(); });
    window.addEventListener('pageshow',render);
    setInterval(() => {
      for (const root of [mount,pipMount]) {
        const clock=root?.querySelector('[data-companion-clock]');
        if (clock) refreshClock(clock);
      }
    },250);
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
    if (!s) inline = false;
    if (s?.phase !== 'ready') formBlocked = false;
    if (startLink) startLink.style.display = s ? 'none' : '';
    mount.hidden = !s && !note && !isHost;
    renderPanel(mount,s,false);
    if (pipMount) renderPanel(pipMount,s,true);
  }
  const glyphs = {
    pause:'M8 5v14M16 5v14', play:'M6 4l13 8-13 8Z', finish:'M5 12l5 5L20 6',
    open:'M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5',
    popup:'M3 5h18v14H3ZM12 11h6v5h-6Z', close:'M6 6l12 12M18 6L6 18'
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
    function link(to,text,path) {
      const a=add(to,'a','link',text);
      a.href=location.origin+path;
      a.target='_blank';
      a.rel='noopener';
      return a;
    }
    function timer(to) {
      const el=add(to,'span','clock',C.clock(C.elapsed(s,Date.now())));
      el.dataset.companionClock='';
      el.setAttribute('role','timer');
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
      if (e.key==='Escape' && confirming) { e.preventDefault(); confirmDiscard(false); }
    };
    const separate=isHost || floating;
    const card=add(root,'div',separate ? 'window' : inline ? 'panel' : 'mini');
    const label={running:'В работе',paused:'Пауза',ready:'Готово к списанию',uncertain:'Проверь списание'}[s?.phase];
    card.dataset.phase=s?.phase || 'idle';
    if (s && !separate && !inline) {
      const launch=btn(card,'',openHost,'launch');
      launch.setAttribute('aria-label','Открыть таймер в отдельном окне');
      launch.title=s.title;
      add(launch,'span','status','#'+s.issue);
      timer(launch);
      add(launch,'span','caption',s.phase==='ready' ? 'Выбрать действие' : label);
      icon(add(launch,'span','arrow'),'open');
    } else if (s) {
      const top=add(card,'div','top');
      const issue=link(top,'#'+s.issue,issuePath(s.issue));
      issue.title='Открыть задачу в новой вкладке';
      icon(issue,'open');
      add(top,'span','status',label);
      if (s.title) add(card,'div','title',s.title).title=s.title;
      timer(card);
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
        btn(row,'К списанию',()=>openForm(s),'primary','open').title='Открыть форму списания в отдельном окне';
        btn(row,'Не списывать',()=>confirmDiscard(true),'skip');
        if (formBlocked) {
          add(card,'div','help','Браузер заблокировал окно.');
          link(card,'Открыть форму в новой вкладке',timePath(s.issue));
        }
      } else if (s.phase==='uncertain') {
        btn(row,'Уже списано',() => {
          if (window.confirm('В Redmine уже есть запись времени для этой работы?')) return change('saved')();
        });
        btn(row,'Нет записи',() => {
          if (window.confirm('Проверь журнал Redmine. Подтверждаешь, что запись не появилась?')) return change('retryAfterReview')();
        });
      }
      if (!floating && !confirming) {
        const foot=add(card,'div','foot');
        if (!isHost) btn(foot,'Открыть окно',openHost,'quiet','open');
        else if (pip && !pip.closed) add(foot,'span','help','Таймер поверх окон. Оставь это окно открытым.');
        else if (window.documentPictureInPicture) btn(foot,'Поверх окон',openPip,'quiet','popup');
      }
      if (hadFocus && !confirming) row.querySelector('button')?.focus();
    } else if (separate && !note) {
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
  async function start(form, issue, title) {
    if (starting) return;
    starting = true;
    let reserved;
    try {
      if (!storage || !/^[1-9]\d*$/.test(issue)) throw Error('Проверь задачу и вход в Redmine');
      const prior = storage.read();
      if (prior?.issue === issue && (!form || prior.phase !== 'paused')) { openHost(); return; }
      if (prior && prior.issue !== issue) throw Error('Сначала заверши таймер по задаче #' + prior.issue);
      if (!form && (statusId(document) !== 2 || assignee(document) !== user())) throw Error('Проверь статус и исполнителя задачи.');
      reserved = reserveHost();
      await storage.lock(async t => {
        const s = t.get();
        if (s?.id !== prior?.id || s?.phase !== prior?.phase) throw Error('Таймер уже изменился в другой вкладке');
        if (form) {
          const { response, page } = await submit(form, { path: new RegExp('^'+issuePath(issue)+'/?$'),issueFields:{'issue[status_id]':'2'} });
          if (!response.ok || !response.redirected || new URL(response.url).pathname !== issuePath(issue) ||
            errors(page) || statusId(page) !== 2) {
            throw Error('Redmine не подтвердил In Progress. Таймер не запущен, проверь статус задачи.');
          }
        }
        note = '';
        if (s) t.update('resume',s);
        else t.update('start',{issue,title,id:crypto.randomUUID()});
      });
      inline = !showHost(reserved);
      if (inline) notify(fallbackMessage);
      if (form) {
        if (inline) sessionStorage.setItem(storage.key + ':inline','1');
        location.assign(issuePath(issue));
      }
    } catch (error) {
      try { if (reserved?.fresh && reserved.target.location.href === 'about:blank') reserved.target.close(); } catch {}
      notify(error.message || 'Не удалось начать работу');
    } finally { starting = false; }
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
    if (['paused','running'].includes(s.phase)) await storage.lock(t=>t.update('finish',s));
    if (!isHost && navigator.userActivation?.isActive) openHost();
  }
  document.addEventListener('DOMContentLoaded',ready,{once:true});
  if (document.readyState !== 'loading') ready();
  return {bindStart,init,ready,start,assign,userId,assignee,statusId,current,pause,finish,notify};
})();
