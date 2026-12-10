
'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Query,
  onSnapshot,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
  CollectionReference,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

export type WithId<T> = T & { id: string };

export interface UseCollectionResult<T> {
  data: WithId<T>[] | null;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

/**
 * Hook estabilizado para subscrição em tempo real.
 * Utiliza referências internas para evitar loops de re-renderização causados por consultas instáveis.
 */
export function useCollection<T = any>(
    targetRefOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  // Ref para rastrear a consulta atual e evitar re-subscrições desnecessárias
  const lastQueryRef = useRef<string>("");

  useEffect(() => {
    if (!targetRefOrQuery) {
      if (data !== null) setData(null);
      if (error !== null) setError(null);
      setIsLoading(false);
      return;
    }

    // Criar uma representação única da consulta (simplificada para o caminho/filtros)
    const queryKey = (targetRefOrQuery as any)._query?.path?.toString() || JSON.stringify(targetRefOrQuery);
    
    if (queryKey === lastQueryRef.current) {
        return; // Mesma consulta, não faz nada
    }
    
    lastQueryRef.current = queryKey;
    setIsLoading(true);
    setError(null);

    const unsubscribe = onSnapshot(
      targetRefOrQuery,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        setData(results);
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        console.error("Firestore useCollection error:", err);
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: (targetRefOrQuery as any)?.path || "query",
        });
        setError(contextualError);
        setData(null);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => {
        lastQueryRef.current = "";
        unsubscribe();
    };
  }, [targetRefOrQuery]);

  return { data, isLoading, error };
}
