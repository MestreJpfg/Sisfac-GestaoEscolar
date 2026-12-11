'use client';

import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, GitBranch, Undo2, AlertCircle } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import MigrationTool from '@/components/migration-tool';
import RevertGraduationTool from '@/components/revert-graduation-tool';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function MigrationPage() {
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
                                    <GitBranch className="h-5 w-5 text-primary" />
                                </div>
                                <h1 className="text-lg font-bold tracking-tight hidden sm:block">Anos Letivos e Transições</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <ThemeToggle />
                            <UserNav />
                        </div>
                    </div>
                </header>

                <main className="flex-1 py-12 px-4">
                    <div className="container max-w-5xl space-y-10">
                        <Alert variant="destructive" className="bg-destructive/5 border-destructive/20 text-destructive shadow-sm">
                            <AlertCircle className="h-5 w-5" />
                            <AlertTitle className="font-black uppercase text-xs tracking-widest">Atenção Crítica</AlertTitle>
                            <AlertDescription className="text-sm font-medium">
                                Estas ferramentas realizam alterações em massa na base de dados de alunos. 
                                Certifique-se de que exportou uma cópia de segurança antes de prosseguir com qualquer migração.
                            </AlertDescription>
                        </Alert>

                        <div className="space-y-6">
                            <div className="flex items-center gap-3 border-b pb-4">
                                <div className="h-8 w-1.5 bg-primary rounded-full"></div>
                                <h2 className="text-2xl font-black uppercase tracking-tight">Migração de Ciclo Escolar</h2>
                            </div>
                            <MigrationTool fromYear={new Date().getFullYear() - 1} toYear={new Date().getFullYear()} />
                        </div>
                       
                        <div className="space-y-6">
                            <div className="flex items-center gap-3 border-b pb-4">
                                <div className="h-8 w-1.5 bg-destructive rounded-full"></div>
                                <h2 className="text-2xl font-black uppercase tracking-tight">Manutenção de Formados</h2>
                            </div>
                            <Card className="border-destructive/10">
                                <CardHeader className="bg-muted/10 border-b">
                                    <CardTitle className="flex items-center gap-2 text-lg uppercase font-black tracking-tight text-destructive">
                                        <Undo2 className="h-5 w-5" />
                                        Reverter Formatura de Turma
                                    </CardTitle>
                                    <CardDescription className="text-xs font-bold uppercase text-muted-foreground">
                                        Mover alunos da base de "Ex-Alunos" de volta para "Alunos Ativos".
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    <RevertGraduationTool />
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}

