// No network, form submission, or Redmine-side preview. Preview is literal text.
(() => {
  if (!/^\/issues\/[1-9]\d*(?:\/edit)?\/?$/.test(location.pathname)) return;
  const selector='form#issue-form textarea[name="issue[notes]"], form#issue-form textarea#issue_notes';
  const initialized=new WeakSet(), bindings=new Map();
  function add(parent,tag,text) {
    const n=document.createElement(tag); if (text) n.textContent=text; parent.append(n); return n;
  }
  function setup(field) {
    initialized.add(field);
    let revision=0, pending, undo, sequence=0;
    const widget=document.createElement('section');
    widget.className='rc-comment';
    widget.setAttribute('aria-label','Демо-редактор комментария');
    field.after(widget);
    bindings.set(field,widget);
    add(widget,'strong','Редактор комментария · демо');
    add(widget,'p','Локальные правила, без языковой модели. Ничего не отправляется.');
    const actions=add(widget,'div'); actions.className='rc-comment-actions';
    let status, comparison, apply;
    function button(parent,label,click) {
      const b=add(parent,'button',label); b.type='button';
      b.addEventListener('click',e=>{ if(e.isTrusted) click(); }); return b;
    }
    const modes=[['Грамматика','grammar'],['Формулировки','phrasing'],['Разметка','format']]
      .map(([label,mode])=>button(actions,label,()=>preview(mode)));
    const revert=button(actions,'Отменить правку',()=>{
      if (!undo || revision!==undo.revision || field.value!==undo.result) {
        status.textContent='Черновик изменился. Новые правки сохранены.'; return;
      }
      field.value=undo.original; revision++; undo=null; pending=null;
      revert.disabled=true; comparison.hidden=true;
      status.textContent='Исходный текст восстановлен.'; field.focus();
    });
    revert.disabled=true;
    status=add(widget,'p'); status.setAttribute('role','status');
    comparison=add(widget,'div'); comparison.hidden=true;
    add(comparison,'strong','Предпросмотр · исходная разметка');
    const columns=add(comparison,'div'); columns.className='rc-comment-columns';
    const a=add(columns,'div'); add(a,'strong','Исходный текст'); const original=add(a,'pre');
    const b=add(columns,'div'); add(b,'strong','Результат'); const result=add(b,'pre');
    apply=button(comparison,'Применить к черновику',()=>{
      if (!pending || revision!==pending.revision || field.value!==pending.original) {
        status.textContent='Черновик изменился. Запусти обработку снова.'; return;
      }
      field.value=pending.result; revision++;
      undo={...pending,revision}; pending=null; comparison.hidden=true;
      revert.disabled=false; status.textContent='Применено к черновику. Комментарий не отправлен.'; field.focus();
    });
    field.addEventListener('input',()=>{
      revision++;
      if (pending) {
        pending=null; comparison.hidden=true;
        status.textContent='Черновик изменился. Запусти обработку снова.';
      }
      if (undo) { undo=null; revert.disabled=true; }
    });
    async function preview(mode) {
      const input=field.value, rev=revision, id=++sequence;
      pending=null; comparison.hidden=true;
      status.textContent='Обработка…'; widget.setAttribute('aria-busy','true');
      modes.forEach(b=>b.disabled=true);
      try {
        await new Promise(resolve=>setTimeout(resolve,80));
        const output=await CompanionComment.process(input,mode);
        if (!field.isConnected || id!==sequence) return;
        if (revision!==rev || field.value!==input) {
          status.textContent='Черновик изменился. Запусти обработку снова.'; return;
        }
        original.textContent=input; result.textContent=output;
        pending={original:input,result:output,revision:rev}; comparison.hidden=false;
        apply.disabled=input===output;
        status.textContent=input===output ? 'Демо не нашло безопасных правок.' : 'Сравни текст и подтверди применение.';
      } catch {
        status.textContent=!input.trim() || input.length>20000
          ? 'Нужен комментарий от 1 до 20 000 символов.' : 'Обработка не удалась. Исходный текст не изменён.';
      } finally {
        if(id===sequence) { widget.removeAttribute('aria-busy'); modes.forEach(b=>b.disabled=false); }
      }
    }
  }
  function init() {
    const style=add(document.head,'style'); style.textContent=companionResource('comment_CSS');
    const scan=()=>{
      for(const [field, widget] of bindings) {
        if(!field.isConnected || !field.matches(selector)) {
          widget.remove(); bindings.delete(field); initialized.delete(field);
        } else if(field.nextElementSibling!==widget) field.after(widget);
      }
      document.querySelectorAll(selector).forEach(f=>{if(!initialized.has(f))setup(f);});
    };
    scan();
    new MutationObserver(records=>{
      if (records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1 &&
        (n.matches('textarea, #issue-form') || n.querySelector('textarea, #issue-form'))))) scan();
    }).observe(document.body,{subtree:true,childList:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
