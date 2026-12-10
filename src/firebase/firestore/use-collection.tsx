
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

export function useCollection<T = any>(
    targetRefOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!!targetRefOrQuery);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const lastQueryKey = useRef<string>("");

  useEffect(() => {
    if (!targetRefOrQuery) {
      setData(null);
      setError(null);
      setIsLoading(false);
      lastQueryKey.current = "";
      return;
    }

    // Gerar uma chave de identidade para a query para evitar loops de referência
    const currentQueryKey = (targetRefOrQuery as any)._query ? 
        JSON.stringify((targetRefOrQuery as any)._query) : 
        (targetRefOrQuery as any).path || "custom-query";

    if (currentQueryKey !== lastQueryKey.current) {
        setIsLoading(true);
        lastQueryKey.current = currentQueryKey;
    }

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
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [targetRefOrQuery]);

  return { data, isLoading, error };
}
