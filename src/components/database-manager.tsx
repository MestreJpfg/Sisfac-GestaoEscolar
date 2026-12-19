
'use client';

import { useState, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, getDocs, writeBatch, doc, setDoc, getCountFromServer } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import FileUploaderSheet from './file-uploader-sheet';
import GradesUploaderSheet from './grades-uploader-sheet';
import DataExporter from './data-exporter';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Loader2, Upload, NotebookText, HardDriveDownload, Trash2, Users, Shield, Sparkles, RefreshCcw, Database, ShieldAlert, GraduationCap, UserCog, UserMinus } from 'lucide-react';
import UserManager from './user-manager';
import ProfileManager from './profile-manager';
import ExAlunoUploaderSheet from './ex-aluno-uploader-sheet';
import DataRecoveryTool from './data-recovery-tool';
import DataDeduplicationTool from './data-deduplication-tool';
import { cn } from '@/lib/utils';

export default function DatabaseManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    // Estados de Ação
    const [isDeleting, setIsDeleting] = useState(false);
    const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState(false);
    const [isCleaning, setIsCleaning] = useState(false);
    const [isCleanupAlertOpen, setIsCleanupAlertOpen] = useState(false);
    
    // Estados de Estatísticas
    const [stats, setStats] = useState({
        alunos: 0,
        exAlunos: 0,
        users: 0,
        profiles: 0
    });
    const [isLoadingStats, setIsLoadingStats] = useState(true);

    const fetchStats = async () => {
        if (!firestore) return;
        setIsLoadingStats(true);
        try {
            const [alunosSnap, exAlunosSnap, usersSnap, profilesSnap] = await Promise.all([
                getCountFromServer(collection(firestore, 'alunos')),
                getCountFromServer(collection(firestore, 'exalunos')),
                getCountFromServer(collection(firestore, 'users')),
                getCountFromServer(collection(firestore, 'profiles'))
            ]);

            setStats({
                alunos: alunosSnap.data().count,
                exAlunos: exAlunosSnap.data().count,
                users: usersSnap.data().count,
                profiles: profilesSnap.data().count
            });
        } catch (error) {
            console.error("Error fetching stats:", error);
        } finally {
            setIsLoadingStats(false);
        }
    };

    useEffect(() => {
        fetchStats();
    }, [firestore]);

    const onUploadSuccess = () => {
        toast({
            title: "Operação Concluída",
            description: "Os dados foram processados. A atualizar indicadores...",
        });
        fetchStats();
    };

    const handleDeleteAllStudents = async () => {
        if (!firestore) return;
        setIsDeleting(true);

        try {
            const snapshot = await getDocs(collection(firestore, 'alunos'));
            if (snapshot.empty) {
                toast({ title: "Base Vazia", description: "Não há dados para remover." });
                setIsDeleteAlertOpen(false);
                return;
            }

            const batchSize = 500;
            for (let i = 0; i < snapshot.docs.length; i += batchSize) {
                const batch = writeBatch(firestore);
                snapshot.docs.slice(i, i + batchSize).forEach(d => batch.delete(d.ref));
                await batch.commit();
            }

            toast({ title: "Base de Alunos Limpa", description: "Todos os registos ativos foram removidos." });
            fetchStats();
        } catch (error: any) {
            toast({ variant: "destructive", title: "Erro na Operação", description: error.message });
        } finally {
            setIsDeleting(false);
            setIsDeleteAlertOpen(false);
        }
    };

    const handleCleanupOldBoletimStructure = async () => {
        if (!firestore) return;
        setIsCleaning(true);
        try {
            const snapshot = await getDocs(collection(firestore, 'alunos'));
            let affected = 0;

            for (const studentDoc of snapshot.docs) {
                const data = studentDoc.data();
                const cleaned: any = {};
                let found = false;

                Object.keys(data).forEach(key => {
                    if (!key.startsWith('boletim.')) cleaned[key] = data[key];
                    else found = true;
                });
                
                if (found || data.boletim) {
                    affected++;
                    const { boletim, ...noBoletimData } = cleaned;
                    await setDoc(studentDoc.ref, noBoletimData);
                }
            }
            toast({ title: "Limpeza Finalizada", description: `${affected} fichas foram sanitizadas.` });
        } catch (error: any) {
            toast({ variant: "destructive", title: "Erro na Limpeza", description: error.message });
        } finally {
            setIsCleaning(false);
            setIsCleanupAlertOpen(false);
        }
    };
    
    return (
       <div className="space-y-8 animate-in fade-in duration-500">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <StatBox 
                    icon={Users} 
                    label="Alunos Ativos" 
                    value={stats.alunos} 
                    loading={isLoadingStats} 
                    color="text-primary" 
                />
                <StatBox 
                    icon={GraduationCap} 
                    label="Histórico / Ex-Alunos" 
                    value={stats.exAlunos} 
                    loading={isLoadingStats} 
                    color="text-orange-500" 
                />
                <StatBox 
                    icon={UserCog} 
                    label="Utilizadores" 
                    value={stats.users} 
                    loading={isLoadingStats} 
                    color="text-blue-500" 
                />
                <StatBox 
                    icon={Shield} 
                    label="Níveis de Acesso" 
                    value={stats.profiles} 
                    loading={isLoadingStats} 
                    color="text-purple-500" 
                />
            </div>

            <Accordion type="multiple" defaultValue={['core-tools']} className="w-full space-y-4">
                <AccordionItem value="core-tools" className="border rounded-xl bg-card shadow-sm overflow-hidden">
                    <AccordionTrigger className="px-6 py-4 hover:no-underline bg-muted/20">
                        <div className="flex items-center gap-3">
                            <div className="bg-primary/10 p-2 rounded-lg">
                                <Database className="h-5 w-5 text-primary" />
                            </div>
                            <div className="text-left">
                                <CardTitle className="text-base font-black uppercase tracking-tight">Gestão de Dados e Ciclos</CardTitle>
                                <CardDescription className="text-[10px] uppercase font-bold">Importação, Exportação e Sincronização Master</CardDescription>
                            </div>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="p-6">
                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            <AdminActionCard 
                                icon={RefreshCcw} 
                                title="Sincronizar Ativos" 
                                description="Atualiza a lista principal. Alunos ausentes no ficheiro serão movidos para transferidos."
                                action={<FileUploaderSheet onUploadSuccess={onUploadSuccess} />}
                            />
                            <AdminActionCard 
                                icon={Upload} 
                                title="Importar Ex-Alunos" 
                                description="Adiciona registos diretamente à base de dados histórica sem afetar os ativos."
                                action={<ExAlunoUploaderSheet onUploadSuccess={onUploadSuccess} />}
                            />
                            <AdminActionCard 
                                icon={NotebookText} 
                                title="Lançamento em Massa" 
                                description="Upload de planilhas de notas por etapa. Atualiza boletins existentes automaticamente."
                                action={<GradesUploaderSheet />}
                            />
                            <AdminActionCard 
                                icon={HardDriveDownload} 
                                title="Backup Completo" 
                                description="Exporta todos os dados (pessoais e notas) para um ficheiro Excel estruturado."
                                action={<DataExporter />}
                            />
                            <AdminActionCard 
                                icon={UserMinus} 
                                title="Saneamento de Base" 
                                description="Localiza RMs duplicados entre ativos e histórico, removendo a cópia do histórico."
                                action={<DataDeduplicationTool onComplete={fetchStats} />}
                            />
                            <AdminActionCard 
                                icon={ShieldAlert} 
                                title="Reconciliação" 
                                description="Recupera notas de alunos duplicados, movendo-as para o registo ativo."
                                action={<DataRecoveryTool />}
                            />
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="users-profiles" className="border rounded-xl bg-card shadow-sm overflow-hidden">
                    <AccordionTrigger className="px-6 py-4 hover:no-underline bg-muted/20">
                        <div className="flex items-center gap-3">
                            <div className="bg-blue-500/10 p-2 rounded-lg">
                                <UserCog className="h-5 w-5 text-blue-500" />
                            </div>
                            <div className="text-left">
                                <CardTitle className="text-base font-black uppercase tracking-tight">Utilizadores e Acessos</CardTitle>
                                <CardDescription className="text-[10px] uppercase font-bold">Controlo de perfis e permissões da equipa</CardDescription>
                            </div>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="p-6 space-y-8">
                        <UserManager />
                        <div className="pt-6 border-t">
                            <h3 className="text-sm font-black uppercase tracking-widest mb-4 flex items-center gap-2">
                                <Shield className="h-4 w-4 text-primary" /> Definições de Perfis
                            </h3>
                            <ProfileManager />
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="danger-zone" className="border-destructive/20 border-2 rounded-xl bg-destructive/5 shadow-sm overflow-hidden">
                    <AccordionTrigger className="px-6 py-4 hover:no-underline bg-destructive/10">
                        <div className="flex items-center gap-3">
                            <div className="bg-destructive/20 p-2 rounded-lg">
                                <Trash2 className="h-5 w-5 text-destructive" />
                            </div>
                            <div className="text-left">
                                <CardTitle className="text-base font-black uppercase tracking-tight text-destructive">Operações de Risco</CardTitle>
                                <CardDescription className="text-[10px] uppercase font-bold text-destructive/70">Ações irreversíveis na base de dados</CardDescription>
                            </div>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="p-6">
                        <div className="grid gap-4 md:grid-cols-2">
                            <Card className="border-destructive/20 bg-background/50">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-black uppercase flex items-center gap-2">
                                        <Sparkles className="h-4 w-4 text-orange-500" /> Limpeza de Notas
                                    </CardTitle>
                                    <CardDescription className="text-xs">Remove todos os registos de notas (boletins) sem apagar os dados cadastrais dos alunos.</CardDescription>
                                </CardHeader>
                                <CardFooter>
                                    <Button variant="outline" onClick={() => setIsCleanupAlertOpen(true)} disabled={isCleaning} className="w-full border-destructive/30 text-destructive hover:bg-destructive hover:text-white">
                                        {isCleaning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
                                        Sanitizar Boletins
                                    </Button>
                                </CardFooter>
                            </Card>

                            <Card className="border-destructive bg-destructive/10">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-black uppercase text-destructive flex items-center gap-2">
                                        <ShieldAlert className="h-4 w-4" /> Reset Total
                                    </CardTitle>
                                    <CardDescription className="text-xs font-bold text-destructive/80">Elimina permanentemente TODOS os alunos ativos da instituição.</CardDescription>
                                </CardHeader>
                                <CardFooter>
                                    <Button variant="destructive" onClick={() => setIsDeleteAlertOpen(true)} disabled={isDeleting} className="w-full shadow-lg shadow-destructive/20 font-black uppercase text-[10px] tracking-widest">
                                        {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
                                        Apagar Base de Alunos
                                    </Button>
                                </CardFooter>
                            </Card>
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>

            <AlertDialog open={isDeleteAlertOpen} onOpenChange={setIsDeleteAlertOpen}>
                <AlertDialogContent className="border-destructive/50">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-destructive flex items-center gap-2">
                            <ShieldAlert className="h-6 w-6" /> ATENÇÃO CRÍTICA
                        </AlertDialogTitle>
                        <AlertDialogDescription className="font-medium text-foreground">
                            Está prestes a eliminar <strong className="text-destructive">{stats.alunos} registos</strong>. 
                            Esta ação é <strong className="underline uppercase">irreversível</strong> e resultará na perda total do cadastro de alunos ativos.
                            <br /><br />
                            Tem a certeza absoluta?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar Operação</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteAllStudents} className="bg-destructive hover:bg-destructive/90">
                            Confirmar Exclusão Total
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={isCleanupAlertOpen} onOpenChange={setIsCleanupAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Sparkles className="h-6 w-6 text-orange-500" /> Limpeza Estrutural
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Isto irá remover permanentemente o histórico de notas de todos os alunos, mantendo apenas os seus dados pessoais e de morada. 
                            Útil para iniciar um novo sistema de notas ou corrigir erros massivos de importação.
                            <br /><br />
                            Prosseguir com a limpeza?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleCleanupOldBoletimStructure} className="bg-orange-600 hover:bg-orange-700">
                            Sim, Limpar Boletins
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
       </div>
    );
}

