
'use client';

import { useMemo, useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useUser, useFirestore, useCollection } from '@/firebase';
import { collection, query, doc, orderBy, limit, getCountFromServer, getDocs } from 'firebase/firestore';
import { 
  Loader2, Users, Megaphone, CalendarCheck, 
  NotebookText, Gamepad2, History, ShieldAlert, 
  Briefcase, LayoutGrid, FileText, GitBranch, Database, GripVertical,
  Award, UserCog, LayoutTemplate, LayoutList, Layout
} from 'lucide-react';
import { UserNav } from '@/components/user-nav';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import AuthGuard from '@/components/auth-guard';
import AppFooter from '@/components/app-footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { NotificationCenter } from '@/components/notification-center';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { usePermissions } from '@/hooks/use-permissions';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// DND Kit Imports
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { SortableStatCard } from '@/components/sortable-stat-card';

type CardId = 'students' | 'attendance' | 'occurrences' | 'classes' | 'transcript' | 'database' | 'ranking';
export type DashboardLayoutMode = 'compact' | 'default' | 'detailed';

export default function DashboardPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const router = useRouter();
  const { permissions, userProfile, isLoading: isPermissionsLoading } = usePermissions();

  const [isMounted, setIsMounted] = useState(false);
  const [studentCount, setStudentCount] = useState<number | string>('...');
  const [occurrenceCount, setOccurrenceCount] = useState<number | string>('...');
  const [cardOrder, setCardOrder] = useState<CardId[]>(['students', 'attendance', 'ranking', 'occurrences', 'classes', 'transcript', 'database']);
  const [layoutMode, setLayoutMode] = useState<DashboardLayoutMode>('default');

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Carregar preferências salvas do utilizador
  useEffect(() => {
    if (userProfile?.dashboardOrder) {
        setCardOrder(userProfile.dashboardOrder as CardId[]);
    }
    if (userProfile?.dashboardLayout) {
        setLayoutMode(userProfile.dashboardLayout as DashboardLayoutMode);
    }
  }, [userProfile]);

  const changeLayout = (mode: DashboardLayoutMode) => {
    setLayoutMode(mode);
    if (firestore && user) {
        const userRef = doc(firestore, 'users', user.uid);
        setDocumentNonBlocking(userRef, { dashboardLayout: mode }, { merge: true });
    }
  };

  // 1. Buscar Ocorrências Recentes
  const occurrencesQuery = useMemo(() => {
    if (!firestore || !permissions.occurrences) return null;
    return query(collection(firestore, 'ocorrencias'), orderBy('lastUpdated', 'desc'), limit(5));
  }, [firestore, permissions.occurrences]);
  const { data: recentRecords, isLoading: isLoadingRecentOccurrences } = useCollection(occurrencesQuery);

  const latestEvents = useMemo(() => {
    if (!recentRecords) return [];
    const events: any[] = [];
    recentRecords.forEach(record => {
        if (record.eventos && Array.isArray(record.eventos)) {
            record.eventos.forEach((ev: any) => {
                events.push({
                    ...ev,
                    studentName: record.studentName,
                    studentClass: record.studentClass
                });
            });
        }
    });
    return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);
  }, [recentRecords]);

  // 2. Estatísticas rápidas
  useEffect(() => {
    if (isPermissionsLoading || !firestore || !isMounted) return;
    
    const fetchData = async () => {
        try {
            if (permissions.students) {
                const coll = collection(firestore, 'alunos');
                const snapshot = await getCountFromServer(coll);
                setStudentCount(snapshot.data().count);
            }

            if (permissions.occurrences) {
                const occSnapshot = await getDocs(collection(firestore, 'ocorrencias'));
                let totalEvents = 0;
                occSnapshot.forEach(doc => {
                    const data = doc.data();
                    if (data.eventos && Array.isArray(data.eventos)) {
                        totalEvents += data.eventos.length;
                    }
                });
                setOccurrenceCount(totalEvents);
            }
        } catch (e) {
            console.error("Error fetching stats:", e);
        }
    };
    fetchData();
  }, [firestore, isPermissionsLoading, permissions, isMounted]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setCardOrder((items) => {
        const oldIndex = items.indexOf(active.id as CardId);
        const newIndex = items.indexOf(over.id as CardId);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        if (firestore && user) {
            const userRef = doc(firestore, 'users', user.uid);
            setDocumentNonBlocking(userRef, { dashboardOrder: newOrder }, { merge: true });
        }
        return newOrder;
      });
    }
  };

  const allCards: Record<CardId, { id: CardId, title: string, value: any, icon: any, description: string, href: string, actionLabel: string, show: boolean, color: string }> = {
    students: {
        id: 'students',
        title: "Alunos Ativos",
        value: studentCount,
        icon: Users,
        description: "Fichas e documentos",
        href: '/dashboard/students',
        actionLabel: 'Ver Alunos',
        show: permissions.students,
        color: "from-blue-500/20 to-cyan-500/20"
    },
    attendance: {
        id: 'attendance',
        title: "Frequência",
        value: "Diário",
        icon: CalendarCheck,
        description: "Chamadas e faltas",
        href: '/dashboard/attendance',
        actionLabel: 'Abrir Chamada',
        show: permissions.attendance,
        color: "from-green-500/20 to-emerald-500/20"
    },
    ranking: {
        id: 'ranking',
        title: "Excelência",
        value: "Elite",
        icon: Award,
        description: "Médias e Boas Práticas",
        href: '/dashboard/ranking',
        actionLabel: 'Ver Ranking',
        show: true,
        color: "from-yellow-500/20 to-orange-500/20"
    },
    occurrences: {
        id: 'occurrences',
        title: "Ocorrências",
        value: occurrenceCount,
        icon: ShieldAlert,
        description: "Total de eventos",
        href: '/dashboard/occurrences',
        actionLabel: 'Ver Registros',
        show: permissions.occurrences,
        color: "from-red-500/20 to-rose-500/20"
    },
    classes: {
        id: 'classes',
        title: "Turmas",
        value: "Geral",
        icon: LayoutGrid,
        description: "Listas e enturmação",
        href: '/dashboard/classes',
        actionLabel: 'Ver Turmas',
        show: permissions.students,
        color: "from-purple-500/20 to-indigo-500/20"
    },
    transcript: {
        id: 'transcript',
        title: "Históricos",
        value: "Oficial",
        icon: FileText,
        description: "Emissão de histórico",
        href: '/dashboard/transcript',
        actionLabel: 'Gerar Documento',
        show: permissions.transcript,
        color: "from-slate-500/20 to-gray-500/20"
    },
    database: {
        id: 'database',
        title: "Sistema",
        value: "Admin",
        icon: Database,
        description: "Base de dados",
        href: '/dashboard/database',
        actionLabel: 'Administrar',
        show: permissions.database,
        color: "from-primary/20 to-primary/40"
    }
  };

  const visibleCardIds = useMemo(() => {
    return cardOrder.filter(id => allCards[id]?.show);
  }, [cardOrder, permissions]);

  const gridClasses = {
    compact: "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6",
    default: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
    detailed: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
  };

  if (isPermissionsLoading || !isMounted) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AuthGuard>
        <div className="flex min-h-screen flex-col bg-background">
            <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="container flex h-16 items-center space-x-4 sm:justify-between sm:space-x-0">
                    <div className="flex items-center gap-2">
                        <Image src="/logoyuri.png" alt="Logo" width={32} height={32} className="rounded-md" />
                        <h1 className="text-xl font-bold text-primary hidden sm:block">Gestão Escolar</h1>
                    </div>
                    <div className="flex flex-1 items-center justify-end space-x-4">
                        <nav className="flex items-center space-x-1">
                            <NotificationCenter />
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-10 w-10">
                                        <LayoutTemplate className="h-5 w-5" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel className="text-[10px] uppercase font-black text-muted-foreground">Estilo do Dashboard</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={() => changeLayout('compact')} className={layoutMode === 'compact' ? 'bg-primary/10 text-primary' : ''}>
                                        <LayoutList className="mr-2 h-4 w-4" /> Compacto
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => changeLayout('default')} className={layoutMode === 'default' ? 'bg-primary/10 text-primary' : ''}>
                                        <Layout className="mr-2 h-4 w-4" /> Padrão
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => changeLayout('detailed')} className={layoutMode === 'detailed' ? 'bg-primary/10 text-primary' : ''}>
                                        <Gamepad2 className="mr-2 h-4 w-4" /> Completo (Arcade)
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <ThemeToggle />
                            <UserNav />
                        </nav>
                    </div>
                </div>
            </header>

            <main className="flex-1">
              <div className="container py-8">
                <div className="mb-8 flex justify-between items-end px-4">
                  <div>
                    <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Olá, {user?.displayName?.split(' ')[0]}!</h2>
                    <p className="text-muted-foreground">Aqui está o resumo operacional da unidade escolar.</p>
                  </div>
                  <Badge variant="outline" className="hidden md:flex gap-1 text-[10px] items-center text-muted-foreground uppercase tracking-widest px-2 py-1">
                    <GripVertical className="h-3 w-3" /> Arraste para organizar
                  </Badge>
                </div>

                <DndContext
                  id="dashboard-grid-context"
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={visibleCardIds}
                    strategy={rectSortingStrategy}
                  >
                    <div className={`grid gap-4 px-4 ${gridClasses[layoutMode]}`}>
                      {visibleCardIds.map((id) => {
                        const card = allCards[id];
                        return (
                          <SortableStatCard
                            key={id}
                            id={id}
                            layoutMode={layoutMode}
                            title={card.title}
                            value={card.value}
                            icon={card.icon}
                            color={card.color}
                            description={card.description}
                            action={
                                <Button 
                                    variant={layoutMode === 'detailed' ? 'default' : 'outline'}
                                    size="sm" 
                                    onClick={() => router.push(card.href)}
                                    className="w-full mt-2 font-bold uppercase text-[10px] tracking-widest"
                                >
                                    {card.actionLabel}
                                </Button>
                            }
                          />
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>

                <div className="mt-8 grid gap-4 md:grid-cols-2 px-4">
                    {/* Eventos Disciplinares Recentes */}
                    <Card className="shadow-sm">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <History className="h-5 w-5 text-primary" />
                                <CardTitle className="text-lg">Ocorrências Recentes</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {isLoadingRecentOccurrences ? (
                                <div className="flex py-10 justify-center">
                                    <Loader2 className="h-8 w-8 animate-spin text-primary"/>
                                </div>
                            ) : latestEvents.length > 0 ? (
                                <div className="space-y-4">
                                    {latestEvents.map((ev, i) => (
                                        <div key={i} className="flex flex-col gap-1 pb-3 border-b last:border-0">
                                            <div className="flex justify-between items-start">
                                                <span className="text-sm font-bold truncate max-w-[200px]">{ev.studentName}</span>
                                                <Badge variant="outline" className="text-[9px] h-5 uppercase font-bold">{ev.type}</Badge>
                                            </div>
                                            <p className="text-xs text-muted-foreground line-clamp-1 italic">"{ev.description}"</p>
                                            <div className="flex justify-between text-[10px] text-muted-foreground mt-1 uppercase">
                                                <span className="font-semibold">{ev.studentClass}</span>
                                                <span>{ev.date ? format(new Date(ev.date), 'dd/MM HH:mm', { locale: ptBR }) : '--/--'}</span>
                                            </div>
                                        </div>
                                    ))}
                                    <Button variant="ghost" className="w-full text-xs" onClick={() => router.push('/dashboard/occurrences')}>Ver Histórico Completo</Button>
                                </div>
                            ) : (
                                <div className="text-center py-10 text-muted-foreground">
                                    <ShieldAlert className="mx-auto h-8 w-8 mb-2 opacity-20"/>
                                    <p className="text-xs">Nenhuma ocorrência registrada recentemente.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Ferramentas de Gestão (Atalhos que não são cartões) */}
                    <Card className="shadow-sm">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <UserCog className="h-5 w-5 text-primary" />
                                <CardTitle className="text-lg">Ferramentas & Atalhos</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Button variant="secondary" className="justify-start h-11" onClick={() => router.push('/profile')}>
                                    <UserCog className="mr-2 h-4 w-4" /> Meu Perfil
                                </Button>
                                
                                {permissions.servidores && (
                                    <Button variant="secondary" className="justify-start h-11" onClick={() => router.push('/dashboard/servidores')}>
                                        <Briefcase className="mr-2 h-4 w-4" /> Servidores (RH)
                                    </Button>
                                )}

                                {permissions.grades && (
                                    <Button variant="secondary" className="justify-start h-11" onClick={() => router.push('/dashboard/grades')}>
                                        <NotebookText className="mr-2 h-4 w-4" /> Lançar Notas
                                    </Button>
                                )}

                                {permissions.migration && (
                                    <Button variant="secondary" className="justify-start h-11" onClick={() => router.push('/dashboard/migration')}>
                                        <GitBranch className="mr-2 h-4 w-4" /> Anos Letivos
                                    </Button>
                                )}

                                <Button variant="secondary" className="justify-start h-11" onClick={() => router.push('/dashboard/games')}>
                                    <Gamepad2 className="mr-2 h-4 w-4" /> Central de Jogos
                                </Button>

                                {permissions.announcements && (
                                    <Button variant="secondary" className="justify-start h-11" onClick={() => router.push('/dashboard/announcements')}>
                                        <Megaphone className="mr-2 h-4 w-4" /> Comunicados
                                    </Button>
                                )}
                             </div>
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
