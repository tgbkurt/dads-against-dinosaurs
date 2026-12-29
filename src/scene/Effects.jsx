import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { VolumeFog } from '../gfx/VolumeFog.jsx';
import { Grade } from '../gfx/Grade.jsx';
import { USE } from '../gfx/look.js';
import { levelName, useQuality } from '../gfx/quality.js';
import { MAP } from '../level/maps/index.js';

export function Effects() {
  const q = useQuality();
  return ( // the key builds everything anew at the new resolution
    <EffectComposer key={levelName()} multisampling={0}>
      {q.ao ? <N8AO halfRes aoRadius={MAP ? 2.2 : 1.6} distanceFalloff={1} intensity={MAP ? 3.4 : 2.4} /> : <></>}
      {MAP && USE.fog ? <VolumeFog /> : <></>}
      <Bloom mipmapBlur intensity={MAP ? 0.6 : 0.75} luminanceThreshold={1} luminanceSmoothing={0.25} radius={0.72} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Grade />
      <Vignette offset={0.26} darkness={0.68} />
      {q.smaa ? <SMAA /> : <></>}
    </EffectComposer>
  );
}
