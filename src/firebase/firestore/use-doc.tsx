
'use client';
    
import { useState, useEffect, useRef } from 'react';
import {
  DocumentReference,
  onSnapshot,
  DocumentData,
  FirestoreError,
  DocumentSnapshot,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

type WithId<T> = T & { id: string };

export interface UseDocResult<T> {
  data: WithId<T> | null;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Hook to subscribe to a single Firestore document.
 * Prevents loops by using stable path references.
 */
export function useDoc<T = any>(
  memoizedDocRef: DocumentReference<DocumentData> | null | undefined,
): UseDocResult<T> {
  const [state, setState] = useState<UseDocResult<T>>({
    data: null,
    isLoading: !!memoizedDocRef,
    error: null
  });
  
  const lastDataHashRef = useRef<string>("");
  const activePathRef = useRef<string | null>(null);
  const docPath = memoizedDocRef?.path || null;

  useEffect(() => {
    if (!docPath || !memoizedDocRef) {
      if (state.data !== null || state.isLoading) {
        setState({ data: null, isLoading: false, error: null });
      }
      activePathRef.current = null;
      lastDataHashRef.current = "";
      return;
    }

    if (docPath === activePathRef.current) return;
    activePathRef.current = docPath;

    if (!state.data) {
        setState(prev => prev.isLoading ? prev : { ...prev, isLoading: true, error: null });
    }

    const unsubscribe = onSnapshot(
      memoizedDocRef,
      (snapshot: DocumentSnapshot<DocumentData>) => {
        if (snapshot.exists()) {
          const docData = { ...(snapshot.data() as T), id: snapshot.id };
          const currentHash = JSON.stringify(docData);
          
          if (currentHash !== lastDataHashRef.current) {
              lastDataHashRef.current = currentHash;
              setState({ data: docData, isLoading: false, error: null });
          } else {
              setState(prev => prev.isLoading ? { ...prev, isLoading: false } : prev);
          }
        } else {
          setState({ data: null, isLoading: false, error: null });
          lastDataHashRef.current = "";
        }
      },
      (err: FirestoreError) => {
        if (err.code === 'permission-denied') {
            errorEmitter.emit('permission-error', new FirestorePermissionError({
                operation: 'get',
                path: docPath,
            }));
        }
        setState(prev => ({ ...prev, isLoading: false, error: err }));
      }
    );

    return () => unsubscribe();
  }, [docPath, memoizedDocRef]);

  return state;
}
