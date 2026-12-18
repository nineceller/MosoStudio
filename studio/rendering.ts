import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { control } from './controls.ts';
import { $ } from './dom.ts';
import type { createViewport } from './viewport.ts';

export function frameShadow(sun: T.DirectionalLight, center: T.Vector3, span: number) {
  const camera = sun.shadow.camera;
  sun.target.position.copy(center);
  sun.position.copy(center).addScaledVector(sun.userData.direction, span * 2);
  Object.assign(camera, {
    left: -span * 0.56,
    right: span * 0.56,
    bottom: -span * 0.56,
    top: span * 0.56,
    near: span,
    far: span * 3,
  });
  camera.updateProjectionMatrix();
  sun.shadow.normalBias = span * 0.001;
  sun.shadow.bias = -0.00025;
}
function depthTarget(n: number) {
  const rt = new T.WebGLRenderTarget(n, n, { depthTexture: new T.DepthTexture(n, n) });
  rt.texture.generateMipmaps = false;
  return rt;
}
const vertexShader = `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// Both passes use a depth-only model layer; helpers, glass and grid never occlude the model.
const taps = `varying vec2 st;uniform sampler2D depths;uniform float amount;
vec2 disk(int i){float t=float(i)+.5;return vec2(cos(t*2.39996),sin(t*2.39996))*sqrt(t/24.);}`;
const contactShader =
  taps +
  `void main(){float a=0.;for(int i=0;i<24;i++){
 float h=texture2D(depths,vec2(st.x,1.-st.y)+disk(i)*.018).x;
 a+=1.-smoothstep(.001,.11,h);}
 gl_FragColor=vec4(0.,0.,0.,amount*a/24.);}`;
const occlusionShader =
  taps +
  `
