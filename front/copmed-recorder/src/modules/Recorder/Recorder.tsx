import { Mic, MicOff, Pause, Play, Square, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import './Recorder.css';

type RecorderProps = {
  isRecording: boolean;
  isPaused: boolean;
  isListening: boolean;
  isSpeechSupported: boolean;
  permissionState: 'prompt' | 'granted' | 'denied';
  transcript: string;
  interimTranscript: string;
  error: string | null;
  audioUrl: string | null;
  onRequestPermission: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onSendTranscription: (text: string) => void;
  onDiscardRecording: () => void;
};

export default function Recorder({
  isRecording,
  isPaused,
  isListening,
  isSpeechSupported,
  permissionState,
  transcript,
  interimTranscript,
  error,
  audioUrl,
  onRequestPermission,
  onStartRecording,
  onStopRecording,
  onPauseRecording,
  onResumeRecording,
  onSendTranscription,
  onDiscardRecording,
}: RecorderProps) {
  const [editableTranscript, setEditableTranscript] = useState(transcript);

  const hasCompletedRecording = !isRecording && transcript.length > 0;

  if (!isSpeechSupported) {
    return (
      <div className="recorder-container recorder-not-supported">
        <MicOff size={32} />
        <p>Reconhecimento de fala não suportado neste navegador. Use o Google Chrome.</p>
      </div>
    );
  }

  if (permissionState === 'denied') {
    return (
      <div className="recorder-container recorder-permission-denied">
        <MicOff size={32} />
        <p>Acesso ao microfone negado. Permita o acesso nas configurações do navegador e recarregue a página.</p>
      </div>
    );
  }

  if (permissionState === 'prompt') {
    return (
      <div className="recorder-container recorder-permission-prompt">
        <Mic size={48} color="#3b82f6" />
        <p>Para gravar áudio, precisamos de acesso ao seu microfone.</p>
        <button
          className="recorder-btn-send"
          style={{ padding: '12px 24px', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '1rem', fontWeight: 500 }}
          onClick={onRequestPermission}
        >
          Permitir acesso ao microfone
        </button>
      </div>
    );
  }

  if (hasCompletedRecording) {
    const currentTranscript = editableTranscript || transcript;
    return (
      <div className="recorder-container">
        <p style={{ margin: 0, fontSize: '0.85rem', color: '#6b7280' }}>Transcrição da gravação:</p>
        <textarea
          className="recorder-transcript-preview"
          value={currentTranscript}
          onChange={(e) => setEditableTranscript(e.target.value)}
        />
        {audioUrl && (
          <div className="recorder-audio-playback">
            <audio controls src={audioUrl} />
          </div>
        )}
        <div className="recorder-actions">
          <button
            className="recorder-btn-send"
            disabled={!currentTranscript.trim()}
            onClick={() => {
              onSendTranscription(currentTranscript.trim());
              setEditableTranscript('');
            }}
          >
            <Send size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            Enviar para IA
          </button>
          <button className="recorder-btn-discard" onClick={onDiscardRecording}>
            <Trash2 size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            Descartar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="recorder-container">
      {error && <p className="recorder-error">{error}</p>}

      <div className="recorder-controls">
        {!isRecording ? (
          <button
            className="recorder-btn recorder-btn-record"
            onClick={onStartRecording}
            title="Iniciar gravação"
          >
            <Mic size={28} />
          </button>
        ) : (
          <>
            <button
              className="recorder-btn recorder-btn-secondary"
              onClick={isPaused ? onResumeRecording : onPauseRecording}
              title={isPaused ? 'Retomar gravação' : 'Pausar gravação'}
            >
              {isPaused ? <Play size={20} /> : <Pause size={20} />}
            </button>
            <button
              className={`recorder-btn recorder-btn-record ${isRecording ? (isPaused ? 'paused' : 'recording') : ''}`}
              onClick={onStopRecording}
              title="Parar gravação"
            >
              <Square size={24} />
            </button>
          </>
        )}
      </div>

      <p
        className={`recorder-status ${
          isRecording ? (isPaused ? 'status-paused' : 'status-recording') : ''
        }`}
      >
        {!isRecording && 'Pronto para gravar'}
        {isRecording && !isPaused && 'Gravando...'}
        {isRecording && isPaused && 'Gravação pausada'}
      </p>

      {isListening && interimTranscript && (
        <p className="recorder-interim">{interimTranscript}</p>
      )}
    </div>
  );
}
