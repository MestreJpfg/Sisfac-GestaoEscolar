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

const EMPTY_ARRAY: any[] = [];

/**
 * Hook blindado para subscrição de coleções do Firestore.
 * Utiliza referências persistentes para evitar loops de renderização.
 */
export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!!targetRefOrQuery);
  const [error, setError] = useState<Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const activeQueryKeyRef = useRef<string | null>(null);

  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        // Tenta extrair o caminho de forma segura
        const path = q.path || (q._query?.path?.segments?.join('/')) || "dynamic_query";
        return path;
    } catch (e) {
        return "dynamic_query";
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!queryKey) {
        if (data !== null) setData(null);
        if (isLoading !== false) setIsLoading(false);
        activeQueryKeyRef.current = null;
        return;
    }

    // Se a chave da consulta não mudou, não reinicia o listener
    if (queryKey === activeQueryKeyRef.current) {
        return;
    }

    activeQueryKeyRef.current = queryKey;
    // Não chamamos setIsLoading(true) aqui para evitar o loop imediato se o componente re-renderizar
    
    const unsubscribe = onSnapshot(
      targetRefOrQuery!,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        
        const currentDataHash = JSON.stringify(results);
        if (currentDataHash !== lastDataHashRef.current) {
            lastDataHashRef.current = currentDataHash;
            setData(results);
        }
        
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: queryKey,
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
  }, [queryKey, targetRefOrQuery]); 

  return { data, isLoading, error };
}
