// Separate reproduction volume; keep original recordings on their existing volume path.
export function connectReproductionOutput(context,source,volume){
 const gain=context.createGain(),limiter=context.createDynamicsCompressor();gain.gain.value=Math.max(0,Math.min(2,Number.isFinite(volume)?volume:1));
 limiter.threshold.value=-.18;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=0;limiter.release.value=.08;
 source.connect(gain);gain.connect(limiter);limiter.connect(context.destination);
 return {gain,disconnect(){gain.disconnect();limiter.disconnect();}};
}
