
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
 * Hook robusto para coleções do Firestore. 
 * Garante estabilidade contra re-renderizações do componente pai.
 */
export function useCollection<T = any>(
  targetRefOrQuery: Query<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  const [state, setState] = useState<UseCollectionResult<T>>({
    data: null,
    isLoading: false,
    error: null,
  });
  
  const lastDataHashRef = useRef<string>("");
  const activeQueryHashRef = useRef<string | null>(null);

  // Calcula um hash de identidade da consulta para detectar mudanças reais de parâmetros
  const queryHash = useMemo(() => {
    if (!targetRefOrQuery) return null;
    try {
        const q = (targetRefOrQuery as any);
        // Tenta extrair informações de caminho e filtros do objeto de consulta interno
        const path = q.path || (q._query?.path?.segments?.join('/')) || "dynamic";
        const filtersStr = q._query?.filters ? JSON.stringify(q._query.filters) : "";
        const ordersStr = q._query?.explicitOrderBy ? JSON.stringify(q._query.explicitOrderBy) : "";
        return `${path}|${filtersStr}|${ordersStr}`;
    } catch (e) {
        // Fallback para uma chave única caso o objeto mude (menos estável mas seguro)
        return null;
    }
  }, [targetRefOrQuery]);

  useEffect(() => {
    // Se não houver consulta, limpa o estado
    if (!targetRefOrQuery || !queryHash) {
        if (state.data !== null || state.isLoading) {
            setState({ data: null, isLoading: false, error: null });
        }
        activeQueryHashRef.current = null;
        lastDataHashRef.current = "";
        return;
    }

    // Se a consulta for a mesma (mesmo caminho e filtros), ignora a mudança de referência
    if (queryHash === activeQueryHashRef.current) return;

    activeQueryHashRef.current = queryHash;
    
    // Inicia o carregamento apenas se não houver dados prévios para evitar flickering
    setState(prev => prev.isLoading ? prev : { ...prev, isLoading: true, error: null });
    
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
              path: queryHash,
            }));
        }
        setState({ data: null, isLoading: false, error: err });
      }
    );

    return () => unsubscribe();
  }, [queryHash]); // Depende apenas do hash estável

  return state;
}
