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
 * Hook estável para subscrição de um documento do Firestore.
 * Previne loops monitorizando o caminho (path) em vez da referência do objeto.
 */
export function useDoc<T = any>(
  memoizedDocRef: DocumentReference<DocumentData> | null | undefined,
): UseDocResult<T> {
  const [data, setData] = useState<WithId<T> | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const activePathRef = useRef<string | null>(null);
  const docPath = memoizedDocRef?.path || null;

  useEffect(() => {
    if (!docPath) {
      if (data !== null) setData(null);
      if (isLoading !== false) setIsLoading(false);
      activePathRef.current = null;
      lastDataHashRef.current = "";
      return;
    }

    if (docPath === activePathRef.current) {
        return;
    }

    activePathRef.current = docPath;
    setIsLoading(true);

    const unsubscribe = onSnapshot(
      memoizedDocRef!,
      (snapshot: DocumentSnapshot<DocumentData>) => {
        if (snapshot.exists()) {
          const docData = { ...(snapshot.data() as T), id: snapshot.id };
          const currentHash = JSON.stringify(docData);
          
          if (currentHash !== lastDataHashRef.current) {
              lastDataHashRef.current = currentHash;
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
        if (err.code === 'permission-denied') {
            errorEmitter.emit('permission-error', contextualError);
        }
        setIsLoading(false);
      }
    );

    return () => {
        unsubscribe();
    };
  }, [docPath]); 

  return { data, isLoading, error };
}
