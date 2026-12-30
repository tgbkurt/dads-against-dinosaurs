import { useLayoutEffect, useRef, useState } from 'react';
import { aimsByHand, controls, input, pointer } from '../game/input.js';
import { INPUT } from '../config.js';
import { game } from '../game/state.js';
import { ability, skills } from '../game/skills.js';
import { MAP } from '../level/maps/index.js';

const touch = window.matchMedia('(pointer: coarse)').matches;

const SKILL_HINT = 12; // seconds the second hint stays if the player does not try both
const special = ability.name.split(' ').pop(); // the name on the touch button

export function Hud() {
  const stick = useRef();
  const [step, setStep] = useState(0); // 0: how to move, 1: dash and ability, 2: nothing
  const [manual, setManual] = useState(aimsByHand); // in state, so the hint follows the T key, the settings screen and a finger on the screen

  const [pad, setPad] = useState(controls.device === 'pad');

  useLayoutEffect(() => {
    let raf, movedAt = null;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      setManual(aimsByHand());
      setPad(controls.device === 'pad');
      if (input.moved) {
        movedAt ??= game.time;
        const tried = skills.dashAt > 0 && skills.abilityAt > 0;
        setStep(!MAP || tried || game.time - movedAt > SKILL_HINT ? 2 : 1);
      }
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
      <div className={`hud hint${step === 2 ? ' gone' : ''}`}>
        {step === 0 ? (
          <>
            {!touch && !pad && <span className="keys" aria-hidden="true"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>}
            {pad ? (manual ? 'Left stick to move, right stick to aim.' : 'Left stick to move.') : touch ? 'Drag anywhere to move.' : manual ? 'WASD to move, mouse to aim.' : 'WASD to move.'} {manual ? 'Your dad fires by himself.' : 'Your dad aims and fires by himself.'}
          </>
        ) : pad ? `A to dash, X for your ${ability.name}.` : touch ? `Tap Dash to dodge, ${special} for your ${ability.name}.` : `Space to dash out of trouble, E for your ${ability.name}.`}
      </div>
      <div className="stick" ref={stick}><i /></div>
    </>
  );
}
