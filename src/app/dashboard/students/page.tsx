
'use client';

import { useState, useEffect, useMemo } from 'react';
import AuthGuard from "@/components/auth-guard";
import StudentDataView from '@/components/student-data-view';
import ExStudentDataView from '@/components/ex-student-data-view';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { UserNav } from '@/components/user-nav';
import AppFooter from '@/components/app-footer';
import { useRouter } from 'next/navigation';
import FileUploaderSheet from '@/components/file-uploader-sheet';
import { ArrowLeft, Users, UserMinus, RefreshCcw, GraduationCap, Loader2 } from 'lucide-react';
import { NotificationCenter } from '@/components/notification-center';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFirestore } from '@/firebase';
import { collection, getCountFromServer } from 'firebase/firestore';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function StudentsPage() {
  const router = useRouter();
  const firestore = useFirestore();
  
  const [counts, setCounts] = useState({ ativos: 0, inativos: 0 });
  const [isLoadingCounts, setIsLoadingCounts] = useState(true);

  useEffect(() => {
    const fetchCounts = async () => {
      if (!firestore) return;
      try {
        const [ativosSnap, inativosSnap] = await Promise.all([
          getCountFromServer(collection(firestore, 'alunos')),
          getCountFromServer(collection(firestore, 'exalunos'))
        ]);
        setCounts({
          ativos: ativosSnap.data().count,
          inativos: inativosSnap.data().count
        });
      } catch (error) {
        console.error("Error fetching counts:", error);
      } finally {
        setIsLoadingCounts(false);
      }
    };
    fetchCounts();
  }, [firestore]);

  const onUploadSuccess = () => {
    // Recarregar contagens após upload
    setIsLoadingCounts(true);
    const fetchCounts = async () => {
      if (!firestore) return;
      const [ativosSnap, inativosSnap] = await Promise.all([
          getCountFromServer(collection(firestore, 'alunos')),
          getCountFromServer(collection(firestore, 'exalunos'))
      ]);
      setCounts({ ativos: ativosSnap.data().count, inativos: inativosSnap.data().count });
      setIsLoadingCounts(false);
    };
    fetchCounts();
  };

  return (
    <AuthGuard>
        <div className="flex min-h-screen flex-col bg-background">
            <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container flex h-16 items-center space-x-4 sm:justify-between sm:space-x-0">
                <div className="flex items-center gap-2 md:gap-4">
                    <Button variant="outline" size="icon" onClick={() => router.push('/dashboard')} className="shrink-0">
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center gap-2">
                        <div className="bg-primary/10 p-1.5 rounded-md hidden sm:block">
                            <Users className="h-5 w-5 text-primary" />
                        </div>
                        <h1 className="text-lg md:text-xl font-bold tracking-tight text-foreground hidden sm:block">Gestão de Alunos</h1>
                    </div>
                </div>
                <div className="flex flex-1 items-center justify-end space-x-4">
                    <nav className="flex items-center space-x-2">
                        <FileUploaderSheet onUploadSuccess={onUploadSuccess} isPrimaryAction={true} />
                        <NotificationCenter />
                        <ThemeToggle />
                        <UserNav />
                    </nav>
                </div>
            </div>
            </header>

            <main className="flex-1 py-8">
                <div className="container px-4 md:px-8">
                  {/* Dashboard Rico de Indicadores no topo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                      <StatBox 
                        icon={Users} 
                        label="Alunos Ativos" 
                        value={counts.ativos} 
                        loading={isLoadingCounts} 
                        color="text-primary" 
                        border="border-primary/20"
                      />
                      <StatBox 
                        icon={GraduationCap} 
                        label="Histórico / Ex-Alunos" 
                        value={counts.inativos} 
                        loading={isLoadingCounts} 
                        color="text-orange-500" 
                        border="border-orange-500/20"
                      />
                  </div>

                  <Tabs defaultValue="ativos" className="w-full">
                    <div className="flex flex-col sm:flex-row justify-between items-center mb-8 gap-4">
                        <TabsList className="grid w-full sm:w-[400px] grid-cols-2">
                          <TabsTrigger value="ativos" className="flex items-center gap-2">
                            <Users className="h-4 w-4" />
                            <span>Ativos</span>
                          </TabsTrigger>
                          <TabsTrigger value="exalunos" className="flex items-center gap-2">
                            <UserMinus className="h-4 w-4" />
                            <span>Histórico</span>
                          </TabsTrigger>
                        </TabsList>
                        
                        <div className="text-xs text-muted-foreground flex items-center gap-2">
                            <RefreshCcw className="h-3 w-3 animate-spin-slow" />
                            Sincronizado em tempo real
                        </div>
                    </div>
                    
                    <TabsContent value="ativos" className="animate-in fade-in-50 slide-in-from-bottom-2 duration-300">
                      <StudentDataView />
                    </TabsContent>
                    
                    <TabsContent value="exalunos" className="animate-in fade-in-50 slide-in-from-bottom-2 duration-300">
                      <ExStudentDataView />
                    </TabsContent>
                  </Tabs>
                </div>
            </main>
            <AppFooter />
        </div>
    </AuthGuard>
  );
}

function StatBox({ icon: Icon, label, value, loading, color, border }: { icon: any, label: string, value: number, loading: boolean, color: string, border: string }) {
    return (
        <Card className={cn("border bg-card shadow-sm overflow-hidden relative", border)}>
            <div className={cn("absolute top-0 left-0 w-1 h-full", color.replace('text', 'bg'))}></div>
            <CardContent className="p-6 flex items-center gap-6">
                <div className={cn("p-4 rounded-xl bg-muted/50 shadow-inner", color)}>
                    <Icon className="h-8 w-8" />
                </div>
                <div>
                    <p className="text-[10px] font-black uppercase text-muted-foreground tracking-[0.2em] mb-1">{label}</p>
                    <div className="flex items-center gap-2">
                        {loading ? <Loader2 className="h-6 w-6 animate-spin opacity-20" /> : <span className="text-3xl font-black tracking-tight">{value}</span>}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
