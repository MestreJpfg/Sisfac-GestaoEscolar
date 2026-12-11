'use client';

import { useMemo } from 'react';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';

/**
 * Hook centralizado para gestão de permissões em todo o sistema.
 * Unifica a lógica de Master Admin, Administradores por perfil e permissões customizadas.
 */
export function usePermissions() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();

  // E-mails que têm acesso total irrestrito (Master Admins)
  const MASTER_ADMIN_EMAILS = useMemo(() => [
    'mestrejpfg@gmail.com',
    'fortalezaem@gmail.com',
    'mestrejp@hotmail.com'
  ], []);

  const userDocRef = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return doc(firestore, 'users', user.uid);
  }, [user, firestore]);

  const { data: userProfile, isLoading: isProfileLoading } = useDoc(userDocRef);

  const profileDocRef = useMemoFirebase(() => {
    if (!userProfile?.profileId || !firestore) return null;
    return doc(firestore, 'profiles', userProfile.profileId);
  }, [userProfile, firestore]);

  const { data: profileDetails, isLoading: isProfileDetailsLoading } = useDoc(profileDocRef);

  const isLoading = isUserLoading || isProfileLoading || isProfileDetailsLoading;

  const isMasterAdmin = useMemo(() => {
    if (!user?.email) return false;
    return MASTER_ADMIN_EMAILS.includes(user.email.toLowerCase());
  }, [user, MASTER_ADMIN_EMAILS]);

  const isAdmin = useMemo(() => {
    if (isMasterAdmin) return true;
    if (!userProfile) return false;
    return ['Administrador', 'Administrador(a)'].includes(userProfile.profileId);
  }, [isMasterAdmin, userProfile]);

  /**
   * Verifica se o utilizador tem uma permissão específica.
   * Suporta o mapeamento de 'view' para 'manage' para simplificação de UI.
   */
  const hasPermission = (permission: string) => {
    if (isAdmin) return true;
    if (!userProfile) return false;

    // Se pedirmos 'view:students', verificamos se tem 'manage:students'
    const normalizedPermission = permission.startsWith('view:') 
      ? permission.replace('view:', 'manage:') 
      : permission;

    const hasCustom = userProfile.customPermissions?.includes(normalizedPermission);
    const hasFromProfile = profileDetails?.permissions?.[normalizedPermission] === true;

    return hasCustom || hasFromProfile;
  };

  const permissions = useMemo(() => ({
    students: hasPermission('manage:students'),
    servidores: hasPermission('manage:cadastros'),
    attendance: hasPermission('manage:attendance'),
    grades: hasPermission('manage:grades'),
    occurrences: hasPermission('manage:occurrences'),
    transcript: hasPermission('manage:transcript'),
    migration: hasPermission('manage:migration'),
    database: hasPermission('manage:database'),
    announcements: hasPermission('manage:announcements'),
    users: hasPermission('manage:users'),
  }), [isAdmin, userProfile, profileDetails]);

  return {
    user,
    userProfile,
    profileDetails,
    isAdmin,
    isMasterAdmin,
    permissions,
    isLoading,
    hasPermission
  };
}
