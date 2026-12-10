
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
 * A robust hook for subscribing to Firestore collections.
 * Uses stable identity keys and deep data comparison to prevent infinite render loops.
 */
export function useCollection<T = any>(
    targetRefOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const lastQueryKeyRef = useRef<string | null>(null);

  // Generate a stable, deterministic key for the query to prevent effect re-runs
  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        const path = q.path?.toString() || q._query?.path?.toString() || "static_ref";
        // Stringify filters to detect actual changes in query structure
        const filters = q._query?.filters ? JSON.stringify(q._query.filters) : "";
        return `${path}|${filters}`;
    } catch (e) {
        // Fallback for unexpected query structures
        return "dynamic_query_" + (targetRefOrQuery as any).path?.toString();
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    // If no query is provided, reset states and early return
    if (!targetRefOrQuery || !queryKey) {
      if (data !== null) setData(null);
      if (isLoading !== false) setIsLoading(false);
      lastQueryKeyRef.current = null;
      return;
    }

    // Critical: Only proceed if the query target has actually changed
    if (queryKey === lastQueryKeyRef.current) {
        return;
    }
    lastQueryKeyRef.current = queryKey;

    // Start listening
    const unsubscribe = onSnapshot(
      targetRefOrQuery,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        // Deep equality check using JSON hash to prevent state updates on identical data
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
        
        if (err.code === 'permission-denied') {
            errorEmitter.emit('permission-error', contextualError);
        }
      }
    );

    return () => unsubscribe();
  }, [queryKey, targetRefOrQuery]); 

  return { data, isLoading, error };
}
