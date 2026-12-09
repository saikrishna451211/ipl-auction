import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  MessageSquare,
  Mic,
  Send,
  Smile,
  Sparkles,
  Square,
  Sticker,
  Film,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { RoomChatMessage } from '../../types/auction';

interface RoomChatBoxProps {
  roomId: string;
  currentParticipantId: string;
  messages: RoomChatMessage[];
  onLocalAppend?: (msg: RoomChatMessage) => void;
  embedded?: boolean;
}

const QUICK_EMOJIS = ['🔥', '🏏', '💰', '🤩', '😱', '👏', '💔', '🎉', '👑', '⚡', '🤝', '🎯'];

const CRICKET_STICKERS = [
  { id: 'SOLD', label: 'SOLD!', bg: '#059669', accent: '#A7F3D0', sub: 'BANG!' },
  { id: 'STEAL', label: 'STEAL BUY', bg: '#7C3AED', accent: '#DDD6FE', sub: 'VALUE' },
  { id: 'RTM', label: 'RTM CARD!', bg: '#D97706', accent: '#FDE68A', sub: 'MATCHED' },
  { id: 'ALL_IN', label: 'ALL IN!', bg: '#DC2626', accent: '#FECACA', sub: 'PURSE WAR' },
  { id: 'OVERPRICED', label: 'TOO HIGH!', bg: '#2563EB', accent: '#BFDBFE', sub: 'CROWD GASP' },
  { id: 'CAPTAIN', label: 'CAPTAIN!', bg: '#B45309', accent: '#F6E27A', sub: 'LEADER' },
];

const REACTION_GIFS = [
  { id: 'SIXER', title: 'MAXIMUM SIXER!', emoji: '🏏💥', caption: 'OUT OF THE STADIUM!' },
  { id: 'HAMMER_DROP', title: 'GAVEL DROPPED!', emoji: '🔨🏆', caption: 'GOING ONCE... SOLD!' },
  { id: 'PURSE_DRAIN', title: 'WALLET ON FIRE', emoji: '💸🔥', caption: 'RECORD BREAKING BID!' },
  { id: 'RTM_TWIST', title: 'PLOT TWIST RTM', emoji: '🃏⚡', caption: 'FORMER TEAM STRIKES BACK!' },
];

