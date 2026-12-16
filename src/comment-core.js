// Conservative deterministic demo. A provider receives {mode,text,markup} and returns text.
const CompanionComment = (() => {
  const modes = new Set(['grammar','phrasing','format']);
  function demo(text, mode) {
    return text.split(/(\r?\n)/).map(line => {
      // Only edit simple prose. Leave structured lines, code, identifiers and technical references intact.
      if (!/^[\p{L} ,.!?]+$/u.test(line) || /[A-Za-z]/.test(line) || !/\p{L}/u.test(line)) return line;
      if (mode === 'grammar') return line.replace(/ {2,}(?=\p{L})/gu,' ').replace(/ +([,.!?])/g,'$1').replace(/, *(?=\p{L})/gu,', ');
      if (mode === 'phrasing') return line.replace(/^На данный момент(?= )/,'Сейчас').replace(/^В настоящий момент(?= )/,'Сейчас');
      // A Markdown hard break is two or more trailing spaces; never remove it.
      return line.replace(/(?<=\S) $/,'');
    }).join('');
  }
  const demoProvider = Object.freeze({async process({text,mode}) {
    // Preserve multiline code/preformatted blocks (including unclosed ones).
    let fenced = '', pre = false;
    return text.split(/(\r?\n)/).map(line => {
      const fence=line.match(/^\s*(\x60{3,}|~{3,})/);
      if (fence) {
        if (!fenced) fenced=fence[1];
        else if (fenced[0]===fence[1][0] && fence[1].length>=fenced.length && !line.trim().slice(fence[1].length).trim()) fenced='';
        return line;
      }
      if (/<(?:pre|code)\b/i.test(line)) pre=true;
      const out = fenced || pre || /^\s/.test(line) ? line : demo(line,mode);
      if (/<\/(?:pre|code)>/i.test(line)) pre=false;
      return out;
    }).join('');
  }});
  async function process(text, mode, provider=demoProvider, markup='redmine') {
    if (!modes.has(mode) || typeof text!=='string' || !text.trim() || text.length>20000) throw Error('Нужен комментарий от 1 до 20 000 символов.');
    const result=await provider.process({text,mode,markup});
    if (typeof result!=='string' || !result.trim() || result.length>20000) throw Error('Обработчик вернул неподходящий текст.');
    return result;
  }
  return {process,demoProvider};
})();
if (typeof module!=='undefined' && module.exports) module.exports=CompanionComment;
