import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { clearOperatorToken, loginOperator, logoutOperator, operatorMe } from "./api";

interface AuthContextType {
  isOperator: boolean;
  loading: boolean;
  login: (pin: string, branchId: string) => Promise<void>;
  logout: () => Promise<void>;
  resetSession: () => void;
  checkBranch: (branchId: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isOperator, setIsOperator] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    operatorMe().then((ok) => {
      if (!cancelled) {
        setIsOperator(ok);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const resetSession = useCallback(() => {
    clearOperatorToken();
    setIsOperator(false);
  }, []);

  const login = useCallback(async (pin: string, branchId: string) => {
    await loginOperator(pin, branchId);
    setIsOperator(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutOperator();
    } finally {
      setIsOperator(false);
    }
  }, []);

  const checkBranch = useCallback(async (branchId: string) => {
    const ok = await operatorMe(branchId);
    setIsOperator(ok);
    return ok;
  }, []);

  return (
    <AuthContext.Provider value={{ isOperator, loading, login, logout, resetSession, checkBranch }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
