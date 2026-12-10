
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
 * Hook to subscribe to a Firestore collection or query.
 * Uses a stable path-based key to prevent infinite re-render loops.
 */
export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [state, setState] = useState<UseCollectionResult<T>>({
    data: null,
    isLoading: !!targetRefOrQuery,
    error: null,
  });
  
  // Keep track of the last data and query to avoid redundant state updates
  const lastDataHashRef = useRef<string>("");
  const activeQueryIdentityRef = useRef<string | null>(null);

  // Generate a stable identity for the query
  const queryIdentity = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        // Use the internal path or query segments to identify the query
        const q = (targetRefOrQuery as any);
        return q.path || (q._query?.path?.segments?.join('/')) || "dynamic-query";
    } catch (e) {
        return "unknown-query";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    // Reset state if query is removed
    if (!targetRefOrQuery || !queryIdentity) {
        if (state.data !== null || state.isLoading) {
            setState({ data: null, isLoading: false, error: null });
        }
        activeQueryIdentityRef.current = null;
        lastDataHashRef.current = "";
        return;
    }

    // Don't restart the subscription if it's the same query identity
    if (queryIdentity === activeQueryIdentityRef.current) return;
    activeQueryIdentityRef.current = queryIdentity;
    
    // Only set loading if we don't already have data to prevent flashing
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
        
        // Deep comparison using stringification to prevent loop-triggering updates
        const currentHash = JSON.stringify(results);
        if (currentHash !== lastDataHashRef.current) {
            lastDataHashRef.current = currentHash;
            setState({ data: results, isLoading: false, error: null });
        } else {
            // Data is the same, just clear loading if it was true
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
