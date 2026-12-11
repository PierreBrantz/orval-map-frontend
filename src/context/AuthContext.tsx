// src/context/AuthContext.tsx
import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { jwtDecode } from 'jwt-decode';
import { setRefreshHandler, setUnauthorizedHandler } from '../api/api';
import { fetchVisitedPlaces } from '../api/passport';
import { API_BASE_URL } from '../config';

import { getSessionGeneration, saveSession, clearSession, refreshSession, setSessionListener } from '../api/session';

interface User {
  sub: string;
  roles: string[];
  username: string;
  exp: number;
}

interface AuthContextType {
  user: User | null;
  roles: string[] | null;
  username: string | null;
  isGuest: boolean;
  isLoading: boolean;
  isLoginVisible: boolean;
  isLoginRequired: boolean;
  visitedPlaceIds: Set<number>;
  login: (token: string, refreshToken?: string) => Promise<void>;
  logout: () => void;
  finishAccountDeletion: () => Promise<void>;
  navigationVersion: number;
  passportRevision: number;
  refreshPassport: () => void;
  showLogin: () => void;
  hideLogin: () => void;
  addVisitedPlace: (placeId: number) => void;
  removeVisitedPlace: (placeId: number) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoginVisible, setIsLoginVisible] = useState(false);
  const [isLoginRequired, setIsLoginRequired] = useState(false);
  const [visitedPlaceIds, setVisitedPlaceIds] = useState<Set<number>>(new Set());
  const [navigationVersion, setNavigationVersion] = useState(0);
  const [passportRevision, setPassportRevision] = useState(0);
  const sessionVersion = useRef(0);

  const finishAccountDeletion = async () => {
    await clearSession();
    // Keep the device's language preference.
    await AsyncStorage.multiRemove(['jwtToken', 'orval_places_cache_v1', 'orval_places_cache_v2']);
    sessionVersion.current++;
    setUser(null);
    setVisitedPlaceIds(new Set());
    setIsLoginRequired(true);
    setIsLoginVisible(true);
    setNavigationVersion(version => version + 1);
  };

  const logout = async () => {
    await clearSession();
    sessionVersion.current++;
    setUser(null);
    setVisitedPlaceIds(new Set());
  };

  const requireLogin = async () => {
    await logout();
    setIsLoginRequired(true);
    setIsLoginVisible(true);
  };

  useEffect(() => {
    // Configurer le gestionnaire pour les erreurs 401
    setUnauthorizedHandler(requireLogin);
    setRefreshHandler(refreshSession, getSessionGeneration);
    setSessionListener(token => setUser(jwtDecode<User>(token)));

    let active = true;
    const version = getSessionGeneration();
    const current = () => active && version === getSessionGeneration();
    const loadUserFromStorage = async () => {
      try {
        const token = await AsyncStorage.getItem('jwtToken');
        if (!token || !current()) return;
        let decodedUser: User;
        try { decodedUser = jwtDecode<User>(token); }
        catch { if (current()) await requireLogin(); return; }
        if (!decodedUser.exp || decodedUser.exp * 1000 <= Date.now()) {
          let renewed: string | null;
          try { renewed = await refreshSession(); }
          catch {
            // Offline/server errors preserve the session for a later retry.
            if (current()) setUser(decodedUser);
            return;
          }
          if (!current()) return;
          if (!renewed) { await requireLogin(); return; }
          decodedUser = jwtDecode<User>(renewed);
        }
        if (current()) {
          setUser(decodedUser);
          await fetchAndSetVisitedPlaces();
        }
      } finally { if (active) setIsLoading(false); }
    };
    void loadUserFromStorage().catch(() => {});
    return () => { active = false; setSessionListener(null); };

  }, []);

  const fetchAndSetVisitedPlaces = async () => {
    const version = sessionVersion.current;
    try {
      const visitsData = await fetchVisitedPlaces(API_BASE_URL);
      if (version === sessionVersion.current && visitsData && Array.isArray(visitsData.places)) {
        const ids = new Set(visitsData.places.map(place => place.id));
        setVisitedPlaceIds(ids);
      }
    } catch (error) {
      // L'erreur 401 sera déjà gérée par l'intercepteur, pas besoin de faire plus ici
    }
  };

  const login = async (token: string, refreshToken?: string) => {
    let decodedUser: User;
    try {
      decodedUser = jwtDecode<User>(token);
    } catch {
      throw new Error('La réponse du serveur ne permet pas de vous connecter. Réessayez plus tard.');
    }
    if (!decodedUser || typeof decodedUser.exp !== 'number' || !Number.isFinite(decodedUser.exp)) {
      throw new Error('La réponse du serveur ne permet pas de vous connecter. Réessayez plus tard.');
    }
    if (decodedUser.exp * 1000 <= Date.now()) {
      throw new Error('La session reçue a déjà expiré. Vérifiez la date et l’heure automatiques de votre téléphone, puis réessayez.');
    }

    await saveSession(token, refreshToken);
    sessionVersion.current++;
    setUser(decodedUser);
    setIsLoginRequired(false);
    setIsLoginVisible(false);
    await fetchAndSetVisitedPlaces();
  };

  const addVisitedPlace = (placeId: number) => {
    setVisitedPlaceIds(prevIds => new Set(prevIds).add(placeId));
  };

  const removeVisitedPlace = (placeId: number) => {
    setVisitedPlaceIds(prevIds => {
      const newIds = new Set(prevIds);
      newIds.delete(placeId);
      return newIds;
    });
  };

  return (
    <AuthContext.Provider value={{
      user,
      roles: user?.roles || null,
      username: user?.username || null,
      isGuest: !user,
      isLoading,
      isLoginVisible,
      isLoginRequired,
      visitedPlaceIds,
      login,
      logout,
      finishAccountDeletion,
      navigationVersion,
      passportRevision,
      refreshPassport: () => setPassportRevision(revision => revision + 1),
      showLogin: () => {
        setIsLoginRequired(false);
        setIsLoginVisible(true);
      },
      hideLogin: () => {
        if (!isLoginRequired) setIsLoginVisible(false);
      },
      addVisitedPlace,
      removeVisitedPlace
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
