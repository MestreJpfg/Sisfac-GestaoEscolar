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
 * Hook blindado para subscrição de coleções do Firestore.
 * Utiliza chaves de identidade estáveis para evitar loops de renderização.
 */
export function useCollection<T = any>(
    targetRefOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [data, setData] = useState<WithId<T>[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const lastDataHashRef = useRef<string>("");
  const lastQueryKeyRef = useRef<string | null>(null);

  // Calcula uma chave única e estável para a consulta
  const queryKey = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        // Tenta extrair o caminho ou a estrutura da query de forma determinística
        const path = q.path?.toString() || q._query?.path?.toString() || "static_ref";
        const filters = q._query?.filters ? JSON.stringify(q._query.filters) : "";
        return `${path}|${filters}`;
    } catch (e) {
        return "dynamic_query_" + Math.random();
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    if (!targetRefOrQuery || !queryKey) {
      if (data !== null) setData(null);
      if (isLoading !== false) setIsLoading(false);
      lastQueryKeyRef.current = null;
      return;
    }

    // Se a query mudou, apenas atualizamos a referência. 
    // O onSnapshot tratará do estado de forma assíncrona.
    if (queryKey !== lastQueryKeyRef.current) {
        lastQueryKeyRef.current = queryKey;
    }

    const unsubscribe = onSnapshot(
      targetRefOrQuery,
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
        if (isLoading !== false) setIsLoading(false);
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
        // Apenas emitir se for erro de permissão genuíno para evitar loops de UI
        if (err.code === 'permission-denied') {
            errorEmitter.emit('permission-error', contextualError);
        }
      }
    );

    return () => unsubscribe();
  }, [queryKey]); 

  return { data, isLoading, error };
}
