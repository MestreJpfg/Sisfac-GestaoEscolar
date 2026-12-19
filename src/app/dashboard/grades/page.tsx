
'use client';

import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, TrendingUp } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import GradesManager from '@/components/grades-manager';

export default function GradesPage() {
    const router = useRouter();
    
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
                       <GradesManager />
                    </div>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}
