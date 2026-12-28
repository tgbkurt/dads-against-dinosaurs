// Text tag placed in the world but always the same size on screen.
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { NO_MIRROR_LAYER } from './uniforms.js';

const HEIGHT = 44; // texture height, px

export function Tag({ text, position, background = 'rgba(6, 10, 16, 0.7)', color = '#ffffff' }) {
  const { texture, width } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d');
    const font = '700 26px system-ui, sans-serif';
    g.font = font;
    canvas.width = Math.ceil(g.measureText(text).width) + 28;
    canvas.height = HEIGHT;
    g.fillStyle = background;
    g.beginPath();
    g.roundRect(0, 0, canvas.width, HEIGHT, 10);
    g.fill();
    g.font = font;
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.fillText(text, 14, HEIGHT / 2 + 1);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return { texture: t, width: canvas.width };
  }, [text, background, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  const h = 0.022; // fraction of the screen height
  return (
    <sprite position={position} scale={[(h * width) / HEIGHT, h, 1]} layers={NO_MIRROR_LAYER} renderOrder={10}>
      <spriteMaterial map={texture} sizeAttenuation={false} depthTest={false} toneMapped={false} fog={false} />
    </sprite>
  );
}