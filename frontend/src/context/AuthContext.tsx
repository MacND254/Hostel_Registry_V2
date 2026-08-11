import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { User, ModuleId, api } from '../api/client';
import { ShieldAlert, Clock, RefreshCw, LogOut } from 'lucide-react';
import { BrassButton } from '../components/UI';

const INACTIVITY_LIMIT_MS = 3 * 60 * 1000; // 3 Minutes
const WARNING_THRESHOLD_MS = 60 * 1000; // Warning pops up at 2 minutes (60s remaining)

interface AuthContextType {
  user: User | null;
  token: string | null;
  permissions: ModuleId[];
  sessionExpiredReason: string | null;
  clearSessionExpiredReason: () => void;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUserSession: (token: string, user: User) => void;
  updatePermissions: (perms: ModuleId[]) => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<ModuleId[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionExpiredReason, setSessionExpiredReason] = useState<string | null>(null);

  // Inactivity warning state
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);

  // Wall-clock session expiration reference (ensures countdown continues when browser is inactive)
  const sessionExpiryRef = useRef<number>(Date.now() + INACTIVITY_LIMIT_MS);

  const clearCookiesAndStorage = useCallback(() => {
    localStorage.removeItem('hostel_registry_token');
    localStorage.removeItem('hostel_registry_user');
    localStorage.removeItem('hostel_registry_permissions');
    document.cookie = 'hostel_registry_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0';
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    setPermissions([]);
    setShowWarning(false);
    clearCookiesAndStorage();
  }, [clearCookiesAndStorage]);

  const handleInactivityLogout = useCallback(() => {
    logout();
    setSessionExpiredReason('Your session has expired (3-minute server limit reached).');
  }, [logout]);

  const resetActivity = useCallback(() => {
    sessionExpiryRef.current = Date.now() + INACTIVITY_LIMIT_MS;
    if (showWarning) {
      setShowWarning(false);
    }
  }, [showWarning]);

  const extendSession = async () => {
    sessionExpiryRef.current = Date.now() + INACTIVITY_LIMIT_MS;
    setShowWarning(false);
    try {
      await api.getMe();
    } catch {
      // getMe will handle error if token is invalid
    }
  };

  useEffect(() => {
    const savedToken = localStorage.getItem('hostel_registry_token');
    const savedUser = localStorage.getItem('hostel_registry_user');
    const savedPerms = localStorage.getItem('hostel_registry_permissions');
    if (savedToken && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        setToken(savedToken);
        setUser(parsedUser);
        const storedPerms = savedPerms ? JSON.parse(savedPerms) : (parsedUser.permissions || []);
        setPermissions(storedPerms);
        sessionExpiryRef.current = Date.now() + INACTIVITY_LIMIT_MS;
      } catch {
        clearCookiesAndStorage();
      }
    }
    setLoading(false);
  }, [clearCookiesAndStorage]);

  // Track activity events (mouse movement, keystrokes, clicks, scrolls)
  useEffect(() => {
    if (!user) return;

    let throttleTimeout: any = null;
    const handleUserActivity = () => {
      if (!throttleTimeout) {
        throttleTimeout = setTimeout(() => {
          resetActivity();
          throttleTimeout = null;
        }, 2000);
      }
    };

    const events = ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart'];
    events.forEach(e => window.addEventListener(e, handleUserActivity, { passive: true }));

    return () => {
      events.forEach(e => window.removeEventListener(e, handleUserActivity));
      if (throttleTimeout) clearTimeout(throttleTimeout);
    };
  }, [user, resetActivity]);

  // Inactivity & Background-Resilient Countdown Checker
  useEffect(() => {
    if (!user) {
      setShowWarning(false);
      return;
    }

    const checkExpiration = () => {
      const remainingMs = sessionExpiryRef.current - Date.now();

      if (remainingMs <= 0) {
        handleInactivityLogout();
      } else if (remainingMs <= WARNING_THRESHOLD_MS) {
        setShowWarning(true);
        setSecondsLeft(Math.ceil(remainingMs / 1000));
      } else {
        setShowWarning(false);
      }
    };

    // Check every second
    const checkInterval = setInterval(checkExpiration, 1000);

    // Also check immediately when tab becomes visible or gains focus (handles background tab throttling)
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkExpiration();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(checkInterval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [user, handleInactivityLogout]);

  const login = (newToken: string, newUser: User) => {
    const perms = newUser.permissions || [];
    setToken(newToken);
    setUser(newUser);
    setPermissions(perms);
    setSessionExpiredReason(null);
    sessionExpiryRef.current = Date.now() + INACTIVITY_LIMIT_MS;
    localStorage.setItem('hostel_registry_token', newToken);
    localStorage.setItem('hostel_registry_user', JSON.stringify(newUser));
    localStorage.setItem('hostel_registry_permissions', JSON.stringify(perms));
    // Set client cookie (with 3-minute max-age = 180s)
    document.cookie = `hostel_registry_token=${newToken}; path=/; max-age=180; SameSite=Lax`;
  };

  const updateUserSession = (newToken: string, updatedUser: User) => {
    const perms = updatedUser.permissions || permissions;
    setToken(newToken);
    setUser(updatedUser);
    setPermissions(perms);
    sessionExpiryRef.current = Date.now() + INACTIVITY_LIMIT_MS;
    localStorage.setItem('hostel_registry_token', newToken);
    localStorage.setItem('hostel_registry_user', JSON.stringify(updatedUser));
    localStorage.setItem('hostel_registry_permissions', JSON.stringify(perms));
    document.cookie = `hostel_registry_token=${newToken}; path=/; max-age=180; SameSite=Lax`;
  };

  const updatePermissions = (perms: ModuleId[]) => {
    setPermissions(perms);
    localStorage.setItem('hostel_registry_permissions', JSON.stringify(perms));
  };

  const clearSessionExpiredReason = () => {
    setSessionExpiredReason(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        permissions,
        sessionExpiredReason,
        clearSessionExpiredReason,
        login,
        logout,
        updateUserSession,
        updatePermissions,
        loading,
      }}
    >
      {children}

      {/* ── Inactivity Warning Popup ── */}
      {showWarning && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            style={{ background: '#17232F', border: '2px solid #B0812E' }}
            className="w-full max-w-md p-6 rounded-md shadow-2xl text-slate-100 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40">
                <Clock className="animate-pulse" size={24} />
              </div>
              <div>
                <h3 style={{ fontFamily: 'Georgia, serif' }} className="text-lg font-bold text-[#F6F1E4]">
                  Session Timeout Warning
                </h3>
                <p className="text-xs text-amber-200/80">Inactivity detected on account</p>
              </div>
            </div>

            <div className="p-3 bg-black/30 rounded border border-[#8C6A26]/40 text-sm space-y-2">
              <p className="text-xs text-slate-300">
                You have been inactive for a while. For security, your session will expire automatically in:
              </p>
              <div className="text-center py-2 font-mono text-2xl font-bold text-amber-400">
                00:{secondsLeft < 10 ? `0${secondsLeft}` : secondsLeft}
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                Click <span className="text-amber-300 font-semibold">Extend Session</span> to remain logged in.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <BrassButton variant="outline" onClick={logout}>
                <LogOut size={14} /> Log Out Now
              </BrassButton>
              <BrassButton onClick={extendSession}>
                <RefreshCw size={14} /> Extend Session
              </BrassButton>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
