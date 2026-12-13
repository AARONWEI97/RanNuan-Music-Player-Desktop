import { useEffect, useState } from 'react';
import * as THREE from 'three';
import type { Photo } from '../types';
import { loadPhotoBlob } from './usePhotoUrl';

// The field caps resident textures. Limit simultaneous decodes across layout changes too.
const queue: Array<() => Promise<void>> = [];
let active = 0;
function pump() {
  while (active < 3 && queue.length) {
    active++;
    void queue.shift()!().finally(() => { active--; pump(); });
  }
}

async function decode(photo: Photo, high: boolean, signal: AbortSignal) {
  let url = photo.thumbnail;
  let objectUrl = '';
  if (high || !url) {
    if (/^(data:|blob:|https?:)/.test(photo.url)) url = photo.url;
    else {
      const blob = await loadPhotoBlob(photo.id);
      if (signal.aborted) return;
      if (blob) url = objectUrl = URL.createObjectURL(blob);
    }
  }
  if (!url) return;
  try {
    const img = new Image();
    if (url.startsWith('http')) img.crossOrigin = 'anonymous';
    signal.onabort = () => img.removeAttribute('src');
    img.src = /^(data:|blob:|https?:)/.test(url) ? url : 'data:image/jpeg;base64,' + url;
    await img.decode();
    if (signal.aborted) return;
    const scale = Math.min(1, (high ? 1024 : 256) / Math.max(img.width, img.height));
    const surface = document.createElement('canvas');
    surface.width = Math.max(1, Math.round(img.width * scale));
    surface.height = Math.max(1, Math.round(img.height * scale));
    const ctx = surface.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, surface.width, surface.height);
    const texture = new THREE.CanvasTexture(surface);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  } finally {
    signal.onabort = null;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export function usePlanetTexture(photo: Photo, high: boolean) {
  const [texture, setTexture] = useState<THREE.Texture>();
  useEffect(() => {
    const abort = new AbortController();
    const job = async () => {
      const next = await decode(photo, high, abort.signal).catch(() =>
        high && photo.thumbnail && !abort.signal.aborted ? decode(photo, false, abort.signal).catch(() => undefined) : undefined
      );
      if (abort.signal.aborted) next?.dispose();
      else if (next) setTexture(next);
    };
    if (high) queue.unshift(job);
    else queue.push(job);
    pump();
    return () => {
      abort.abort();
      const index = queue.indexOf(job);
      if (index >= 0) queue.splice(index, 1);
    };
  }, [photo, high]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}
