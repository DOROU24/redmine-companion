// Deterministic report model. Nothing here reads the network or persists records.
const CompanionReport = (() => {
  const numericId=value=>/^[1-9]\d*$/.test(String(value ?? '')) ? String(value) : null;
  const clean=value=>String(value ?? '').replace(/\s+/gu,' ').trim();
  const day=date=>[date.getFullYear(),date.getMonth()+1,date.getDate()].map((n,i)=>String(n).padStart(i?2:4,'0')).join('-');
  function asDay(input) {
    if (typeof input!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return null;
    const date=new Date(input+'T12:00:00');
    return Number.isFinite(+date) && day(date)===input ? date : null;
  }
  function shiftDay(input,n) {
    const date=asDay(input);
    if (!date) return null;
    date.setDate(date.getDate()+n);
    return day(date);
  }
  function period(from,to) {
    if (!asDay(from) || !asDay(to) || from>to) throw Error('Выбери корректный период: начало не позже конца.');
    if (to>shiftDay(from,30)) throw Error('За один раз можно собрать не больше 31 дня.');
    if (to>day(new Date())) throw Error('Конец периода не может быть позже сегодня.');
    return {from,to};
  }
  function inPeriod(value,{from,to},timestamp=false) {
    let candidate=value;
    if (timestamp) {
      if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}T[^ ]+(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return false;
      const date=new Date(value);
      if (!Number.isFinite(+date)) return false;
      candidate=day(date);
    }
    return Boolean(asDay(candidate) && candidate>=from && candidate<=to);
  }
  function excerpt(value,size=200) {
    const text=clean(value);
    if (text.length<=size) return text;
    const start=text.slice(0,size);
    const boundary=start.lastIndexOf(' ');
    return start.slice(0,boundary>size/2 ? boundary : size).trimEnd()+'…';
  }
  const projectOf=(project)=>({projectId:numericId(project?.id),project:clean(project?.name) || 'Проект не указан'});
  function rowsOf({user,range,time=[],issues=[],details=[],anchors={},statuses={}}) {
    user=numericId(user);
    if (!user) return [];
    const rows=new Map();
    const meta=new Map();
    for (const data of [...issues,...details]) {
      const issueId=numericId(data?.id);
      if (issueId && data.project) meta.set(issueId,{...projectOf(data.project),title:excerpt(data.subject,180)});
    }
    function add(row) { if (!rows.has(row.key)) rows.set(row.key,row); }
    for (const entry of time) {
      const id=numericId(entry?.id), issueId=numericId(entry?.issue?.id);
      if (!id || numericId(entry.user?.id)!==user || !inPeriod(entry.spent_on,range)) continue;
      if (typeof entry.hours!=='number' && (typeof entry.hours!=='string' || !/^\d+(?:\.\d+)?$/.test(entry.hours))) continue;
      const units=Math.round(Number(entry.hours)*1000000);
      if (!Number.isSafeInteger(units) || units<0) continue;
      const title=meta.get(issueId)?.title || '';
      add({key:'time:'+id,kind:'time',issueId,...projectOf(entry.project ?? (meta.has(issueId) ? {id:meta.get(issueId).projectId,name:meta.get(issueId).project} : null)),
        title,date:entry.spent_on,units,text:excerpt(entry.comments) || excerpt(entry.activity?.name) || 'Трудозатраты'});
    }
    for (const issue of [...issues,...details]) {
      const issueId=numericId(issue?.id);
      if (!issueId) continue;
      const group=meta.get(issueId) ?? {...projectOf(null),title:excerpt(issue.subject,180)};
      if (numericId(issue.author?.id)===user && inPeriod(issue.created_on,range,true)) {
        add({key:'create:'+issueId,kind:'creation',issueId,...group,date:day(new Date(issue.created_on)),text:'Зарегистрирована задача'});
      }
      const journals=Array.isArray(issue.journals)?issue.journals:[];
      for (const journal of journals) {
        const journalId=numericId(journal?.id);
        if (!journalId || numericId(journal.user?.id)!==user || !inPeriod(journal.created_on,range,true)) continue;
        const key=issueId+':'+journalId, date=day(new Date(journal.created_on));
        const anchor=/^#(?:note|change)-\d+$/.test(anchors[key] ?? '') ? anchors[key] : '';
        const text=excerpt(journal.notes);
        if (text) add({key:'comment:'+key,kind:'comment',issueId,...group,date,text,anchor,private:journal.private_notes===true});
        (Array.isArray(journal.details)?journal.details:[]).forEach((detail,i)=>{
          const after=numericId(detail?.new_value), before=numericId(detail?.old_value);
          if (detail?.property!=='attr') return;
          const other={assigned_to_id:'Изменён исполнитель',priority_id:'Изменён приоритет',done_ratio:'Изменена готовность'};
          if (detail.name!=='status_id') {
            if (Object.hasOwn(other,detail.name) && String(detail.old_value)!==String(detail.new_value)) {
              add({key:'change:'+key+':'+i,kind:'change',issueId,...group,date,text:other[detail.name],anchor});
            }
            return;
          }
          if (!after || after===before) return;
          const name=id=>clean(statuses[id]) || '#'+id;
          add({key:'status:'+key+':'+i,kind:'status',issueId,...group,date,
            text:before ? 'Изменён статус: '+name(before)+' → '+name(after) : 'Установлен статус: '+name(after),anchor});
        });
      }
    }
    return [...rows.values()].sort((a,b)=>a.project.localeCompare(b.project,'ru') ||
      Number(a.issueId ?? 0)-Number(b.issueId ?? 0) || a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  }
  const hours=units=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:6,useGrouping:false}).format(units/1000000);
  const esc=value=>clean(value).replace(/[\\*\[\]()<>_#\x60~|]/gu,'\\$&');
  function reportText({rows,range,origin,excluded=new Set(),partial=false,timeKnown=true}) {
    const url=new URL(origin).origin;
    const included=rows.filter(row=>!excluded.has(row.key));
    const groups=new Map();
    let total=0;
    for (const row of included) {
      total+=row.units ?? 0;
      const pk=row.projectId ?? row.project;
      if (!groups.has(pk)) groups.set(pk,{name:row.project,issues:new Map()});
      const issues=groups.get(pk).issues;
      const key=row.issueId ?? '';
      if (!issues.has(key)) issues.set(key,[]);
      issues.get(key).push(row);
    }
    const label=range.from===range.to ? range.from : range.from+' — '+range.to;
    const lines=['Отчёт о смене • '+label,''];
    for (const {name,issues} of groups.values()) {
      lines.push('**'+esc(name)+'**','');
      for (const [id,entries] of issues) {
        const title=entries.find(x=>x.title)?.title;
        const head=id ? '[#'+id+']('+url+'/issues/'+id+')' : 'Без привязки к задаче';
        lines.push('- '+head+(title ? ' '+esc(title) : ''));
        for (const row of entries) {
          const label=row.kind==='comment' ? (row.private ? 'Внутренний комментарий: ' : 'Комментарий: ') : row.kind==='time' ? hours(row.units)+' ч · ' : '';
          const labelLink=row.kind==='comment' ? 'К комментарию' : 'К изменению';
          const note=row.anchor ? ' ['+labelLink+']('+url+'/issues/'+id+row.anchor+')' : '';
          lines.push('  - '+row.date+' · '+label+esc(row.text)+note);
        }
      }
      lines.push('');
    }
    if (!included.length) lines.push('Нет включённых подтверждённых действий.','');
    if (!timeKnown) lines.push('Итого списано: источник трудозатрат недоступен.');
    else lines.push((partial ? 'Итого по доступным включённым записям: ' : 'Итого списано: ')+hours(total)+' ч.');
    if (partial) lines.push('Внимание: данные доступны не полностью. Проверь ограничения источников.');
    return lines.join('\n');
  }
  return {numericId,clean,day,shiftDay,period,inPeriod,excerpt,rowsOf,hours,reportText};
})();
if (typeof module !== 'undefined' && module.exports) module.exports=CompanionReport;
