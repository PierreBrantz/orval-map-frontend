// src/api/api.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config';
import { HttpError } from './errors';

let renewSession: (() => Promise<string | null>) | null = null;
let getGeneration = () => 0;
export function setRefreshHandler(handler: () => Promise<string | null>, generation = () => 0) {
  renewSession = handler;
  getGeneration = generation;
}

let onUnauthorized: (() => void | Promise<void>) | null = null;

export function setUnauthorizedHandler(handler: () => void | Promise<void>) {
  onUnauthorized = handler;
}

export async function authenticatedFetch(endpoint: string, options: RequestInit = {}) {
  const generation = getGeneration();
  const token = await AsyncStorage.getItem('jwtToken');

  let response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...options.headers,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (generation !== getGeneration()) throw new Error('SESSION_CHANGED');
  if (response.status === 401 && renewSession && token) {
    const latest = await AsyncStorage.getItem('jwtToken');
    if (!latest) throw new Error('SESSION_CHANGED');
    const renewed = latest !== token ? latest : await renewSession();
    if (generation !== getGeneration()) throw new Error('SESSION_CHANGED');
    if (renewed) response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: { ...options.headers, 'Content-Type': 'application/json', Authorization: `Bearer ${renewed}` },
    });
  }
  if (generation !== getGeneration()) throw new Error('SESSION_CHANGED');
  if (response.status === 401) {
    if (onUnauthorized) {
      await onUnauthorized();
    }
    throw new Error('SESSION_EXPIRED');
  }

  if (response.status === 429 || response.status >= 500 || response.status === 408) throw new HttpError(response.status);
  return response;
}

export async function authenticatedFetchMultipart(endpoint: string, options: RequestInit = {}) {
  const generation = getGeneration();
  const token = await AsyncStorage.getItem('jwtToken');

  let response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (generation !== getGeneration()) throw new Error('SESSION_CHANGED');
  if (response.status === 401 && renewSession && token) {
    const latest = await AsyncStorage.getItem('jwtToken');
    if (!latest) throw new Error('SESSION_CHANGED');
    const renewed = latest !== token ? latest : await renewSession();
    if (generation !== getGeneration()) throw new Error('SESSION_CHANGED');
    if (renewed) response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: { ...options.headers,  Authorization: `Bearer ${renewed}` },
    });
  }
  if (generation !== getGeneration()) throw new Error('SESSION_CHANGED');
  if (response.status === 401) {
    if (onUnauthorized) {
      await onUnauthorized();
    }
    throw new Error('SESSION_EXPIRED');
  }

  if (response.status === 429 || response.status >= 500 || response.status === 408) throw new HttpError(response.status);
  return response;
}
