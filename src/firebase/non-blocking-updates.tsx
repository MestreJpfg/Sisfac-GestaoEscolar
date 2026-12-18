'use client';
    
import {
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  CollectionReference,
  DocumentReference,
  SetOptions,
  WriteBatch,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import {FirestorePermissionError} from '@/firebase/errors';

/**
 * Commits a Firestore WriteBatch and handles potential permission errors non-blockingly.
 * @param batch The WriteBatch to commit.
 * @param entityPath A string representing the primary entity path for error reporting (e.g., 'alunos').
 */
export function commitBatchNonBlocking(batch: WriteBatch, entityPath: string) {
  batch.commit().catch(error => {
    if (error.code === 'permission-denied') {
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: entityPath,
          operation: 'write',
        })
      );
    } else {
      console.warn("Firestore non-blocking batch commit error:", error);
    }
  });
}


/**
 * Initiates a setDoc operation for a document reference.
 * Does NOT await the write operation internally.
 */
export function setDocumentNonBlocking(docRef: DocumentReference, data: any, options?: SetOptions) {
  const operation = (options && 'merge' in options && options.merge) ? 'update' : 'create';

  setDoc(docRef, data, options || {}).catch(error => {
    if (error.code === 'permission-denied') {
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: docRef.path,
          operation: operation,
          requestResourceData: data,
        })
      );
    } else {
      console.warn("Firestore non-blocking setDoc error:", error);
    }
  });
}


/**
 * Initiates an addDoc operation for a collection reference.
 * Does NOT await the write operation internally.
 */
export function addDocumentNonBlocking(colRef: CollectionReference, data: any) {
  return addDoc(colRef, data).catch(error => {
    if (error.code === 'permission-denied') {
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: colRef.path,
          operation: 'create',
          requestResourceData: data,
        })
      );
    } else {
      console.warn("Firestore non-blocking addDoc error:", error);
    }
  });
}


/**
 * Initiates an updateDoc operation for a document reference.
 * Does NOT await the write operation internally.
 */
export function updateDocumentNonBlocking(docRef: DocumentReference, data: any) {
  updateDoc(docRef, data).catch(error => {
    if (error.code === 'permission-denied') {
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: docRef.path,
          operation: 'update',
          requestResourceData: data,
        })
      );
    } else {
      console.warn("Firestore non-blocking updateDoc error:", error);
    }
  });
}


/**
 * Initiates a deleteDoc operation for a document reference.
 * Does NOT await the write operation internally.
 */
export function deleteDocumentNonBlocking(docRef: DocumentReference) {
  deleteDoc(docRef).catch(error => {
    if (error.code === 'permission-denied') {
      errorEmitter.emit(
        'permission-error',
        new FirestorePermissionError({
          path: docRef.path,
          operation: 'delete',
        })
      );
    } else {
      console.warn("Firestore non-blocking deleteDoc error:", error);
    }
  });
}
