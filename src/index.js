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
  const def=registry.get(id);if(!def||!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('生成器或种子无效');
  if(!params||typeof params!=='object'||Array.isArray(params)||Object.keys(params).some(k=>!Object.hasOwn(def.fields,k)))throw Error('未知参数');
  const values={};for(const [k,[label,init,lo,hi,step]] of Object.entries(def.fields)){
   const v=Object.hasOwn(params,k)?params[k]:init;
   if(typeof init==='string'?typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v):!Number.isFinite(v)||v<lo||v>hi||(step===1&&!Number.isInteger(v)))throw Error('参数无效：'+label);
   values[k]=v;
  }
  return {format:'moso.asset',version:1,generator:id,revision:def.revision??1,unit:'m',up:'Y',front:'+Z',origin:'bottom-center',seed,params:values};
 }
 function validate(input){if(input?.format==='bagua.forge' && input.version===1)input={...input,format:'moso.asset'};const r=recipe(input.generator,input.params,input.seed);for(const k of Object.keys(r))if(k!=='params'&&input[k]!==r[k])throw Error('不支持的资产字段：'+k);if(!input.params||Object.keys(input.params).length!==Object.keys(r.params).length)throw Error('配方不完整');return r}
 function build(input){const data=validate(input),root=new T.Group(),owned=new Set(),held=new Set();root.name=data.generator;root.userData.recipe=data;
  function share(k,fn){let rec=pool.get(k);if(!rec){rec={obj:fn(),n:0};pool.set(k,rec)}if(!held.has(k)){held.add(k);rec.n++}return rec.obj}
  function material(color,flat=false,grain=false){
   const map=grain?share('grain',()=>{let rng=createRNG(909),a=new Uint8Array(64*64*4);for(let i=0;i<4096;i++){let n=214+20*rng()+17*Math.sin(i%64*.9+Math.sin(i/64*.098)*2);a.set([n,n,n,255],i*4)}let tex=new T.DataTexture(a,64,64);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex}):null;
   return share([color,flat,grain].join('/'),()=>new T.MeshStandardMaterial({color,flatShading:flat,roughness:.8,map,side:T.DoubleSide}));
  }
  function mesh(name,g,m,x=0,y=0,z=0){owned.add(g);let o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);root.add(o);return o}
  let released=false;function dispose(){if(released)return;released=true;root.removeFromParent();for(const g of owned)g.dispose();for(const key of held){let e=pool.get(key);if(!--e.n){e.obj.dispose();pool.delete(key)}}}
  try{registry.get(data.generator).build({T,geom,material,mesh,rng:createRNG(data.seed),p:data.params});
   const box=new T.Box3().setFromObject(root,true),c=box.getCenter(new T.Vector3());if(box.isEmpty())throw Error('空资产');
   for(let child of root.children)child.position.sub(new T.Vector3(c.x,box.min.y,c.z));root.updateMatrixWorld(true);
   return {root,recipe:data,dispose};
  }catch(e){dispose();throw e}
 }
 return {register,registry,geom,recipe,validate,build,resources:()=>pool.size};
}
