import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_BASE_URL } from '../config';
import { HttpError } from './errors';

const key = 'orval.refreshToken';
const readRefresh = () => Platform.OS === 'web' ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key);
const writeRefresh = (value: string | null) => Platform.OS === 'web'
  ? value ? AsyncStorage.setItem(key, value) : AsyncStorage.removeItem(key)
  : value ? SecureStore.setItemAsync(key, value) : SecureStore.deleteItemAsync(key);
let generation = 0;
export const getSessionGeneration = () => generation;
let pending: Promise<string | null> | null = null;
let writes: Promise<unknown> = Promise.resolve();
let listener: ((token: string) => void) | null = null;
export function setSessionListener(callback: ((token: string) => void) | null) { listener = callback; }
function serialize<T>(work: () => Promise<T>): Promise<T> {
  const result = writes.then(work, work);
  writes = result.catch(() => {});
  return result;
}
export async function saveSession(token: string, refreshToken?: string) {
  ++generation;
  pending = null;
  await serialize(async () => {
    try {
      await writeRefresh(refreshToken || null);
      await AsyncStorage.setItem('jwtToken', token);
    } catch {
      throw new Error('Impossible d’enregistrer votre session sur ce téléphone. Fermez puis rouvrez l’application et réessayez.');
    }
  });
}
async function post(path: string, refreshToken: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(`${API_BASE_URL}/api/auth/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }), signal: controller.signal,
    });
  } finally { clearTimeout(timeout); }
}
export async function clearSession() {
  ++generation;
  pending = null;
  const credential = await serialize(async () => {
    const value = await readRefresh();
    await writeRefresh(null);
    await AsyncStorage.removeItem('jwtToken');
    return value;
  });
  // Local logout succeeds even when the device is offline.
  if (credential) void post('logout', credential).catch(() => {});
}
export function refreshSession(): Promise<string | null> {
  if (pending) return pending;
  const version = generation;
  const operation = (async () => {
    await writes;
    const credential = await readRefresh();
    if (version !== generation) throw new Error('SESSION_CHANGED');
    if (!credential) return null;
    const response = await post('refresh', credential);
    if (version !== generation) throw new Error('SESSION_CHANGED');
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) throw new HttpError(response.status);
    const data = await response.json();
    if (typeof data.token !== 'string' || !data.token) throw new Error('INVALID_REFRESH_RESPONSE');
    return serialize(async () => {
      if (version !== generation) throw new Error('SESSION_CHANGED');
      await AsyncStorage.setItem('jwtToken', data.token);
      if (version !== generation) throw new Error('SESSION_CHANGED');
      listener?.(data.token);
      return data.token as string;
    });
  })();
  pending = operation;
  void operation.finally(() => { if (pending === operation) pending = null; }).catch(() => {});
  return operation;
}
