/**
 * Lightweight Web Audio synth. Plays procedural SFX — no asset files needed,
 * so the game works fully offline without bundling any audio. Inspired by the
 * 8-bit feel of the original C++ game.
 */

export type SfxName =
  | 'jump'
  | 'run'
  | 'dead'
  | 'bounce'
  | 'coin'
  | 'door'
  | 'trap'
  | 'wallTrap'
  | 'saw'
  | 'stageClear'
  | 'revive';

type OscType = OscillatorType;

interface Tone {
  freq: number;
  endFreq?: number;
  durationMs: number;
  type: OscType;
  attackMs?: number;
  releaseMs?: number;
  gain?: number;
}

const SFX: Record<SfxName, Tone[]> = {
  jump: [
    { freq: 320, endFreq: 620, durationMs: 140, type: 'square', gain: 0.18 },
  ],
  run: [
    { freq: 180, durationMs: 40, type: 'square', gain: 0.06 },
  ],
  dead: [
    { freq: 480, endFreq: 80, durationMs: 380, type: 'sawtooth', gain: 0.18 },
  ],
  bounce: [
    { freq: 220, endFreq: 880, durationMs: 200, type: 'square', gain: 0.2 },
  ],
  coin: [
    { freq: 988, durationMs: 60, type: 'square', gain: 0.18 },
    { freq: 1318, durationMs: 140, type: 'square', gain: 0.18 },
  ],
  door: [
    { freq: 220, endFreq: 110, durationMs: 600, type: 'triangle', gain: 0.18 },
  ],
  trap: [
    { freq: 60, endFreq: 30, durationMs: 400, type: 'sawtooth', gain: 0.16 },
  ],
  wallTrap: [
    { freq: 110, endFreq: 60, durationMs: 500, type: 'sawtooth', gain: 0.18 },
  ],
  saw: [
    { freq: 220, endFreq: 90, durationMs: 90, type: 'square', gain: 0.1 },
  ],
  stageClear: [
    { freq: 523, durationMs: 100, type: 'square', gain: 0.18 },
    { freq: 659, durationMs: 100, type: 'square', gain: 0.18 },
    { freq: 784, durationMs: 100, type: 'square', gain: 0.18 },
    { freq: 1047, durationMs: 280, type: 'square', gain: 0.18 },
  ],
  revive: [
    { freq: 220, endFreq: 660, durationMs: 240, type: 'triangle', gain: 0.18 },
  ],
};

export const createAudioManager = () => {
  let ctx: AudioContext | null = null;
  let muted = false;
  let masterGain: GainNode | null = null;

  const ensureContext = () => {
    if (ctx) return ctx;
    if (typeof window === 'undefined') return null;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(ctx.destination);
    return ctx;
  };

  const playTone = (tone: Tone, when: number) => {
    const c = ensureContext();
    if (!c || !masterGain) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = tone.type;
    osc.frequency.setValueAtTime(tone.freq, when);
    if (tone.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(0.01, tone.endFreq),
        when + tone.durationMs / 1000,
      );
    }
    const peak = tone.gain ?? 0.15;
    const attack = (tone.attackMs ?? 6) / 1000;
    const release = (tone.releaseMs ?? Math.min(80, tone.durationMs * 0.6)) / 1000;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.linearRampToValueAtTime(0, when + tone.durationMs / 1000 - release);
    g.gain.linearRampToValueAtTime(0, when + tone.durationMs / 1000);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(when);
    osc.stop(when + tone.durationMs / 1000 + 0.02);
  };

  return {
    play(name: SfxName) {
      if (muted) return;
      const c = ensureContext();
      if (!c) return;
      if (c.state === 'suspended') c.resume().catch(() => {});
      const tones = SFX[name];
      let t = c.currentTime;
      for (const tone of tones) {
        playTone(tone, t);
        t += tone.durationMs / 1000;
      }
    },
    setMuted(value: boolean) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    resume() {
      const c = ensureContext();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
  };
};

export type AudioManager = ReturnType<typeof createAudioManager>;
