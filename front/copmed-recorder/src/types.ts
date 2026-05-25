import { Key, ReactNode } from 'react';

export type Message = {
  id: Key;
  text: ReactNode;
  sender: 'user' | 'bot';
  timestamp: string;
};

export type PatientListItem = {
  id: string;
  name: string;
};

export type ConsultationListItem = {
  id: string;
  title: string;
  date?: string;
  created_at: string;
};
