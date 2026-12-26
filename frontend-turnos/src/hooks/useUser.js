import { useState, useEffect } from 'react';

export function useUser() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user') || '{}'); }
    catch { return {}; }
  });

  useEffect(() => {
    const handler = () => {
      try { setUser(JSON.parse(localStorage.getItem('user') || '{}')); }
      catch { setUser({}); }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  return user;
}
