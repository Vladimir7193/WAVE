// Partial synthetic integration bridge, NOT a dataset runner/full report adapter.
import {freezeSignalStream} from './shadow-execution.mjs';
export function entryStreamFromTrajectory(trajectory) {
  const {metadata:meta}=trajectory.serialize();
  if (!meta || !Array.isArray(meta.journal)) throw Error('Known trajectory metadata required');
  const signals=meta.journal.filter(x=>x.type==='ENTRY').map(row=>{
    const m=row.setupId&&meta.setups[row.setupId],e=row.event;
    if (!m || !e || !['S1','S2'].includes(e.setup)) throw Error('Unknown ENTRY provenance/family');
    const originalSL=m.initialSL,originalTP1=m.structure?.targets?.[0];
    if (!(m.initialRisk>0) || !Number.isFinite(m.initialEntry) || originalSL!==e.sl || originalTP1!==e.targets?.[0]) throw Error('Original ENTRY risk/levels mismatch');
    if (m.structure.dir!==e.dir || m.structure.setup!==e.setup || row.at!==e.time) throw Error('ENTRY linkage mismatch');
    return {setupId:row.setupId,family:e.setup,dir:e.dir,tf:trajectory.tf,
      signalClose:e.time,originalSL,originalTP1};
  });
  // Existing frozen-stream guard rejects duplicate IDs, warmup/purge/out-of-range
  // entries. This narrow bridge deliberately fails closed, not silently filters.
  return freezeSignalStream(signals);
}
