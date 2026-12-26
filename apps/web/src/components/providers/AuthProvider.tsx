"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";

import { api } from "@/services/api";
import type { AuthUser } from "@/types/api";

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (input: {
    email: string;
    password: string;
    diet: "veg" | "nonveg" | "jain" | "eggetarian";
    allergens: string[];
    city: string;
    budget: number;
    address?: string;
  }) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<
  AuthContextValue | undefined
>(undefined);

const TOKEN_KEY = "twiggy-genie-token";
const USER_KEY = "twiggy-genie-user";

export function AuthProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const storedToken =
      window.localStorage.getItem(TOKEN_KEY);
    const storedUser =
      window.localStorage.getItem(USER_KEY);

    // Local-storage hydration intentionally updates state once.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(storedToken);

    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        window.localStorage.removeItem(USER_KEY);
      }
    }

    setReady(true);
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
      setToken(null);
      setUser(null);
    };

    window.addEventListener(
      "twiggy-auth-expired",
      handleExpired
    );

    return () =>
      window.removeEventListener(
        "twiggy-auth-expired",
        handleExpired
      );
  }, []);

  const saveSession = (
    nextToken: string,
    nextUser: AuthUser
  ) => {
    window.localStorage.setItem(
      TOKEN_KEY,
      nextToken
    );
    window.localStorage.setItem(
      USER_KEY,
      JSON.stringify(nextUser)
    );
    setToken(nextToken);
    setUser(nextUser);
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      ready,
      async login(email, password) {
        const result = await api.login({
          email,
          password
        });
        saveSession(result.token, result.user);
      },
      async signup(input) {
        const result = await api.signup(input);
        saveSession(result.token, result.user);
      },
      logout() {
        window.localStorage.removeItem(TOKEN_KEY);
        window.localStorage.removeItem(USER_KEY);
        setToken(null);
        setUser(null);
      }
    }),
    [ready, token, user]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
