import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as current from 'three';
import * as legacy from 'three-r170';
import {createForge} from './src/index.js';
for(const T of [legacy,current]){
 const f=createForge(T);
 for(const [id,d] of f.registry){
  const r=JSON.parse(fs.readFileSync(new URL(`examples/${id}.moso.json`,import.meta.url)));
  assert.deepEqual(f.validate({...r,format:'bagua.forge'}),r);
  const a=f.build(r),b=f.build(JSON.parse(JSON.stringify(a.recipe)));
  assert.deepEqual(a.root.children.map(m=>m.geometry.attributes.position.array),b.root.children.map(m=>m.geometry.attributes.position.array));
  assert.throws(()=>f.build({...r,revision:444}));assert.throws(()=>f.build({...r,params:{...r.params,bad:1}}));
  if(d.random){const alt=f.build({...r,seed:77});assert.notDeepEqual(alt.root.children.map(m=>[m.position,m.scale,m.geometry.attributes.position.array]),a.root.children.map(m=>[m.position,m.scale,m.geometry.attributes.position.array]));alt.dispose()}
  for(const k of [2,3]){
   let q=f.build(f.recipe(id,Object.fromEntries(Object.entries(d.fields).map(([key,v])=>[key,v[k]??v[1]]))));
   let bb=new T.Box3().setFromObject(q.root,true),c=bb.getCenter(new T.Vector3());assert(Math.abs(bb.min.y)+Math.abs(c.x)+Math.abs(c.z)<1e-5);
   for(let m of q.root.children){for(let attr of Object.values(m.geometry.attributes))assert(attr.array.every(Number.isFinite));if(m.geometry.index)assert(m.geometry.index.array.every(v=>v<m.geometry.attributes.position.count))}q.dispose();
  }
  if(id==='mask'){const ray=new T.Raycaster(new T.Vector3(.142,.387,2),new T.Vector3(0,0,-1));assert.equal(ray.intersectObject(a.root,true).length,0);ray.ray.origin.x=0;assert(ray.intersectObject(a.root,true).length>0)}
  const o=a.root.children.at(-1);o.position.x+=.32;o.rotateY(.47);o.scale.z*=1.2;a.capture(o);o.updateMatrix();
  const reload=f.build(JSON.parse(JSON.stringify(a.recipe)));assert(reload.root.children.at(-1).matrix.elements.every((v,i)=>Math.abs(v-o.matrix.elements[i])<1e-7));reload.dispose();
  assert.throws(()=>f.build({...r,transforms:{'bad:0':[0]}}));
  if(id==='pine'){const twig=a.root.children.find(x=>x.userData.partId==='branch:2:1');twig.position.x+=1;a.capture(twig);const change={...a.recipe,params:{...r.params,density:5}},alt=f.build(change),raw=f.build({...change,transforms:undefined});const x=t=>t.root.children.find(m=>m.userData.partId==='branch:2:1').position.x;assert(Math.abs(x(alt)-x(raw)-1)<1e-7);alt.dispose();raw.dispose()}
  a.dispose();a.dispose();assert(f.resources()>0);b.dispose();assert.equal(f.resources(),0);console.log(T.REVISION,id,'OK');
 }
}
