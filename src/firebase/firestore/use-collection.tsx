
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
 * Hook blindado para subscrição de coleções do Firestore.
 * Utiliza comparação profunda dos dados para evitar ciclos de renderização.
 */
export function useCollection<T = any>(
    targetRefOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");

  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        // Gera uma chave estável baseada na estrutura da query
        const internalQuery = (targetRefOrQuery as any)._query;
        return internalQuery?.path?.toString() || JSON.stringify(internalQuery || "static");
    } catch (e) {
        return "dynamic_query";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!targetRefOrQuery || !queryKey) {
      setData(null);
      setIsLoading(false);
      return;
    }

    // Só reinicia o carregamento se a query mudou de fato
    setIsLoading(true);

    const unsubscribe = onSnapshot(
      targetRefOrQuery,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        // Comparação profunda para quebrar loops de renderização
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
