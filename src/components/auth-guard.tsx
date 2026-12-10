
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
    if (!isUserLoading && !user && !redirectingRef.current) {
        redirectingRef.current = true;
        router.replace('/login');
    }
  }, [user, isUserLoading, router]);

  // Renderiza um loader centralizado enquanto verifica o estado
  if (isUserLoading || (!user && redirectingRef.current)) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground animate-pulse">A verificar autenticação...</p>
        </div>
      </div>
    );
  }

  // Só renderiza os filhos se houver um utilizador autenticado
  if (user) {
    return <>{children}</>;
  }

  return null;
}
