import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { apiCheckInCandidate } from '../utils/api';
import { useSettings } from '../context/SettingsContext';
import { Html5QrcodeScanner } from 'html5-qrcode';
import {
  QrCode,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
  Phone,
  Building,
  Ticket,
  Loader2,
  Briefcase,
  History,
  Volume2,
  VolumeX,
  Play,
  Sliders,
  RotateCcw,
} from 'lucide-react';

// ─── Mobile-safe Web Audio API helpers ───────────────────────────────────────
let sharedAudioCtx = null;

const getAudioCtx = () => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AC();
  }
  return sharedAudioCtx;
};

const unlockAudio = () => {
  const ctx = getAudioCtx();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
};

const playBeep = (type = 'success') => {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const now = ctx.currentTime;

    if (type === 'success') {
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now);
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.15);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.16);
      gain2.gain.setValueAtTime(0.18, now + 0.16);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.16);
      osc2.stop(now + 0.36);
    } else if (type === 'warning') {
      [0, 0.22].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now + offset);
        gain.gain.setValueAtTime(0.15, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.18);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.4);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    }
  } catch (e) {
    // silence audio errors
  }
};

// ─── TTS Voice Selection & Template Engine (Web Speech API) ───────────────────
const LS_KEYS = {
  voiceURI: 'ssf_tts_voice_uri',
  pitch: 'ssf_tts_pitch',
  rate: 'ssf_tts_rate',
  template: 'ssf_tts_template',
  muted: 'ssf_tts_muted',
};

const DEFAULT_TEMPLATE = 'Welcome {name} from {sector} sector to {event}';

const MALE_KEYWORDS = [
  'male', 'daniel', 'rishi', 'alex', 'david', 'mark', 'george',
  'ravi', 'prabhat', 'james', 'thomas', 'arthur', 'guy', 'ryan',
  'liam', 'madhur', 'christopher', 'eric', 'roger', 'andrew',
];

const FEMALE_KEYWORDS = [
  'female', 'samantha', 'victoria', 'karen', 'moira', 'tessa', 'fiona',
  'zira', 'hazel', 'susan', 'linda', 'veena', 'lekha', 'heera', 'kalpana',
  'neerja', 'swara', 'sohna', 'aria', 'jenny', 'michelle', 'emma', 'olivia',
];

const PERSONA_PRESETS = [
  { id: 'natural', label: 'Natural', pitch: 1.0, rate: 1.0 },
  { id: 'deep-male', label: 'Deep Male', pitch: 0.82, rate: 0.95 },
  { id: 'warm-female', label: 'Warm Female', pitch: 1.15, rate: 0.98 },
  { id: 'crisp-gate', label: 'Fast Gate', pitch: 1.0, rate: 1.15 },
];

const TEMPLATE_CHIPS = [
  { label: '+ Name', token: '{name}' },
  { label: '+ Sector', token: '{sector}' },
  { label: '+ Division', token: '{division}' },
  { label: '+ Event', token: '{event}' },
  { label: '+ Address', token: '{address}' },
];

const classifyVoice = (voice) => {
  const n = (voice?.name || '').toLowerCase();
  if (MALE_KEYWORDS.some((kw) => n.includes(kw))) return 'male';
  if (FEMALE_KEYWORDS.some((kw) => n.includes(kw))) return 'female';
  return 'other';
};

const formatLangLabel = (lang = '') => {
  const l = lang.toLowerCase();
  if (l.startsWith('en-in')) return 'English (India)';
  if (l.startsWith('ml')) return 'Malayalam';
  if (l.startsWith('en-gb')) return 'English (UK)';
  if (l.startsWith('en-us')) return 'English (US)';
  if (l.startsWith('hi')) return 'Hindi';
  return lang || 'Default';
};

