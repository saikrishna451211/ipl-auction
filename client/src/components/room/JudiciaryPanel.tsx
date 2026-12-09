import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Gavel,
  Mic,
  Scale,
  Send,
  ShieldAlert,
  Square,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { RoomSnapshot } from '../../types/auction';

interface JudiciaryPanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  isHost: boolean;
}

export const JudiciaryPanel: React.FC<JudiciaryPanelProps> = ({
  snapshot,
  currentParticipantId,
  isHost,
}) => {
  const { room, participants, judiciary } = snapshot;
  const activeCase = judiciary?.activeCase || null;
  const recentCases = judiciary?.recentCases || [];

  const [reportText, setReportText] = useState('');
  const [voiceData, setVoiceData] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedBanTargetId, setSelectedBanTargetId] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!activeCase) {
      setSecondsLeft(0);
      return;
    }
    const expiresAt =
      activeCase.status === 'HOST_REPORT'
        ? activeCase.report_expires_at
        : activeCase.vote_expires_at;
    if (!expiresAt) {
      setSecondsLeft(0);
      return;
    }

    const tick = () => {
      const ms = new Date(expiresAt).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(ms / 1000)));
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [activeCase?.id, activeCase?.status, activeCase?.report_expires_at, activeCase?.vote_expires_at]);

  const bannableParticipants = participants.filter(
    (p) => p.role !== 'HOST' && !p.is_banned
  );

  const handleInitiateBan = async (targetId: string) => {
    if (!targetId) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/judiciary/initiate`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          targetParticipantId: targetId,
        }),
      });
      setSelectedBanTargetId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initiate Judiciary ban');
    } finally {
      setBusy(false);
    }
  };

  const toggleVoiceRecord = async () => {
    setError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Audio recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') setVoiceData(reader.result);
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError('Microphone permission denied.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/judiciary/${activeCase.id}/submit-report`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          reportText,
          reportVoiceData: voiceData,
        }),
      });
      setReportText('');
      setVoiceData(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit Judiciary report');
    } finally {
      setBusy(false);
    }
  };

  const handleCastVote = async (vote: 'SUPPORT' | 'OPPOSE') => {
    if (!activeCase) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/judiciary/${activeCase.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({
          participantId: currentParticipantId,
          vote,
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cast Judiciary vote');
    } finally {
      setBusy(false);
    }
  };

  const fmtMmSs = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  const isAccused = activeCase?.target_participant_id === currentParticipantId;
  const isInitiatingHost = activeCase?.initiated_by_participant_id === currentParticipantId;
  const myVote = activeCase?.votes?.find((v) => v.participant_id === currentParticipantId)?.vote;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="navy-card-strong rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-extrabold uppercase tracking-wider">
            <Scale className="w-3.5 h-3.5" /> Auction Judiciary Room
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Fair-Play & Ban Arbitration Court
          </h2>
          <p className="text-xs text-slate-400">
            When the Host bans a player, the auction pauses and enters Judiciary Room. Host has 3:00 to submit text or voice reasons, followed by a 90-second majority vote poll (excluding Host and the accused player).
          </p>
        </div>

        {activeCase && (
          <div className="px-5 py-3 rounded-2xl bg-[#060D1E] border border-rose-400/45 flex items-center gap-2.5 font-mono-num shrink-0">
            <Clock className="w-5 h-5 text-rose-300" />
            <div>
              <div className="text-[10px] uppercase text-slate-400">
                {activeCase.status === 'HOST_REPORT' ? 'Host Report Timer (3:00)' : 'Jury Vote Timer (1:30)'}
              </div>
              <div className="text-xl font-extrabold text-rose-200">{fmtMmSs(secondsLeft)}</div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {/* Active Case Workspace */}
      {activeCase ? (
        <div className="navy-card rounded-3xl p-6 space-y-5 border-rose-400/35">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="text-xs text-slate-400 uppercase tracking-wider">Ban Motion Against</div>
              <div className="text-xl font-extrabold text-white flex items-center gap-2 mt-0.5">
                <Ban className="w-5 h-5 text-rose-400" />
                {activeCase.target_display_name}
                {activeCase.target_franchise_code && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#D4AF37]/20 text-[#F6E27A] text-xs font-bold">
                    {activeCase.target_franchise_code}
                  </span>
                )}
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold uppercase">
              {activeCase.status === 'HOST_REPORT' ? 'Stage 1: Host Submitting Points' : 'Stage 2: 90s Jury Majority Poll'}
            </span>
          </div>

          {activeCase.status === 'HOST_REPORT' && (
            <>
              {isHost ? (
                <form onSubmit={handleSubmitReport} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Host Statement / Points for Banning {activeCase.target_display_name} (3:00 limit)
                    </label>
                    <textarea
                      rows={4}
                      value={reportText}
                      onChange={(e) => setReportText(e.target.value)}
                      placeholder="Explain clearly why this player should be banned from the room..."
                      className="w-full p-3.5 rounded-2xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={toggleVoiceRecord}
                      className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
                        recording
                          ? 'bg-red-500 border-red-400 text-white animate-pulse'
                          : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-200'
                      }`}
                    >
                      {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-4 h-4" />}
                      {recording ? 'Stop Voice Recording' : voiceData ? 'Re-record Voice Points' : 'Record Voice Points'}
                    </button>

                    {voiceData && (
                      <audio controls src={voiceData} className="h-9 max-w-xs" />
                    )}

                    <button
                      type="submit"
                      disabled={busy || (!reportText.trim() && !voiceData)}
                      className="ml-auto px-6 py-3 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs sm:text-sm flex items-center gap-2 cursor-pointer disabled:opacity-45"
                    >
                      <Send className="w-4 h-4" />
                      {busy ? 'Submitting...' : 'Submit Report & Start 90s Vote'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-6 rounded-2xl bg-[#060D1E]/75 border border-white/10 text-center space-y-2">
                  <Gavel className="w-8 h-8 text-[#D4AF37] mx-auto animate-pulse" />
                  <div className="text-sm font-bold text-white">
                    Auction Paused — Host is submitting points for banning {activeCase.target_display_name}
                  </div>
                  <div className="text-xs text-slate-400">
                    Once the Host clicks Submit Report (within {fmtMmSs(secondsLeft)}), the 90-second jury poll will open here.
                  </div>
                </div>
              )}
            </>
          )}

          {activeCase.status === 'VOTING' && (
            <div className="space-y-5">
              {/* Host Evidence */}
              <div className="p-4 rounded-2xl bg-[#060D1E] border border-white/15 space-y-3">
                <div className="text-xs font-bold text-[#F6E27A] uppercase tracking-wider">
                  Host&apos;s Official Ban Report
                </div>
                {activeCase.report_text && (
                  <p className="text-sm text-slate-200 whitespace-pre-wrap">{activeCase.report_text}</p>
                )}
                {activeCase.report_voice_data && (
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1">Host Voice Statement:</div>
                    <audio controls src={activeCase.report_voice_data} className="h-9 w-full max-w-sm" />
                  </div>
                )}
              </div>

              {/* Tally */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30">
                  <div className="text-xs text-emerald-300 font-bold">Support the Ban</div>
                  <div className="font-mono-num text-3xl font-extrabold text-white mt-1">
                    {activeCase.supportCount ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/30">
                  <div className="text-xs text-sky-300 font-bold">Oppose the Ban</div>
                  <div className="font-mono-num text-3xl font-extrabold text-white mt-1">
                    {activeCase.opposeCount ?? 0}
                  </div>
                </div>
              </div>

              {/* Voting Controls */}
              {isInitiatingHost || isAccused ? (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 font-medium text-center">
                  {isInitiatingHost
                    ? 'Host cannot vote on their own ban proposal. Waiting for eligible participants to finish the 90-second poll.'
                    : 'As the player named in this Judiciary case, you cannot vote in this poll. Waiting for jury majority decision.'}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => handleCastVote('SUPPORT')}
                    disabled={busy}
                    className={`flex-1 min-w-[180px] py-3.5 px-5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 border cursor-pointer transition ${
                      myVote === 'SUPPORT'
                        ? 'bg-emerald-500 border-emerald-400 text-[#060D1E]'
                        : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/45 text-emerald-200'
                    }`}
                  >
                    <ThumbsUp className="w-4 h-4" /> Support the Ban
                  </button>
                  <button
                    onClick={() => handleCastVote('OPPOSE')}
                    disabled={busy}
                    className={`flex-1 min-w-[180px] py-3.5 px-5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 border cursor-pointer transition ${
                      myVote === 'OPPOSE'
                        ? 'bg-sky-500 border-sky-400 text-[#060D1E]'
                        : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/45 text-sky-200'
                    }`}
                  >
                    <ThumbsDown className="w-4 h-4" /> Oppose the Ban
                  </button>
                </div>
              )}

              {(activeCase.votes?.length ?? 0) > 0 && (
                <div className="text-[11px] text-slate-400 flex flex-wrap gap-2">
                  <span>Votes cast ({activeCase.votes?.length}/{activeCase.eligibleVotersCount ?? 0}):</span>
                  {activeCase.votes?.map((v) => (
                    <span key={v.participant_id} className="px-2 py-0.5 rounded bg-white/5 text-slate-200">
                      {v.display_name}: {v.vote}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        isHost && (
          <div className="navy-card rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Ban className="w-4 h-4 text-rose-400" />
              Host Action: Open Ban Case (Judiciary Room)
            </h3>
            <p className="text-xs text-slate-400">
              Host can ban any participant at any stage. Clicking initiate immediately pauses the auction and moves everyone to Judiciary Room for your 3-minute report & 90-second majority vote.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedBanTargetId}
                onChange={(e) => setSelectedBanTargetId(e.target.value)}
                className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
              >
                <option value="">Select participant to bring to Judiciary...</option>
                {bannableParticipants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name} {p.assigned_franchise_code ? `(${p.assigned_franchise_code})` : '(Spectator)'}
                  </option>
                ))}
              </select>
              <button
                onClick={() => handleInitiateBan(selectedBanTargetId)}
                disabled={busy || !selectedBanTargetId}
                className="px-5 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Ban className="w-3.5 h-3.5" /> Pause Auction & Initiate Ban
              </button>
            </div>
          </div>
        )
      )}

      {/* Past Judiciary Cases Log */}
      <div className="navy-card rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" /> Recent Judiciary Rulings ({recentCases.length})
        </h3>
        {recentCases.length === 0 ? (
          <div className="text-xs text-slate-400 py-4 text-center">No Judiciary rulings in this room yet.</div>
        ) : (
          <div className="space-y-2">
            {recentCases.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-[#060D1E]/75 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-white">{c.target_display_name}</strong>
                  {c.target_franchise_code && (
                    <span className="ml-1.5 text-[#F6E27A]">({c.target_franchise_code})</span>
                  )}
                  {c.report_text && (
                    <div className="text-[11px] text-slate-400 truncate max-w-lg">{c.report_text}</div>
                  )}
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                    c.status === 'BANNED'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                      : c.status === 'DISMISSED'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
