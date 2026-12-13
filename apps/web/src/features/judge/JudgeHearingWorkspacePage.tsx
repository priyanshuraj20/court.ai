import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Edit3,
  FileText,
  Mic,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { SummaryDTO, TranscriptSegmentDTO } from '@court-ai/shared-types';
import { ErrorBanner, LoadingSkeleton, SuccessBanner } from '../../components/FeedbackStates';
import { SelectInput, TextAreaInput, TextInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import {
  editTranscriptSegment,
  fetchHearingAudioBlobUrl,
  fetchJudgeHearingDetail,
  fetchTranscript,
  generateTranscriptSummary,
  retryTranscript,
  reviewSummary,
  reviewTranscript,
  uploadHearingAudio,
} from './api';
import { useJudgeSocket } from './useJudgeSocket';

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function JudgeHearingWorkspacePage() {
  const { id: hearingId } = useParams<{ id: string }>();
  useJudgeSocket({ hearingId });
  const queryClient = useQueryClient();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const [editingSegId, setEditingSegId] = useState<string | null>(null);
  const [segDraftText, setSegDraftText] = useState('');
  const [segDraftSpeaker, setSegDraftSpeaker] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const hearingQuery = useQuery({
    queryKey: ['judge', 'hearing', hearingId],
    queryFn: () => fetchJudgeHearingDetail(hearingId!),
    enabled: Boolean(hearingId),
    refetchInterval: (q) => {
      const st = q.state.data?.transcript?.status;
      return st === 'queued' || st === 'processing' ? 3000 : false;
    },
  });

  const transcriptId = hearingQuery.data?.transcript?.id;
  const transcriptQuery = useQuery({
    queryKey: ['judge', 'transcript', transcriptId],
    queryFn: () => fetchTranscript(transcriptId!),
    enabled: Boolean(transcriptId),
    refetchInterval: (q) => {
      const st = q.state.data?.status;
      return st === 'queued' || st === 'processing' ? 3000 : false;
    },
  });

  useEffect(() => {
    let revoked = false;
    let currentUrl: string | null = null;
    if (hearingId && transcriptId) {
      void fetchHearingAudioBlobUrl(hearingId)
        .then((url) => {
          if (revoked) {
            URL.revokeObjectURL(url);
            return;
          }
          currentUrl = url;
          setAudioBlobUrl(url);
        })
        .catch(() => {
          setAudioBlobUrl(null);
        });
    }
    return () => {
      revoked = true;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [hearingId, transcriptId]);

  const invalidateHearing = () => {
    void queryClient.invalidateQueries({ queryKey: ['judge', 'hearing', hearingId] });
    if (transcriptId) {
      void queryClient.invalidateQueries({ queryKey: ['judge', 'transcript', transcriptId] });
    }
  };

  const uploadMutation = useMutation({
    mutationFn: () =>
      uploadHearingAudio({
        hearingId: hearingId!,
        file: audioFile!,
        language,
      }),
    onSuccess: () => {
      setAudioFile(null);
      setActionMsg('Audio uploaded and queued for Groq Whisper transcription.');
      invalidateHearing();
    },
  });

  const retryMutation = useMutation({
    mutationFn: (tId: string) => retryTranscript(tId),
    onSuccess: () => {
      setActionMsg('Transcription job re-queued.');
      invalidateHearing();
    },
  });

  const editSegMutation = useMutation({
    mutationFn: (params: { segId: string; editedText: string; speakerLabel: string }) =>
      editTranscriptSegment(transcriptId!, params.segId, {
        editedText: params.editedText,
        speakerLabel: params.speakerLabel,
        speakerConfirmed: true,
        reviewStatus: 'edited',
      }),
    onSuccess: () => {
      setEditingSegId(null);
      setActionMsg('Transcript segment saved (original text preserved).');
      invalidateHearing();
    },
  });

  const reviewTranscriptMutation = useMutation({
    mutationFn: (reviewStatus: 'reviewed' | 'approved') =>
      reviewTranscript(transcriptId!, { reviewStatus }),
    onSuccess: (_data, vars) => {
      setActionMsg(`Transcript marked as ${vars}.`);
      invalidateHearing();
    },
  });

  const generateSummaryMutation = useMutation({
    mutationFn: () => generateTranscriptSummary(transcriptId!, language),
    onSuccess: () => {
      setActionMsg('AI draft summary generated (requires judicial review).');
      invalidateHearing();
    },
  });

  const reviewSummaryMutation = useMutation({
    mutationFn: (params: { summaryId: string; reviewStatus: 'approved' | 'rejected' }) =>
      reviewSummary(params.summaryId, { reviewStatus: params.reviewStatus }),
    onSuccess: (_data, vars) => {
      setActionMsg(`Summary ${vars.reviewStatus}.`);
      invalidateHearing();
    },
  });

  const handleUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!audioFile || !hearingId) return;
    uploadMutation.mutate();
  };

  const startEdit = (seg: TranscriptSegmentDTO) => {
    setEditingSegId(seg.id);
    setSegDraftText(seg.editedText ?? seg.originalText);
    setSegDraftSpeaker(seg.speakerLabel);
  };

  const seekAudio = (ms: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = ms / 1000;
    void audioRef.current.play().catch(() => undefined);
  };

  if (hearingQuery.isLoading) {
    return <LoadingSkeleton rows={6} />;
  }

  if (hearingQuery.isError || !hearingQuery.data) {
    return (
      <ErrorBanner
        message={
          hearingQuery.error instanceof Error
            ? hearingQuery.error.message
            : 'Unable to load hearing workspace.'
        }
        onRetry={() => void hearingQuery.refetch()}
      />
    );
  }

  const hearing = hearingQuery.data;
  const transcript = transcriptQuery.data ?? hearing.transcript;
  const segments = transcriptQuery.data?.segments ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/judge/hearings"
          className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-black mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Hearings
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
            {hearing.caseNumber} — Hearing Workspace
          </h1>
          <StatusBadge status={hearing.status} />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          {hearing.caseTitle} · {new Date(hearing.scheduledAt).toLocaleString()} · {hearing.courtroom}
        </p>
      </div>

      {actionMsg ? <SuccessBanner message={actionMsg} /> : null}

      {/* Audio Upload & Playback */}
      <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#111111]">Hearing Audio &amp; Transcription</h2>
          </div>
          {transcript ? (
            <div className="flex items-center gap-2">
              <StatusBadge status={transcript.status} />
              <StatusBadge status={transcript.reviewStatus} />
            </div>
          ) : null}
        </div>

        <form onSubmit={handleUpload} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1">
            <label htmlFor="hearing-audio-file" className="block text-xs font-medium text-slate-700">
              Upload Audio (.mp3, .wav, .m4a, .ogg, .webm)
            </label>
            <input
              id="hearing-audio-file"
              type="file"
              accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
              onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-full file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-slate-200"
            />
          </div>
          <div className="w-full sm:w-36 space-y-1">
            <label htmlFor="hearing-audio-lang" className="block text-xs font-medium text-slate-700">
              Language
            </label>
            <SelectInput
              id="hearing-audio-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
            >
              <option value="en">English (en)</option>
              <option value="hi">Hindi (hi)</option>
            </SelectInput>
          </div>
          <button
            type="submit"
            disabled={!audioFile || uploadMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {uploadMutation.isPending ? 'Uploading...' : 'Upload & Transcribe'}
          </button>
        </form>

        {uploadMutation.isError ? (
          <ErrorBanner
            message={
              uploadMutation.error instanceof Error
                ? uploadMutation.error.message
                : 'Audio upload failed.'
            }
          />
        ) : null}

        {transcript?.status === 'failed' ? (
          <ErrorBanner
            message={transcript.errorMessageSafe ?? 'Transcription failed.'}
            onRetry={() => retryMutation.mutate(transcript.id)}
          />
        ) : null}

        {audioBlobUrl ? (
          <audio ref={audioRef} controls src={audioBlobUrl} className="w-full h-10" />
        ) : null}
      </section>

      {/* Transcript Editor + Summary Split */}
      {transcript ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Timestamped Transcript */}
          <section className="lg:col-span-7 rounded-xl border border-black/10 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#111111]">
                Transcript Segments ({segments.length})
              </h2>
              {['ready', 'needs_review'].includes(transcript.status) ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reviewTranscriptMutation.isPending}
                    onClick={() => reviewTranscriptMutation.mutate('reviewed')}
                    className="rounded-full border border-black/15 px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-slate-50"
                  >
                    Mark Reviewed
                  </button>
                  <button
                    type="button"
                    disabled={reviewTranscriptMutation.isPending}
                    onClick={() => reviewTranscriptMutation.mutate('approved')}
                    className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2A221B]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Approve Transcript
                  </button>
                </div>
              ) : null}
            </div>

            {transcript.status === 'queued' || transcript.status === 'processing' ? (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Groq Whisper Large v3 Turbo is transcribing hearing audio...</span>
              </div>
            ) : segments.length === 0 ? (
              <p className="text-xs text-slate-500">No transcript segments available yet.</p>
            ) : (
              <ul className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {segments.map((seg) => {
                  const isEditing = editingSegId === seg.id;
                  return (
                    <li key={seg.id} className="rounded-lg border border-slate-200 p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => seekAudio(seg.startMs)}
                            className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-800 hover:bg-slate-200"
                          >
                            {formatMs(seg.startMs)} – {formatMs(seg.endMs)}
                          </button>
                          <span className="font-semibold text-[#111111]">{seg.speakerLabel}</span>
                          {seg.editedText ? <StatusBadge status="edited" /> : null}
                        </div>
                        {!isEditing ? (
                          <button
                            type="button"
                            onClick={() => startEdit(seg)}
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-black"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                        ) : null}
                      </div>

                      {isEditing ? (
                        <div className="space-y-2">
                          <TextInput
                            value={segDraftSpeaker}
                            onChange={(e) => setSegDraftSpeaker(e.target.value)}
                            placeholder="Speaker label"
                          />
                          <TextAreaInput
                            rows={3}
                            value={segDraftText}
                            onChange={(e) => setSegDraftText(e.target.value)}
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={editSegMutation.isPending}
                              onClick={() =>
                                editSegMutation.mutate({
                                  segId: seg.id,
                                  editedText: segDraftText,
                                  speakerLabel: segDraftSpeaker,
                                })
                              }
                              className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-medium text-[var(--on-accent)]"
                            >
                              Save Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSegId(null)}
                              className="rounded-full border border-black/15 px-3 py-1 text-xs text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-sm text-[#111111] leading-relaxed">
                            {seg.editedText ?? seg.originalText}
                          </p>
                          {seg.editedText ? (
                            <p className="text-[11px] text-slate-400">
                              Original: {seg.originalText}
                            </p>
                          ) : null}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* AI Draft Summary */}
          <section className="lg:col-span-5 rounded-xl border border-black/10 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#111111]">AI Draft Summary</h2>
              </div>
              <button
                type="button"
                disabled={segments.length === 0 || generateSummaryMutation.isPending}
                onClick={() => generateSummaryMutation.mutate()}
                className="rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {generateSummaryMutation.isPending ? 'Generating...' : 'Generate Summary'}
              </button>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>AI-generated draft. Review and approve before relying on this summary.</span>
            </div>

            {generateSummaryMutation.isError ? (
              <ErrorBanner
                message={
                  generateSummaryMutation.error instanceof Error
                    ? generateSummaryMutation.error.message
                    : 'Summary generation failed.'
                }
              />
            ) : null}

            {hearing.summaries.length === 0 ? (
              <p className="text-xs text-slate-500">
                No AI summary generated for this hearing transcript yet.
              </p>
            ) : (
              hearing.summaries.map((sum: SummaryDTO) => {
                const content = sum.editedContent ?? sum.originalContent;
                return (
                  <div key={sum.id} className="space-y-3 rounded-lg border border-slate-200 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Model: {sum.model}</span>
                      <StatusBadge status={sum.reviewStatus} />
                    </div>

                    {content.keyIssues.length > 0 ? (
                      <div>
                        <p className="font-semibold text-[#111111]">Key Issues</p>
                        <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">
                          {content.keyIssues.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {content.argumentsSummary.length > 0 ? (
                      <div>
                        <p className="font-semibold text-[#111111]">Arguments Summary</p>
                        <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">
                          {content.argumentsSummary.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {content.directionsOrOrders.length > 0 ? (
                      <div>
                        <p className="font-semibold text-[#111111]">Directions / Next Steps</p>
                        <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">
                          {content.directionsOrOrders.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {sum.citations.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {sum.citations.map((c, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => c.startMs !== undefined && seekAudio(c.startMs)}
                            className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:bg-slate-200"
                          >
                            {c.startMs !== undefined ? formatMs(c.startMs) : 'Segment'}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {sum.reviewStatus === 'draft' ? (
                      <div className="flex gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          disabled={reviewSummaryMutation.isPending}
                          onClick={() =>
                            reviewSummaryMutation.mutate({ summaryId: sum.id, reviewStatus: 'approved' })
                          }
                          className="rounded-full bg-[#111111] px-3 py-1 text-xs font-medium text-white"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={reviewSummaryMutation.isPending}
                          onClick={() =>
                            reviewSummaryMutation.mutate({ summaryId: sum.id, reviewStatus: 'rejected' })
                          }
                          className="rounded-full border border-red-300 px-3 py-1 text-xs font-medium text-red-700"
                        >
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
