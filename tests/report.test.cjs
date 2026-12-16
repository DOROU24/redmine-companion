const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../src/report-core.js');
const range={from:'2026-03-04',to:'2026-03-05'};
const project={id:1,name:'Поддержка'};
const issue={id:123,project,subject:'Заказ',author:{id:7},created_on:'2026-03-04T12:00:00Z'};
const entry={id:1,project,issue:{id:123},user:{id:7},spent_on:'2026-03-04',hours:.25,comments:'Воспроизведено на стенде.'};
test('inclusive calendar dates, a 31-day report and browser-local timestamp filtering',()=>{
  assert.equal(M.shiftDay('2028-02-28',1),'2028-02-29');
  assert.equal(M.shiftDay('2026-02-29',0),null);
  assert.throws(()=>M.period('2026-01-01','2026-02-01'),/31/);
  assert.throws(()=>M.period('2026-02-01','2026-01-01'),/корректный/);
  const local=new Date(2026,2,5,0,0,0).toISOString();
  assert.equal(M.inPeriod(local,range,true),true);
  assert.equal(M.inPeriod('2026-03-04',range,true),false);
  assert.equal(M.inPeriod('2026-03-06',range),false);
});
test('deduplicate time and activities; never count other authors or time outside the period',()=>{
  const journal={id:42,user:{id:7},created_on:'2026-03-04T12:30:00Z',private_notes:true,notes:'Проверено',details:[
    {property:'attr',name:'status_id',old_value:'1',new_value:'2'},
    {property:'attr',name:'assigned_to_id',old_value:'3',new_value:'7'},
    {property:'attr',name:'description',old_value:'a',new_value:'b'}
  ]};
  const rows=M.rowsOf({user:'7',range,
    time:[entry,{...entry},{...entry,id:2,user:{id:9}},{...entry,id:3,spent_on:'2026-03-06'},{...entry,id:4,hours:null}],
    issues:[issue], details:[{...issue,journals:[journal,journal,{...journal,id:43,user:{id:2}}]}],
    anchors:{'123:42':'#note-2'},statuses:{1:'Новая',2:'В работе'}
  });
  assert.equal(rows.length,5);
  assert.equal(rows.filter(row=>row.kind==='time').length,1);
  assert.equal(rows.find(row=>row.kind==='time').units,250000);
  assert.equal(rows.find(row=>row.kind==='comment').private,true);
  assert.equal(rows.find(row=>row.kind==='status').text,'Изменён статус: Новая → В работе');
  assert.equal(rows.find(row=>row.kind==='change').text,'Изменён исполнитель');
  let text=M.reportText({rows,range,origin:'https://redmine.example',excluded:new Set(['time:1','comment:123:42'])});
  assert.match(text,/https:\/\/redmine\.example\/issues\/123#note-2/);
  assert.match(text,/Итого списано: 0 ч/);
  assert.doesNotMatch(text,/Воспроизведено|Проверено/);
});
test('only allow known link anchors and do not manufacture a total for an unavailable source',()=>{
  const other={id:42,user:{id:7},created_on:'2026-03-04T12:30:00Z',notes:'[подмена](javascript:bad) <script>текст</script>'};
  const rows=M.rowsOf({user:'7',range,details:[{...issue,journals:[other]}],anchors:{'123:42':'javascript:bad'}});
  const text=M.reportText({rows,range,origin:'https://redmine.example',partial:true,timeKnown:false});
  assert.doesNotMatch(text,/\/issues\/123javascript|<script>/);
  assert.match(text,/источник трудозатрат недоступен/);
});
