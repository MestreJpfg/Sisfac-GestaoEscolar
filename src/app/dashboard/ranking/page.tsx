'use client';

import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Award, Medal, Trophy } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import StudentRankingView from '@/components/student-ranking-view';
import { NotificationCenter } from '@/components/notification-center';

export default function RankingPage() {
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
                                    <Trophy className="h-5 w-5 text-primary" />
                                </div>
                                <h1 className="text-lg font-bold tracking-tight hidden sm:block">Painel de Excelência Académica</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-3">
                            <nav className="flex items-center space-x-1">
                                <NotificationCenter />
                                <ThemeToggle />
                                <UserNav />
                            </nav>
                        </div>
                    </div>
                </header>

                <main className="flex-1 py-10">
                    <div className="container px-4">
                        <div className="mb-10 text-center space-y-2">
                            <Badge variant="outline" className="text-[10px] font-black uppercase tracking-[0.3em] border-primary/20 text-primary px-4 py-1">
                                Quadros de Honra
                            </Badge>
                            <h2 className="text-4xl font-black uppercase tracking-tighter">Ranking de Desempenho</h2>
                            <p className="text-muted-foreground text-sm max-w-2xl mx-auto">
                                Reconhecendo o esforço e a dedicação dos alunos que atingiram as melhores médias no ciclo letivo atual.
                            </p>
                        </div>
                        
                        <div className="max-w-5xl mx-auto">
                            <StudentRankingView />
                        </div>
                    </div>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}
