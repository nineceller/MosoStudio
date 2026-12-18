const prefix='moso:assets:1:';
export function library(storage,validate){
 function read(id){
  const d=JSON.parse(storage.getItem(prefix+id));
  if(!d||d.id!==id||typeof d.name!=='string'||!Array.isArray(d.past)||!Number.isInteger(d.version))throw Error('资产不存在或记录损坏');
  d.recipe=validate(d.recipe);return d;
 }
 function list(){
  const docs=[];let skipped=0;
  for(let i=0;i<storage.length;i++){
   const k=storage.key(i);if(!k?.startsWith(prefix))continue;
   try{docs.push(read(k.slice(prefix.length)))}catch{skipped++}
  }
  return {docs:docs.sort((a,b)=>b.time-a.time),skipped};
 }
 function save(base,name,input){
  name=name.trim();if(!name||name.length>64)throw Error('名称须为 1–64 个字符');
  const recipe=validate(input),old=base&&read(base.id);
  if(old&&old.token!==base.token)throw Error('资产已在其他窗口更改，请另存为');
  const changed=!old||JSON.stringify(old.recipe)!==JSON.stringify(recipe);
  const past=old?.past.slice()??[];
  if(old&&changed)past.unshift({time:old.time,version:old.version,recipe:old.recipe});
  const doc={id:old?.id??crypto.randomUUID(),token:crypto.randomUUID(),favorite:!!old?.favorite,name,recipe,time:Date.now(),version:(old?.version??0)+Number(changed),past:past.slice(0,10)};
  storage.setItem(prefix+doc.id,JSON.stringify(doc));return doc;
 }
 function favorite(id){
  const d=read(id);d.favorite=!d.favorite;storage.setItem(prefix+id,JSON.stringify(d));return d.favorite;
 }
 function remove(d){
  if(read(d.id).token!==d.token)throw Error('资产已更改，请刷新后重试');
  storage.removeItem(prefix+d.id);
 }
 return {read,list,save,favorite,remove};
}
