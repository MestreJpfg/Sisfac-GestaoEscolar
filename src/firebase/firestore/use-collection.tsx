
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
  const activeQueryIdentityRef = useRef<string | null>(null);

  const queryIdentity = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        return q.path || (q._query?.path?.segments?.join('/')) || "dynamic-query";
    } catch (e) {
        return "unknown-query";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!targetRefOrQuery || !queryIdentity) {
        if (state.data !== null || state.isLoading) {
            setState({ data: null, isLoading: false, error: null });
        }
        activeQueryIdentityRef.current = null;
        lastDataHashRef.current = "";
        return;
    }

    if (queryIdentity === activeQueryIdentityRef.current) return;
    activeQueryIdentityRef.current = queryIdentity;
    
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
              path: queryIdentity,
            }));
        }
        setState(prev => ({ ...prev, isLoading: false, error: err }));
      }
    );

    return () => unsubscribe();
  }, [queryIdentity, targetRefOrQuery]); 

  return state;
}
