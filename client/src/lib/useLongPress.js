import { useCallback, useRef } from 'react';
import { haptic } from './haptics';

export function useLongPress(onLongPress, ms = 700) {
  const timer = useRef(null);
  const fired = useRef(false);

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const start = useCallback(() => {
    fired.current = false;
    clear();
    timer.current = setTimeout(() => {
      fired.current = true;
      haptic(20);
      onLongPress();
    }, ms);
  }, [clear, ms, onLongPress]);

  return {
    onPointerDown: start,
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (event) => event.preventDefault(),
  };
}
