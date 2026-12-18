// Bagua standalone subset: jimao-engine 06d3204, src/core/rng.js and src/geom.
import {createGeom} from './bagua/geom/index.js';
import {createRNG} from './bagua/rng.js';
import {models} from './models.js';
export {createMoso as createForge};
export function createMoso(T){
 const geom=createGeom(T), registry=new Map(), pool=new Map();
 function register(id,def){if(registry.has(id)||!def.build)throw Error('生成器冲突或缺失');registry.set(id,def)}
 for(const [id,d] of Object.entries(models))register(id,d);
 function recipe(id,params={},seed=702){
  if(id==='staticMesh'){
   const parts=params?.parts;let total=0;
   if(!Array.isArray(parts)||!parts.length||parts.length>128||Object.keys(params).length!==1)throw Error('外部网格数量应为 1–128');
   const clean=parts.map(({color,points})=>{
    if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color)||!Array.isArray(points)||!points.length||points.length%9||(total+=points.length)>90000||!points.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000))throw Error('外部网格数据无效');
    return {color,points:points.slice()};
   });
   return {format:'moso.asset',version:1,generator:id,revision:1,unit:'m',up:'Y',front:'+Z',origin:'bottom-center',seed:702,params:{parts:clean}};
  }
  const def=registry.get(id);if(!def||!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('生成器或种子无效');
  if(!params||typeof params!=='object'||Array.isArray(params)||Object.keys(params).some(k=>!Object.hasOwn(def.fields,k)))throw Error('未知参数');
  const values={};for(const [k,[label,init,lo,hi,step]] of Object.entries(def.fields)){
   const v=Object.hasOwn(params,k)?params[k]:init;
   if(typeof init==='string'?typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v):!Number.isFinite(v)||v<lo||v>hi||(step===1&&!Number.isInteger(v)))throw Error('参数无效：'+label);
   values[k]=v;
  }
  return {format:'moso.asset',version:1,generator:id,revision:def.revision??1,unit:'m',up:'Y',front:'+Z',origin:'bottom-center',seed,params:values};
 }
 function combine(items,transforms){
  if(!Array.isArray(items)||items.length<2||items.length>16)throw Error('组合需要 2–16 个成员');
  const data={format:'moso.assembly',version:1,generator:'assembly',unit:'m',up:'Y',front:'+Z',items:items.map(item=>{
   if(item?.generator==='assembly')throw Error('暂不支持嵌套组合');return validate(item);
  })};
  if(transforms!==undefined)data.transforms=validate({...data.items[0],transforms}).transforms;
  return data;
 }
 function validate(input){if(input?.generator==='assembly'){
  const d=combine(input.items,input.transforms);for(const k of ['format','version','unit','up','front'])if(input[k]!==d[k])throw Error('组合字段无效');return d;
 }if(input?.format==='bagua.forge' && input.version===1)input={...input,format:'moso.asset'};const r=recipe(input.generator,input.params,input.seed);for(const k of Object.keys(r))if(k!=='params'&&input[k]!==r[k])throw Error('不支持的资产字段：'+k);if(!input.params||Object.keys(input.params).length!==Object.keys(r.params).length)throw Error('配方不完整');
  if(input.transforms!==undefined){
   const t=input.transforms;if(!t||typeof t!=='object'||Array.isArray(t))throw Error('部件变换格式错误');
   r.transforms={};for(const [id,v] of Object.entries(t)){
    if(!/^.{1,32}:\d{1,3}(:\d{1,3})?$/.test(id)||!Array.isArray(v)||v.length!==10||!v.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000)||Math.abs(Math.hypot(...v.slice(3,7))-1)>1e-5||v.slice(7).some(x=>x<.001))throw Error('无效部件变换');
    r.transforms[id]=v.slice();
   }
  }return r}
 function build(input){const data=validate(input),root=new T.Group(),owned=new Set(),held=new Set();root.name=data.generator;root.userData.recipe=data;
  function share(k,fn){let rec=pool.get(k);if(!rec){rec={obj:fn(),n:0};pool.set(k,rec)}if(!held.has(k)){held.add(k);rec.n++}return rec.obj}
  function material(color,flat=false,grain=false){
   const map=grain?share('grain',()=>{let rng=createRNG(909),a=new Uint8Array(64*64*4);for(let i=0;i<4096;i++){let n=214+20*rng()+17*Math.sin(i%64*.9+Math.sin(i/64*.098)*2);a.set([n,n,n,255],i*4)}let tex=new T.DataTexture(a,64,64);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex}):null;
   return share([color,flat,grain].join('/'),()=>new T.MeshStandardMaterial({color,flatShading:flat,roughness:.8,map,side:T.DoubleSide}));
  }
  function mesh(name,g,m,x=0,y=0,z=0){owned.add(g);let o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);root.add(o);return o}
  const members=[];
  let released=false;function dispose(){if(released)return;released=true;root.removeFromParent();for(const a of members)a.dispose();for(const g of owned)g.dispose();for(const key of held){let e=pool.get(key);if(!--e.n){e.obj.dispose();pool.delete(key)}}}
  try{if(data.generator==='assembly'){
    let x=0;
    for(const item of data.items){
     const a=build(item);members.push(a);const bounds=new T.Box3().setFromObject(a.root,true);
     a.root.position.x=x-bounds.min.x;x+=bounds.max.x-bounds.min.x+.15;
     a.root.name=(registry.get(item.generator)?.title??'静态网格')+' '+members.length;a.root.userData.partId='member:'+members.length;root.add(a.root);
    }
   }else if(data.generator==='staticMesh'){
    for(const {points,color} of data.params.parts){
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();mesh('静态网格',g,material(color,true));
    }
   }else registry.get(data.generator).build({T,geom,material,mesh,rng:createRNG(data.seed),p:data.params});
   const box=new T.Box3().setFromObject(root,true),c=box.getCenter(new T.Vector3());if(box.isEmpty())throw Error('空资产');
   for(let child of root.children)child.position.sub(new T.Vector3(c.x,box.min.y,c.z));root.updateMatrixWorld(true);
   const counters=new Map(),base=new Map();
   for(const o of root.children){
    const n=counters.get(o.name)??0;counters.set(o.name,n+1);
    const id=o.userData.partId??=o.name+':'+n;
    base.set(id,{p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()});
    const t=data.transforms?.[id];if(!t)continue;
    o.position.add(new T.Vector3().fromArray(t));o.quaternion.multiply(new T.Quaternion().fromArray(t,3));o.scale.multiply(new T.Vector3().fromArray(t,7));
   }
   root.updateMatrixWorld(true);
   function capture(o){const id=o.userData.partId,b=base.get(id);if(!b||o.parent!==root)throw Error('部件不属于此模型');
    const v=[...o.position.clone().sub(b.p).toArray(),...b.q.clone().invert().multiply(o.quaternion).normalize().toArray(),...o.scale.clone().divide(b.s).toArray()];
    data.transforms=validate({...data,transforms:{...data.transforms,[id]:v}}).transforms;
   }
   return {root,recipe:data,dispose,capture};
  }catch(e){dispose();throw e}
 }
 return {register,registry,geom,recipe,combine,validate,build,resources:()=>pool.size};
}
