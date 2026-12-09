import { useEffect, useState } from 'react';
import { audioEngine } from '../audio/audioEngine';

export interface AudioProgressSnapshot {
  currentTime: number;
  duration: number;
}

/**
 * Isolated playback progress hook.
 * Subscribes only to lightweight time ticks so parent App components never re-render 12x/sec.
 */
export function useAudioProgress(enabled = true): AudioProgressSnapshot {
  const [snapshot, setSnapshot] = useState<AudioProgressSnapshot>(() => ({
    currentTime: audioEngine.currentTime || 0,
    duration: audioEngine.duration || 250,
  }));

  useEffect(() => {
    if (!enabled) return;

    let lastTime = audioEngine.currentTime || 0;
    let lastDur = audioEngine.duration || 250;

    setSnapshot((prev) =>
      Math.abs(prev.currentTime - lastTime) < 0.05 && Math.abs(prev.duration - lastDur) < 0.05
        ? prev
        : { currentTime: lastTime, duration: lastDur }
    );

    const handleUpdate = () => {
      const nextTime = audioEngine.currentTime || 0;
      const nextDur = audioEngine.duration || 250;
      if (Math.abs(nextTime - lastTime) >= 0.15 || Math.abs(nextDur - lastDur) >= 0.2 || nextTime === 0) {
        if (nextTime === lastTime && nextDur === lastDur) return;
        lastTime = nextTime;
        lastDur = nextDur;
        setSnapshot({ currentTime: nextTime, duration: nextDur });
      }
    };

    const unsubProgress = audioEngine.subscribeProgress(handleUpdate);
    const unsubState = audioEngine.subscribe(handleUpdate);
    return () => {
      unsubProgress();
      unsubState();
    };
  }, [enabled]);

  return snapshot;
}
