import { api } from '../../services/api';

export interface Session { id: string; createdAt: string; lastUsedAt: string; expiresAt: string; userAgent: string | null; ipAddress: string | null; current: boolean }

export const listSessions = async (): Promise<Session[]> => (await api<{ sessions: Session[] }>('GET', '/auth/sessions')).data.sessions;
export const revokeSession = async (id: string): Promise<void> => { await api('DELETE', `/auth/sessions/${id}`); };
