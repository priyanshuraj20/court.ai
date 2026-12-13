import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CitizenMessageDTO, LanguageCode } from '@court-ai/shared-types';
import { ErrorBanner } from '../../components/FeedbackStates';
import { useAuth } from '../../lib/auth-context';
import {
  listCitizenConversations,
  listCitizenDocuments,
  listTrackedCases,
  sendCitizenAssistantMessage,
} from './api';

export function CitizenAssistantPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [language, setLanguage] = useState<LanguageCode>(user?.preferredLanguage ?? 'en');
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<CitizenMessageDTO[]>([]);
  const [input, setInput] = useState('');

  const trackedQuery = useQuery({ queryKey: ['citizen-tracked-cases'], queryFn: listTrackedCases });
  const docsQuery = useQuery({ queryKey: ['citizen-documents'], queryFn: listCitizenDocuments });
  const convsQuery = useQuery({
    queryKey: ['citizen-conversations'],
    queryFn: listCitizenConversations,
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      sendCitizenAssistantMessage({
        conversationId,
        caseId: selectedCaseId || undefined,
        documentId: selectedDocId || undefined,
        message: input.trim(),
        language,
      }),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setInput('');
      queryClient.invalidateQueries({ queryKey: ['citizen-conversations'] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sendMutation.isPending) return;
    sendMutation.mutate();
  };

  const readyDocs = (docsQuery.data ?? []).filter((d) => d.status === 'ready');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Citizen Help Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask questions about your tracked public case, court procedure, or uploaded court orders in English or Hindi.
          </p>
        </div>
        <select
          aria-label="Assistant Language"
          value={language}
          onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
        >
          <option value="en">English</option>
          <option value="hi">Hindi (हिन्दी)</option>
        </select>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        Guardrail notice: This assistant explains public case status, court process, and your uploaded
        order text. It cannot give legal advice or predict case outcomes.
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Attach Tracked Case (optional)
            </label>
            <select
              value={selectedCaseId}
              onChange={(e) => {
                setSelectedCaseId(e.target.value);
                setConversationId(undefined);
                setMessages([]);
              }}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
            >
              <option value="">None</option>
              {(trackedQuery.data ?? []).map((t) => (
                <option key={t.caseId} value={t.caseId}>
                  {t.caseRecord.caseNumber} — {t.caseRecord.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Attach Ready Order PDF (optional)
            </label>
            <select
              value={selectedDocId}
              onChange={(e) => {
                setSelectedDocId(e.target.value);
                setConversationId(undefined);
                setMessages([]);
              }}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
            >
              <option value="">None</option>
              {readyDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>

          {(convsQuery.data ?? []).length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700">Recent Conversations</p>
              <div className="mt-2 space-y-1.5">
                {(convsQuery.data ?? []).slice(0, 5).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setConversationId(c.id);
                      setMessages(c.messages);
                    }}
                    className="block w-full truncate rounded-md border border-slate-200 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
                  >
                    {c.messages[0]?.content ?? 'Conversation'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        <section className="flex h-[500px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-500">
                Ask a question such as &ldquo;What is the next hearing date?&rdquo; or &ldquo;What does
                this order require me to do next?&rdquo;
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[85%] rounded-xl p-3 text-sm ${
                    m.sender === 'user'
                      ? 'ml-auto bg-[#D4574A] text-[#FFF8F0]'
                      : 'bg-slate-100 text-slate-900'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.citations.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-xs text-slate-600">
                      {m.citations.map((c, idx) => (
                        <p key={idx}>
                          [Page {c.pageNumber ?? '?'}] {c.snippet}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {sendMutation.isError ? (
            <div className="px-4 pb-2">
              <ErrorBanner
                message={
                  sendMutation.error instanceof Error
                    ? sendMutation.error.message
                    : 'Failed to send message.'
                }
              />
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="flex gap-2 border-t border-slate-200 p-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'hi'
                  ? 'अपना प्रश्न यहाँ लिखें...'
                  : 'Type your question about case status or court order...'
              }
              className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm focus:border-[#D4574A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sendMutation.isPending || !input.trim()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#D4574A] px-4 text-sm font-medium text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
