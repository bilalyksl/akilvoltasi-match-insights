/** localStorage is authoritative; sessionStorage is only a fallback when unavailable. */
const sessionOnlyKeys = new Set();

export const authStorage = {
  getItem(key) {
    if (!sessionOnlyKeys.has(key)) {
      try {
        const value = window.localStorage.getItem(key);
        // A missing shared key can mean another tab signed out. Never revive its backup.
        if (value === null) {
          try { window.sessionStorage.removeItem(key); } catch { /* unavailable */ }
        }
        return value;
      } catch { /* restricted storage: try the per-tab fallback */ }
    }
    try { return window.sessionStorage.getItem(key); } catch { return null; }
  },

  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
      sessionOnlyKeys.delete(key);
      try { window.sessionStorage.removeItem(key); } catch { /* unavailable */ }
      return;
    } catch { sessionOnlyKeys.add(key); }
    try { window.sessionStorage.setItem(key, value); } catch { /* unavailable */ }
  },

  removeItem(key) {
    sessionOnlyKeys.delete(key);
    try { window.localStorage.removeItem(key); } catch { /* unavailable */ }
    try { window.sessionStorage.removeItem(key); } catch { /* unavailable */ }
  },
};
