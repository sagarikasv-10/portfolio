/**
 * Ambient flute playback.
 *
 * The audio file itself is loudness-normalised (about -15 LUFS, peaks near -7 dBFS), so a healthy playback level never
 * clips. Playback goes through Web Audio: element -> GainNode (fades and the user-facing level) -> a gentle
 * DynamicsCompressorNode (a safety net that only acts if something ever gets loud) -> speakers. Web Audio is used
 * because `HTMLMediaElement.volume` is ignored on iOS Safari, which would otherwise make the level and the fades
 * inconsistent there. If Web Audio is unavailable, the element volume is used instead.
 */
export const AMBIENT_VOLUME = 0.85;

type AudioCtor = typeof AudioContext;

export type Ambient = {
  /** Start (or resume) playback; must be called from a user gesture. Rejects if the file cannot play. */
  play: () => Promise<void>;
  /** Smoothly move to a level (0 to 1) over `ms`; `done` runs when that ramp finishes (unless superseded). */
  setLevel: (to: number, ms: number, done?: () => void) => void;
  pause: () => void;
  dispose: () => void;
};

export function createAmbient(src: string): Ambient {
  const audio = new Audio(src);
  audio.loop = true;
  audio.preload = "auto";

  let ctx: AudioContext | null = null;
  let gain: GainNode | null = null;
  const Ctor: AudioCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (Ctor) {
    try {
      ctx = new Ctor();
      const source = ctx.createMediaElementSource(audio);
      gain = ctx.createGain();
      gain.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 10;
      comp.ratio.value = 3;
      comp.attack.value = 0.02;
      comp.release.value = 0.3;
      source.connect(gain).connect(comp).connect(ctx.destination);
    } catch {
      ctx = null;
      gain = null;
    }
  }
  if (!gain) audio.volume = 0;

  let token = 0;

  const setLevel: Ambient["setLevel"] = (to, ms, done) => {
    const mine = ++token;
    const finish = () => { if (mine === token) done?.(); };
    if (ctx && gain) {
      const g = gain.gain;
      const now = ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(to, now + ms / 1000);
      window.setTimeout(finish, ms + 30);
      return;
    }
    const t0 = performance.now();
    const startVol = audio.volume;
    const step = (t: number) => {
      if (mine !== token) return;
      const k = Math.min(1, (t - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, startVol + (to - startVol) * (k * k * (3 - 2 * k))));
      if (k < 1) requestAnimationFrame(step);
      else finish();
    };
    requestAnimationFrame(step);
  };

  return {
    play: async () => {
      if (ctx && ctx.state === "suspended") await ctx.resume();
      await audio.play();
    },
    setLevel,
    pause: () => audio.pause(),
    dispose: () => {
      token++;
      audio.pause();
      if (ctx) void ctx.close().catch(() => {});
    },
  };
}
