import { authenticatedFetch } from './api';
import { HttpError } from './errors';

export interface PriceReport {
  id: number;
  placeId: number;
  placeName: string;
  city?: string;
  previousPrice: number | null;
  proposedPrice: number;
  createdAt: string;
}

export function parsePrice(value: string): number | null {
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(value.trim())) return null;
  const price = Number(value.trim().replace(',', '.'));
  return price > 0 && price < 1000 ? price : null;
}

export async function submitPriceReport(placeId: number, proposedPrice: number): Promise<void> {
  const response = await authenticatedFetch('/api/price-reports', {
    method: 'POST', body: JSON.stringify({ placeId, proposedPrice }),
  });
  if (!response.ok) throw new HttpError(response.status, response.status === 409
    ? 'Un signalement est déjà en attente pour ce lieu.' : '');
}

export async function fetchPriceReports(): Promise<PriceReport[]> {
  const response = await authenticatedFetch('/api/price-reports/pending');
  if (!response.ok) throw new HttpError(response.status);
  return response.json();
}

export async function decidePriceReport(id: number, approve: boolean): Promise<void> {
  const response = await authenticatedFetch(`/api/price-reports/${id}/${approve ? 'validate' : 'reject'}`, { method: 'POST' });
  if (!response.ok) throw new HttpError(response.status, response.status === 409
    ? 'Le prix a changé ou ce signalement a déjà été traité. Actualisez la liste.' : '');
}

export function priceDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now()) return null;
  return new Intl.DateTimeFormat('fr-BE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Brussels' }).format(date);
}
