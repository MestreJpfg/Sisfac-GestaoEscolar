
'use client';

import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, TrendingUp, ShieldAlert, Loader2 } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import GradesManager from '@/components/grades-manager';
import { usePermissions } from '@/hooks/use-permissions';

export default function GradesPage() {
    const router = useRouter();
    const { permissions, isLoading } = usePermissions();
    
    return (
        <AuthGuard>
            <div className="flex min-h-screen flex-col bg-background">
                <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                    <div className="container flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" onClick={() => router.push('/dashboard')}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div className="flex items-center gap-2">
                                <div className="bg-primary/10 p-1.5 rounded-md">
                                    <TrendingUp className="h-5 w-5 text-primary" />
                                </div>
                                <h1 className="text-lg font-bold tracking-tight hidden sm:block uppercase">Análise de Desempenho e Notas</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <nav className="flex items-center space-x-1">
                                <ThemeToggle />
                                <UserNav />
                            </nav>
                        </div>
                    </div>
                </header>

                <main className="flex-1 py-8">
                    <div className="container px-4">
                       {isLoading ? (
                           <div className="flex h-64 flex-col items-center justify-center space-y-4">
                               <Loader2 className="h-12 w-12 animate-spin text-primary" />
                               <p className="text-muted-foreground">A verificar permissões...</p>
                           </div>
                       ) : permissions.grades ? (
                           <GradesManager />
                       ) : (
                           <div className="flex h-96 flex-col items-center justify-center text-center space-y-4">
                               <div className="rounded-full bg-destructive/10 p-6">
                                   <ShieldAlert className="h-16 w-16 text-destructive" />
                               </div>
                               <h2 className="text-2xl font-bold">Acesso Negado</h2>
                               <p className="text-muted-foreground max-w-md">
                                   O seu perfil não tem permissão para gerir o lançamento de notas. 
                                   Contacte um administrador se acredita que isto é um erro.
                               </p>
                               <Button variant="outline" onClick={() => router.push('/dashboard')}>
                                   Voltar para a Dashboard
                               </Button>
                           </div>
                       )}
                    </div>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}
