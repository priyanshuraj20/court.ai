import type {
  CitizenConversationDTO,
  CitizenMessageDTO,
  CitizenOrderExplainResponseDTO,
  DocumentDTO,
  LanguageCode,
  NotificationDTO,
  TrackedCaseDTO,
} from '@court-ai/shared-types';
import { apiRequest, getAccessToken } from '../../lib/api-client';

export async function listTrackedCases(): Promise<TrackedCaseDTO[]> {
  const res = await apiRequest<TrackedCaseDTO[]>('/citizen/tracked-cases');
  return res.data;
}

export async function trackPublicCase(payload: {
  caseId: string;
  inApp?: boolean;
  email?: boolean;
}): Promise<TrackedCaseDTO> {
  const res = await apiRequest<TrackedCaseDTO>('/citizen/tracked-cases', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function untrackPublicCase(caseId: string): Promise<void> {
  await apiRequest(`/citizen/tracked-cases/${caseId}`, { method: 'DELETE' });
}

export async function updateCitizenPreferences(payload: {
  preferredLanguage?: LanguageCode;
  caseId?: string;
  inApp?: boolean;
  email?: boolean;
}): Promise<{ preferredLanguage: LanguageCode }> {
  const res = await apiRequest<{ preferredLanguage: LanguageCode }>('/citizen/preferences', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function listCitizenDocuments(): Promise<DocumentDTO[]> {
  const res = await apiRequest<DocumentDTO[]>('/citizen/documents');
  return res.data;
}

export async function uploadCitizenDocument(params: {
  title: string;
  file: File;
}): Promise<DocumentDTO> {
  const form = new FormData();
  form.append('title', params.title);
  form.append('file', params.file);

  const token = getAccessToken();
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
  const res = await fetch(`${base}/citizen/documents`, {
    method: 'POST',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error?.message || 'Document upload failed');
  }
  return json.data as DocumentDTO;
}

export async function deleteCitizenDocument(id: string): Promise<void> {
  await apiRequest(`/citizen/documents/${id}`, { method: 'DELETE' });
}

export async function explainCitizenOrder(payload: {
  documentId: string;
  language?: LanguageCode;
}): Promise<CitizenOrderExplainResponseDTO> {
  const res = await apiRequest<CitizenOrderExplainResponseDTO>('/citizen/orders/explain', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function listCitizenConversations(): Promise<CitizenConversationDTO[]> {
  const res = await apiRequest<CitizenConversationDTO[]>('/citizen/assistant/conversations');
  return res.data;
}

export async function sendCitizenAssistantMessage(payload: {
  conversationId?: string;
  caseId?: string;
  documentId?: string;
  message: string;
  language?: LanguageCode;
}): Promise<{
  conversationId: string;
  userMessage: CitizenMessageDTO;
  assistantMessage: CitizenMessageDTO;
}> {
  const res = await apiRequest<{
    conversationId: string;
    userMessage: CitizenMessageDTO;
    assistantMessage: CitizenMessageDTO;
  }>('/citizen/assistant/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function listNotifications(): Promise<{
  notifications: NotificationDTO[];
  unreadCount: number;
}> {
  const res = await apiRequest<{
    notifications: NotificationDTO[];
    unreadCount: number;
  }>('/notifications');
  return res.data;
}

export async function markNotificationRead(id: string): Promise<NotificationDTO> {
  const res = await apiRequest<NotificationDTO>(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
  return res.data;
}

export async function markAllNotificationsRead(): Promise<{ updatedCount: number }> {
  const res = await apiRequest<{ updatedCount: number }>('/notifications/read-all', {
    method: 'PATCH',
  });
  return res.data;
}
