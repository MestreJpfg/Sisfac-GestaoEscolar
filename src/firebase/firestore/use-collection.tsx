
'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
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
 * Hook resiliente para subscrição de coleções do Firestore.
 * Evita loops de re-renderização através de chaves de identidade estáveis.
 */
export function useCollection<T = any>(
    targetRefOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const lastQueryKeyRef = useRef<string | null>(null);

  // Calcula uma chave estável para a consulta
  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        return q.path?.toString() || q._query?.path?.toString() || JSON.stringify(q._query || "static");
    } catch (e) {
        return "dynamic_query";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!targetRefOrQuery || !queryKey) {
      setData(null);
      setIsLoading(false);
      lastQueryKeyRef.current = null;
      return;
    }

    // Se a query mudou, reseta o estado interno de forma controlada
    if (queryKey !== lastQueryKeyRef.current) {
        lastQueryKeyRef.current = queryKey;
        // Não chamamos setIsLoading(true) aqui para evitar loops imediatos;
        // o estado inicial já é true e o onSnapshot resolverá.
    }

    const unsubscribe = onSnapshot(
      targetRefOrQuery,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        const currentDataHash = JSON.stringify(results);
        if (currentDataHash !== lastDataHashRef.current) {
            lastDataHashRef.current = currentDataHash;
            setData(results);
        }
        
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        console.error("Firestore useCollection error:", err);
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: queryKey,
        });
        setError(contextualError);
        setData(null);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [queryKey]); 

  return { data, isLoading, error };
}
