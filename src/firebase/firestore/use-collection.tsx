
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
 * Hook blindado contra referências instáveis.
 * Verifica a igualdade estrutural da consulta antes de reiniciar a subscrição.
 */
export function useCollection<T = any>(
    targetRefOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  // Ref para rastrear o caminho e filtros da consulta para evitar loops
  const lastQueryKeyRef = useRef<string>("");

  useEffect(() => {
    if (!targetRefOrQuery) {
      if (data !== null) setData(null);
      setIsLoading(false);
      return;
    }

    // Gerar uma chave de consulta baseada apenas no caminho estrutural do Firestore
    // Isso ignora se o objeto de consulta foi recriado mas aponta para o mesmo local.
    const queryKey = (targetRefOrQuery as any)._query?.path?.toString() || "static_query";
    
    if (queryKey === lastQueryKeyRef.current) {
        return; 
    }
    
    lastQueryKeyRef.current = queryKey;
    setIsLoading(true);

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
          path: queryKey,
        });
        setError(contextualError);
        setData(null);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => {
        unsubscribe();
    };
  }, [targetRefOrQuery]);

  return { data, isLoading, error };
}
