'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Query,
  onSnapshot,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

export type WithId<T> = T & { id: string };

export interface UseCollectionResult<T> {
  data: WithId<T>[] | null;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Hook ultra-estável para subscrição de coleções do Firestore.
 * Utiliza chaves de identidade e comparação profunda para prevenir loops de renderização.
 */
export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const activeQueryKeyRef = useRef<string | null>(null);

  // Calcula uma chave estável para a consulta. 
  // Não incluímos o objeto query diretamente para evitar loops de referência.
  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        const path = q.path || (q._query?.path?.segments?.join('/')) || "dynamic";
        // Filtros e ordenações básicos para garantir que a queryKey mude se a lógica mudar
        const filtersStr = q._query?.filters ? JSON.stringify(q._query.filters) : "";
        return `${path}|${filtersStr}`;
    } catch (e) {
        return "stable_query_key";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!queryKey) {
        if (data !== null) setData(null);
        if (isLoading !== false) setIsLoading(false);
        activeQueryKeyRef.current = null;
        lastDataHashRef.current = "";
        return;
    }

    // Só reinicia o listener se a identidade da consulta (path/filtros) mudar efetivamente
    if (queryKey === activeQueryKeyRef.current) {
        return;
    }

    activeQueryKeyRef.current = queryKey;
    setIsLoading(true);
    
    const unsubscribe = onSnapshot(
      targetRefOrQuery!,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        // Comparação profunda para evitar re-renderizações se os dados forem idênticos
        const currentHash = JSON.stringify(results);
        if (currentHash !== lastDataHashRef.current) {
            lastDataHashRef.current = currentHash;
            setData(results);
        }
        
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        console.error("Firestore onSnapshot error:", err);
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: queryKey,
        });
        setError(contextualError);
        if (err.code === 'permission-denied') {
            errorEmitter.emit('permission-error', contextualError);
        }
        setIsLoading(false);
      }
    );

    return () => {
        unsubscribe();
    };
  }, [queryKey]); 

  return { data, isLoading, error };
}
