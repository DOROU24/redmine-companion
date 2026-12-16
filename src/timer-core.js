// Pure state machine and serialized, per-account persistence.
const CompanionTimer = (() => {
  const validId = id => typeof id === 'string' && /^[1-9]\d*$/.test(id);
  const validMs = ms => Number.isSafeInteger(ms) && ms >= 0;
  const valid = s => s && s.v === 1 && validId(s.issue) && typeof s.title === 'string' &&
    s.title.length <= 180 && typeof s.id === 'string' && s.id.length <= 80 && validMs(s.ms) &&
    ['running','paused','ready','uncertain'].includes(s.phase) &&
    (s.phase === 'running' ? validMs(s.since) : s.since === null);
  const elapsed = (s, now) => s.ms + (s.phase === 'running' ? Math.max(0, now - s.since) : 0);
  function step(s, op, now, item) {
    if (!validMs(now)) throw Error('Некорректное время');
    if (op === 'start') {
      if (s || !validId(item?.issue) || typeof item.id !== 'string') throw Error('Уже есть активный таймер или задача недоступна');
      return { v: 1, issue: item.issue, title: String(item.title ?? '').trim().slice(0,180), id: item.id, phase: 'running', ms: 0, since: now };
    }
    if (!s || s.id !== item?.id) throw Error('Таймер уже изменился в другой вкладке');
    if (op === 'resume' && s.phase === 'paused') return { ...s, phase: 'running', since: now };
    if (op === 'retryAfterReview' && s.phase === 'uncertain') return { ...s, phase: 'ready' };
    if (op === 'pause' && s.phase === 'running') return { ...s, phase: 'paused', ms: elapsed(s, now), since: null };
    if (op === 'finish' && ['running','paused'].includes(s.phase)) return { ...s, phase: 'ready', ms: elapsed(s, now), since: null };
    if (op === 'uncertain' && s.phase === 'ready') return { ...s, phase: 'uncertain' };
    if (op === 'saved' && s.phase === 'uncertain') return null;
    if (op === 'discard' && s.phase === 'ready') return null;
    throw Error('Действие недоступно для этого таймера');
  }
  function store(storage, locks, user, { now = Date.now, emit = () => {} } = {}) {
    if (!validId(user)) throw Error('Войдите в Redmine');
    const key = 'redmine-companion:timer:v1:' + user;
    function read() {
      const raw = storage.getItem(key);
      if (raw === null) return null;
      const value = JSON.parse(raw);
      if (!valid(value)) throw Error('Состояние таймера повреждено; данные не перезаписаны');
      return value;
    }
    function lock(fn) {
      if (!locks?.request) throw Error('Для синхронизации нужен Chromium с Web Locks');
      return locks.request(key, async () => {
        let s = read();
        const update = (op, item) => {
          s = step(s, op, now(), item);
          if (s === null) storage.removeItem(key);
          else storage.setItem(key, JSON.stringify(s));
          emit();
          return s;
        };
        return fn({ get: () => s, update });
      });
    }
    return { key, read, lock };
  }
  const clock = ms => {
    const sec = Math.floor(ms / 1000);
    return [Math.floor(sec/3600), Math.floor(sec/60)%60, sec%60].map(x => String(x).padStart(2,'0')).join(':');
  };
  return { valid, elapsed, step, store, clock, hours: ms => ms > 0 ? Math.max(0.01, ms / 3600000).toFixed(2) : '' };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CompanionTimer;
