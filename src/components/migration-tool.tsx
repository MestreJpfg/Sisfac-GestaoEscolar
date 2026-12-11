'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, getDocs, writeBatch, doc, getDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, GitBranch, ArrowRight, CheckCircle, XCircle, GraduationCap, Users } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';

interface MigrationToolProps {
    fromYear: number;
    toYear: number;
}

interface MigrationClass {
    id: string;
    fromSerie: string;
    toSerie: string | null;
    turma: string;
    turno: string;
    studentCount: number;
    studentIds: string[];
    status: 'pending' | 'migrating' | 'graduating' | 'done' | 'error';
}

const getNextSerie = (currentSerie: string): string | null => {
    const upperCaseSerie = currentSerie.toUpperCase();
    if (upperCaseSerie.includes('INFANTIL IV')) return 'INFANTIL V';
    if (upperCaseSerie.includes('INFANTIL V')) return '1º ANO';
    const match = upperCaseSerie.match(/(\d+)/);
    if (!match) return null;
    const currentNumber = parseInt(match[0], 10);
    if (currentNumber >= 9) return null;
    return `${currentNumber + 1}º ANO`;
};

export default function MigrationTool({ fromYear, toYear }: MigrationToolProps) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [migrationClasses, setMigrationClasses] = useState<MigrationClass[]>([]);
    const [alertInfo, setAlertInfo] = useState<{ classId: string; studentCount: number; isGraduating: boolean } | null>(null);

    useEffect(() => {
        const fetchStudents = async () => {
            if (!firestore) return;
            setIsLoading(true);
            try {
                const q = query(collection(firestore, 'alunos'));
                const snapshot = await getDocs(q);
                const students = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                const classes = students.reduce((acc, student) => {
                    const { serie, classe, turno } = student;
                    if (!serie || !classe || !turno) return acc;
                    
                    const toSerie = getNextSerie(serie);
                    const classKey = `${serie}-${classe}-${turno}`;

                    if (!acc[classKey]) {
                        acc[classKey] = {
                            id: classKey,
                            fromSerie: serie,
                            toSerie: toSerie,
                            turma: classe,
                            turno: turno,
                            studentCount: 0,
                            studentIds: [],
                            status: 'pending',
                        };
                    }
                    acc[classKey].studentCount++;
                    acc[classKey].studentIds.push(student.id);
                    return acc;
                }, {} as { [key: string]: MigrationClass });

                const sortedClasses = Object.values(classes).sort((a, b) => a.fromSerie.localeCompare(b.fromSerie, 'pt-BR', { numeric: true }) || a.turma.localeCompare(b.turma));
                setMigrationClasses(sortedClasses);

            } catch (error) {
                toast({ variant: 'destructive', title: 'Erro ao carregar turmas.' });
            } finally {
                setIsLoading(false);
            }
        };
        fetchStudents();
    }, [firestore, toast]);

    const handleGraduateClass = async (classId: string) => {
        if (!firestore) return;
        const targetClass = migrationClasses.find(c => c.id === classId);
        if (!targetClass) return;
        setMigrationClasses(prev => prev.map(c => c.id === classId ? { ...c, status: 'graduating' } : c));
        
        for (const studentId of targetClass.studentIds) {
            try {
                const studentRef = doc(firestore, 'alunos', studentId);
                const studentSnap = await getDoc(studentRef);
                if (studentSnap.exists()) {
                    const studentData = studentSnap.data();
                    const exAlunoRef = doc(firestore, 'exalunos', studentId);
                    setDocumentNonBlocking(exAlunoRef, { ...studentData, status: 'FORMADO' });
                    deleteDocumentNonBlocking(studentRef);
                }
            } catch (error) { console.error(error); }
        }
        
        setTimeout(() => {
            setMigrationClasses(prev => prev.map(c => c.id === classId ? { ...c, status: 'done' } : c));
            toast({ title: 'Formatura Concluída!' });
        }, 1000);
        setAlertInfo(null);
    };

    const handleMigrateClass = async (classId: string) => {
        if (!firestore) return;
        const targetClass = migrationClasses.find(c => c.id === classId);
        if (!targetClass || !targetClass.toSerie) return;
        setMigrationClasses(prev => prev.map(c => c.id === classId ? { ...c, status: 'migrating' } : c));

        try {
            const batch = writeBatch(firestore);
            targetClass.studentIds.forEach(studentId => {
                const studentRef = doc(firestore, 'alunos', studentId);
                batch.update(studentRef, { serie: targetClass.toSerie });
            });
            await batch.commit();
            setMigrationClasses(prev => prev.map(c => c.id === classId ? { ...c, status: 'done' } : c));
            toast({ title: 'Migração Concluída!' });
        } catch (error) {
            setMigrationClasses(prev => prev.map(c => c.id === classId ? { ...c, status: 'error' } : c));
        } finally {
            setAlertInfo(null);
        }
    };

    if (isLoading) {
        return (
            <div className="flex h-64 w-full flex-col items-center justify-center space-y-4">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Mapeando turmas para migração...</p>
            </div>
        );
    }
    
    return (
        <>
            <Card className="border-primary/10 shadow-md">
                <CardHeader className="bg-muted/10 border-b">
                    <CardTitle className="text-lg uppercase font-black tracking-tight">Planeamento de Transição</CardTitle>
                    <CardDescription className="text-xs font-bold uppercase text-primary">
                        Transição do Ciclo {fromYear} para {toYear}
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader className="bg-muted/50">
                            <TableRow>
                                <TableHead className="font-bold uppercase text-[10px]">Turma Atual</TableHead>
                                <TableHead className="font-bold uppercase text-[10px]">Nova Situação</TableHead>
                                <TableHead className="text-center font-bold uppercase text-[10px]">Estudantes</TableHead>
                                <TableHead className="text-right pr-6 font-bold uppercase text-[10px]">Ação de Ciclo</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {migrationClasses.map((mc) => (
                                <TableRow key={mc.id} className="hover:bg-primary/5 transition-colors border-primary/5">
                                    <TableCell className="py-4">
                                        <div className="flex flex-col">
                                            <span className="font-bold text-sm uppercase">{mc.fromSerie} {mc.turma}</span>
                                            <span className="text-[10px] text-muted-foreground uppercase">{mc.turno}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        {mc.toSerie ? (
                                            <div className="flex items-center gap-2 text-primary font-black text-xs uppercase">
                                                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                                                {mc.toSerie} {mc.turma}
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2 text-blue-600 font-black text-xs uppercase">
                                                <GraduationCap className="h-4 w-4" />
                                                Formandos
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <Badge variant="outline" className="font-black text-[10px] border-primary/20">
                                            <Users className="h-2.5 w-2.5 mr-1 text-primary" /> {mc.studentCount}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right pr-4">
                                        {mc.status === 'pending' && (
                                             mc.toSerie ? (
                                                <Button size="sm" onClick={() => setAlertInfo({ classId: mc.id, studentCount: mc.studentCount, isGraduating: false })} className="h-8 text-[10px] font-black uppercase shadow-lg shadow-primary/10">
                                                    Promover Alunos
                                                </Button>
                                             ) : (
                                                <Button size="sm" variant="secondary" onClick={() => setAlertInfo({ classId: mc.id, studentCount: mc.studentCount, isGraduating: true })} className="h-8 text-[10px] font-black uppercase">
                                                    Formar Turma
                                                </Button>
                                             )
                                        )}
                                        {(mc.status === 'migrating' || mc.status === 'graduating') && (
                                            <div className="flex items-center justify-end gap-2 text-primary font-bold text-[10px] uppercase animate-pulse">
                                                <Loader2 className="h-3 w-3 animate-spin" /> Processando...
                                            </div>
                                        )}
                                        {mc.status === 'done' && (
                                            <div className="flex items-center justify-end gap-2 text-green-600 font-black text-[10px] uppercase">
                                                <CheckCircle className="h-4 w-4" /> Concluído
                                            </div>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {alertInfo && (
                <AlertDialog open={!!alertInfo} onOpenChange={() => setAlertInfo(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="uppercase font-black tracking-tight text-primary">
                                {alertInfo.isGraduating ? 'Confirmar Formatura da Turma?' : 'Confirmar Promoção de Turma?'}
                            </AlertDialogTitle>
                            <AlertDialogDescription className="text-sm font-medium">
                                {alertInfo.isGraduating
                                    ? <>Tem a certeza que deseja formar <strong className='text-foreground'>{alertInfo.studentCount} alunos</strong>? Eles serão movidos para a base de ex-alunos.</>
                                    : <>Tem a certeza que deseja promover <strong className='text-foreground'>{alertInfo.studentCount} alunos</strong> para a próxima série? As suas fichas serão atualizadas em massa.</>
                                }
                                <br/><br/>
                                <span className="font-bold text-destructive">Esta ação é complexa e difícil de reverter.</span>
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Voltar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => alertInfo.isGraduating ? handleGraduateClass(alertInfo.classId) : handleMigrateClass(alertInfo.classId)} className={cn(alertInfo.isGraduating ? "bg-blue-600" : "bg-primary")}>
                                {alertInfo.isGraduating ? 'Sim, Formar Alunos' : 'Confirmar Promoção'}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </>
    );
}

