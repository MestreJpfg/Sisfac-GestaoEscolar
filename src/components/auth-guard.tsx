
'use client';

import { useUser } from '@/firebase';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useUser();
  const router = useRouter();
  const redirectingRef = useRef(false);

  useEffect(() => {
    // If auth state is resolved and no user exists, redirect to login
    if (!isUserLoading && !user && !redirectingRef.current) {
        redirectingRef.current = true;
        router.replace('/login');
    }
  }, [user, isUserLoading, router]);

  // Centralized loader while checking authentication
  if (isUserLoading || (!user && redirectingRef.current)) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 text-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="space-y-1">
                <p className="font-bold text-lg">Acesso Restrito</p>
                <p className="text-sm text-muted-foreground animate-pulse">A verificar as suas credenciais...</p>
            </div>
        </div>
      </div>
    );
  }

  // Only render children if user is authenticated
  if (user) {
    return <>{children}</>;
  }

  return null;
}
