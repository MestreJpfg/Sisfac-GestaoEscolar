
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
 * Hook blindado para subscrição de documento único.
 * Evita loops de re-renderização através de comparação profunda do conteúdo.
 */
export function useDoc<T = any>(
  memoizedDocRef: DocumentReference<DocumentData> | null | undefined,
): UseDocResult<T> {
  const [data, setData] = useState<WithId<T> | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const lastPathRef = useRef<string>("");
  const lastDataHashRef = useRef<string>("");

  useEffect(() => {
    if (!memoizedDocRef) {
      setData(prev => prev === null ? null : null);
      setIsLoading(false);
      return;
    }

    const currentPath = memoizedDocRef.path;
    if (currentPath === lastPathRef.current) return;
    
    lastPathRef.current = currentPath;
    setIsLoading(true);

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
          setData(null);
          lastDataHashRef.current = "";
        }
        setError(null);
        setIsLoading(false);
      },
      (error: FirestoreError) => {
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: currentPath,
        });
        setError(contextualError);
        setData(null);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [memoizedDocRef]);

  return { data, isLoading, error };
}