export const RoomChatBox: React.FC<RoomChatBoxProps> = ({
  roomId,
  currentParticipantId,
  messages,
  onLocalAppend,
  embedded = false,
}) => {
  const [open, setOpen] = useState(embedded);
  const [unread, setUnread] = useState(0);
  const [text, setText] = useState('');
  const [activeTray, setActiveTray] = useState<'NONE' | 'EMOJI' | 'STICKER' | 'GIF'>('NONE');
  const [customGifUrl, setCustomGifUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const prevLenRef = useRef(messages.length);

  useEffect(() => {
    if (messages.length > prevLenRef.current) {
      if (!open) setUnread((u) => u + (messages.length - prevLenRef.current));
      prevLenRef.current = messages.length;
    }
  }, [messages.length, open]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  const sendMessage = async (payload: {
    messageType: RoomChatMessage['message_type'];
    content?: string;
    mediaData?: string | null;
  }) => {
    setSending(true);
    setError(null);
    try {
      const res = await apiRequest<{ ok: boolean; message: RoomChatMessage }>(
        `/rooms/${roomId}/chat`,
        {
          method: 'POST',
          body: JSON.stringify({
            participantId: currentParticipantId,
            ...payload,
          }),
        }
      );
      if (onLocalAppend && res.message) {
        onLocalAppend(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setText('');
    await sendMessage({ messageType: 'TEXT', content: trimmed });
  };

  const toggleRecording = async () => {
    setError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : null;
          if (dataUrl) {
            await sendMessage({
              messageType: 'VOICE',
              content: 'Voice Reaction',
              mediaData: dataUrl,
            });
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone permission denied or unavailable.');
    }
  };

  const renderStickerGraphic = (stickerId: string) => {
    const s = CRICKET_STICKERS.find((x) => x.id === stickerId) || CRICKET_STICKERS[0];
    return (
      <div
        className="inline-flex flex-col items-center justify-center px-4 py-2 rounded-2xl border-2 shadow-md"
        style={{ backgroundColor: s.bg, borderColor: s.accent }}
      >
        <span className="font-display text-sm font-black tracking-wider text-white">{s.label}</span>
        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: s.accent }}>
          {s.sub}
        </span>
      </div>
    );
  };

  const renderGifCard = (msg: RoomChatMessage) => {
    if (msg.media_data && (msg.media_data.startsWith('http://') || msg.media_data.startsWith('https://'))) {
      return (
        <img
          src={msg.media_data}
          alt={msg.content || 'GIF'}
          className="max-h-32 rounded-xl border border-white/15 object-cover"
        />
      );
    }
    const preset = REACTION_GIFS.find((g) => g.id === msg.media_data) || REACTION_GIFS[0];
    return (
      <div className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37]/25 via-purple-500/20 to-sky-500/20 border border-[#D4AF37]/40 space-y-0.5">
        <div className="text-lg animate-bounce inline-block">{preset.emoji}</div>
        <div className="font-display text-xs font-extrabold text-[#F6E27A]">{preset.title}</div>
        <div className="text-[10px] text-slate-300">{preset.caption}</div>
      </div>
    );
  };

  const panelBody = (
    <div
      className={
        embedded
          ? 'w-full h-[360px] navy-card rounded-2xl border border-[#D4AF37]/30 flex flex-col overflow-hidden'
          : 'w-[340px] sm:w-[380px] h-[480px] mb-3 navy-card-strong rounded-3xl border border-[#D4AF37]/40 shadow-2xl flex flex-col overflow-hidden'
      }
    >
          {/* Chat Header */}
          <div className="px-4 py-3 bg-[#060D1E] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span className="font-display text-sm font-bold text-white">War Room Live Chat</span>
            </div>
            {!embedded && (
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#081229]/90">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4">
                <MessageSquare className="w-7 h-7 text-slate-600 mb-2" />
                React live! Send text, voice notes, emojis, stickers, or GIFs during bidding.
              </div>
            )}

            {messages.map((m) => {
              const isMine = m.participant_id === currentParticipantId;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-0.5 px-1">
                    <span className="font-bold text-slate-300">{m.display_name}</span>
                    {m.franchise_code && (
                      <span className="px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#F6E27A] font-bold">
                        {m.franchise_code}
                      </span>
                    )}
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${
                      isMine
                        ? 'bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-white'
                        : 'bg-[#060D1E] border border-white/10 text-slate-200'
                    }`}
                  >
                    {m.message_type === 'TEXT' && <p className="break-words">{m.content}</p>}
                    {m.message_type === 'EMOJI' && <span className="text-2xl leading-none">{m.content}</span>}
                    {m.message_type === 'STICKER' && renderStickerGraphic(m.media_data || m.content)}
                    {m.message_type === 'GIF' && renderGifCard(m)}
                    {m.message_type === 'VOICE' && m.media_data && (
                      <div className="space-y-1">
                        <div className="text-[10px] text-[#F6E27A] font-semibold">Voice Note</div>
                        <audio controls src={m.media_data} className="h-8 w-52 max-w-full" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={listEndRef} />
          </div>

          {/* Interactive Emoji / Sticker / GIF Picker Trays */}
          {activeTray === 'EMOJI' && (
            <div className="p-2.5 bg-[#060D1E] border-t border-white/10 flex flex-wrap gap-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    sendMessage({ messageType: 'EMOJI', content: em });
                    setActiveTray('NONE');
                  }}
                  className="text-xl p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          {activeTray === 'STICKER' && (
            <div className="p-2.5 bg-[#060D1E] border-t border-white/10 grid grid-cols-3 gap-1.5">
              {CRICKET_STICKERS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    sendMessage({ messageType: 'STICKER', content: s.label, mediaData: s.id });
                    setActiveTray('NONE');
                  }}
                  className="p-1.5 rounded-xl border border-white/10 hover:border-[#D4AF37] text-[10px] font-extrabold text-white cursor-pointer"
                  style={{ backgroundColor: s.bg }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {activeTray === 'GIF' && (
            <div className="p-2.5 bg-[#060D1E] border-t border-white/10 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {REACTION_GIFS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      sendMessage({ messageType: 'GIF', content: g.title, mediaData: g.id });
                      setActiveTray('NONE');
                    }}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left cursor-pointer"
                  >
                    <div className="text-sm">{g.emoji}</div>
                    <div className="text-[10px] font-bold text-[#F6E27A] truncate">{g.title}</div>
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={customGifUrl}
                  onChange={(e) => setCustomGifUrl(e.target.value)}
                  placeholder="Or paste GIF https:// URL..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#081229] border border-white/15 text-[11px] text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!customGifUrl.trim()) return;
                    sendMessage({
                      messageType: 'GIF',
                      content: 'Reaction GIF',
                      mediaData: customGifUrl.trim(),
                    });
                    setCustomGifUrl('');
                    setActiveTray('NONE');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#060D1E] text-[11px] font-bold cursor-pointer"
                >
                  Post
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="px-3 py-1.5 bg-red-500/20 text-[11px] text-red-200">{error}</div>
          )}

          {/* Composer Bar */}
          <form onSubmit={handleSendText} className="p-2.5 bg-[#060D1E] border-t border-white/10 space-y-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTray((t) => (t === 'EMOJI' ? 'NONE' : 'EMOJI'))}
                title="Emojis"
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  activeTray === 'EMOJI'
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F6E27A]'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTray((t) => (t === 'STICKER' ? 'NONE' : 'STICKER'))}
                title="Cricket Stickers"
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  activeTray === 'STICKER'
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F6E27A]'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <Sticker className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTray((t) => (t === 'GIF' ? 'NONE' : 'GIF'))}
                title="Reaction GIFs"
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  activeTray === 'GIF'
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F6E27A]'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <Film className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleRecording}
                title={recording ? 'Stop & Send Voice' : 'Record Voice Note'}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  recording
                    ? 'bg-red-500 border-red-400 text-white animate-pulse'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {recording ? <Square className="w-3 h-3" /> : <Mic className="w-3.5 h-3.5" />}
                {recording ? 'Stop' : 'Voice'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="React to the bid..."
                className="flex-1 px-3 py-2 rounded-xl bg-[#081229] border border-white/15 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="p-2.5 rounded-xl gold-gradient text-[#060D1E] cursor-pointer disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
  );

  if (embedded) return panelBody;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end">
      {open && panelBody}

      {/* Floating Launcher Pill */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="px-4 py-3 rounded-2xl gold-gradient text-[#060D1E] font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-xl shadow-[#D4AF37]/30 cursor-pointer"
      >
        <MessageSquare className="w-4 h-4" />
        Room Chat
        {unread > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
};
