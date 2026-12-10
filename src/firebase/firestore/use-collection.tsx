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
 * Hook blindado para subscrição de coleções do Firestore.
 * Evita loops de re-renderização garantindo estabilidade de estado.
 */
export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const activeQueryKeyRef = useRef<string | null>(null);

  // Calcula uma chave única estável para a consulta
  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        const path = q.path?.toString() || q._query?.path?.toString() || "static_path";
        const filters = q._query?.filters ? JSON.stringify(q._query.filters) : "";
        const orders = q._query?.explicitOrderBy ? JSON.stringify(q._query.explicitOrderBy) : "";
        return `${path}|${filters}|${orders}`;
    } catch (e) {
        return "dynamic_query";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    // Se a consulta for a mesma, não faz nada
    if (!queryKey) {
        if (data !== null) setData(null);
        if (isLoading !== false) setIsLoading(false);
        activeQueryKeyRef.current = null;
        return;
    }

    if (queryKey === activeQueryKeyRef.current) {
        return;
    }

    // Só ativa o loading se a consulta mudou de fato
    activeQueryKeyRef.current = queryKey;
    setIsLoading(true);

    const unsubscribe = onSnapshot(
      targetRefOrQuery!,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        // Proteção de igualdade profunda para evitar re-renderizações inúteis
        const currentDataHash = JSON.stringify(results);
        if (currentDataHash !== lastDataHashRef.current) {
            lastDataHashRef.current = currentDataHash;
            setData(results);
        }
        
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        console.error("Firestore error in useCollection:", err);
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
