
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

export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const activeQueryKeyRef = useRef<string | null>(null);

  // Calcula uma chave única baseada no caminho e filtros para evitar loops por mudança de referência de objeto
  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        const path = q.path || (q._query?.path?.segments?.join('/')) || "dynamic";
        // Stringify filters safely to detect actual changes in the query logic
        const filtersStr = q._query?.filters ? JSON.stringify(q._query.filters, (k, v) => typeof v === 'function' ? undefined : v) : "";
        return `${path}|${filtersStr}`;
    } catch (e) {
        return "stable_query_key";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!queryKey || !targetRefOrQuery) {
        if (data !== null) setData(null);
        if (isLoading !== false) setIsLoading(false);
        activeQueryKeyRef.current = null;
        lastDataHashRef.current = "";
        return;
    }

    // Se a chave for a mesma, não reiniciamos a subscrição nem o loading
    if (queryKey === activeQueryKeyRef.current) return;

    activeQueryKeyRef.current = queryKey;
    
    // Apenas definimos loading se não tivermos dados prévios para evitar flickering
    if (!data) setIsLoading(true);
    
    const unsubscribe = onSnapshot(
      targetRefOrQuery,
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
        if (err.code === 'permission-denied') {
            errorEmitter.emit('permission-error', new FirestorePermissionError({
              operation: 'list',
              path: queryKey,
            }));
        }
        setError(err);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [queryKey]); // Depende apenas da chave estável

  return { data, isLoading, error };
}