uniform mat4 inverseProjection;uniform vec2 radius;uniform float reach;
vec3 viewPoint(vec2 q,float z){vec4 p=inverseProjection*vec4(q*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
void main(){float z=texture2D(depths,st).x;vec3 p=viewPoint(st,z);
vec3 normal=normalize(cross(dFdx(p),dFdy(p)));if(z>=1.)discard;
float a=0.;for(int i=0;i<24;i++){
 vec2 q=st+disk(i)*radius/max(-p.z,.000001);float d=texture2D(depths,q).x;
 vec3 v=viewPoint(q,d)-p;float len=length(v);
 if(d<1.&&len>.000001)a+=max(0.,dot(normal,v/len)-.085)*(1.-smoothstep(0.,reach,len));}
 gl_FragColor=vec4(vec3(1.-min(.72,amount*a/8.)),1.);}`;
export function rendering(view: ReturnType<typeof createViewport>, draw: () => void) {
  const {
      renderer: r,
      scene,
      camera,
      lights: { sun },
    } = view,
    host = $('quality');
  const state = { soft: 4, ao: 0.8, contact: 0.55, exposure: 1, reflection: 0.32, shadow: true };
  const modes = {
    自然: T.NoToneMapping,
    柔和: T.NeutralToneMapping,
    电影: T.ACESFilmicToneMapping,
  };
  const mode = document.createElement('select');
  mode.setAttribute('aria-label', '色调映射');
  for (const k of Object.keys(modes)) mode.add(new Option(k, k));
  mode.value = '柔和';
  mode.onchange = draw;
  host.append(mode);
  function field(k: keyof typeof state, name: string, max = 1, min = 0) {
    control(
      host,
      k,
      name,
      state[k],
      (v) => {
        Object.assign(state, { [k]: v });
        draw();
      },
      () => {},
      max,
      min,
    );
  }
  field('exposure', '映射曝光', 3, 0.1);
  field('reflection', '环境反射', 1);
  field('shadow', '主光阴影');
  field('soft', '柔和度', 12);
  field('ao', '屏幕 AO', 2);
  field('contact', '接触阴影');
  if (!r) {
    host.append('无 WebGL 2，仅可调整选项');
    return;
  }
  const rt = depthTarget(256),
    ground = depthTarget(256),
    depth = new T.MeshDepthMaterial({ side: T.DoubleSide }),
    below = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    plane = new T.PlaneGeometry(2, 2),
    quad = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const foot = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: contactShader,
      transparent: true,
      depthWrite: false,
      uniforms: { depths: { value: ground.depthTexture }, amount: { value: 0 } },
    }),
  );
  foot.rotation.x = -Math.PI / 2;
  foot.visible = false;
  scene.add(foot);
  const ao = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: occlusionShader,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.ZeroFactor,
      blendDst: T.SrcColorFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      uniforms: {
        depths: { value: rt.depthTexture },
        inverseProjection: { value: camera.projectionMatrixInverse },
        radius: { value: new T.Vector2() },
        reach: { value: 0 },
        amount: { value: 0 },
      },
    }),
  );
  ao.frustumCulled = false;
  r.shadowMap.type = T.PCFShadowMap;
  sun.shadow.mapSize.set(1024, 1024);
  let env: T.WebGLRenderTarget | undefined;
  if (r.extensions.has('EXT_color_buffer_float')) {
    const room = new RoomEnvironment(),
      pm = new T.PMREMGenerator(r);
    try {
      env = pm.fromScene(room, 0.04);
      scene.environment = env.texture;
    } finally {
      room.dispose();
      pm.dispose();
    }
  }
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    for (const obj of [env, rt, ground, plane, depth, foot.material, ao.material, sun.shadow])
      obj?.dispose();
  });
  return (root: T.Group, wire: boolean) => {
    const bounds = new T.Box3().setFromObject(root),
      center = bounds.getCenter(new T.Vector3()),
      span = Math.max(0.001, bounds.getSize(new T.Vector3()).length());
    r.toneMapping = modes[mode.value as keyof typeof modes];
    r.toneMappingExposure = state.exposure;
    scene.environmentIntensity = state.reflection;
    frameShadow(sun, center, span);
    sun.shadow.radius = state.soft;
    sun.castShadow = r.shadowMap.enabled = !wire && state.shadow && sun.intensity > 0;
    root.traverseVisible((o) => {
      if (o instanceof T.Mesh) {
        const solid = !(Array.isArray(o.material) ? o.material : [o.material]).some(
          (m) => m.transparent,
        );
        o.castShadow = solid;
        o.receiveShadow = true;
        o.layers[solid ? 'enable' : 'disable'](3);
      }
    });
    const useAO = !wire && state.ao > 0,
      useFoot = !wire && state.contact > 0;
    function capture(cam: T.Camera, target: T.WebGLRenderTarget) {
      const mask = cam.layers.mask,
        shadow = r!.shadowMap.enabled;
      try {
        cam.layers.set(3);
        scene.overrideMaterial = depth;
        r!.shadowMap.enabled = false;
        r!.setRenderTarget(target);
        r!.render(scene, cam);
      } finally {
        cam.layers.mask = mask;
        scene.overrideMaterial = null;
        r!.shadowMap.enabled = shadow;
        r!.setRenderTarget(null);
      }
    }
    foot.visible = useFoot;
    if (useFoot) {
      const y = bounds.min.y;
      foot.position.set(center.x, y - span * 0.0001, center.z);
      foot.scale.setScalar(span * 0.65);
      foot.material.uniforms.amount.value = state.contact;
      // Looking up from the floor flips the vertical texture axis relative to a top view.
      below.position.set(center.x, y - 0.001 * span, center.z);
      below.up.set(0, 0, 1);
      below.lookAt(center.x, y + span, center.z);
      below.left = below.bottom = -0.65 * span;
      below.right = below.top = 0.65 * span;
      below.far = span * 1.1;
      below.updateProjectionMatrix();
      capture(below, ground);
    }
    if (useAO) {
      const k = Math.min(1, 1280 / Math.max(r.domElement.width, r.domElement.height));
      rt.setSize(
        Math.max(1, Math.round(r.domElement.width * k)),
        Math.max(1, Math.round(r.domElement.height * k)),
      );
      capture(camera, rt);
      const u = ao.material.uniforms;
      u.amount.value = state.ao;
      u.reach.value = span * 0.085;
      u.radius.value
        .set(1 / camera.aspect, 1)
        .multiplyScalar(0.022 * span * camera.projectionMatrix.elements[5]);
    }
    r.render(scene, camera);
    const calls = r.info.render.calls;
    if (useAO) {
      r.autoClear = false;
      try {
        r.render(ao, quad);
      } finally {
        r.autoClear = true;
      }
    }
    return calls;
  };
}
