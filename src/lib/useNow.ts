import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** The current time, updated every 15 seconds and whenever the app returns to the front. */
export const useNow = (): number => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 15_000);
    const sub = AppState.addEventListener('change', tick);
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  return now;
};
