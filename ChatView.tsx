import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  Ear,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AppSettings,
  BrainMode,
  BrowserCapabilities,
  ChatMessage,
  ServerHealth,
  SuggestedAction,
} from '../types';
import { detectBengali } from '../lib/capabilities';
import { MessageContent } from './MessageContent';
import { AssistantOrb, type OrbState } from './AssistantOrb';

interface ChatViewProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingText: string;
  errorMessage: string | null;
  settings: AppSettings;
  capabilities: BrowserCapabilities;
  health: ServerHealth;
  isOnline: boolean;
  effectiveOffline: boolean;
  isListening: boolean;
  interimTranscript: string;
  voiceError: string | null;
  wakeStatus: 'off' | 'listening' | 'paused' | 'error' | 'unsupported';
  wakeError: string | null;
  speakingMessageId: string | null;
  ttsWarning: string | null;
  onSendMessage: (text: string, viaVoice?: boolean) => void;
  onStopStreaming: () => void;
  onNewChat: () => void;
  onToggleVoiceInput: () => void;
  onToggleWakePhrase: () => void;
  onChangeSpeechLocale: (locale: AppSettings['speechLocale']) => void;
  onChangeResponseLanguage: (lang: AppSettings['responseLanguage']) => void;
  onChangeBrainMode: (mode: BrainMode) => void;
  onSpeakMessage: (message: ChatMessage) => void;
  onStopSpeaking: () => void;
  onReviewAction: (action: SuggestedAction, messageId: string) => void;
  onRetryLast: () => void;
}

const STARTER_PROMPTS = [
  {
    lang: 'বাংলা · Gemini',
    text: 'আজকের কাজের জন্য একটি সংক্ষিপ্ত ও কার্যকর পরিকল্পনা তৈরি করে দাও।',
  },
  {
    lang: 'Translate',
    text: 'Translate "Good morning, how can I help you today?" into natural Bengali.',
  },
  {
    lang: 'Offline Ready',
    text: 'What time is it?',
  },
  {
    lang: 'Action',
    text: 'Set a 5 minute focus timer and explain how you notify me.',
  },
];

