'use client';

import { useState, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Undo2, AlertCircle, Search, Users, CheckCircle2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Badge } from './ui/badge';

interface GraduatedClass {
    id: string;
    description: string;
    studentCount: number;
    studentIds: string[];
    status: 'pending' | 'reverting' | 'done' | 'error';
}

export default function RevertGraduationTool() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [graduatedClasses, setGraduatedClasses] = useState<GraduatedClass[]>([]);
    const [alertInfo, setAlertInfo] = useState<{ classId: string; description: string; studentCount: number } | null>(null);

    useEffect(() => {
        const fetchGraduatedStudents = async () => {
            if (!firestore) return;
            setIsLoading(true);

            try {
                const q = query(collection(firestore, 'exalunos'), where('status', '==', 'FORMADO'));
                const snapshot = await getDocs(q);
                const students = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                const classes = students.reduce((acc, student) => {
                    const { serie, classe, turno } = student;
                    if (!serie || !classe || !turno) return acc;

                    const classKey = `${serie}-${classe}-${turno}`;
                    if (!acc[classKey]) {
                        acc[classKey] = {
                            id: classKey,
                            description: `${serie} ${classe} (${turno})`,
                            studentCount: 0,
                            studentIds: [],
                            status: 'pending',
                        };
                    }
                    acc[classKey].studentCount++;
                    acc[classKey].studentIds.push(student.id);
                    return acc;
                }, {} as { [key: string]: GraduatedClass });

                setGraduatedClasses(Object.values(classes).sort((a, b) => a.description.localeCompare(b.description)));
            } catch (error) {
                console.error(error);
                toast({ variant: 'destructive', title: 'Erro ao carregar formandos.' });
            } finally {
                setIsLoading(false);
            }
        };
        fetchGraduatedStudents();
    }, [firestore, toast]);

    const handleRevertClass = async (classId: string) => {
        if (!firestore) return;
        const targetClass = graduatedClasses.find(c => c.id === classId);
        if (!targetClass) return;

        setGraduatedClasses(prev => prev.map(c => c.id === classId ? { ...c, status: 'reverting' } : c));

        for (const studentId of targetClass.studentIds) {
            try {
                const exAlunoRef = doc(firestore, 'exalunos', studentId);
                const exAlunoSnap = await getDoc(exAlunoRef);

                if (exAlunoSnap.exists()) {
                    const studentData = exAlunoSnap.data();
                    const { status, ...originalData } = studentData;
                    const alunoRef = doc(firestore, 'alunos', studentId);
                    setDocumentNonBlocking(alunoRef, { ...originalData, status: 'ATIVO' });
                    deleteDocumentNonBlocking(exAlunoRef);
                }
            } catch (error) { console.error(error); }
        }
        
        setTimeout(() => {
            setGraduatedClasses(prev => prev.filter(c => c.id !== classId));
            toast({ title: 'Reversão Concluída!' });
        }, 1500);

        setAlertInfo(null);
    };
    
    if (isLoading) {
        return (
            <div className="flex h-48 w-full flex-col items-center justify-center space-y-4">
                <Loader2 className="h-10 w-10 animate-spin text-destructive" />
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Buscando turmas formadas...</p>
            </div>
        );
    }
    
    if (graduatedClasses.length === 0) {
        return (
             <div className="text-center py-12 text-muted-foreground bg-muted/5 border-2 border-dashed rounded-lg">
                <Search className="mx-auto h-12 w-12 mb-4 opacity-10" />
                <p className="text-sm font-bold uppercase tracking-widest">Nenhuma turma formada encontrada</p>
            </div>
        )
    }

    return (
        <>
            <div className="border rounded-xl overflow-hidden shadow-sm">
                <Table>
                    <TableHeader className="bg-muted/50">
                        <TableRow>
                            <TableHead className="font-bold uppercase text-[10px]">Turma Formada</TableHead>
                            <TableHead className="text-center font-bold uppercase text-[10px]">Alunos</TableHead>
                            <TableHead className="text-right pr-6 font-bold uppercase text-[10px]">Gestão de Histórico</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {graduatedClasses.map((gc) => (
                            <TableRow key={gc.id} className="hover:bg-destructive/5 transition-colors border-destructive/5">
                                <TableCell className="font-black text-sm uppercase py-4">{gc.description}</TableCell>
                                <TableCell className="text-center">
                                    <Badge variant="outline" className="font-black text-[10px] border-destructive/20 text-destructive">
                                        <Users className="h-2.5 w-2.5 mr-1" /> {gc.studentCount}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right pr-4">
                                    {gc.status === 'pending' && (
                                        <Button variant="outline" size="sm" onClick={() => setAlertInfo({ classId: gc.id, description: gc.description, studentCount: gc.studentCount })} className="h-8 text-[10px] font-black uppercase text-destructive hover:bg-destructive hover:text-white border-destructive/30">
                                            <Undo2 className="mr-2 h-3.5 w-3.5" />
                                            Reverter Ciclo
                                        </Button>
                                    )}
                                    {gc.status === 'reverting' && (
                                        <div className="flex items-center justify-end gap-2 text-destructive font-bold text-[10px] uppercase animate-pulse">
                                            <Loader2 className="h-3 w-3 animate-spin" /> Reativando...
                                        </div>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
             {alertInfo && (
                <AlertDialog open={!!alertInfo} onOpenChange={() => setAlertInfo(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="text-destructive uppercase font-black tracking-tight">Reverter Formatura da Turma?</AlertDialogTitle>
                            <AlertDialogDescription className="text-sm font-medium">
                                Tem a certeza que deseja reverter a formatura da turma <strong className='text-foreground'>{alertInfo.description}</strong>? 
                                <br/><br/>
                                Os <strong className='text-foreground'>{alertInfo.studentCount} alunos</strong> serão movidos de volta para a lista de <span className="font-bold text-primary uppercase">Alunos Ativos</span>.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Voltar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleRevertClass(alertInfo.classId)} className="bg-destructive hover:bg-destructive/90">
                                Confirmar Reativação
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </>
    );
}

