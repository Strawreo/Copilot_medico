import { useState, useEffect, useCallback } from 'react';
import './App.css';
import Chat from './modules/Chat/chat';
import Recorder from './modules/Recorder/Recorder';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { Message, PatientListItem, ConsultationListItem } from './types';

const API_BASE = '/api';

function App() {
  const [patientId, setPatientId] = useState<string | null>(null);
  const [patientName, setPatientName] = useState<string | null>(null);
  const [consultationId, setConsultationId] = useState<string | null>(null);
  const [consultationTitle, setConsultationTitle] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [allPatients, setAllPatients] = useState<PatientListItem[]>([]);
  const [patientConsultations, setPatientConsultations] = useState<ConsultationListItem[]>([]);
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [newPatientName, setNewPatientName] = useState('');
  const [showNewConsultationModal, setShowNewConsultationModal] = useState(false);
  const [newConsultationTitle, setNewConsultationTitle] = useState('');
  const [showRecorder, setShowRecorder] = useState(false);

  const audioRecorder = useAudioRecorder();
  const speechRecognition = useSpeechRecognition();

  const loadPatientDataFromStorage = useCallback(() => {
    const stored = localStorage.getItem('copmed_recorder_state');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed.patientId) {
          setPatientId(parsed.patientId);
          setPatientName(parsed.patientName || null);
          setConsultationId(parsed.consultationId || null);
          setConsultationTitle(parsed.consultationTitle || null);
        }
      } catch {
        // ignore corrupt data
      }
    }
  }, []);

  const savePatientDataToStorage = useCallback(
    (pId: string | null, pName: string | null, cId: string | null, cTitle: string | null) => {
      localStorage.setItem(
        'copmed_recorder_state',
        JSON.stringify({
          patientId: pId,
          patientName: pName,
          consultationId: cId,
          consultationTitle: cTitle,
        }),
      );
    },
    [],
  );

  const loadConsultationHistory = useCallback(async (pId: string, cId: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE}/patients/${pId}/consultations/${cId}/history`);
      const data = await response.json();
      if (data.status === 'success') {
        const loadedMessages: Message[] = data.history.map((msg: Record<string, unknown>, index: number) => {
          const parts = msg.parts as Array<{ text: string }> | undefined;
          return {
            id: `${(msg.timestamp as string) || index}-${index}-${Math.random()}`,
            text: parts && parts.length > 0 ? parts[0].text : '',
            sender: (msg.role as string) === 'user' ? 'user' : 'bot',
            timestamp: (msg.timestamp as string) || new Date().toISOString(),
          };
        });
        setMessages(loadedMessages);
      } else {
        setMessages([
          {
            id: Date.now(),
            text: `Erro ao carregar histórico: ${data.message}`,
            sender: 'bot',
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      setMessages([
        {
          id: Date.now(),
          text: `Erro de rede ao carregar histórico: ${msg}`,
          sender: 'bot',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchAllPatients = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/all-patients`);
      const data = await response.json();
      if (data.status === 'success') {
        setAllPatients(data.patients);
      }
    } catch (error) {
      console.error('Erro ao buscar pacientes:', error);
    }
  }, []);

  const fetchPatientConsultations = useCallback(async (pId: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE}/patients/${pId}/consultations`);
      const data = await response.json();
      if (data.status === 'success') {
        const sorted = data.consultations.sort(
          (a: ConsultationListItem, b: ConsultationListItem) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
        setPatientConsultations(sorted);
      } else {
        setPatientConsultations([]);
      }
    } catch {
      setPatientConsultations([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatientDataFromStorage();
    fetchAllPatients();
  }, [loadPatientDataFromStorage, fetchAllPatients]);

  useEffect(() => {
    if (patientId && consultationId) {
      loadConsultationHistory(patientId, consultationId);
    } else {
      setMessages([
        {
          id: Date.now(),
          text: 'Bem-vindo! Selecione ou crie um paciente para começar. Use o microfone para gravar sua consulta.',
          sender: 'bot',
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  }, [patientId, consultationId, loadConsultationHistory]);

  useEffect(() => {
    if (patientId) {
      fetchPatientConsultations(patientId);
    } else {
      setPatientConsultations([]);
    }
  }, [patientId, fetchPatientConsultations]);

  const handleSendMessage = useCallback(
    async (messageText: string) => {
      if (!messageText.trim()) return;

      if (!patientId || !consultationId) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            text: 'Selecione um paciente e uma consulta antes de enviar mensagens.',
            sender: 'bot',
            timestamp: new Date().toISOString(),
          },
        ]);
        return;
      }

      const userMessage: Message = {
        id: Date.now(),
        text: messageText,
        sender: 'user',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);

      try {
        const response = await fetch(`${API_BASE}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: messageText,
            patient_id: patientId,
            consultation_id: consultationId,
          }),
        });

        const data = await response.json();
        if (data.status === 'success') {
          await loadConsultationHistory(patientId, consultationId);
          if (data.patient_id && data.patient_id !== patientId) {
            setPatientId(data.patient_id);
            savePatientDataToStorage(data.patient_id, patientName, consultationId, consultationTitle);
          }
          if (data.consultation_id && data.consultation_id !== consultationId) {
            setConsultationId(data.consultation_id);
            savePatientDataToStorage(patientId, patientName, data.consultation_id, consultationTitle);
          }
        } else {
          setMessages((prev) => [
            ...prev,
            { id: Date.now(), text: `Erro: ${data.message}`, sender: 'bot', timestamp: new Date().toISOString() },
          ]);
        }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), text: `Erro de conexão: ${msg}`, sender: 'bot', timestamp: new Date().toISOString() },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [patientId, consultationId, patientName, consultationTitle, loadConsultationHistory, savePatientDataToStorage],
  );

  const handleCreateNewPatient = useCallback(async () => {
    if (!newPatientName.trim()) {
      alert('Por favor, insira um nome para o paciente.');
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE}/patients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newPatientName }),
      });
      const data = await response.json();
      if (data.status === 'success') {
        const newPId = data.patient_id;
        const newPName = data.patient_name;
        const newCId = data.first_consultation_id;

        setPatientId(newPId);
        setPatientName(newPName);
        setConsultationId(newCId);
        setConsultationTitle('Primeira Consulta');
        savePatientDataToStorage(newPId, newPName, newCId, 'Primeira Consulta');
        fetchAllPatients();
        setShowNewPatientModal(false);
        setNewPatientName('');
      } else {
        alert(`Erro ao criar paciente: ${data.message}`);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      alert(`Erro de rede ao criar paciente: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  }, [newPatientName, fetchAllPatients, savePatientDataToStorage]);

  const handleSelectPatient = useCallback(
    async (pId: string, pName: string) => {
      setIsLoading(true);
      try {
        const consultationsResponse = await fetch(`${API_BASE}/patients/${pId}/consultations`);
        const consultationsData = await consultationsResponse.json();

        let selectedCId: string | null = null;
        let selectedCTitle: string | null = null;

        if (consultationsData.status === 'success' && consultationsData.consultations.length > 0) {
          const sorted = consultationsData.consultations.sort(
            (a: ConsultationListItem, b: ConsultationListItem) =>
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
          );
          selectedCId = sorted[0].id;
          selectedCTitle = sorted[0].title;
        } else {
          const createResponse = await fetch(`${API_BASE}/patients/${pId}/consultations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: `Consulta - ${new Date().toLocaleDateString('pt-BR')}` }),
          });
          const createData = await createResponse.json();
          if (createData.status === 'success') {
            selectedCId = createData.consultation_id;
            selectedCTitle = createData.consultation_title;
          } else {
            throw new Error(`Falha ao criar consulta: ${createData.message}`);
          }
        }

        if (selectedCId) {
          setPatientId(pId);
          setPatientName(pName);
          setConsultationId(selectedCId);
          setConsultationTitle(selectedCTitle);
          savePatientDataToStorage(pId, pName, selectedCId, selectedCTitle);
        }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), text: `Erro ao selecionar paciente: ${msg}`, sender: 'bot', timestamp: new Date().toISOString() },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [savePatientDataToStorage],
  );

  const handleSelectConsultation = useCallback(
    (cId: string, cTitle: string) => {
      setConsultationId(cId);
      setConsultationTitle(cTitle);
      savePatientDataToStorage(patientId, patientName, cId, cTitle);
    },
    [patientId, patientName, savePatientDataToStorage],
  );

  const handleCreateNewConsultation = useCallback(async () => {
    if (!patientId) return;

    setIsLoading(true);
    try {
      const title = newConsultationTitle.trim() || `Consulta em ${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR')}`;
      const response = await fetch(`${API_BASE}/patients/${patientId}/consultations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      const data = await response.json();

      if (data.status === 'success') {
        const newCId = data.consultation_id;
        const newCTitle = data.consultation_title;
        setConsultationId(newCId);
        setConsultationTitle(newCTitle);
        savePatientDataToStorage(patientId, patientName, newCId, newCTitle);
        fetchPatientConsultations(patientId);
        setShowNewConsultationModal(false);
        setNewConsultationTitle('');
      } else {
        alert(`Erro ao criar consulta: ${data.message}`);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      alert(`Erro de rede ao criar consulta: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  }, [patientId, patientName, newConsultationTitle, fetchPatientConsultations, savePatientDataToStorage]);

  const handleToggleRecording = useCallback(() => {
    if (audioRecorder.isRecording) {
      audioRecorder.stopRecording();
      speechRecognition.stopListening();
      setShowRecorder(true);
    } else {
      speechRecognition.resetTranscript();
      audioRecorder.startRecording();
      speechRecognition.startListening();
      setShowRecorder(true);
    }
  }, [audioRecorder, speechRecognition]);

  const handleSendTranscription = useCallback(
    (text: string) => {
      handleSendMessage(`[Áudio transcrito] ${text}`);
      speechRecognition.resetTranscript();
      audioRecorder.resetRecording();
      setShowRecorder(false);
    },
    [handleSendMessage, speechRecognition, audioRecorder],
  );

  const handleDiscardRecording = useCallback(() => {
    speechRecognition.stopListening();
    speechRecognition.resetTranscript();
    audioRecorder.resetRecording();
    setShowRecorder(false);
  }, [speechRecognition, audioRecorder]);

  const handleRequestPermission = useCallback(() => {
    audioRecorder.requestPermission();
  }, [audioRecorder]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>CopMed Recorder</h1>
        <span className="app-subtitle">Assistente Médico com Gravação de Áudio</span>
      </header>

      <div className="app-context-bar">
        <div className="context-selectors">
          <select
            className="context-select"
            value={patientId || ''}
            onChange={(e) => {
              const selected = allPatients.find((p) => p.id === e.target.value);
              if (selected) {
                handleSelectPatient(selected.id, selected.name);
              } else {
                setPatientId(null);
                setPatientName(null);
                setConsultationId(null);
                setConsultationTitle(null);
                savePatientDataToStorage(null, null, null, null);
              }
            }}
            disabled={isLoading}
          >
            <option value="">Selecione um Paciente</option>
            {allPatients.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.name} ({patient.id.substring(0, 8)}...)
              </option>
            ))}
          </select>

          {patientId && (
            <select
              className="context-select"
              value={consultationId || ''}
              onChange={(e) => {
                const selected = patientConsultations.find((c) => c.id === e.target.value);
                if (selected) {
                  handleSelectConsultation(selected.id, selected.title);
                }
              }}
              disabled={isLoading || patientConsultations.length === 0}
            >
              <option value="">Selecione uma Consulta</option>
              {patientConsultations.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="context-actions">
          <button
            className="context-btn"
            onClick={() => setShowNewPatientModal(true)}
            disabled={isLoading}
          >
            + Paciente
          </button>
          {patientId && (
            <button
              className="context-btn"
              onClick={() => setShowNewConsultationModal(true)}
              disabled={isLoading}
            >
              + Consulta
            </button>
          )}
        </div>
      </div>

      <div className="app-info">
        <span>
          Paciente: <strong>{patientName || 'Não Selecionado'}</strong>
        </span>
        <span>
          Consulta: <strong>{consultationTitle || 'Não Selecionada'}</strong>
        </span>
      </div>

      <div className="app-main">
        {showRecorder && (
          <div className="app-recorder-panel">
            <Recorder
              isRecording={audioRecorder.isRecording}
              isPaused={audioRecorder.isPaused}
              isListening={speechRecognition.isListening}
              isSpeechSupported={speechRecognition.isSupported}
              permissionState={audioRecorder.permissionState}
              transcript={speechRecognition.transcript}
              interimTranscript={speechRecognition.interimTranscript}
              error={audioRecorder.error || speechRecognition.error}
              audioUrl={audioRecorder.audioUrl}
              onRequestPermission={handleRequestPermission}
              onStartRecording={() => {
                speechRecognition.resetTranscript();
                audioRecorder.startRecording();
                speechRecognition.startListening();
              }}
              onStopRecording={() => {
                audioRecorder.stopRecording();
                speechRecognition.stopListening();
              }}
              onPauseRecording={audioRecorder.pauseRecording}
              onResumeRecording={audioRecorder.resumeRecording}
              onSendTranscription={handleSendTranscription}
              onDiscardRecording={handleDiscardRecording}
            />
          </div>
        )}

        <Chat
          messages={messages}
          onSendMessage={handleSendMessage}
          onToggleRecording={handleToggleRecording}
          isLoading={isLoading}
          isRecording={audioRecorder.isRecording}
        />
      </div>

      {showNewPatientModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3>Criar Novo Paciente</h3>
            <input
              type="text"
              placeholder="Nome do Paciente"
              value={newPatientName}
              onChange={(e) => setNewPatientName(e.target.value)}
              className="modal-input"
            />
            <div className="modal-actions">
              <button className="modal-btn-cancel" onClick={() => setShowNewPatientModal(false)}>
                Cancelar
              </button>
              <button className="modal-btn-primary" onClick={handleCreateNewPatient} disabled={isLoading}>
                Criar
              </button>
            </div>
          </div>
        </div>
      )}

      {showNewConsultationModal && patientId && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3>Criar Nova Consulta</h3>
            <input
              type="text"
              placeholder="Título da Consulta (opcional)"
              value={newConsultationTitle}
              onChange={(e) => setNewConsultationTitle(e.target.value)}
              className="modal-input"
            />
            <div className="modal-actions">
              <button className="modal-btn-cancel" onClick={() => setShowNewConsultationModal(false)}>
                Cancelar
              </button>
              <button className="modal-btn-primary" onClick={handleCreateNewConsultation} disabled={isLoading}>
                Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
