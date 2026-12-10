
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
  error: FirestoreError | Error | null;
}

/**
 * A robust hook for subscribing to a single Firestore document.
 * Uses path stability and deep data comparison to prevent infinite render loops.
 */
export function useDoc<T = any>(
  memoizedDocRef: DocumentReference<DocumentData> | null | undefined,
): UseDocResult<T> {
  const [data, setData] = useState<WithId<T> | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const lastDocPathRef = useRef<string | null>(null);
  const docPath = memoizedDocRef?.path || null;

  useEffect(() => {
    if (!memoizedDocRef || !docPath) {
      if (data !== null) setData(null);
      if (isLoading !== false) setIsLoading(false);
      lastDocPathRef.current = null;
      return;
    }

    // Critical: Only proceed if the document path has actually changed
    if (docPath === lastDocPathRef.current) {
        return;
    }
    lastDocPathRef.current = docPath;

    const unsubscribe = onSnapshot(
      memoizedDocRef,
      (snapshot: DocumentSnapshot<DocumentData>) => {
        if (snapshot.exists()) {
          const docData = { ...(snapshot.data() as T), id: snapshot.id };
          const currentDataHash = JSON.stringify(docData);
          
          if (currentDataHash !== lastDataHashRef.current) {
              lastDataHashRef.current = currentDataHash;
              setData(docData);
          }
        } else {
          if (data !== null) {
              setData(null);
              lastDataHashRef.current = "";
          }
        }
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: docPath,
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
  }, [docPath, memoizedDocRef]); 

  return { data, isLoading, error };
}
