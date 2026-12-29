import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Stats } from '@react-three/drei';
import { CAMERA, QUALITY } from './config.js';
import { attachPointer } from './game/input.js';
import { Effects } from './scene/Effects.jsx';
import { FollowCamera } from './scene/FollowCamera.jsx';
import { Level } from './scene/Level.jsx';
import { Lights } from './scene/Lights.jsx';
import { Player } from './scene/Player.jsx';
import { Rain } from './scene/Rain.jsx';
import { WetMirror } from './scene/WetMirror.jsx';
import { Hud } from './ui/Hud.jsx';
import { MapLevel } from './scene/MapLevel.jsx';
import { MapLights } from './scene/MapLights.jsx';
import { MapHud } from './ui/MapHud.jsx';
import { Dinos } from './scene/Dinos.jsx';
import { Gates } from './scene/Gates.jsx';
import { CombatHud } from './ui/CombatHud.jsx';
import { LevelUp } from './ui/LevelUp.jsx';
import { Arrived, Guard, Loading } from './ui/Loading.jsx';
import { Gear } from './scene/Gear.jsx';
import { COMBAT } from './game/combat.js';
import { MAP } from './level/maps/index.js';
import { Gfx } from './gfx/Gfx.jsx';
import { pixelRatio, useQuality } from './gfx/quality.js';

// Frame order (useFrame priority): -10 physics, -9 player, -8 camera, -6 lights, -5 gun particles, -1 reflection, then drawing.
export function App() {
  const stage = useRef();
  useQuality(); // a new level can change the resolution
  const [arrived, setArrived] = useState(false), [failed, setFailed] = useState(false);
  const arrive = useCallback(() => setArrived(true), []), fail = useCallback(() => setFailed(true), []);
  useEffect(() => attachPointer(stage.current), []);
  return (
    <>
      <div className="stage" ref={stage}>
        <Canvas shadows="percentage" dpr={QUALITY.low ? 0.6 : pixelRatio()} camera={{ fov: CAMERA.fov, near: 4, far: 130 }}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          onCreated={(s) => { if (import.meta.env.DEV) window.__three = s; }}>
          <color attach="background" args={[MAP ? '#7e93b0' : '#0b1420']} />
          <fog attach="fog" args={MAP ? ['#7e93b0', 56, 110] : ['#101c2b', 40, 84]} />
          <Guard onFail={fail}><Suspense fallback={null}>
            {MAP ? <MapLevel map={MAP} /> : <Level />}
            <Player />
            {MAP && <Gates />}
            {COMBAT && <Dinos />}
            {COMBAT && <Gear />}
            <FollowCamera />
            {MAP ? <MapLights /> : <Lights />}
            {MAP && <Gfx />}
            {!MAP && <Rain count={QUALITY.low ? 1200 : 4200} />}
            {!MAP && !QUALITY.low && <WetMirror />}
            {!QUALITY.low && <Effects />}
            <Arrived onArrive={arrive} />
          </Suspense></Guard>
          {new URLSearchParams(window.location.search).has('stats') && <Stats />}
        </Canvas>
      </div>
      {arrived && !failed && (
        <>
          <Hud />
          <MapHud />
          {COMBAT && <CombatHud />}
          {COMBAT && <LevelUp />}
        </>
      )}
      <Loading arrived={arrived && !failed} failed={failed} />
    </>
  );
}