export function ChatView({
  messages,
  isStreaming,
  streamingText,
  errorMessage,
  settings,
  capabilities,
  health,
  isOnline,
  effectiveOffline,
  isListening,
  interimTranscript,
  voiceError,
  wakeStatus,
  wakeError,
  speakingMessageId,
  ttsWarning,
  onSendMessage,
  onStopStreaming,
  onNewChat,
  onToggleVoiceInput,
  onToggleWakePhrase,
  onChangeSpeechLocale,
  onChangeResponseLanguage,
  onChangeBrainMode,
  onSpeakMessage,
  onStopSpeaking,
  onReviewAction,
  onRetryLast,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamingText, isStreaming, interimTranscript]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed, false);
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore copy errors
    }
  };

  const orbState: OrbState = isListening
    ? 'listening'
    : speakingMessageId
    ? 'speaking'
    : isStreaming
    ? 'thinking'
    : wakeStatus === 'listening'
    ? 'waiting'
    : effectiveOffline
    ? 'offline'
    : 'idle';

  const voiceStateLabel = !capabilities.speechRecognition
    ? 'Voice Unsupported'
    : isListening
    ? 'Listening… Tap to Stop'
    : speakingMessageId
    ? 'Speaking…'
    : wakeStatus === 'listening'
    ? 'Waiting for wake phrase'
    : 'Tap to Speak';

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Compact Workspace Sub-bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-violet-300/20 bg-white/70 px-4 py-2 backdrop-blur-sm dark:border-violet-300/12 dark:bg-[#080d1f]/60 lg:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {/* Hybrid AI Brain Switcher */}
          <div className="flex items-center rounded-lg bg-violet-100/80 p-0.5 ring-1 ring-violet-300/35 dark:bg-[#0d142c] dark:ring-violet-300/15">
            {(['auto', 'online', 'offline'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeBrainMode(mode)}
                className={`min-h-[30px] whitespace-nowrap rounded-md px-2 text-[11px] font-medium transition-colors ${
                  settings.brainMode === mode
                    ? mode === 'offline'
                      ? 'bg-amber-600 text-white'
                      : 'bg-violet-600 text-white'
                    : 'text-[#4E567A] hover:text-[#11162C] dark:text-indigo-muted dark:hover:text-white'
                }`}
              >
                {mode === 'auto' ? 'Hybrid' : mode === 'online' ? 'Online' : 'Offline'}
              </button>
            ))}
          </div>

          {/* Language Switcher */}
          <div className="flex items-center rounded-lg bg-violet-100/80 p-0.5 ring-1 ring-violet-300/35 dark:bg-[#0d142c] dark:ring-violet-300/15">
            {(['auto', 'bn', 'en'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onChangeResponseLanguage(lang)}
                className={`min-h-[30px] whitespace-nowrap rounded-md px-2 text-[11px] font-medium transition-colors ${
                  settings.responseLanguage === lang
                    ? 'bg-violet-600 text-white'
                    : 'text-[#4E567A] hover:text-[#11162C] dark:text-indigo-muted dark:hover:text-white'
                }`}
              >
                {lang === 'auto' ? 'Auto' : lang === 'bn' ? 'বাংলা' : 'EN'}
              </button>
            ))}
          </div>

          {/* Wake Phrase */}
          <button
            type="button"
            onClick={onToggleWakePhrase}
            disabled={!capabilities.speechRecognition}
            title={
              capabilities.speechRecognition
                ? `Toggle wake phrase ("${settings.wakePhrase}") while this tab stays open`
                : 'Wake phrase requires Chrome/Chromium SpeechRecognition'
            }
            className={`flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-medium ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              wakeStatus === 'listening'
                ? 'bg-violet-600/20 text-violet-800 ring-violet-400/50 dark:text-violet-100'
                : 'bg-white text-[#4E567A] ring-violet-300/30 hover:text-[#11162C] dark:bg-[#0d142c] dark:text-indigo-muted dark:ring-violet-300/15 dark:hover:text-white'
            }`}
          >
            <Ear className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {wakeStatus === 'listening' ? `Waiting: "${settings.wakePhrase}"` : 'Wake phrase'}
            </span>
            <span className="sm:hidden">Wake</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onNewChat}
          className="flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-violet-300/30 bg-white px-3 text-xs font-medium text-violet-800 transition-colors hover:bg-violet-50 dark:border-violet-300/20 dark:bg-[#0d142c] dark:text-violet-100 dark:hover:bg-violet-500/10"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New chat</span>
        </button>
      </div>

      {/* Offline / Connectivity Notice */}
      {effectiveOffline && (
        <div className="mx-4 mt-2.5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100 lg:mx-6">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {settings.brainMode === 'offline'
              ? 'Offline Mode active (manual). Handling time, date, math, timers, navigation & quick lookups locally. Switch to Hybrid or Online for full Gemini AI.'
              : !isOnline
              ? 'No internet connection detected. Automatically using Offline Mode for local commands; full Gemini chat resumes when back online.'
              : 'Gemini server unavailable or API key missing. Automatically answering via local Offline Mode.'}
          </span>
        </div>
      )}

      {ttsWarning && (
        <div className="mx-4 mt-2 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-100 lg:mx-6">
          <VolumeX className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{ttsWarning}</span>
        </div>
      )}

      {wakeError && wakeStatus === 'error' && (
        <div className="mx-4 mt-2 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:bg-rose-500/10 dark:text-rose-100 lg:mx-6">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
          <span>Wake phrase error: {wakeError}</span>
        </div>
      )}

      {/* Message Stream */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          {messages.length === 0 && !isStreaming ? (
            <div className="flex flex-col items-center py-4 text-center sm:py-8">
              <AssistantOrb state={orbState} size="lg" label={voiceStateLabel} />

              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#11162C] dark:text-white sm:text-3xl">
                NIHAN AI Hybrid Assistant
              </h1>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#4E567A] dark:text-indigo-muted">
                Speak or type in <span className="font-bengali text-violet-700 dark:text-violet-200">বাংলা</span> or English. Uses Gemini Online AI when connected and seamlessly handles local commands offline.
              </p>

              {/* Prominent Large Microphone CTA */}
              <div className="mt-5 flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={!capabilities.speechRecognition}
                  onClick={onToggleVoiceInput}
                  aria-label={isListening ? 'Stop voice input' : 'Start speaking to NIHAN AI'}
                  className={`flex h-16 w-16 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    isListening
                      ? 'bg-rose-600 text-white shadow-rose-900/35 hover:bg-rose-500'
                      : 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-violet-900/35 hover:from-violet-400 hover:to-indigo-500'
                  }`}
                >
                  {isListening ? <Square className="h-6 w-6 fill-current" /> : <Mic className="h-7 w-7" />}
                </button>
                <span className="text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
                  {capabilities.speechRecognition
                    ? isListening
                      ? 'Listening — tap to stop'
                      : `Speak (${settings.speechLocale.startsWith('bn') ? 'বাংলা' : 'English'})`
                    : 'Voice recognition unsupported in this browser'}
                </span>
              </div>

              <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.text}
                    type="button"
                    onClick={() => onSendMessage(item.text, false)}
                    className="group flex min-h-[72px] flex-col items-start justify-between rounded-2xl border border-violet-300/20 bg-white p-3.5 text-left transition-colors hover:border-violet-400/50 hover:bg-violet-50/70 dark:border-violet-300/15 dark:bg-[#0e1530] dark:hover:bg-[#131d42]"
                  >
                    <span className="text-[11px] font-medium text-violet-700 dark:text-violet-300">
                      {item.lang}
                    </span>
                    <span
                      className={`mt-1 text-sm leading-snug text-[#1E2440] dark:text-[#e2e8ff] ${
                        detectBengali(item.text) ? 'font-bengali' : ''
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#4E567A] dark:text-indigo-muted">
                <span className="inline-flex items-center gap-1">
                  {effectiveOffline ? (
                    <WifiOff className="h-3.5 w-3.5 text-amber-500" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                  )}
                  {effectiveOffline ? 'Offline local engine' : `Online · ${health.model}`}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Mic: {capabilities.speechRecognition ? 'Ready' : 'Unsupported'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  TTS: {capabilities.speechSynthesis ? 'Ready' : 'Unsupported'}
                </span>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSpeakingThis = speakingMessageId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`flex max-w-[92%] flex-col sm:max-w-[82%] ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-[#4E567A] dark:text-indigo-muted">
                      <span>
                        {isUser
                          ? msg.viaVoice
                            ? 'You · Voice'
                            : 'You'
                          : msg.source === 'offline'
                          ? 'NIHAN AI · Offline'
                          : 'NIHAN AI · Gemini'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div
                      className={`rounded-2xl px-4 py-3 ${
                        isUser
                          ? 'bg-gradient-to-br from-violet-600 to-indigo-700 text-white'
                          : msg.error
                          ? 'border border-rose-400/45 bg-rose-50 text-rose-900 dark:bg-rose-950/35 dark:text-rose-100'
                          : 'border border-violet-300/20 bg-white text-[#1E2440] shadow-sm dark:border-violet-300/15 dark:bg-[#0f1735] dark:text-[#e7ecff] dark:shadow-none'
                      }`}
                    >
                      {isUser ? (
                        <p
                          className={`whitespace-pre-wrap break-words text-[15px] leading-relaxed ${
                            detectBengali(msg.content) ? 'font-bengali' : ''
                          }`}
                        >
                          {msg.content}
                        </p>
                      ) : (
                        <MessageContent content={msg.content} />
                      )}
                    </div>

                    {!isUser && msg.suggestedAction && (
                      <div className="mt-2.5 flex w-full flex-col gap-2 rounded-xl border border-violet-400/35 bg-violet-50 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:bg-[#121a3b]">
                        <div className="flex items-start gap-2.5">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-300" />
                          <div>
                            <div className="text-xs font-semibold text-[#11162C] dark:text-white">
                              {msg.suggestedAction.label}
                            </div>
                            <p className="mt-0.5 text-xs text-[#4E567A] dark:text-indigo-muted">
                              {msg.suggestedAction.description}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onReviewAction(msg.suggestedAction!, msg.id)}
                          className="min-h-[38px] shrink-0 whitespace-nowrap rounded-lg bg-violet-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-violet-500"
                        >
                          {msg.actionExecuted ? 'Run again' : 'Review & confirm'}
                        </button>
                      </div>
                    )}

                    {!isUser && (
                      <div className="mt-1.5 flex items-center gap-1 px-1">
                        {capabilities.speechSynthesis && !msg.error && (
                          <button
                            type="button"
                            onClick={() =>
                              isSpeakingThis ? onStopSpeaking() : onSpeakMessage(msg)
                            }
                            className="flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[11px] text-[#4E567A] transition-colors hover:bg-violet-500/10 hover:text-violet-800 dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-violet-200"
                          >
                            {isSpeakingThis ? (
                              <>
                                <Square className="h-3 w-3 fill-current text-violet-500 dark:text-violet-300" />
                                <span className="text-violet-700 dark:text-violet-200">Stop</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>Speak</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(msg)}
                          className="flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[11px] text-[#4E567A] transition-colors hover:bg-violet-500/10 hover:text-violet-800 dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-violet-200"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              <span className="text-emerald-700 dark:text-emerald-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        {msg.error && (
                          <button
                            type="button"
                            onClick={onRetryLast}
                            className="flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[11px] text-rose-700 hover:bg-rose-500/10 dark:text-rose-200"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isStreaming && (
            <div className="flex w-full justify-start">
              <div className="flex max-w-[92%] flex-col items-start sm:max-w-[82%]">
                <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-[#4E567A] dark:text-indigo-muted">
                  <span>NIHAN AI</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-violet-700 dark:text-violet-300">Generating</span>
                </div>
                <div className="rounded-2xl border border-violet-400/25 bg-white px-4 py-3 dark:bg-[#0f1735]">
                  {streamingText ? (
                    <MessageContent content={streamingText} />
                  ) : (
                    <div className="flex items-center gap-2 py-1 text-sm text-[#4E567A] dark:text-indigo-muted">
                      <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-violet-500" />
                      <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-violet-500 [animation-delay:120ms]" />
                      <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-violet-500 [animation-delay:240ms]" />
                      <span className="ml-1 text-xs">Thinking…</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {errorMessage && !isStreaming && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-400/35 bg-rose-50 p-3.5 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onRetryLast}
                className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-rose-300/40 px-2.5 text-xs hover:bg-rose-500/15"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div ref={bottomRef} className="h-1" />
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-violet-300/20 bg-white/95 px-3 pb-3 pt-2.5 backdrop-blur-md dark:border-violet-300/12 dark:bg-[#080d1f]/95 lg:px-6 lg:pb-4">
        <div className="mx-auto max-w-3xl">
          {(isListening || voiceError) && (
            <div
              className={`mb-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                voiceError
                  ? 'border-rose-400/35 bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-100'
                  : 'border-violet-400/40 bg-violet-100 text-violet-900 dark:bg-violet-600/15 dark:text-violet-100'
              }`}
            >
              <span className={detectBengali(interimTranscript) ? 'font-bengali' : ''}>
                {voiceError
                  ? voiceError
                  : interimTranscript
                  ? `"${interimTranscript}"`
                  : `Listening (${settings.speechLocale.startsWith('bn') ? 'বাংলা' : 'English'}) — speak now…`}
              </span>
              {isListening && (
                <button
                  type="button"
                  onClick={onToggleVoiceInput}
                  className="shrink-0 rounded-md bg-rose-600 px-2 py-1 text-[11px] font-medium text-white"
                >
                  Stop
                </button>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 rounded-2xl border border-violet-300/30 bg-[#f8f7ff] p-1.5 focus-within:border-violet-500 dark:border-violet-300/20 dark:bg-[#0e1530] dark:focus-within:border-violet-400/55"
          >
            {capabilities.speechRecognition && (
              <button
                type="button"
                onClick={() =>
                  onChangeSpeechLocale(
                    settings.speechLocale.startsWith('bn') ? 'en-US' : 'bn-BD'
                  )
                }
                title="Switch voice recognition language (Bengali / English)"
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-xs font-semibold text-violet-700 transition-colors hover:bg-violet-500/10 dark:text-violet-200 dark:hover:bg-white/5"
              >
                {settings.speechLocale.startsWith('bn') ? 'বাং' : 'EN'}
              </button>
            )}

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                effectiveOffline
                  ? 'Offline command (time, date, 5*8, timer, help)…'
                  : settings.responseLanguage === 'bn'
                  ? 'বাংলায় বা ইংরেজিতে লিখুন...'
                  : 'Message NIHAN AI in English or বাংলা...'
              }
              className="max-h-36 min-h-[44px] flex-1 resize-none bg-transparent py-2.5 pl-1 pr-2 text-[15px] text-[#11162C] placeholder:text-[#6B7394] focus:outline-none dark:text-white dark:placeholder:text-indigo-muted/75"
            />

            <button
              type="button"
              onClick={onToggleVoiceInput}
              disabled={!capabilities.speechRecognition}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              title={
                capabilities.speechRecognition
                  ? isListening
                    ? 'Stop listening'
                    : 'Start voice input'
                  : 'Speech recognition is not supported in this browser'
              }
              className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isListening
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-violet-100 text-violet-700 hover:bg-violet-200 dark:bg-[#172047] dark:text-violet-200 dark:hover:bg-violet-600/30 dark:hover:text-white'
              }`}
            >
              {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label="Stop response"
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white hover:bg-violet-500"
              >
                <Square className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
