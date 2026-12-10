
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
  const [state, setState] = useState<UseCollectionResult<T>>({
    data: null,
    isLoading: !!targetRefOrQuery,
    error: null,
  });
  
  const lastDataHashRef = useRef<string>("");
  const activeQueryHashRef = useRef<string | null>(null);

  const queryHash = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        // Tenta criar uma chave de identidade baseada no caminho da coleção
        const path = q.path || (q._query?.path?.segments?.join('/')) || "dynamic";
        return path;
    } catch (e) {
        return null;
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!targetRefOrQuery || !queryHash) {
        if (state.data !== null || state.isLoading) {
            setState({ data: null, isLoading: false, error: null });
        }
        activeQueryHashRef.current = null;
        lastDataHashRef.current = "";
        return;
    }

    if (queryHash === activeQueryHashRef.current) return;
    activeQueryHashRef.current = queryHash;
    
    // Só altera para loading se não houver dados
    if (!state.data) {
        setState(prev => prev.isLoading ? prev : { ...prev, isLoading: true, error: null });
    }
    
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
            setState({ data: results, isLoading: false, error: null });
        } else {
            setState(prev => prev.isLoading ? { ...prev, isLoading: false } : prev);
        }
      },
      (err: FirestoreError) => {
        if (err.code === 'permission-denied') {
            errorEmitter.emit('permission-error', new FirestorePermissionError({
              operation: 'list',
              path: queryHash,
            }));
        }
        setState(prev => ({ ...prev, isLoading: false, error: err }));
      }
    );

    return () => unsubscribe();
  }, [queryHash]); 

  return state;
}
