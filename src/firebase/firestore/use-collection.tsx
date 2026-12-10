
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
 * Hook to subscribe to a Firestore collection or query with stability checks to prevent re-render loops.
 */
export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [state, setState] = useState<UseCollectionResult<T>>({
    data: null,
    isLoading: !!targetRefOrQuery,
    error: null,
  });
  
  const activeQueryIdentityRef = useRef<string | null>(null);

  // Generate a stable key for the query to prevent redundant subscriptions
  const queryIdentity = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        // Combine path and query parameters if available
        const path = q.path || (q._query?.path?.segments?.join('/')) || "query";
        const queryParams = q._query ? JSON.stringify(q._query.filters || []) + JSON.stringify(q._query.explicitOrderBy || []) : "";
        return `${path}|${queryParams}`;
    } catch (e) {
        return "dynamic-query";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!targetRefOrQuery || !queryIdentity) {
        if (state.data !== null || state.isLoading) {
            setState({ data: null, isLoading: false, error: null });
        }
        activeQueryIdentityRef.current = null;
        return;
    }

    // CRITICAL: Prevent re-subscribing and resetting loading state if the query is logically the same
    if (queryIdentity === activeQueryIdentityRef.current) return;
    activeQueryIdentityRef.current = queryIdentity;
    
    // Only set loading to true if we don't have data yet
    setState(prev => prev.isLoading ? prev : { ...prev, isLoading: true, error: null });
    
    const unsubscribe = onSnapshot(
      targetRefOrQuery,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        setState({ data: results, isLoading: false, error: null });
      },
      (err: FirestoreError) => {
        console.error("useCollection error:", err);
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
