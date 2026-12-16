// An explicit, local report composer. Nothing runs in the background.
(() => {
  const M=CompanionReport;
  function install() {
    const style=document.createElement('style');
    style.textContent=companionResource('report_CSS');
    document.head.append(style);
    const add=(parent,tag,text,cls)=>{
      const child=document.createElement(tag);
      if(text) child.textContent=text;
      if(cls) child.className=cls;
      parent.append(child);
      return child;
    };
    function button(parent,text,action,cls) {
      const b=add(parent,'button',text,cls);
      b.type='button';
      b.addEventListener('click',event=>{ if(event.isTrusted) action(event); });
      return b;
    }
    const bar=document.querySelector('#top-menu');
    const launch=button(bar || document.body,'Отчёт о смене',show,bar?'rc-report-open':'rc-report-open rc-report-floater');
    const dialog=add(document.body,'dialog',null,'rc-report');
    dialog.setAttribute('aria-labelledby','rc-report-title');
    const head=add(dialog,'header');
    add(head,'h2','Отчёт о смене').id='rc-report-title';
    button(head,'Закрыть',()=>dialog.close());
    add(dialog,'p','Чтение доступных данных Redmine от твоего имени. Отчёт не отправляется и не сохраняется автоматически.');
    const form=add(dialog,'form',null,'rc-report-date');
    function input(label) {
      const group=add(form,'label',label+' ');
      const el=add(group,'input');
      el.type='date'; el.required=true;
      return el;
    }
    const from=input('С'),to=input('По');
    const load=add(form,'button','Получить данные','rc-report-primary');
    load.type='submit';
    const status=add(dialog,'p','Выбери период.','rc-report-status');
    status.setAttribute('role','status');
    const warnings=add(dialog,'ul',null,'rc-report-warnings');
    warnings.hidden=true;
    const output=add(dialog,'section',null,'rc-report-output');
    output.hidden=true;
    add(output,'h3','Доступные записи');
    add(output,'p','Сними галочки с записей, которые не нужны. Внутренние комментарии по умолчанию не отмечены.');
    const list=add(output,'div',null,'rc-report-list');
    const total=add(output,'div',null,'rc-report-total');
    total.setAttribute('aria-live','polite');
    const title=add(output,'label','Предпросмотр · можно редактировать');
    title.htmlFor='rc-report-draft';
    const draft=add(output,'textarea',null,'rc-report-draft');
    draft.id='rc-report-draft'; draft.rows=12; draft.spellcheck=false;
    const actions=add(output,'div',null,'rc-report-actions');
    const copy=button(actions,'Скопировать',async ()=>{
      try {
        await navigator.clipboard.writeText(draft.value);
        status.textContent='Готовый отчёт скопирован.';
      } catch {
        draft.focus(); draft.select();
        status.textContent='Chrome не дал доступ к буферу. Текст выделен, скопируй вручную.';
      }
    },'rc-report-primary');
    button(actions,'Пересобрать текст',()=>{
      if (!dirty || window.confirm('Заменить ручные правки отчётом по отмеченным записям?')) rebuild();
    });
    let job, model, excluded=new Set(), dirty=false, stale=false;
    draft.addEventListener('input',()=>{
      dirty=true;
      copy.disabled=stale || !draft.value.trim();
    });
    function updateTotal() {
      const units=model.rows.filter(row=>!excluded.has(row.key)).reduce((sum,row)=>sum+(row.units??0),0);
      total.textContent=model.timeKnown ? 'Включено трудозатрат: '+M.hours(units)+' ч' : 'Трудозатраты недоступны.';
    }
    function rebuild() {
      if (!model) return;
      draft.value=M.reportText({...model,excluded});
      dirty=false; stale=false; copy.disabled=!draft.value.trim();
      updateTotal();
      status.textContent='Черновик готов. Проверь текст и источники.';
    }
    const types={time:'Трудозатраты',creation:'Регистрация',comment:'Комментарий',status:'Статус',change:'Изменение'};
    function direct(parent,text,href) {
      const anchor=add(parent,'a',text);
      anchor.href=location.origin+href; anchor.target='_blank'; anchor.rel='noopener';
    }
    function display(data) {
      model=data;
      excluded=new Set(data.rows.filter(r=>r.private).map(r=>r.key));
      list.replaceChildren(); warnings.replaceChildren();
      for (const warning of data.warnings) add(warnings,'li',warning);
      warnings.hidden=!data.warnings.length;
      let project, issue, projectRows, task;
      for (const row of data.rows) {
        const pk=row.projectId ?? row.project;
        if (project!==pk) {
          project=pk; issue=undefined;
          projectRows=add(list,'section'); add(projectRows,'h4',row.project);
        }
        const id=row.issueId ?? null;
        if (issue!==id) {
          issue=id;
          task=add(projectRows,'div',null,'rc-report-task');
          const line=add(task,'h5');
          if (id) {
            direct(line,'#'+id,'/issues/'+id);
            if(row.title) line.append(' '+row.title);
          } else line.textContent='Без задачи';
        }
        const item=add(task,'div',null,'rc-report-row');
        const label=add(item,'label');
        const select=add(label,'input'); select.type='checkbox'; select.checked=!excluded.has(row.key);
        select.addEventListener('change',()=>{
          select.checked ? excluded.delete(row.key) : excluded.add(row.key);
          if (!dirty) rebuild();
          else {
            stale=true; copy.disabled=true; updateTotal();
            status.textContent='Выбор изменился. «Пересобрать текст» обновит черновик; ручные правки нужно будет внести снова.';
          }
        });
        const labelText=row.private ? 'Внутренний комментарий' : types[row.kind];
        add(label,'span',row.date+' · '+labelText+(row.kind==='time' ? ' · '+M.hours(row.units)+' ч':'')+' · '+row.text);
        if (id && row.anchor) direct(item,row.kind==='comment'?'К комментарию':'К изменению','/issues/'+id+row.anchor);
      }
      if (!data.rows.length) add(list,'p','За период не найдено подтверждённых действий в доступных источниках.');
      output.hidden=false;
      rebuild();
    }
    function show() {
      if(dialog.open) return;
      const today=M.day(new Date());
      from.value=to.value=today; from.max=to.max=today;
      status.textContent='Выбери период.';
      dialog.showModal();
    }
    dialog.addEventListener('close',()=>{
      job?.abort(); job=undefined; model=undefined; excluded.clear(); list.replaceChildren();
      draft.value=''; warnings.replaceChildren(); warnings.hidden=true;
      output.hidden=true; load.disabled=false; stale=false; dirty=false;
      launch.focus();
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if (!event.isTrusted || job) return;
      let range;
      try { range=M.period(from.value,to.value); } catch(error) { status.textContent=error.message; return; }
      if (dirty && !window.confirm('Начать новый отчёт вместо отредактированного черновика?')) return;
      model=undefined; warnings.replaceChildren(); warnings.hidden=true; draft.value=''; list.replaceChildren();
      output.hidden=true; dirty=false; stale=false; load.disabled=true;
      const request=new AbortController(); job=request;
      status.textContent='Читаю трудозатраты и историю задач…';
      try {
        const user=await companionBrowser.ready();
        if (request.signal.aborted) return;
        const data=await CompanionReportData.collect({origin:location.origin,user,range,signal:request.signal});
        if (!request.signal.aborted) display(data);
      } catch(error) {
        if (!request.signal.aborted) status.textContent=error.message || 'Не удалось получить отчёт.';
      } finally {
        if(job===request) { job=undefined; load.disabled=false; }
      }
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',install,{once:true}); else install();
})();
