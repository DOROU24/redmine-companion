// Pure state machine and serialized, per-account persistence.
const CompanionTimer = (() => {
  const validId = id => typeof id === 'string' && /^[1-9]\d*$/.test(id);
  const pendingPhases=['ready','filled'];
  const validFillId=id=>typeof id==='string' && /^[a-z0-9-]{1,80}$/i.test(id);
  const validMs = ms => Number.isSafeInteger(ms) && ms >= 0;
  const valid = s => s && s.v === 1 && validId(s.issue) && typeof s.title === 'string' &&
    (s.location===undefined || (typeof s.location==='string' && s.location.length<=1200)) &&
    s.title.length <= 180 && typeof s.id === 'string' && s.id.length <= 80 && validMs(s.ms) &&
    ['running','paused','ready','filled','uncertain'].includes(s.phase) &&
    (s.fillId===undefined ? s.phase!=='filled' : validFillId(s.fillId) && ['filled','uncertain'].includes(s.phase)) &&
    (s.phase === 'running' ? validMs(s.since) : s.since === null);
  const elapsed = (s, now) => s.ms + (s.phase === 'running' ? Math.max(0, now - s.since) : 0);
  function hourUnits(value) {
    if (typeof value!=='number' && typeof value!=='string') return null;
    const text=String(value).trim().replace(',','.');
    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(text)) return null;
    const units=Math.round(Number(text)*100);
    return Number.isSafeInteger(units) && units>0 ? units : null;
  }
  function confirmedTimeEntry(before,after,{issue,user,hours,activity,comments}) {
    const units=hourUnits(hours);
    if (!Array.isArray(before) || !Array.isArray(after) || !validId(issue) || !validId(user) || units===null) return null;
    const seen=new Set(before.map(row=>String(row?.id)));
    const newOwn=after.filter(row=>validId(String(row?.id)) && !seen.has(String(row.id)) &&
      String(row.issue?.id)===issue && String(row.user?.id)===user);
    // More than one new entry is ambiguous even if one of them matches hours.
    if (newOwn.length!==1) return null;
    const row=newOwn[0];
    if (hourUnits(row.hours)!==units ||
        (activity && String(row.activity?.id)!==String(activity)) ||
        String(row.comments ?? '').trim()!==String(comments ?? '').trim()) return null;
    return String(row.id);
  }
  function issueLocation(raw,issue,origin) {
    if (!validId(issue) || typeof raw!=='string' || raw.length>1200 || /[\u0000-\u001f\u007f\\]/u.test(raw)) return null;
    try {
      const url=new URL(raw,origin);
      const path='/issues/'+issue;
      if (!['http:','https:'].includes(url.protocol) || url.origin!==origin || url.username || url.password ||
          ![path,path+'/',path+'/edit',path+'/edit/'].includes(url.pathname)) return null;
      // Do not store credentials or redirect destinations from a URL.
      if ([...url.searchParams.keys()].some(k=>/(?:token|password|session|secret|credential|api.?key|^key$|back_url|return_to)/i.test(k)) ||
          /(?:token|secret|password|api.?key)=/i.test(url.hash)) return null;
      return url.pathname+url.search+url.hash;
    } catch { return null; }
  }
  function step(s, op, now, item) {
    if (!validMs(now)) throw Error('Некорректное время');
    if (op === 'start') {
      if (s || !validId(item?.issue) || typeof item.id !== 'string') throw Error('Уже есть активный таймер или задача недоступна');
      return { v: 1, issue: item.issue, title: String(item.title ?? '').trim().slice(0,180), id: item.id, ...(typeof item.location==='string' ? {location:item.location} : {}), phase: 'running', ms: 0, since: now };
    }
    if (!s || s.id !== item?.id) throw Error('Таймер уже изменился в другой вкладке');
    if (op === 'resume' && s.phase === 'paused') return { ...s, phase: 'running', since: now };
    if (op === 'retryAfterReview' && s.phase === 'uncertain') return { ...s, phase: s.fillId ? 'filled' : 'ready' };
    if (op === 'pause' && s.phase === 'running') return { ...s, phase: 'paused', ms: elapsed(s, now), since: null };
    if (op === 'finish' && ['running','paused'].includes(s.phase)) return { ...s, phase: 'ready', ms: elapsed(s, now), since: null };
    if (op==='fill' && ['running','paused',...pendingPhases].includes(s.phase) &&
        validFillId(item.fillId) && validMs(item.ms) && item.ms>0 && item.ms<=elapsed(s,now) &&
        (s.phase==='running' || item.ms===s.ms)) {
      return {...s,phase:'filled',ms:item.ms,since:null,fillId:item.fillId};
    }
    if (op === 'uncertain' && pendingPhases.includes(s.phase)) return { ...s, phase: 'uncertain' };
    if (op === 'saved' && s.phase === 'uncertain') return null;
    if (op === 'discard' && pendingPhases.includes(s.phase)) return null;
    throw Error('Действие недоступно для этого таймера');
  }
  function store(storage, locks, user, { now = Date.now, emit = () => {} } = {}) {
    if (!validId(user)) throw Error('Войдите в Redmine');
    const key = 'redmine-companion:timer:v1:' + user;
    function snapshot() {
      const raw = storage.getItem(key);
      if (raw === null) return {active:null,recovery:null};
      const value = JSON.parse(raw);
      if (valid(value)) return {active:value,recovery:null}; // v0.5.1 and earlier
      if (value?.v===2 && (value.active===null || valid(value.active)) &&
          valid(value.recovery) && value.recovery.phase==='ready' && value.active?.id!==value.recovery.id) {
        return {active:value.active,recovery:value.recovery};
      }
      throw Error('Состояние таймера повреждено; данные не перезаписаны');
    }
    function lock(fn) {
      if (!locks?.request) throw Error('Для синхронизации нужен Chromium с Web Locks');
      return locks.request(key, async () => {
        let {active,recovery} = snapshot();
        const persist = () => {
          if (recovery) storage.setItem(key,JSON.stringify({v:2,active,recovery}));
          else if (active) storage.setItem(key,JSON.stringify(active));
          else storage.removeItem(key);
          emit();
        };
        const update = (op, item) => {
          active = step(active, op, now(), item);
          persist();
          return active;
        };
        const parkAfterReview = (item,newId) => {
          const {fillId, ...rest} = step(active,'retryAfterReview',now(),item);
          if (recovery && (!validFillId(newId) || newId===recovery.id || newId===active.id)) {
            throw Error('Не удалось отложить замер; данные сохранены.');
          }
          // If the slot is occupied, make the older measurement available first.
          // Exchange both states atomically; there is never a third saved timer.
          active=recovery ? {...recovery,id:newId} : null;
          recovery={...rest,phase:'ready'};
          persist();
        };
        const restoreRecovery = (id,newId) => {
          if (active || !recovery || recovery.id!==id || !validFillId(newId) || id===newId) {
            throw Error('Замер изменился или уже запущен другой таймер.');
          }
          active={...recovery,id:newId}; // Ignore stale form links from before parking.
          recovery=null;
          persist();
          return active;
        };
        return fn({ get: () => active, update, parkAfterReview, restoreRecovery });
      });
    }
    return { key, read: () => snapshot().active, snapshot, lock };
  }

  const clock = ms => {
    const sec = Math.floor(ms / 1000);
    return [Math.floor(sec/3600), Math.floor(sec/60)%60, sec%60].map(x => String(x).padStart(2,'0')).join(':');
  };
  return { valid, elapsed, issueLocation, hourUnits, confirmedTimeEntry, step, store, clock, hours: ms => ms > 0 ? Math.max(0.01, ms / 3600000).toFixed(2) : '' };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CompanionTimer;
