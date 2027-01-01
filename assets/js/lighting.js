// Image based lighting from real sky photographs (Poly Haven, CC0). Used by game.html.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RGBELoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/RGBELoader.js';

// gain scales the photo's brightness; sun/hemi are the lights that remain on top of it
export const MOODS = {
  day:   { file: 'quarry_01_1k',     gain: 0.75, sun: 2.9,  hemi: 0.45, sunColor: 0xfff1dc, exposure: 1.0 },
  dusk:  { file: 'venice_sunset_1k', gain: 0.8,  sun: 2.0,  hemi: 0.35, sunColor: 0xff9a4d, exposure: 1.0 },
  night: { file: 'moonless_golf_1k', gain: 1.6,  sun: 0.45, hemi: 0.55, sunColor: 0x9db6ff, exposure: 1.1 },
  rain:  { file: 'quarry_01_1k',     gain: 0.4,  sun: 0.8,  hemi: 0.7,  sunColor: 0xc8d4e6, exposure: 0.95 }
};

// ordinary 8-bit copy of the photo, which every phone can filter smoothly
function skyPhoto(tex) {
  const { width, height, data } = tex.image, out = new Uint8Array(width * height * 4);
  for (let i = 0; i < out.length; i++) out[i] = i % 4 === 3 ? 255 : Math.min(255, Math.pow(data[i] / (1 + data[i] * 0.25), 1 / 2.2) * 255);
  const t = new THREE.DataTexture(out, width, height);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = true;
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function buildLighting(renderer, scene, sky) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const maps = {}, skies = {};
  let wanted = null;
  const apply = () => {
    if (!maps[wanted]) return;
    scene.environment = maps[wanted];
    sky.uniforms.photo.value = skies[wanted];
    sky.uniforms.usePhoto.value = wanted === 'rain' ? 0 : 1; // rain keeps the cloudy drawn sky
  };
  const load = (name) => {
    maps[name] = null; // loading
    const { file, gain } = MOODS[name];
    new RGBELoader().setDataType(THREE.FloatType).load(`assets/hdr/${file}.hdr`, (tex) => {
      const px = tex.image.data;
      for (let i = 0; i < px.length; i++) if (i % 4 !== 3) px[i] = Math.min(px[i] * gain, 60);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      skies[name] = skyPhoto(tex);
      maps[name] = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
      apply();
    }, undefined, () => { delete maps[name]; }); // offline: the plain lights still work
  };
  // cars and truck carry a studio reflection map; let them reflect the same sky as everything else
  scene.traverse((o) => {
    [].concat(o.material || []).forEach((m) => { if (m.envMap) { m.envMap = null; m.needsUpdate = true; } });
  });
  return {
    update(name) {
      if (name === wanted) return MOODS[name];
      wanted = name;
      if (maps[name] === undefined) load(name);
      apply();
      return MOODS[name];
    }
  };
}
