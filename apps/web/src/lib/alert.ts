/** Two-tone chime via Web Audio (no audio file, CSP-friendly). Silently does nothing if blocked. */
export function chime(): void {
  try {
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const tones: [number, number][] = [
      [880, 0],
      [660, 0.25],
    ];
    for (const [freq, at] of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.25);
    }
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    /* audio not allowed: banner and vibration still work */
  }
}

/** Banner + sound + vibration "where the phone allows" (plan AC4/AC5/AC6). */
export function alertCitizen(pattern: number[] = [300, 120, 300]): void {
  chime();
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported (e.g. iOS Safari) */
  }
}
