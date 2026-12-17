import { api } from '../../services/api';
import type { User } from '../auth/AuthContext';

export interface Session { id: string; createdAt: string; lastUsedAt: string; expiresAt: string; userAgent: string | null; ipAddress: string | null; current: boolean }

export const listSessions = async (): Promise<Session[]> => (await api<{ sessions: Session[] }>('GET', '/auth/sessions')).data.sessions;
export const revokeSession = async (id: string): Promise<void> => { await api('DELETE', `/auth/sessions/${id}`); };
export const updateProfile = async (name: string): Promise<User> => (await api<{ user: User }>('PATCH', '/auth/me', { name })).data.user;
export const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => { await api('POST', '/auth/change-password', { currentPassword, newPassword }); };
