import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export async function importGLB(buffer,forge){
 const view=new DataView(buffer),u=i=>view.getUint32(i,true);
 if(buffer.byteLength<20||u(0)!==0x46546c67||u(4)!==2||u(8)!==buffer.byteLength||u(16)!==0x4e4f534a||u(12)>buffer.byteLength-20)throw Error('GLB 2.0 文件头无效');
 const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,u(12))));
 const roots=data.scenes?.[data.scene??0]?.nodes;
 const recipe=roots?.length===1&&data.nodes?.[roots[0]]?.extras?.recipe;
 if(recipe?.format==='moso.asset'||recipe?.format==='moso.assembly')return forge.validate(recipe);
 if(data.buffers?.some(b=>b.uri)||data.images?.length||data.animations?.length||data.skins?.length||data.extensionsRequired?.length||data.meshes?.some(m=>m.primitives.some(p=>p.targets||p.mode!=null&&p.mode!==4)))throw Error('外部 GLB 仅支持无贴图、无动画的内嵌静态三角网格');
 if(data.accessors?.some(a=>a.count>300000||a.sparse)||data.nodes?.length>512)throw Error('静态模型过大或含稀疏数据');
 const manager=new T.LoadingManager();manager.setURLModifier(()=>{throw Error('不读取外部资源')});
 const {scene}=await new GLTFLoader(manager).parseAsync(buffer,'');if(new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).length()<1e-6)throw Error('静态模型为空或尺寸过小');scene.updateMatrixWorld(true);
 const parts=[];let count=0;
 try{
  scene.traverse(o=>{
   if(!o.isMesh)return;
   const g=o.geometry,pos=g.attributes.position,n=g.index?.count??pos.count;
   if(o.isInstancedMesh||Array.isArray(o.material)||(count+=n)>30000)throw Error('外部模型限 1 万三角面，不支持实例和多材质网格');
   const points=[],p=new T.Vector3(),flip=o.matrixWorld.determinant()<0;
   for(let i=0;i<n;i++){
    const j=flip?i+2-2*(i%3):i;
    p.fromBufferAttribute(pos,g.index?g.index.getX(j):j).applyMatrix4(o.matrixWorld);
    points.push(...p.toArray().map(x=>+x.toFixed(6)));
   }
   parts.push({points,color:'#'+o.material.color.getHexString()});
  });
  return forge.recipe('staticMesh',{parts});
 }finally{scene.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of [o.material].flat())m.dispose()})}
}
