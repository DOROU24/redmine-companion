const test=require('node:test');
const assert=require('node:assert/strict');
const {process}=require('../src/comment-core.js');
test('conservative grammar, phrase and format modes',async()=>{
  assert.equal(await process('Проверено  снова ,без ошибок.', 'grammar'),'Проверено снова, без ошибок.');
  assert.equal(await process('На данный момент нет ошибок.', 'phrasing'),'Сейчас нет ошибок.');
  assert.equal(await process('Проверено ', 'format'),'Проверено');
  assert.equal(await process('Проверено  ', 'format'),'Проверено  ');
});
test('protects technical terms, links, IDs, markup and fenced code',async()=>{
  const text='Ошибка API  на #42, https://example.invalid\nh2. Заголовок\n<pre>\nПроверено  снова ,без ошибок.\n</pre>\n~~~\nПроверено  снова ,без ошибок.\n~~~\n    Проверено  снова ,без ошибок.';
  assert.equal(await process(text,'grammar'),text);
});
test('provider contract and invalid requests',async()=>{
  await assert.rejects(process(' ', 'grammar'));
  await assert.rejects(process('Текст','missing'));
  await assert.rejects(process('Текст','grammar',{process:async()=>null}));
  assert.equal(await process('Текст','grammar',{process:async ({text,mode,markup})=>[text,mode,markup].join('|')}),'Текст|grammar|redmine');
});
