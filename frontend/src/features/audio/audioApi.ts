import { readAuthSession } from '../auth/authStorage';
import { apiUrl } from '../../lib/apiBase';

export interface AudioDialogueTurn {
  speaker: string;
  text: string;
}

export interface AudioOverviewRecord {
  exists: boolean;
  unitId: string;
  title?: string;
  summary?: string;
  highlights?: string[];
  script?: AudioDialogueTurn[];
  hasAudioFile?: boolean;
  audioUrl?: string | null;
  durationSec?: number;
  scriptModel?: string;
  ttsModel?: string;
  generatedBy?: string;
  createdAt?: string;
  cached?: boolean;
}

function authHeaders(): Record<string, string> {
  const session = readAuthSession();
  const headers: Record<string, string> = {};
  if (session.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  return headers;
}

export async function fetchAudioOverview(unitId: string, signal?: AbortSignal): Promise<AudioOverviewRecord> {
  const response = await fetch(apiUrl(`/api/audio?unitId=${encodeURIComponent(unitId)}`), {
    headers: authHeaders(),
    signal,
    cache: 'no-store',
  });
  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Backend server is unavailable for Audio Overview.');
  }
  const body = (await response.json()) as AudioOverviewRecord & { error?: string };
  if (!response.ok) {
    throw new Error(body.error || `Unable to check Audio Overview (${response.status}).`);
  }
  return body;
}

export async function generateAudioOverview(params: {
  unitId: string;
  title: string;
  contextText: string;
  forceRegenerate?: boolean;
}): Promise<AudioOverviewRecord> {
  const response = await fetch(apiUrl('/api/audio/generate'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(params),
  });
  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Backend server is offline. Start the Python backend server to generate Audio Overviews.');
  }
  const body = (await response.json()) as AudioOverviewRecord & { error?: string };
  if (!response.ok) {
    throw new Error(body.error || `Audio generation failed (${response.status}).`);
  }
  return body;
}
