import { useLayoutEffect, useRef, useState } from 'react';
import { input, pointer } from '../game/input.js';
import { INPUT } from '../config.js';

const touch = window.matchMedia('(pointer: coarse)').matches;

export function Hud() {
  const stick = useRef();
  const [moved, setMoved] = useState(false);

  useLayoutEffect(() => {
    let raf;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (input.moved) setMoved(true);
      const el = stick.current;
      const show = pointer.held && pointer.touch;
      el.style.display = show ? 'block' : 'none';
      if (!show) return;
      const dx = pointer.x - pointer.ox, dy = pointer.y - pointer.oy;
      const k = Math.min(1, INPUT.stickRadius / (Math.hypot(dx, dy) || 1));
      el.style.left = `${pointer.ox}px`;
      el.style.top = `${pointer.oy}px`;
      el.firstChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <div className={`hud hint${moved ? ' gone' : ''}`}>
        {!touch && <span className="keys" aria-hidden="true"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>}
        {touch ? 'Drag anywhere to move.' : 'Move with WASD or the arrow keys.'} Your dad aims and shoots by himself.
      </div>
      <div className="stick" ref={stick}><i /></div>
    </>
  );
}
