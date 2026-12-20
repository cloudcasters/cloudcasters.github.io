/**
 * Node 25 exposes a global `localStorage` stub that shadows jsdom's Storage when
 * `--localstorage-file` is not set. Ensure `window.localStorage` always implements
 * the standard Web Storage API across Node 22 LTS and Node 25+.
 */
const STORE = Symbol('polyfill-storage-map');

class PolyfillStorage implements Storage {
  [STORE] = new Map<string, string>();

  get length(): number {
    return this[STORE].size;
  }

  clear(): void {
    this[STORE].clear();
  }

  getItem(key: string): string | null {
    return this[STORE].has(key) ? (this[STORE].get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return Array.from(this[STORE].keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this[STORE].delete(key);
  }

  setItem(key: string, value: string): void {
    this[STORE].set(String(key), String(value));
  }
}

/**
 * Wrap the fallback Storage in a WebIDL-compatible Proxy matching jsdom's
 * `Storage` Proxy behavior on Node 22 LTS: `defineProperty` on the instance
 * writes a named storage key rather than shadowing prototype methods, so tests
 * must spy on `Object.getPrototypeOf(window.localStorage)` identically across
 * Node 22 and Node 25+.
 */
function createWebIdlStorageProxy(target: PolyfillStorage): Storage {
  return new Proxy(target, {
    get(t, prop, receiver) {
      if (typeof prop === 'symbol' || prop in PolyfillStorage.prototype) {
        return Reflect.get(t, prop, receiver);
      }
      const value = t.getItem(prop);
      return value === null ? undefined : value;
    },
    set(t, prop, value) {
      if (typeof prop === 'string') {
        t.setItem(prop, String(value));
        return true;
      }
      return Reflect.set(t, prop, value);
    },
    defineProperty(t, prop, descriptor) {
      if (typeof prop === 'string' && 'value' in descriptor) {
        t.setItem(prop, String(descriptor.value));
        return true;
      }
      return Reflect.defineProperty(t, prop, descriptor);
    },
    deleteProperty(t, prop) {
      if (typeof prop === 'string') {
        t.removeItem(prop);
        return true;
      }
      return Reflect.deleteProperty(t, prop);
    },
  });
}

if (
  typeof window !== 'undefined' &&
  (typeof window.localStorage?.getItem !== 'function' ||
    typeof window.localStorage?.setItem !== 'function' ||
    typeof window.localStorage?.clear !== 'function')
) {
  const storage = createWebIdlStorageProxy(new PolyfillStorage());
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    enumerable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    enumerable: true,
    value: storage,
  });
}