function StatBox({ icon: Icon, label, value, loading, color }: { icon: any, label: string, value: number, loading: boolean, color: string }) {
    return (
        <Card className="border-primary/5 bg-background shadow-sm overflow-hidden relative">
            <div className={cn("absolute top-0 left-0 w-1 h-full", color.replace('text', 'bg'))}></div>
            <CardContent className="p-4 flex items-center gap-4">
                <div className={cn("p-2 rounded-lg bg-muted/50", color)}>
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest">{label}</p>
                    <div className="flex items-center gap-2">
                        {loading ? <Loader2 className="h-4 w-4 animate-spin opacity-20" /> : <span className="text-xl font-black">{value}</span>}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function AdminActionCard({ icon: Icon, title, description, action }: { icon: any, title: string, description: string, action: React.ReactNode }) {
    return (
        <Card className="flex flex-col h-full hover:shadow-md transition-all border-primary/5">
            <CardHeader className="pb-4">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-1.5 rounded-md bg-primary/5">
                        <Icon className="h-4 w-4 text-primary/70" />
                    </div>
                    <CardTitle className="text-xs font-black uppercase tracking-tight">{title}</CardTitle>
                </div>
                <CardDescription className="text-[11px] leading-relaxed line-clamp-2">{description}</CardDescription>
            </CardHeader>
            <CardFooter className="mt-auto pt-0">
                <div className="w-full">
                    {action}
                </div>
            </CardFooter>
        </Card>
    );
}
