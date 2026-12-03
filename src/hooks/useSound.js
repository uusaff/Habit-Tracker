import { useState, useEffect, useCallback } from 'react';
import { sound } from '../utils/soundEngine';

export function useSound() {
  const [isMuted, setIsMuted] = useState(() => sound.isMuted());

  useEffect(() => sound.subscribe(setIsMuted), []);

  const toggleMute = useCallback(() => {
    sound.toggleMute();
  }, []);

  const play = useCallback((name) => {
    sound.play(name);
  }, []);

  return { isMuted, toggleMute, play };
}
