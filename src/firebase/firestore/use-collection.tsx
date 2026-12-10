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
 * Hook robusto para subscrição de coleções do Firestore.
 * Minimiza re-renderizações e evita loops infinitos utilizando chaves estáveis.
 */
export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const activeQueryKeyRef = useRef<string | null>(null);

  // Gera uma chave estável para a consulta baseada no caminho e estrutura interna
  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        const path = q.path || (q._query?.path?.segments?.join('/')) || "dynamic";
        // Serialização básica de filtros e ordenação para estabilidade
        const filtersStr = q._query?.filters ? JSON.stringify(q._query.filters) : "";
        const ordersStr = q._query?.explicitOrderBy ? JSON.stringify(q._query.explicitOrderBy) : "";
        return `${path}|${filtersStr}|${ordersStr}`;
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

    // Se a chave da consulta não mudou, não reinicia o listener nem o estado de loading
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
        
        const currentHash = JSON.stringify(results);
        if (currentHash !== lastDataHashRef.current) {
            lastDataHashRef.current = currentHash;
            setData(results);
        }
        
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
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
