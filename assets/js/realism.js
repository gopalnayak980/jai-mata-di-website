// Textures, sky, leafy trees and roadside poles.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js';

const canvas = (size, draw) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// grainy surface for soil, asphalt, sand
export function grain(base, repeatX, repeatY, strength = 0.16, patches = 60) {
  const t = canvas(512, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < patches; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = 20 + Math.random() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const tone = Math.random() > 0.5 ? '255,240,210' : '0,0,0';
      gr.addColorStop(0, `rgba(${tone},${strength * 0.7})`); gr.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * strength * 2})`;
      g.fillRect(Math.random() * s, Math.random() * s, 1.6, 1.6);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.userData.base = base; // effects.js builds bump maps for these
  return t;
}

export function buildSky(scene) {
  const uniforms = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, cloud: { value: 0.5 }, time: { value: 0 }, light: { value: 1 }, photo: { value: null }, usePhoto: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, bottom; uniform float cloud, time, light, usePhoto; uniform sampler2D photo; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int k=0;k<5;k++){ v += a*n(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        float up = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(bottom, top, pow(up, 0.55));
        float m = smoothstep(1.0 - cloud, 1.0 - cloud + 0.35, fbm(d.xz / (d.y + 0.18) * 1.6 + time * 0.012));
        c = mix(c, mix(bottom, vec3(1.0), 0.75 * light), m * smoothstep(0.0, 0.18, d.y) * 0.85);
        if (usePhoto > 0.0) { // photo overhead, fading into the haze at the horizon
          vec3 n3 = normalize(d);
          vec2 uv = vec2(atan(n3.z, n3.x) * 0.15915494 + 0.5, asin(clamp(n3.y, -1.0, 1.0)) * 0.31830989 + 0.5);
          c = mix(c, texture2D(photo, uv).rgb, usePhoto * smoothstep(0.1, 0.34, n3.y));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  return { sky, uniforms };
}

// one leafy tree, shared by every copy
let parts = null;
function makeParts() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const leaves = canvas(256, (g, s) => {
    for (let i = 0; i < 230; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * s * 0.44;
      g.save();
      g.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
      g.rotate(rnd() * 6.3);
      g.fillStyle = `hsl(${85 + rnd() * 40},${40 + rnd() * 25}%,${20 + rnd() * 26}%)`;
      g.beginPath(); g.ellipse(0, 0, 13, 6, 0, 0, 7); g.fill();
      g.restore();
    }
  });
  const wood = [new THREE.CylinderGeometry(0.16, 0.32, 2.6, 9).translate(0, 1.3, 0)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd();
    wood.push(new THREE.CylinderGeometry(0.04, 0.11, 1.8, 6).translate(0, 0.9, 0).rotateZ(0.6 + rnd() * 0.45).rotateY(a).translate(0, 1.9 + rnd() * 0.6, 0));
  }
  const cards = [];
  const centre = new THREE.Vector3(0, 3.7, 0), p = new THREE.Vector3();
  for (let i = 0; i < 110; i++) {
    do p.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); while (p.lengthSq() > 1);
    p.multiply(new THREE.Vector3(1.85, 1.35, 1.85)).add(centre);
    const q = new THREE.PlaneGeometry(1.15, 1.15).rotateX(rnd() * 3).rotateY(rnd() * 6.3).translate(p.x, p.y, p.z);
    // light the crown like a ball, not like flat cards
    const n = p.clone().sub(centre).normalize().add(new THREE.Vector3(0, 0.5, 0)).normalize();
    for (let k = 0; k < 4; k++) q.attributes.normal.setXYZ(k, n.x, n.y, n.z);
    cards.push(q);
  }
  return {
    wood: mergeGeometries(wood),
    crown: mergeGeometries(cards),
    bark: new THREE.MeshStandardMaterial({ map: grain('#6a4c33', 1, 3, 0.3, 20), roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ map: leaves, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 })
  };
}
export const treeParts = () => (parts = parts || makeParts());
export function makeTree(x, z, scale = 1) {
  parts = parts || makeParts();
  const tree = new THREE.Group();
  [[parts.wood, parts.bark], [parts.crown, parts.leaf]].forEach(([g, m]) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    tree.add(mesh);
  });
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  tree.rotation.y = (x * 7 + z * 3) % 6.3;
  return tree;
}

// electric poles with sagging wires
export function addPoles(scene, points) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x8d8b84, roughness: 0.9 });
  const pole = new THREE.CylinderGeometry(0.14, 0.2, 8, 8), arm = new THREE.BoxGeometry(0.12, 0.12, 2);
  const wire = [];
  points.forEach((row) => {
    row.forEach(([x, z], i) => {
      const next = row[i + 1];
      const along = next || row[i - 1];
      const turn = Math.atan2(along[0] - x, along[1] - z) + Math.PI / 2;
      const p = new THREE.Mesh(pole, wood); p.position.set(x, 4, z); p.castShadow = true;
      const a = new THREE.Mesh(arm, wood); a.position.set(x, 7.7, z); a.rotation.y = turn;
      scene.add(p, a);
      if (!next) return;
      [-0.8, 0.8].forEach((o) => {
        const ox = Math.sin(turn) * o, oz = Math.cos(turn) * o;
        const at = (k) => [x + (next[0] - x) * k + ox, 7.75 - Math.sin(k * Math.PI) * 0.6, z + (next[1] - z) * k + oz];
        for (let s = 0; s < 8; s++) wire.push(...at(s / 8), ...at((s + 1) / 8));
      });
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x15161a })));
}
