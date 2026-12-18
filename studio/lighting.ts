import * as T from 'three';
import { control } from './controls.ts';
import { $ } from './dom.ts';
const scenes = {
  摄影棚: [
    [2.25, 5400, -37, 45],
    [0.65, 6600, 56, 20],
    [1.5, 8500, 145, 32],
    [1.45, 6500, 0, 90],
  ],
  户外: [
    [3.5, 4900, 42, 63],
    [0.35, 8000, -75, 18],
    [0.75, 5800, 175, 40],
    [1.8, 8500, 0, 90],
  ],
  阴天: [
    [1.05, 6900, -25, 66],
    [0.8, 7200, 68, 35],
    [0.6, 7300, 153, 50],
    [2.35, 7600, 0, 90],
  ],
};
// Approximate the black-body locus in display RGB, then convert to linear light.
export function kelvin(k: number) {
  const t = k / 100,
    clip = (c: number) => T.MathUtils.clamp(c / 255, 0, 1);
  return new T.Color().setRGB(
    clip(t <= 66 ? 255 : 329.7 * (t - 60) ** -0.133),
    clip(t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755),
    clip(t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04),
    T.SRGBColorSpace,
  );
}
export function rig(scene: T.Scene) {
  const sun = new T.DirectionalLight(),
    fill = new T.DirectionalLight(),
    rim = new T.DirectionalLight(),
    sky = new T.HemisphereLight(0xffffff, 0xe2c6b0),
    lights = [sun, fill, rim, sky];
  scene.add(...lights, sun.target);
  function load(name: keyof typeof scenes) {
    return scenes[name].map(([power, temp, yaw, pitch], i) => {
      const light = lights[i],
        s = { power, temp, yaw, pitch, color: '#ffffff' };
      function update() {
        light.intensity = s.power;
        light.color.copy(kelvin(s.temp)).multiply(new T.Color(s.color));
        light.position.setFromSphericalCoords(
          1,
          T.MathUtils.degToRad(90 - s.pitch),
          T.MathUtils.degToRad(s.yaw),
        );
        if (light === sun) sun.userData.direction = sun.position.clone();
        if (light === sky) sky.groundColor.set(0xe2c6b0).multiply(light.color);
      }
      update();
      return { s, update };
    });
  }
  load('摄影棚');
  return { sun, rim, load };
}
export function lighting(r: ReturnType<typeof rig>, draw: () => void) {
  const host = $('lighting'),
    menu = document.createElement('select'),
    body = document.createElement('div'),
    reset = document.createElement('button');
  menu.setAttribute('aria-label', '光照环境');
  for (const name of Object.keys(scenes)) menu.add(new Option(name, name));
  reset.textContent = '恢复摄影棚';
  host.append(menu, reset, body);
  function load() {
    body.replaceChildren();
    r.load(menu.value as keyof typeof scenes).forEach(({ s, update }, i) => {
      const d = document.createElement('details'),
        title = document.createElement('summary');
      title.textContent = ['主光', '补光', '轮廓光', '环境光'][i];
      d.open = !i;
      d.append(title);
      body.append(d);
      function field(key: keyof typeof s, label: string, max: number, min = 0, step = 0.05) {
        control(
          d,
          `light-${i}-${key}`,
          label,
          s[key],
          (v) => {
            Object.assign(s, { [key]: v });
            update();
            draw();
          },
          () => {},
          max,
          min,
          step,
        );
      }
      field('power', '强度', 8);
      field('temp', '色温 K', 12000, 2000, 50);
      field('color', '滤色', 1);
      if (i < 3) {
        field('yaw', '方位 °', 180, -180, 1);
        field('pitch', '仰角 °', 89, -89, 1);
      }
    });
    draw();
  }
  menu.onchange = load;
  reset.onclick = () => {
    menu.selectedIndex = 0;
    load();
  };
  load();
}
