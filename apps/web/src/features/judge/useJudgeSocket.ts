import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { getAccessToken, getApiBaseUrl } from '../../lib/api-client';

export function useJudgeSocket(params: { caseId?: string; hearingId?: string }): void {
  const queryClient = useQueryClient();
  const { caseId, hearingId } = params;

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    const origin = new URL(getApiBaseUrl()).origin;
    const socket = io(origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('document:status', (payload: { caseId?: string | null }) => {
      if (!caseId || payload.caseId === caseId) {
        void queryClient.invalidateQueries({ queryKey: ['judge', 'case', caseId] });
      }
    });

    socket.on(
      'hearing:transcript-status',
      (payload: { hearingId?: string; transcriptId?: string }) => {
        void queryClient.invalidateQueries({ queryKey: ['judge', 'dashboard'] });
        if (!hearingId || payload.hearingId === hearingId) {
          void queryClient.invalidateQueries({ queryKey: ['judge', 'hearing', hearingId] });
          if (payload.transcriptId) {
            void queryClient.invalidateQueries({
              queryKey: ['judge', 'transcript', payload.transcriptId],
            });
          }
        }
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [queryClient, caseId, hearingId]);
}
