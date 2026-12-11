import { HttpError } from "./errors";
// src/api/passport.ts
import { authenticatedFetch } from './api';
import { Place } from "../types/Place";
import { contributionBadges } from './contributionBadges';

export interface SuggestionsStats {
  total: number; // Approved + pending; rejected suggestions do not count.
  approved: number;
  pending: number;
  rejected?: number; // Optional while older backends are still deployed.
}

export interface PassportData {
  visitedPlaces: number;
  visitedCities: number;
  suggestions: SuggestionsStats;
  nextGoal: {
    name: string;
    current: number;
    target: number;
  } | null;
  badges: {
    name: string;
    unlocked: boolean;
  }[];
}

export interface VisitedPlacesData {
  count: number;
  places: Place[];
}

export async function fetchPassportData(baseUrl: string): Promise<PassportData> {
  const res = await authenticatedFetch('/api/users/me/passport');
  if (!res.ok) {
    throw new HttpError(res.status);
  }
  const passport: PassportData = await res.json();
  const current = passport.suggestions.approved;
  const names = new Set<string>(contributionBadges.map(badge => badge.name));
  passport.badges = [
    ...passport.badges.filter(badge => !names.has(badge.name)),
    ...contributionBadges.map(badge => ({ ...badge, unlocked: current >= badge.target })),
  ];
  const nextContribution = contributionBadges.find(badge => current < badge.target);
  if (nextContribution && (!passport.nextGoal || nextContribution.target < passport.nextGoal.target)) {
    passport.nextGoal = { ...nextContribution, current };
  }
  return passport;
}

export async function fetchVisitedPlaces(baseUrl: string): Promise<VisitedPlacesData> {
  const res = await authenticatedFetch('/api/users/me/visits');
  if (!res.ok) {
    throw new HttpError(res.status);
  }
  return res.json();
}
