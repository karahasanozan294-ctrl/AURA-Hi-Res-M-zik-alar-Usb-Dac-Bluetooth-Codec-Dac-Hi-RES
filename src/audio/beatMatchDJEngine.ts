export type CrossfadeBarLength = 4 | 8 | 16;

export class BeatMatchDJEngine {
  public detectBPM(audioBuffer: AudioBuffer): number | null {
    const sampleRate = audioBuffer.sampleRate;
    const channelData = audioBuffer.getChannelData(0);
    const windowLength = Math.min(channelData.length, Math.floor(sampleRate * 30));
    if (windowLength < sampleRate * 5) return null;

    const startSample = Math.floor((channelData.length - windowLength) / 2);
    const samplesPerWindow = Math.max(1, Math.floor(sampleRate * 0.01));
    const energies: number[] = [];

    for (let start = startSample; start < startSample + windowLength; start += samplesPerWindow) {
      const end = Math.min(start + samplesPerWindow, startSample + windowLength);
      let sum = 0;
      for (let sample = start; sample < end; sample++) {
        sum += Math.abs(channelData[sample]);
      }
      energies.push(sum / Math.max(1, end - start));
    }

    const onsetStrength = energies.map((energy, index) =>
      Math.max(0, energy - (energies[index - 1] || 0))
    );
    const minimumLag = Math.floor(60 / 180 / 0.01);
    const maximumLag = Math.ceil(60 / 70 / 0.01);
    let strongestLag = 0;
    let strongestCorrelation = 0;

    for (let lag = minimumLag; lag <= maximumLag; lag++) {
      let correlation = 0;
      let leftEnergy = 0;
      let rightEnergy = 0;
      for (let index = lag; index < onsetStrength.length; index++) {
        const left = onsetStrength[index];
        const right = onsetStrength[index - lag];
        correlation += left * right;
        leftEnergy += left * left;
        rightEnergy += right * right;
      }
      const normalized = correlation / Math.sqrt(leftEnergy * rightEnergy || 1);
      if (normalized > strongestCorrelation) {
        strongestCorrelation = normalized;
        strongestLag = lag;
      }
    }

    if (strongestLag === 0 || strongestCorrelation < 0.08) return null;
    const bpm = Math.round(60 / (strongestLag * 0.01));
    return bpm >= 70 && bpm <= 180 ? bpm : null;
  }

  public getBeatMatchedFadeDuration(bpm: number, bars: CrossfadeBarLength): number {
    if (!Number.isFinite(bpm) || bpm < 60 || bpm > 200) return 0;
    return (60 / bpm) * bars * 4;
  }

  public getTempoMatchRatio(currentBpm: number | null, nextBpm: number | null): number | null {
    if (!currentBpm || !nextBpm) return null;
    const ratio = currentBpm / nextBpm;
    return ratio >= 0.92 && ratio <= 1.08 ? ratio : null;
  }
}
