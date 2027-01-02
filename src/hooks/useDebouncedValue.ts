import { useEffect, useState } from 'react';

/**
 * Debounces rapidly changing values (such as live catalog search inputs)
 * so filtering stays smooth on mobile devices even with 1,000+ products.
 */
export function useDebouncedValue<T>(value: T, delayMs = 150): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