const selectAutoMaleVoice = (voices, hasMalayalam) => {
  if (!voices || voices.length === 0) return { voice: null, matchedMale: false };
  if (hasMalayalam) {
    const mlMale = voices.find(
      (v) => v.lang.toLowerCase().startsWith('ml') && classifyVoice(v) === 'male'
    );
    if (mlMale) return { voice: mlMale, matchedMale: true };
    const mlAny = voices.find((v) => v.lang.toLowerCase().startsWith('ml'));
    if (mlAny) return { voice: mlAny, matchedMale: false };
  }
  const enMale = voices.find(
    (v) => v.lang.toLowerCase().startsWith('en') && classifyVoice(v) === 'male'
  );
  if (enMale) return { voice: enMale, matchedMale: true };
  const anyMale = voices.find((v) => classifyVoice(v) === 'male');
  if (anyMale) return { voice: anyMale, matchedMale: true };
  const enFallback = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return { voice: enFallback || voices[0], matchedMale: false };
};

const buildAnnouncementText = (template, candidate, settings) => {
  const tpl = (template && template.trim()) || DEFAULT_TEMPLATE;
  const vars = {
    name: candidate?.name || '',
    sector: candidate?.unit || '',
    division: settings?.sectorName || 'SSF OMESSERY DIVISION',
    event: settings?.eventName || '',
    address: settings?.venue || '',
    role: candidate?.role || '',
    ticketid: candidate?.ticketId || '',
  };

  return tpl
    .replace(/\{(name|sector|division|event|address|role|ticketId)\}/gi, (_, key) => {
      return vars[key.toLowerCase()] || '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
};

const speakText = (text, { voiceURI, pitch, rate, voices }) => {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!text) return;

    const synth = window.speechSynthesis;
    synth.cancel(); // Prevent overlapping speech

    const hasMalayalam = /[\u0D00-\u0D7F]/.test(text);
    const utterance = new SpeechSynthesisUtterance(text);

    const allVoices = voices && voices.length > 0 ? voices : synth.getVoices?.() || [];
    let chosenVoice = null;

    if (voiceURI) {
      chosenVoice = allVoices.find((v) => v.voiceURI === voiceURI) || null;
    }

    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang || (hasMalayalam ? 'ml-IN' : 'en-IN');
      utterance.pitch = Number(pitch) || 1.0;
    } else {
      const { voice, matchedMale } = selectAutoMaleVoice(allVoices, hasMalayalam);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang || (hasMalayalam ? 'ml-IN' : 'en-IN');
      } else {
        utterance.lang = hasMalayalam ? 'ml-IN' : 'en-IN';
      }
      utterance.pitch = Number(pitch) || (matchedMale ? 0.92 : 0.8);
    }

    utterance.rate = Number(rate) || 0.98;
    utterance.volume = 1;
    synth.speak(utterance);
  } catch (e) {
    // safe fallback if speechSynthesis is unsupported
  }
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function QrCheckInTab() {
  const { settings } = useSettings();

  const [ticketInput, setTicketInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [scannerActive, setScannerActive] = useState(false);
  const [scanHistory, setScanHistory] = useState([]);

  // Voice Settings state (persisted in localStorage)
  const [voices, setVoices] = useState([]);
  const [voiceURI, setVoiceURI] = useState(() => localStorage.getItem(LS_KEYS.voiceURI) || '');
  const [pitch, setPitch] = useState(() => parseFloat(localStorage.getItem(LS_KEYS.pitch)) || 0.95);
  const [rate, setRate] = useState(() => parseFloat(localStorage.getItem(LS_KEYS.rate)) || 0.98);
  const [template, setTemplate] = useState(
    () => localStorage.getItem(LS_KEYS.template) || DEFAULT_TEMPLATE
  );
  const [voiceMuted, setVoiceMuted] = useState(
    () => localStorage.getItem(LS_KEYS.muted) === 'true'
  );
  const [showVoicePanel, setShowVoicePanel] = useState(true);

  const scannerRef = useRef(null);
  const scanLockRef = useRef(false);
  const templateInputRef = useRef(null);

  // Refs for latest TTS settings inside scanner callback
  const ttsConfigRef = useRef({ voiceURI, pitch, rate, template, voiceMuted, voices, settings });
  useEffect(() => {
    ttsConfigRef.current = { voiceURI, pitch, rate, template, voiceMuted, voices, settings };
  }, [voiceURI, pitch, rate, template, voiceMuted, voices, settings]);

  // Persist TTS settings in localStorage
  useEffect(() => {
    localStorage.setItem(LS_KEYS.voiceURI, voiceURI);
  }, [voiceURI]);
  useEffect(() => {
    localStorage.setItem(LS_KEYS.pitch, String(pitch));
  }, [pitch]);
  useEffect(() => {
    localStorage.setItem(LS_KEYS.rate, String(rate));
  }, [rate]);
  useEffect(() => {
    localStorage.setItem(LS_KEYS.template, template);
  }, [template]);
  useEffect(() => {
    localStorage.setItem(LS_KEYS.muted, String(voiceMuted));
    if (voiceMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [voiceMuted]);

  // Load Web Speech API voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    const loadVoices = () => {
      const list = synth.getVoices ? synth.getVoices() : [];
      if (list.length > 0) setVoices(list);
    };

    loadVoices();
    if (synth.addEventListener) {
      synth.addEventListener('voiceschanged', loadVoices);
    } else {
      synth.onvoiceschanged = loadVoices;
    }

    return () => {
      if (synth.removeEventListener) {
        synth.removeEventListener('voiceschanged', loadVoices);
      } else {
        synth.onvoiceschanged = null;
      }
      synth.cancel();
    };
  }, []);

  const groupedVoices = useMemo(() => {
    const groups = { male: [], female: [], other: [] };
    voices.forEach((v) => {
      groups[classifyVoice(v)].push(v);
    });
    return groups;
  }, [voices]);

  const handleInsertChip = (token) => {
    const input = templateInputRef.current;
    if (!input) {
      setTemplate((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token}`);
      return;
    }
    const start = input.selectionStart ?? template.length;
    const end = input.selectionEnd ?? template.length;
    const before = template.slice(0, start);
    const after = template.slice(end);
    const needsLeadingSpace = before.length > 0 && !before.endsWith(' ');
    const needsTrailingSpace = after.length > 0 && !after.startsWith(' ');
    const inserted = `${needsLeadingSpace ? ' ' : ''}${token}${needsTrailingSpace ? ' ' : ''}`;
    const next = before + inserted + after;
    setTemplate(next);

    requestAnimationFrame(() => {
      input.focus();
      const cursor = before.length + inserted.length;
      input.setSelectionRange(cursor, cursor);
    });
  };

  const handleTestVoice = () => {
    const sampleCandidate = {
      name: 'Mohammed Fayis',
      unit: 'Omessery',
      role: 'President',
      ticketId: 'SSF-PUT-100201',
    };
    const text = buildAnnouncementText(template, sampleCandidate, settings);
    speakText(text, { voiceURI, pitch, rate, voices });
  };

  // Initialize camera scanner
  useEffect(() => {
    if (scannerActive) {
      const scanner = new Html5QrcodeScanner(
        'qr-reader-box',
        {
          fps: 10,
          qrbox: { width: 240, height: 240 },
          rememberLastUsedCamera: true,
          aspectRatio: 1.0,
        },
        false
      );

      scanner.render(
        (decodedText) => {
          if (scanLockRef.current) return;
          scanLockRef.current = true;
          handleVerify(decodedText).finally(() => {
            setTimeout(() => {
              scanLockRef.current = false;
            }, 2000);
          });
        },
        () => {}
      );

      scannerRef.current = scanner;
    } else if (scannerRef.current) {
      scannerRef.current.clear().catch(() => {});
      scannerRef.current = null;
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
    };
  }, [scannerActive]);

  const handleVerify = useCallback(
    async (rawCode) => {
      const code = rawCode || ticketInput;
      if (!code || !code.trim() || verifying) return;

      setVerifying(true);

      try {
        const res = await apiCheckInCandidate(code.trim());

        if (res.alreadyAttended) {
          playBeep('warning');
          setLastResult({
            type: 'warning',
            message: res.message,
            candidate: res.candidate,
            time: new Date(),
          });
        } else if (res.success && res.candidate) {
          playBeep('success');
          const cfg = ttsConfigRef.current;
          if (!cfg.voiceMuted) {
            const spoken = buildAnnouncementText(cfg.template, res.candidate, cfg.settings);
            speakText(spoken, {
              voiceURI: cfg.voiceURI,
              pitch: cfg.pitch,
              rate: cfg.rate,
              voices: cfg.voices,
            });
          }
          setLastResult({
            type: 'success',
            message: res.message,
            candidate: res.candidate,
            time: new Date(),
          });
          setScanHistory((prev) => [
            { candidate: res.candidate, time: new Date(), type: 'success' },
            ...prev.slice(0, 9),
          ]);
          setTicketInput('');
        } else {
          playBeep('error');
          setLastResult({
            type: 'error',
            message: res.message || 'Check-in failed.',
            time: new Date(),
          });
        }
      } catch (err) {
        playBeep('error');
        setLastResult({
          type: 'error',
          message: err.message || 'Ticket ID not recognized or server error.',
          time: new Date(),
        });
      } finally {
        setVerifying(false);
      }
    },
    [ticketInput, verifying]
  );

  const resultColors = {
    success: {
      card: 'bg-gradient-to-br from-emerald-50 to-white border-emerald-300 shadow-emerald-900/10',
      icon: 'bg-emerald-700',
      badge: 'bg-emerald-100 text-emerald-800',
      title: 'text-emerald-950',
      label: 'CHECK-IN CONFIRMED',
    },
    warning: {
      card: 'bg-gradient-to-br from-amber-50 to-white border-amber-300 shadow-amber-900/10',
      icon: 'bg-amber-600',
      badge: 'bg-amber-100 text-amber-900',
      title: 'text-amber-950',
      label: 'ALREADY ATTENDED',
    },
    error: {
      card: 'bg-gradient-to-br from-red-50 to-white border-red-300 shadow-red-900/10',
      icon: 'bg-red-600',
      badge: 'bg-red-100 text-red-900',
      title: 'text-red-950',
      label: 'INVALID TICKET',
    },
  };
  const rc = lastResult ? resultColors[lastResult.type] : null;
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <div className="space-y-6">
      {/* Tab Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <QrCode className="w-5 h-5 mr-2 text-emerald-700" />
            Live QR Scanner &amp; Gate Check-In
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Scan attendee QR codes with device camera or enter Ticket ID manually.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVoicePanel((prev) => !prev)}
            className="inline-flex items-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 transition-all touch-manipulation"
          >
            <Sliders className="w-3.5 h-3.5 text-emerald-700" />
            <span>{showVoicePanel ? 'Hide Voice Settings' : 'Voice Settings'}</span>
          </button>

          <button
            type="button"
            onClick={() => setVoiceMuted((prev) => !prev)}
            className={`inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all touch-manipulation ${
              voiceMuted
                ? 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {voiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{voiceMuted ? 'Voice Muted' : 'Voice On'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              unlockAudio();
              setScannerActive((prev) => !prev);
            }}
            className={`inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition-all touch-manipulation ${
              scannerActive
                ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                : 'bg-emerald-800 text-white hover:bg-emerald-900'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>{scannerActive ? 'Turn Off Camera' : 'Start Camera Scanner'}</span>
          </button>
        </div>
      </div>

      {/* Voice Settings & Custom Announcement Template Panel */}
      {showVoicePanel && (
        <div className="bg-emerald-50/40 p-4 sm:p-5 rounded-3xl border border-emerald-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <Volume2 className="w-4 h-4 text-emerald-700" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
                Voice Settings &amp; Announcement Template
              </h3>
            </div>

            {!speechSupported && (
              <span className="text-[11px] text-amber-700 font-medium">
                Speech synthesis is not supported in this browser.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Voice Selector & Test Button */}
            <div className="lg:col-span-6 space-y-3">
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                Voice &amp; Accent Selection
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={voiceURI}
                  onChange={(e) => setVoiceURI(e.target.value)}
                  disabled={!speechSupported}
                  className="flex-1 min-w-0 px-3 py-2.5 text-xs bg-white border border-gray-300 rounded-xl font-medium text-gray-800 focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
                >
                  <option value="">Auto (Recommended Male Voice)</option>
                  {groupedVoices.male.length > 0 && (
                    <optgroup label="Male Voices">
                      {groupedVoices.male.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} — {formatLangLabel(v.lang)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {groupedVoices.female.length > 0 && (
                    <optgroup label="Female Voices">
                      {groupedVoices.female.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} — {formatLangLabel(v.lang)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {groupedVoices.other.length > 0 && (
                    <optgroup label="Other / System Voices">
                      {groupedVoices.other.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} — {formatLangLabel(v.lang)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                <button
                  type="button"
                  onClick={handleTestVoice}
                  disabled={!speechSupported}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-40 flex-shrink-0 touch-manipulation"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Test Voice</span>
                </button>
              </div>

              {/* Persona Presets + Pitch/Rate Sliders */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase text-gray-500 mr-1">
                  Personas:
                </span>
                {PERSONA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPitch(p.pitch);
                      setRate(p.rate);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      Math.abs(pitch - p.pitch) < 0.03 && Math.abs(rate - p.rate) < 0.03
                        ? 'bg-emerald-800 text-white border-emerald-800'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-emerald-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <label className="block font-semibold text-gray-600 mb-0.5">
                    Pitch ({pitch.toFixed(2)})
                  </label>
                  <input
                    type="range"
                    min={0.6}
                    max={1.4}
                    step={0.05}
                    value={pitch}
                    onChange={(e) => setPitch(parseFloat(e.target.value))}
                    className="w-full accent-emerald-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-0.5">
                    Speed ({rate.toFixed(2)}x)
                  </label>
                  <input
                    type="range"
                    min={0.7}
                    max={1.3}
                    step={0.05}
                    value={rate}
                    onChange={(e) => setRate(parseFloat(e.target.value))}
                    className="w-full accent-emerald-700"
                  />
                </div>
              </div>
            </div>

            {/* Custom Voice Announcement Template */}
            <div className="lg:col-span-6 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                  Custom Voice Announcement Template
                </label>
                <button
                  type="button"
                  onClick={() => setTemplate(DEFAULT_TEMPLATE)}
                  className="inline-flex items-center space-x-1 text-[11px] font-semibold text-gray-500 hover:text-emerald-800"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <input
                ref={templateInputRef}
                type="text"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                placeholder={DEFAULT_TEMPLATE}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-300 rounded-xl text-gray-900 focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
              />

              <div className="flex flex-wrap items-center gap-1.5">
                {TEMPLATE_CHIPS.map((chip) => (
                  <button
                    key={chip.token}
                    type="button"
                    onClick={() => handleInsertChip(chip.token)}
                    className="px-2.5 py-1 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-semibold transition-colors touch-manipulation"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <p className="text-[11px] text-gray-500 italic truncate">
                Preview:{' '}
                <span className="text-gray-700 font-medium">
                  &ldquo;
                  {buildAnnouncementText(
                    template,
                    { name: 'Mohammed Fayis', unit: 'Omessery' },
                    settings
                  )}
                  &rdquo;
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Camera + Manual Input */}
        <div className="lg:col-span-6 space-y-4">
          {scannerActive && (
            <div className="bg-white p-3 sm:p-4 rounded-3xl border border-emerald-100 shadow-sm overflow-hidden">
              <div
                id="qr-reader-box"
                className="w-full max-w-xs mx-auto rounded-2xl overflow-hidden"
              />
              <p className="text-center text-[11px] text-gray-400 mt-2">
                Point camera at attendee QR code for automatic verification
              </p>
            </div>
          )}

          {/* Manual Input */}
          <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-3">
              Manual Ticket Verification
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                unlockAudio();
                handleVerify();
              }}
              className="space-y-3"
            >
              <input
                type="text"
                value={ticketInput}
                onChange={(e) => setTicketInput(e.target.value)}
                placeholder="Enter Ticket ID (e.g. SSF-PUT-100201)"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-2xl text-sm font-mono uppercase tracking-wider focus:bg-white focus:ring-4 focus:ring-emerald-100 focus:border-emerald-600 outline-none"
              />

              <button
                type="submit"
                disabled={verifying || !ticketInput.trim()}
                onClick={unlockAudio}
                className="w-full py-3 px-4 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center space-x-2 disabled:opacity-50 touch-manipulation"
              >
                {verifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying Pass...</span>
                  </>
                ) : (
                  <>
                    <Ticket className="w-4 h-4" />
                    <span>Check-In Ticket</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Verification Result + History */}
        <div className="lg:col-span-6 space-y-4">
          {lastResult && rc ? (
            <div
              className={`p-5 sm:p-6 rounded-3xl border shadow-lg transition-all ${rc.card}`}
            >
              <div className="flex items-start space-x-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0 shadow-md ${rc.icon}`}
                >
                  {lastResult.type === 'success' ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    <AlertTriangle className="w-6 h-6" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-widest ${rc.badge}`}
                  >
                    {rc.label}
                  </span>
                  <h3 className={`text-sm font-bold mt-1 leading-snug ${rc.title}`}>
                    {lastResult.message}
                  </h3>
                </div>
              </div>

              {lastResult.candidate && (
                <div className="mt-4 pt-4 border-t border-gray-200/80 space-y-2 text-xs">
                  <div className="flex justify-between items-center py-1">
                    <span className="text-gray-500 flex items-center shrink-0 mr-2">
                      <User className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                      Candidate:
                    </span>
                    <span className="font-bold text-gray-900 text-sm text-right">
                      {lastResult.candidate.name}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-gray-500 flex items-center shrink-0 mr-2">
                      <Building className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                      SECTOR:
                    </span>
                    <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 text-right">
                      {lastResult.candidate.unit}
                    </span>
                  </div>

                  {lastResult.candidate.role && (
                    <div className="flex justify-between items-center py-1">
                      <span className="text-gray-500 flex items-center shrink-0 mr-2">
                        <Briefcase className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                        Role:
                      </span>
                      <span className="font-semibold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 text-right">
                        {lastResult.candidate.role}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center py-1">
                    <span className="text-gray-500 flex items-center shrink-0 mr-2">
                      <Ticket className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                      Ticket ID:
                    </span>
                    <span className="font-mono font-bold text-gray-900 text-right">
                      {lastResult.candidate.ticketId}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-gray-500 flex items-center shrink-0 mr-2">
                      <Phone className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                      Mobile:
                    </span>
                    <span className="font-semibold text-gray-800 text-right">
                      {lastResult.candidate.phone}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-gray-500 flex items-center shrink-0 mr-2">
                      <Clock className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                      Verified At:
                    </span>
                    <span className="font-semibold text-gray-700 text-right">
                      {lastResult.candidate.checkInTime
                        ? new Date(lastResult.candidate.checkInTime).toLocaleString()
                        : 'Just now'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 bg-gray-50/60 rounded-3xl border border-dashed border-gray-300 text-center text-xs text-gray-400">
              <QrCode className="w-10 h-10 mx-auto mb-2 text-gray-300" />
              <span>Ready for entry scanning. Scanned attendee details will appear here.</span>
            </div>
          )}

          {scanHistory.length > 0 && (
            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-gray-700 mb-3">
                <History className="w-3.5 h-3.5 text-emerald-700" />
                <span>Recent Check-Ins ({scanHistory.length})</span>
              </div>
              <div className="divide-y divide-gray-100 text-xs">
                {scanHistory.map((item, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-gray-800 block truncate">
                        {item.candidate.name}
                      </span>
                      <span className="text-gray-400 text-[10px]">
                        {item.candidate.unit}
                        {item.candidate.role ? ` · ${item.candidate.role}` : ''}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-emerald-700 font-semibold shrink-0">
                      {item.candidate.ticketId}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
