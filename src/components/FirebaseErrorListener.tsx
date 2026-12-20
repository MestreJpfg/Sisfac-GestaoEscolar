'use client';

import { useState, useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useAuth } from '@/firebase';

/**
 * An invisible component that listens for globally emitted 'permission-error' events.
 * It throws any received error to be caught by Next.js's global-error.tsx.
 */
export function FirebaseErrorListener() {
  const auth = useAuth();
  const [error, setError] = useState<FirestorePermissionError | null>(null);

  useEffect(() => {
    const handleError = (error: FirestorePermissionError) => {
      // Solo capturamos el error si el usuario todavía parece estar autenticado.
      // Si el usuario es nulo, es probable que estemos en medio de un logout.
      if (auth.currentUser) {
        setError(error);
      }
    };

    errorEmitter.on('permission-error', handleError);

    return () => {
      errorEmitter.off('permission-error', handleError);
    };
  }, [auth]);

  // Si el usuario se desconecta, limpiamos cualquier error pendiente para evitar falsos positivos
  useEffect(() => {
    if (!auth.currentUser) {
      setError(null);
    }
  }, [auth.currentUser]);

  // Solo lanzamos el error si todavía tenemos un usuario (evita crash en logout)
  if (error && auth.currentUser) {
    throw error;
  }

  return null;
}
