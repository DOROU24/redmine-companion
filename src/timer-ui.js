// Browser bridge. No automatic time entries, all requests same-origin.
const companionBrowser = (() => {
  const C = CompanionTimer;
  let storage, mount, pip, pipMount, account, beginning, note = '';
  const isHost = location.hash === '#redmine-companion-timer';
  const compact = 'width:100%;box-sizing:border-box;padding:12px;color:#192637;background:#fff;overflow-wrap:anywhere;font:14px system-ui,sans-serif';
  function openHost() {
    const host = new URL('/',location.origin);
    host.hash = 'redmine-companion-timer';
    const target = window.open('', 'redmine-companion-host');
    if (!target) throw Error('Браузер заблокировал отдельную вкладку');
    try {
      if (target.location.href !== host.href) target.location.replace(host.href);
      target.focus();
    } catch { notify('Открой вкладку таймера заново'); }
  }
  async function openPip() {
    if (pip && !pip.closed) return;
    if (!window.documentPictureInPicture) throw Error('Плавающее окно недоступно; используй панель на странице');
    const opened = await window.documentPictureInPicture.requestWindow({width:340,height:265});
    pip=opened;
    const d = opened.document;
    d.title = 'Redmine Companion';
    d.body.style.margin = '0';
    const style=d.createElement('style');
    style.textContent='button{font:inherit;padding:5px 8px;cursor:pointer} strong{display:block} [data-companion-clock]{font-size:26px;font-variant-numeric:tabular-nums} a{display:inline-block;margin:4px}';
    d.head.append(style);
    pipMount=d.createElement('main');
    pipMount.style.cssText=compact;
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

    mount = document.createElement('section');
    mount.id = 'redmine-companion-timer';
    mount.setAttribute('aria-label','Redmine Companion');
    mount.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:10001;padding:10px;background:#fff;color:#192637;border:1px solid #678;border-radius:8px;max-width:min(360px,calc(100vw - 24px));overflow-wrap:anywhere;box-shadow:0 2px 12px #0003';
    if (isHost) {
      mount.style.cssText=compact;
      const title=document.createElement('h1');
      title.textContent='Плавающий таймер Redmine';
      document.body.replaceChildren(title,mount);
    } else document.body.append(mount);
  }
  function init() {
    if (storage || !user()) return;
    storage=C.store(localStorage,navigator.locks,user(),{emit:render});
    mountPanel();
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
      if (s) el.textContent = C.clock(C.elapsed(s, Date.now()));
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
    mount.hidden = !s && !note && !isHost;
    renderPanel(mount,s,false);
    if (pipMount) renderPanel(pipMount,s,true);
  }
  function renderPanel(root,s,floating) {
    const d = root.ownerDocument;
    root.replaceChildren();
    function line(tag, text) {
      const e = d.createElement(tag); e.textContent = text; root.append(e); return e;
    }
    function btn(label, action) {
      const b = line('button',label);
      b.type='button'; b.style.margin='3px'; b.addEventListener('click',safe(action));
    }
    function link(label,path) {
      const a=line('a',label);
      a.href=location.origin+path;
      if (isHost || floating) { a.target='_blank'; a.rel='noopener'; }
    }
    if (s) {
      line('strong','#' + s.issue + ' ' + s.title);
      const clock = line('div', C.clock(C.elapsed(s,Date.now())));
      clock.dataset.companionClock = '';
      line('div',{running:'В работе',paused:'Пауза',ready:'Готово к списанию',uncertain:'Проверь, было ли списание'}[s.phase]);
      function change(op) { return () => { note = ''; return storage.lock(t => t.update(op,s)); }; }
      if (s.phase === 'running') btn('Пауза',change('pause'));
      if (s.phase === 'paused') btn('Продолжить',change('resume'));
      if (s.phase === 'running' || s.phase === 'paused') btn('Завершить',change('finish'));
      if (s.phase === 'ready') link('Открыть форму списания',timePath(s.issue));
      if (s.phase === 'uncertain') {
        btn('Списано, закрыть таймер',() => {
          if (window.confirm('В Redmine уже есть запись времени для этой работы?')) return change('saved')();
        });
        btn('Не списано, открыть форму',async () => {
          if (!window.confirm('Проверь журнал Redmine. Подтверждаешь, что запись не появилась?')) return;
          await change('retryAfterReview')();
        });
      }
      link('Открыть задачу',issuePath(s.issue));
    }
    if (!s && (isHost || floating)) line('p','Нет активного таймера. Начни работу над задачей в Redmine.');
    if (!floating && (s || isHost)) {
      if (isHost) {
        if (!pip || pip.closed) btn('Открыть поверх окон',openPip);
        else line('div','Плавающее окно открыто.');
        line('p','Не закрывай эту вкладку, пока нужно плавающее окно.');
      } else {
        btn('Плавающее окно',openPip);
        btn('Отдельная вкладка таймера',openHost);
      }
    }
    if (note) line('div',note).setAttribute('role','status');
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
    try {
      await ready();
      if (!storage) throw Error('Войдите в Redmine');
      await storage.lock(async t => {
        const s = t.get();
        if (s?.issue === issue && s.phase === 'running') throw Error('Этот таймер уже запущен');
        if (s && (s.issue !== issue || s.phase !== 'paused')) throw Error('Сначала спиши время по активной задаче');
        const { response, page } = await submit(form, { path: new RegExp('^'+issuePath(issue)+'/?$'),issueFields:{'issue[status_id]':'2'} });
        const status = statusId(page);
        if (!response.ok || !response.redirected || new URL(response.url).pathname !== issuePath(issue) ||
          errors(page) || status !== 2) {
          throw Error('Redmine не подтвердил In Progress. Таймер не запущен, проверь статус задачи.');
        }
        note = '';
        if (s) t.update('resume',s);
        else t.update('start',{issue,title,id:crypto.randomUUID()});
      });
      location.assign(issuePath(issue));
    } catch (error) { notify(error.message || 'Не удалось начать работу'); }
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
    if (storage.read()?.phase === 'ready') location.assign(timePath(issue));
  }
  document.addEventListener('DOMContentLoaded',ready,{once:true});
  if (document.readyState !== 'loading') ready();
  return {init,ready,start,assign,userId,assignee,statusId,current,pause,finish,notify};
})();
