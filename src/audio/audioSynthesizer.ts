/**
 * Procedural Audio Synthesizer for High-Resolution Audiophile Demos
 * Generates lossless stereo AudioBuffers tailored for subwoofer testing,
 * dynamic range testing, and 10-band equalizer calibration.
 */

export function generateSubwooferTestTrack(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const duration = 28; // seconds loopable
  const buffer = ctx.createBuffer(2, sampleRate * duration, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const bpm = 120;
  const beatDuration = 60 / bpm;

  for (let i = 0; i < buffer.length; i++) {
    const t = i / sampleRate;
    const beat = t / beatDuration;
    const beatFraction = beat % 1;
    const bar = Math.floor(beat / 4) % 8;

    let subSignal = 0;
    let kickSignal = 0;
    let midSignal = 0;
    let hiSignal = 0;

    // 1. Heavy Sub-Bass Kick every 2 beats
    if (beat % 2 < 0.6) {
      const kickT = beat % 2;
      // Exponential pitch drop from 120Hz to 38Hz (subwoofer zone)
      const kickFreq = 38 + 85 * Math.exp(-kickT * 18);
      const kickEnv = Math.exp(-kickT * 5.5);
      kickSignal = Math.sin(2 * Math.PI * kickFreq * kickT) * kickEnv * 0.85;
      // Transient click
      if (kickT < 0.008) {
        kickSignal += (Math.random() * 2 - 1) * 0.25 * (1 - kickT / 0.008);
      }
    }

    // 2. Rolling Deep Sub-Bassline (32Hz to 65Hz)
    // Notes: C1 (32.7Hz), Eb1 (38.9Hz), F1 (43.6Hz), G1 (49.0Hz), Bb1 (58.3Hz)
    const subNotes = [32.7, 32.7, 38.9, 43.6, 32.7, 49.0, 43.6, 38.9];
    const noteIndex = Math.floor(beat * 2) % subNotes.length;
    const subFreq = subNotes[noteIndex];
    const subEnv = Math.max(0, 1 - (beatFraction * 2 % 1) * 0.4);

    // Warm sub fundamental + subtle 2nd harmonic
    subSignal = (Math.sin(2 * Math.PI * subFreq * t) * 0.75 +
                 Math.sin(2 * Math.PI * subFreq * 2 * t) * 0.2) * subEnv;

    // Infrasonic Sub Sweep during bar 7
    if (bar === 7) {
      const sweepT = (beat % 4) / 4;
      const sweepFreq = 28 + sweepT * 50; // 28Hz to 78Hz deep sweep
      subSignal = Math.sin(2 * Math.PI * sweepFreq * t) * 0.9;
    }

    // 3. Stereo Hi-Hat & Percussion for high-end definition
    const sixteenth = (beat * 4) % 1;
    if (sixteenth < 0.15) {
      const hatEnv = Math.exp(-sixteenth * 35);
      const noise = Math.random() * 2 - 1;
      hiSignal = noise * hatEnv * 0.12;
    }

    // 4. Warm Analog Chord Pad
    const chordFrequencies = [130.81, 196.0, 246.94, 293.66]; // C3 minor 9th
    for (let c = 0; c < chordFrequencies.length; c++) {
      const f = chordFrequencies[c];
      midSignal += Math.sin(2 * Math.PI * f * t) * 0.04;
    }

    // Combine with stereo imaging
    const leftStereoHat = hiSignal * (0.8 + 0.2 * Math.sin(beat));
    const rightStereoHat = hiSignal * (0.8 - 0.2 * Math.sin(beat));

    left[i] = Math.tanh(kickSignal * 0.6 + subSignal * 0.7 + midSignal + leftStereoHat);
    right[i] = Math.tanh(kickSignal * 0.6 + subSignal * 0.7 + midSignal + rightStereoHat);
  }

  return buffer;
}

export function generateCyberpunkSynthTrack(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const duration = 24;
  const buffer = ctx.createBuffer(2, sampleRate * duration, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const bpm = 126;
  const beatDuration = 60 / bpm;

  for (let i = 0; i < buffer.length; i++) {
    const t = i / sampleRate;
    const beat = t / beatDuration;
    const beatFract = beat % 1;

    // 4-on-the-floor Punchy Kick
    let kick = 0;
    const kickT = beatFract;
    if (kickT < 0.4) {
      const kf = 42 + 90 * Math.exp(-kickT * 22);
      kick = Math.sin(2 * Math.PI * kf * kickT) * Math.exp(-kickT * 7.5) * 0.8;
    }

    // Driving 16th-note 808 Sub-Bass
    const sixteenth = (beat * 4) % 1;
    const arpNotes = [43.65, 43.65, 51.91, 58.27, 43.65, 65.41, 58.27, 51.91]; // F1 based
    const note = arpNotes[Math.floor(beat * 2) % arpNotes.length];
    const bassEnv = Math.exp(-sixteenth * 3.5);
    const sub = (Math.sin(2 * Math.PI * note * t) * 0.7 +
                 Math.sin(2 * Math.PI * note * 2 * t) * 0.25) * bassEnv;

    // Snare / Clap on beats 2 and 4
    let snare = 0;
    if (Math.floor(beat) % 2 === 1 && beatFract < 0.3) {
      const st = beatFract;
      const noise = (Math.random() * 2 - 1) * Math.exp(-st * 14) * 0.3;
      const tone = Math.sin(2 * Math.PI * 180 * st) * Math.exp(-st * 20) * 0.3;
      snare = noise + tone;
    }

    // Hi-hats
    const hat = (beat * 2 % 1 > 0.5 && beat * 4 % 1 < 0.2)
      ? (Math.random() * 2 - 1) * 0.08
      : 0;

    left[i] = Math.tanh(kick * 0.65 + sub * 0.6 + snare * 0.5 + hat * 0.4);
    right[i] = Math.tanh(kick * 0.65 + sub * 0.6 + snare * 0.5 + hat * 0.4);
  }

  return buffer;
}

export function generateAcousticBassTrack(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const duration = 24;
  const buffer = ctx.createBuffer(2, sampleRate * duration, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const bpm = 110;
  const beatDuration = 60 / bpm;

  // Upright acoustic bass walking notes (E1=41.2Hz, A1=55Hz, D2=73.4Hz, G2=98Hz)
  const walkingBass = [41.2, 51.9, 55.0, 61.7, 73.4, 65.4, 55.0, 46.2];

  for (let i = 0; i < buffer.length; i++) {
    const t = i / sampleRate;
    const beat = t / beatDuration;
    const noteIdx = Math.floor(beat) % walkingBass.length;
    const noteT = beat % 1;

    const f0 = walkingBass[noteIdx];
    // Warm organic body decay
    const bassPluck = Math.exp(-noteT * 2.8);
    // Pluck harmonics: rich 1st, 2nd, 3rd harmonics of acoustic upright wood
    const bass = (
      Math.sin(2 * Math.PI * f0 * t) * 0.75 +
      Math.sin(2 * Math.PI * f0 * 2 * t) * 0.35 +
      Math.sin(2 * Math.PI * f0 * 3 * t) * 0.15 +
      Math.sin(2 * Math.PI * f0 * 4 * t) * 0.05
    ) * bassPluck;

    // Soft jazz ride cymbal and brushes
    const cymbalT = (beat * 3) % 1;
    const cymbal = (Math.random() * 2 - 1) * Math.exp(-cymbalT * 9) * 0.06;

    left[i] = Math.tanh(bass * 0.8 + cymbal * 0.6);
    right[i] = Math.tanh(bass * 0.8 + cymbal * 0.8);
  }

  return buffer;
}
