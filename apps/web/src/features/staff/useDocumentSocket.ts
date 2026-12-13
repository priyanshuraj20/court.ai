import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { getAccessToken, getApiBaseUrl } from '../../lib/api-client';

export function useDocumentSocket(caseId?: string): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    const origin = new URL(getApiBaseUrl()).origin;
    const socket = io(origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('document:status', (payload: { caseId?: string | null }) => {
      void queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] });
      if (!caseId || payload.caseId === caseId) {
        void queryClient.invalidateQueries({ queryKey: ['staff', 'case'] });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [queryClient, caseId]);
}
