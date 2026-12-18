import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createMoso} from '../src/index.js';
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),forge=createMoso(T),scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.001,200),orbit=new OrbitControls(camera,canvas);
let renderer,asset,grid,size,center,wire=false,angle=0;
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio))}catch{$('warn').textContent='预览需要 WebGL 2，请使用支持硬件加速的浏览器。配方与模型仍可导出。'}
const sun=new T.DirectionalLight(0xffebce,2.25),rim=new T.DirectionalLight(0xbde6ff,1.5);sun.position.set(-3,5,4);rim.position.set(3,3,-4);scene.add(sun,rim,new T.HemisphereLight(0xffffff,0xe2c6b0,1.6));
const lines=new T.MeshBasicMaterial({wireframe:true,color:0xacead7});
function draw(){if(!asset||!renderer)return;scene.overrideMaterial=wire?lines:null;renderer.render(scene,camera)}
orbit.addEventListener('change',draw);
function fit(i=angle){angle=i;const dir=new T.Vector3(...[[.55,.34,1],[0,0,1],[1,0,0],[0,1,.00001]][i]);orbit.target.copy(center);camera.position.copy(center).addScaledVector(dir.normalize(),size.length()*1.74/Math.min(1,camera.aspect));orbit.update();draw()}
new ResizeObserver(()=>{if(!canvas.clientWidth||!canvas.clientHeight)return;camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();renderer?.setSize(canvas.clientWidth,canvas.clientHeight,false);if(asset)fit()}).observe(canvas);
const history=[],future=[],drafts=new Map();let committed;
function remember(){let s=JSON.stringify(asset.recipe);if(s!==committed){if(committed)history.push(committed);if(history.length>80)history.shift();future.length=0;committed=s} $('undo').disabled=!history.length;$('redo').disabled=!future.length}
function show(data,refresh=true){let next=forge.build(data);asset?.dispose();asset=next;scene.add(asset.root);drafts.set(data.generator,data);
 let box=new T.Box3().setFromObject(asset.root,true);size=box.getSize(new T.Vector3());center=box.getCenter(new T.Vector3());let faces=0;asset.root.traverse(o=>{if(o.isMesh)faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3});
 if(grid){scene.remove(grid);grid.dispose()}grid=new T.GridHelper(3*size.length(),30,0x81bcac,0x657278);grid.material.transparent=true;grid.material.opacity=.39;grid.visible=$('grid').classList.contains('on');scene.add(grid);
 $('info').innerHTML=`${asset.root.children.length} 网格 · ${faces.toLocaleString()} 三角面<br>${size.toArray().map(x=>x.toFixed(3)).join(' × ')} m`;
 $('status').textContent='本地编辑 · '+data.generator+'.moso.json';
 if(refresh){editor(data);fit(0)}else draw();
}
function apply(data){show(data);remember()}
function travel(a,b){if(!a.length)return;b.push(committed);committed=a.pop();show(JSON.parse(committed));remember()}
$('undo').onclick=()=>travel(history,future);$('redo').onclick=()=>travel(future,history);$('reset').onclick=()=>apply(forge.recipe(asset.recipe.generator));
function editor(data){const id=data.generator,def=forge.registry.get(id),fields=$('fields');fields.replaceChildren();$('name').textContent=def.title;
 for(let el of $('items').children)el.classList.toggle('on',el.dataset.id===id);
 for(let [key,[label,val,min,max,step]] of Object.entries(def.fields)){
  const row=document.createElement('label'),isColor=typeof val==='string';row.innerHTML=`<div class="row">${label}<output></output></div><input type="${isColor?'color':'range'}">`;
  let input=row.querySelector('input'),out=row.querySelector('output');if(!isColor)Object.assign(input,{min,max,step});input.value=out.textContent=data.params[key];
  input.oninput=()=>{out.textContent=input.value;let r=asset.recipe;show(forge.recipe(id,{...r.params,[key]:isColor?input.value:Number(input.value)},r.seed),false)};input.onchange=()=>{remember();fit()};fields.append(row)
 }
 if(def.random){let row=document.createElement('div');row.className='row';row.innerHTML='<span>种子</span><input type="number" min="0" max="4294967295"><button>换一组</button>';let el=row.querySelector('input');el.value=data.seed;el.onchange=()=>{if(!el.checkValidity()||!el.value){el.value=asset.recipe.seed;return}apply(forge.recipe(id,asset.recipe.params,+el.value))};row.lastChild.onclick=()=>apply(forge.recipe(id,asset.recipe.params,crypto.getRandomValues(new Uint32Array(1))[0]));fields.append(row)}
}
const icons=['M16 2L7 14H11L4 23H28L21 14H25Z M16 23V30','M2 23L9 9L22 6L30 21L23 27H8Z M9 9L18 15L22 6M18 15L23 27','M4 29L24 7M9 24Q3 7 27 3Q29 23 9 24Z','M3 7L16 3L29 7L26 23L16 30L6 23Z M8 13L14 16L9 17Z M24 13L18 16L23 17Z','M3 9L16 2L29 9V23L16 30L3 23Z M3 9L16 16L29 9M16 16V30'];
for(let [id,d] of forge.registry){let b=document.createElement('button');b.dataset.id=id;b.innerHTML=`<svg viewBox="0 0 32 32"><path d="${icons.shift()}"/></svg><div>${d.title}<small>${d.tag}</small></div>`;b.onclick=()=>apply(drafts.get(id)??forge.recipe(id));$('items').append(b)}
Array.from($('views').children).slice(0,4).forEach((b,i)=>b.onclick=()=>fit(i));$('wire').onclick=()=>{wire=$('wire').classList.toggle('on');draw()};$('grid').onclick=()=>{grid.visible=$('grid').classList.toggle('on');draw()};
function download(name,blob){const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('save').onclick=()=>download(asset.recipe.generator+'.moso.json',new Blob([JSON.stringify(asset.recipe,null,2)],{type:'application/json'}));
$('glb').onclick=async()=>{let copy=forge.build(asset.recipe);try{const buffer=await new GLTFExporter().parseAsync(copy.root,{binary:true});download(copy.recipe.generator+'.glb',new Blob([buffer],{type:'model/gltf-binary'}))}catch(e){$('status').textContent='导出失败：'+e.message}finally{copy.dispose()}};
$('load').onclick=()=>$('file').click();$('file').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{if(file.size>65536)throw Error('配方超过 64 KiB');apply(forge.validate(JSON.parse(await file.text())))}catch(err){$('status').textContent='导入失败：'+err.message}finally{e.target.value=''}};
apply(forge.recipe('pine'));
