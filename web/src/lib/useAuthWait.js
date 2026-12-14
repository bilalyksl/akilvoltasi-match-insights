import { useEffect, useState } from 'react';
import { authAttempts } from './authAttempts';

export function useAuthWait(kind) {
  const [seconds, setSeconds] = useState(() => authAttempts.remaining(kind));
  useEffect(() => {
    const update = () => setSeconds(authAttempts.remaining(kind));
    update();
    const timer = setInterval(update, 250);
    window.addEventListener('storage', update);
    return () => { clearInterval(timer); window.removeEventListener('storage', update); };
  }, [kind]);
  return seconds;
}
