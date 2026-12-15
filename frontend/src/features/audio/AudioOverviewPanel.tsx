import { useEffect, useRef, useState } from 'react';
import { apiUrl } from '../../lib/apiBase';
import { GuestLockCard } from '../../components/GuestLockNotice';
import {
  fetchAudioOverview,
  generateAudioOverview,
  type AudioDialogueTurn,
  type AudioOverviewRecord,
} from './audioApi';

type Props = {
  unitId: string;
  title: string;
  contextText: string;
  isGuest: boolean;
  isFaculty: boolean;
  onOpenLogin?: () => void;
};

const SPEED_OPTIONS = [0.85, 1, 1.25, 1.5, 2] as const;

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function AudioOverviewPanel({
  unitId,
  title,
  contextText,
  isGuest,
  isFaculty,
  onOpenLogin,
}: Props) {
  const [record, setRecord] = useState<AudioOverviewRecord | null>(null);
  const [loading, setLoading] = useState(!isGuest);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [audioTick, setAudioTick] = useState(0);

  // Fallback browser speech synthesis state when binary WAV isn't synthesized
  const [speechPlaying, setSpeechPlaying] = useState(false);
  const [activeTurnIdx, setActiveTurnIdx] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechCancelledRef = useRef(false);

  useEffect(() => {
    if (isGuest) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchAudioOverview(unitId, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setRecord(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load Audio Overview.');
          setLoading(false);
        }
      });
    return () => {
      controller.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [unitId, isGuest]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, record?.audioUrl, audioTick]);

  function stopSpeechPlayback() {
    speechCancelledRef.current = true;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechPlaying(false);
    setActiveTurnIdx(null);
  }

  function playScriptViaSpeech(script: AudioDialogueTurn[]) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || script.length === 0) {
      setError('Speech synthesis is not supported in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    speechCancelledRef.current = false;
    setSpeechPlaying(true);

    const speakTurn = (index: number) => {
      if (speechCancelledRef.current || index >= script.length) {
        setSpeechPlaying(false);
        setActiveTurnIdx(null);
        return;
      }
      const turn = script[index];
      setActiveTurnIdx(index);
      const utterance = new SpeechSynthesisUtterance(turn.text);
      utterance.rate = playbackRate;
      utterance.pitch = turn.speaker.includes('Meera') ? 1.08 : 0.94;
      utterance.onend = () => speakTurn(index + 1);
      utterance.onerror = () => {
        setSpeechPlaying(false);
        setActiveTurnIdx(null);
      };
      window.speechSynthesis.speak(utterance);
    };

    speakTurn(0);
  }

  async function handleGenerate(forceRegenerate = false) {
    stopSpeechPlayback();
    setGenerating(true);
    setError(null);
    try {
      const res = await generateAudioOverview({
        unitId,
        title,
        contextText,
        forceRegenerate,
      });
      setRecord(res);
      setAudioTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate Audio Overview.');
    } finally {
      setGenerating(false);
    }
  }

  if (isGuest) {
    return (
      <section className="learning-pane" aria-label="Audio Overview locked">
        <GuestLockCard
          title="Audio Overview Requires Sign In"
          description="NotebookLM-style 2-speaker Audio Overviews are saved per topic for signed-in learners. Sign in or create a free account to listen or generate Audio Overviews."
          onSignIn={() => onOpenLogin?.()}
        />
      </section>
    );
  }

  if (loading) {
    return (
      <section className="learning-pane audio-overview-pane" aria-label="Audio Overview loading">
        <p className="muted">Checking shared topic audio library...</p>
      </section>
    );
  }

  const exists = Boolean(record?.exists);
  const script = record?.script ?? [];
  const highlights = record?.highlights ?? [];

  return (
    <section className="learning-pane audio-overview-pane" aria-label="NotebookLM Audio Overview">
      <div className="audio-overview-header">
        <div>
          <span className="eyebrow">AI NOTEBOOK · SHARED TOPIC AUDIO</span>
          <h2 style={{ margin: '6px 0 4px' }}>Audio Overview: {title}</h2>
          <p className="muted small" style={{ margin: 0 }}>
            Two-speaker high-yield revision dialogue. Generated once and cached permanently for every student.
          </p>
        </div>
        {exists && (
          <span className={`audio-cache-pill ${record?.cached === false ? 'fresh' : 'cached'}`}>
            {record?.cached === false
              ? '✨ Newly generated & saved for future learners'
              : '⚡ Instant replay from shared cache'}
          </span>
        )}
      </div>

      {error && (
        <div className="settings-feedback error" role="alert" style={{ marginBottom: '16px' }}>
          {error}
        </div>
      )}

      {!exists ? (
        <div className="audio-empty-card">
          <div className="audio-empty-icon" aria-hidden="true">🎧</div>
          <h3>No Audio Overview generated for this topic yet</h3>
          <p className="muted">
            Click below to create a concise Faculty + Student podcast summary using Gemini. Once generated, it is saved permanently so no future learner has to generate it again.
          </p>
          <button
            type="button"
            className="primary-action learning-control audio-generate-btn"
            onClick={() => void handleGenerate(false)}
            disabled={generating}
          >
            {generating ? 'Generating Audio Overview (this takes ~15–30s)...' : '🎧 Generate Audio Overview'}
          </button>
        </div>
      ) : (
        <div className="audio-player-shell">
          {record?.summary && (
            <p className="audio-summary-text">{record.summary}</p>
          )}

          <div className="audio-controls-card">
            <div className="audio-meta-row">
              <span>
                <strong>Speakers:</strong> Dr. Meera (Faculty) &amp; Arjun (Aspirant)
              </span>
              <span>
                <strong>Duration:</strong> {formatDuration(record?.durationSec)}
              </span>
              {record?.generatedBy && (
                <span>
                  <strong>Saved by:</strong> {record.generatedBy}
                </span>
              )}
            </div>

            {record?.hasAudioFile && record.audioUrl ? (
              <audio
                key={`${record.audioUrl}:${audioTick}`}
                ref={audioRef}
                controls
                className="audio-html-player"
                src={apiUrl(`${record.audioUrl}?v=${audioTick}`)}
              >
                Your browser does not support audio playback.
              </audio>
            ) : (
              <div className="audio-speech-bar">
                <button
                  type="button"
                  className="primary-action learning-control"
                  onClick={() => (speechPlaying ? stopSpeechPlayback() : playScriptViaSpeech(script))}
                >
                  {speechPlaying ? '⏹ Stop Voice Playback' : '▶ Play Script Aloud (Browser Voice)'}
                </button>
                <span className="muted small">
                  Using browser voice synthesis from the cached Gemini dialogue script.
                </span>
              </div>
            )}

            <div className="audio-toolbar-bottom">
              <div className="audio-speed-group" role="group" aria-label="Playback speed">
                <span className="muted small" style={{ marginRight: '4px' }}>Speed:</span>
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    className={`audio-speed-btn ${playbackRate === spd ? 'selected' : ''}`}
                    onClick={() => setPlaybackRate(spd)}
                    aria-pressed={playbackRate === spd}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary-action learning-control"
                  onClick={() => setShowTranscript((v) => !v)}
                >
                  {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
                </button>
                {isFaculty && (
                  <button
                    type="button"
                    className="secondary-action learning-control"
                    onClick={() => void handleGenerate(true)}
                    disabled={generating}
                  >
                    {generating ? 'Regenerating...' : '↻ Regenerate Audio'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {highlights.length > 0 && (
            <div className="audio-highlights-box">
              <h3>High-Yield Points Covered</h3>
              <ul>
                {highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {showTranscript && script.length > 0 && (
            <div className="audio-transcript-box">
              <h3>Podcast Transcript</h3>
              <div className="audio-turns-list">
                {script.map((turn, idx) => {
                  const isFacultySpeaker = turn.speaker.includes('Meera');
                  return (
                    <div
                      key={`${idx}-${turn.speaker}`}
                      className={`audio-turn ${isFacultySpeaker ? 'faculty-turn' : 'student-turn'} ${
                        activeTurnIdx === idx ? 'active-turn' : ''
                      }`}
                    >
                      <span className="audio-speaker-tag">{turn.speaker}</span>
                      <p>{turn.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
