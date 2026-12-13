import { useEffect, useMemo, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { vertex, skyFragment, lensFragment } from './wormholeShaders';

// Carlson's symmetric integral for the incomplete elliptic integral F.
// The fourth duplication leaves a small enough residual for the ray table.
function elliptic(sin: number, modulus: number) {
  let x = 1 - sin * sin;
  let y = Math.max(1e-10, 1 - (modulus * sin) ** 2);
  let z = 1;
  for (let j = 0; j < 5; j++) {
    const a = Math.sqrt(x), b = Math.sqrt(y), c = Math.sqrt(z);
    const lambda = a * (b + c) + b * c;
    x = (x + lambda) * 0.25;
    y = (y + lambda) * 0.25;
    z = (z + lambda) * 0.25;
  }
  return sin / Math.sqrt((x + y + z) / 3);
}

const samples = 2048;

// Ellis throat radius = 1. Along a ray, r² = 1 + l² and b = r sin(theta).
// Incoming b > 1 turns back to the source sky. Smaller b crosses the throat.
function trace(data: Float32Array, l: number) {
  const radius = Math.hypot(l, 1);
  for (let i = 0; i < samples; i++) {
    const sin = Math.sin(i * Math.PI * 0.5 / (samples - 1));
    const b = radius * sin;
    const k = b < 1 ? b : 1 / b;
    const partial = elliptic(b < 1 ? 1 / radius : sin, k);
    const phi = (b < 1 ? b : 1) * (l > 0 ? 2 * elliptic(1, k) - partial : partial);
    data[4*i] = Math.sin(phi);
    data[4*i+1] = Math.cos(phi);
    data[4*i+2] = l <= 0 || b < 1 ? 1 : 0;
  }
}

function createPass(low: boolean) {
  const width = low ? 2048 : 4096;
  const sky = new THREE.WebGLRenderTarget(width, width / 2, {
    depthBuffer: false, wrapS: THREE.RepeatWrapping,
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const home = new THREE.WebGLRenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace });
  const data = new Float32Array(samples * 4);
  const paths = new THREE.DataTexture(data, samples, 1, THREE.RGBAFormat, THREE.FloatType);
  const uniforms = {
    home: { value: home.texture }, sky: { value: sky.texture }, paths: { value: paths },
    extent: { value: new THREE.Vector2() }, aim: { value: new THREE.Vector2() },
    bank: { value: 0 }, mouth: { value: 0 }, speed: { value: 0 }, handoff: { value: 0 },
  };
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const opts = { vertexShader: vertex, depthWrite: false, depthTest: false, toneMapped: false };
  const bake = new THREE.ShaderMaterial({ ...opts, fragmentShader: skyFragment });
  const lens = new THREE.ShaderMaterial({ ...opts, uniforms, fragmentShader: lensFragment });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bake);
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    draw(gl: THREE.WebGLRenderer, world: THREE.Scene, view: THREE.Camera, t: number) {
      if (gl.getContext().isContextLost()) return;
      const previous = gl.getRenderTarget();
      try {
        if (quad.material === bake) {
          gl.setRenderTarget(sky);
          gl.render(scene, camera);
          quad.material = lens;
        }
        const { width: w, height: h } = gl.domElement;
        const scale = Math.min(1, (low ? 1100 : 2000) / Math.max(w,h));
        home.setSize(Math.max(1, Math.round(w*scale)), Math.max(1, Math.round(h*scale)));
        gl.setRenderTarget(home);
        gl.render(world, view);
        const aspect = w / h;
        // Ease the apparent angular radius. Linear travel in l makes the
        // critical ring rush past just as it fills the frame.
        const initial = .126 * Math.min(1, aspect);
        const span = 2.93 - initial;
        const angle = initial + span * THREE.MathUtils.smootherstep(Math.pow(t, 1.82), 0, 1);
        const l = 1 / Math.tan(angle);
        const approach = 1 - THREE.MathUtils.smootherstep(t, 0, .69);
        const speed = Math.exp(-l*l*.48);
        trace(data, l);
        paths.needsUpdate = true;
        const half = 1 / view.projectionMatrix.elements[5];
        uniforms.extent.value.set(aspect * half, half);
        uniforms.aim.value.set(.085 * Math.min(1,aspect), -.038).multiplyScalar(approach);
        uniforms.bank.value = .14 * approach - .08 * speed;
        uniforms.mouth.value = Math.atan2(1, l);
        uniforms.speed.value = speed;
        uniforms.handoff.value = THREE.MathUtils.smootherstep(t, .69, .96);
        gl.setRenderTarget(previous);
        gl.render(scene, camera);
      } finally {
        gl.setRenderTarget(previous);
      }
    },
    dispose() {
      quad.geometry.dispose();
      lens.dispose();
      bake.dispose();
      paths.dispose();
      sky.dispose();
      home.dispose();
    },
  };
}

export default function WormholePass({ progress, low }: { progress: RefObject<number>; low: boolean }) {
  const pass = useMemo(() => createPass(low), [low]);
  useEffect(() => () => pass.dispose(), [pass]);
  useFrame(({ gl, scene, camera }) => pass.draw(gl, scene, camera, progress.current), 1);
  return null;
}
