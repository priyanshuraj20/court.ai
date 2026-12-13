import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type {
  AcceptInvitationRequestDTO,
  AuthSessionDTO,
  AuthUserDTO,
  LoginRequestDTO,
  RegisterWithLicenseRequestDTO,
} from '@court-ai/shared-types';
import {
  apiRequest,
  registerSessionLostHandler,
  setAccessToken,
  tryRestoreSession,
} from './api-client';

interface AuthContextValue {
  user: AuthUserDTO | null;
  isInitializing: boolean;
  login: (payload: LoginRequestDTO) => Promise<AuthUserDTO>;
  acceptInvitation: (payload: AcceptInvitationRequestDTO) => Promise<AuthUserDTO>;
  registerWithLicense: (payload: RegisterWithLicenseRequestDTO) => Promise<AuthUserDTO>;
  applySession: (session: AuthSessionDTO) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    registerSessionLostHandler(() => {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
    });

    let active = true;
    tryRestoreSession()
      .then((session) => {
        if (!active) return;
        if (session) {
          setAccessToken(session.accessToken);
          setUser(session.user);
        }
      })
      .finally(() => {
        if (active) setIsInitializing(false);
      });

    return () => {
      active = false;
    };
  }, [queryClient]);

  const login = useCallback(async (payload: LoginRequestDTO): Promise<AuthUserDTO> => {
    const res = await apiRequest<AuthSessionDTO>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const acceptInvitation = useCallback(
    async (payload: AcceptInvitationRequestDTO): Promise<AuthUserDTO> => {
      const res = await apiRequest<AuthSessionDTO>('/auth/invitations/accept', {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuthRefresh: true,
      });
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
      return res.data.user;
    },
    [],
  );

  const registerWithLicense = useCallback(
    async (payload: RegisterWithLicenseRequestDTO): Promise<AuthUserDTO> => {
      const res = await apiRequest<AuthSessionDTO>('/auth/register/license', {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuthRefresh: true,
      });
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
      return res.data.user;
    },
    [],
  );

  const applySession = useCallback((session: AuthSessionDTO) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } catch {
      // Clear local session regardless
    } finally {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
    }
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{ user, isInitializing, login, acceptInvitation, registerWithLicense, applySession, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
