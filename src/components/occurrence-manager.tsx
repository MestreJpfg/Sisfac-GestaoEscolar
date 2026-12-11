'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, getDoc, getDocs, orderBy, deleteDoc } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Loader2, Trash2, Edit, FileText, History, CalendarDays, Eye, ShieldAlert } from 'lucide-react';
import { format } from 'date-fns';
import OccurrenceFormDialog from './occurrence-form-dialog';
import OccurrenceDetailDialog from './occurrence-detail-dialog';
import { Badge } from './ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

export default function OccurrenceManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const [searchTerm, setSearchTerm] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingOccurrence, setEditingOccurrence] = useState<any | null>(null);
    const [viewingOccurrence, setViewingOccurrence] = useState<any | null>(null);
    const [deletingOccurrence, setDeletingOccurrence] = useState<any | null>(null);
    
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [studentRecords, setStudentRecords] = useState<any[]>([]);
    const [allStudents, setAllStudents] = useState<any[]>([]);

    // Carregar dados iniciais (Ocorrências e Alunos)
    useEffect(() => {
        const fetchData = async () => {
            if (!firestore) return;
            setIsLoadingData(true);
            try {
                const occQuery = query(collection(firestore, 'ocorrencias'), orderBy('lastUpdated', 'desc'));
                const studentQuery = query(collection(firestore, 'alunos'));

                const [occSnap, studentSnap] = await Promise.all([
                    getDocs(occQuery),
                    getDocs(studentQuery)
                ]);

                setStudentRecords(occSnap.docs.map(d => ({ id: d.id, ...d.data() })));
                setAllStudents(studentSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (error) {
                console.error("Erro ao buscar dados:", error);
                toast({ variant: 'destructive', title: 'Erro de Conexão', description: 'Não foi possível carregar os registros.' });
            } finally {
                setIsLoadingData(false);
            }
        };
        fetchData();
    }, [firestore, toast]);

    // Achatar eventos para listagem linear cronológica
    const allEventsFlattened = useMemo(() => {
        const events: any[] = [];
        studentRecords.forEach(record => {
            if (record.eventos && Array.isArray(record.eventos)) {
                record.eventos.forEach((ev: any) => {
                    events.push({
                        ...ev,
                        studentId: record.id,
                        studentName: record.studentName,
                        studentClass: record.studentClass
                    });
                });
            }
        });
        
        return events.sort((a, b) => {
            const dateA = a.date ? new Date(a.date).getTime() : 0;
            const dateB = b.date ? new Date(b.date).getTime() : 0;
            return dateB - dateA;
        });
    }, [studentRecords]);

    const filteredEvents = useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase().trim();
        if (!lowerSearch) return allEventsFlattened;
        
        return allEventsFlattened.filter(occ => 
            occ.studentName?.toLowerCase().includes(lowerSearch) ||
            occ.studentId?.toLowerCase().includes(lowerSearch) ||
            occ.type?.toLowerCase().includes(lowerSearch) ||
            occ.description?.toLowerCase().includes(lowerSearch) ||
            occ.penalty?.toLowerCase().includes(lowerSearch)
        );
    }, [allEventsFlattened, searchTerm]);

    const handleSave = async (data: any) => {
        if (!firestore) return;

        setIsSaving(true);
        try {
            const studentId = data.studentId; 
            const docRef = doc(firestore, 'ocorrencias', studentId);
            
            const docSnap = await getDoc(docRef);
            let currentEventos = [];
            if (docSnap.exists()) {
                currentEventos = docSnap.data().eventos || [];
            }

            const occurrenceId = data.id || `occ_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
            const eventData = {
                ...data,
                id: occurrenceId,
                updatedAt: new Date().toISOString(),
                createdAt: data.createdAt || new Date().toISOString()
            };

            let updatedEventos;
            if (data.id) {
                updatedEventos = currentEventos.map((ev: any) => ev.id === data.id ? eventData : ev);
            } else {
                updatedEventos = [eventData, ...currentEventos];
            }

            const finalDocData = {
                studentId: data.studentId, 
                studentName: data.studentName,
                studentClass: data.studentClass,
                lastUpdated: new Date().toISOString(),
                eventos: updatedEventos
            };

            setDocumentNonBlocking(docRef, finalDocData, { merge: true });

            // Atualização otimista local
            setStudentRecords(prev => {
                const existing = prev.find(r => r.id === studentId);
                if (existing) {
                    return prev.map(r => r.id === studentId ? finalDocData : r);
                }
                return [finalDocData, ...prev];
            });

            toast({ title: data.id ? "Registo Atualizado" : "Ocorrência Registada" });
            setIsFormOpen(false);
            setEditingOccurrence(null);
        } catch (error: any) {
            console.error("Erro ao salvar:", error);
            toast({ variant: 'destructive', title: 'Erro ao Salvar' });
        } finally {
            setIsSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!firestore || !deletingOccurrence) return;
        try {
            const studentId = deletingOccurrence.studentId;
            const docRef = doc(firestore, 'ocorrencias', studentId);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                const currentData = docSnap.data();
                const filteredEventos = (currentData.eventos || []).filter((ev: any) => ev.id !== deletingOccurrence.id);
                
                if (filteredEventos.length === 0) {
                    // Se não houver mais eventos, removemos o documento do aluno
                    await deleteDoc(docRef);
                    setStudentRecords(prev => prev.filter(r => r.id !== studentId));
                } else {
                    const finalData = { ...currentData, eventos: filteredEventos, lastUpdated: new Date().toISOString() };
                    setDocumentNonBlocking(docRef, finalData, { merge: true });
                    setStudentRecords(prev => prev.map(r => r.id === studentId ? finalData : r));
                }
                
                toast({ title: "Evento removido com sucesso." });
            }
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao eliminar." });
        } finally {
            setDeletingOccurrence(null);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Resolvida': return 'bg-green-500/10 text-green-600 border-green-500/20';
            case 'Ativa': return 'bg-destructive/10 text-destructive border-destructive/20';
            case 'Em Análise': return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
            case 'Arquivada': return 'bg-muted text-muted-foreground border-muted';
            default: return 'bg-secondary text-secondary-foreground';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="relative w-full sm:w-96 group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <Input 
                        placeholder="Pesquisar por aluno, RM, tipo ou descrição..." 
                        className="pl-10 h-11 bg-background"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <Button onClick={() => { setEditingOccurrence(null); setIsFormOpen(true); }} className="w-full sm:w-auto h-11 shadow-lg shadow-primary/20">
                    <Plus className="mr-2 h-4 w-4" /> Registar Nova Ocorrência
                </Button>
            </div>

            <Card className="border-primary/10 shadow-sm overflow-hidden">
                <CardHeader className="bg-muted/30 border-b">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-lg">
                            <History className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <CardTitle className="text-lg">Prontuário Disciplinar Unificado</CardTitle>
                            <CardDescription>Histórico cronológico de todos os eventos registados no sistema.</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {isLoadingData ? (
                        <div className="flex h-64 flex-col items-center justify-center space-y-4 text-center">
                            <Loader2 className="h-10 w-10 animate-spin text-primary" />
                            <p className="text-sm font-medium text-muted-foreground">A sincronizar registos disciplinares...</p>
                        </div>
                    ) : filteredEvents.length > 0 ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-muted/50">
                                    <TableRow>
                                        <TableHead className="w-[130px] font-bold uppercase text-[10px]">Data e Hora</TableHead>
                                        <TableHead className="font-bold uppercase text-[10px]">Aluno / Identificação</TableHead>
                                        <TableHead className="font-bold uppercase text-[10px]">Categoria</TableHead>
                                        <TableHead className="hidden md:table-cell font-bold uppercase text-[10px]">Resumo do Incidente</TableHead>
                                        <TableHead className="text-center font-bold uppercase text-[10px]">Situação</TableHead>
                                        <TableHead className="text-right pr-6 font-bold uppercase text-[10px]">Gestão</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredEvents.map((occ) => (
                                        <TableRow 
                                            key={occ.id} 
                                            className="hover:bg-primary/5 transition-colors cursor-pointer group"
                                            onClick={() => setViewingOccurrence(occ)}
                                        >
                                            <TableCell className="py-4">
                                                <div className="flex flex-col text-[11px] font-medium">
                                                    <span className="flex items-center gap-1.5 text-foreground">
                                                        <CalendarDays className="h-3 w-3 text-primary/60" />
                                                        {format(new Date(occ.date), 'dd/MM/yyyy')}
                                                    </span>
                                                    <span className="text-muted-foreground mt-0.5 ml-[18px]">{format(new Date(occ.date), 'HH:mm')}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="font-black text-sm uppercase group-hover:text-primary transition-colors truncate max-w-[220px]">
                                                        {occ.studentName}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-tighter mt-0.5">
                                                        {occ.studentClass} • RM: {occ.studentId}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="text-[9px] font-black uppercase bg-background px-2">{occ.type}</Badge>
                                            </TableCell>
                                            <TableCell className="hidden md:table-cell">
                                                <p className="text-xs text-muted-foreground line-clamp-2 italic leading-relaxed max-w-[300px]">
                                                    "{occ.description}"
                                                </p>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge variant="outline" className={cn("text-[9px] font-black uppercase px-2", getStatusColor(occ.status))}>
                                                    {occ.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                                                <div className="flex justify-end gap-1">
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary/10 text-primary" onClick={() => setViewingOccurrence(occ)}>
                                                        <Eye className="h-4 w-4" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary/10 text-primary" onClick={() => { setEditingOccurrence(occ); setIsFormOpen(true); }}>
                                                        <Edit className="h-4 w-4" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => setDeletingOccurrence(occ)}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="text-center py-24 text-muted-foreground border-2 border-dashed rounded-lg m-6 bg-muted/5">
                            <ShieldAlert className="mx-auto h-16 w-16 mb-4 opacity-10" />
                            <h3 className="text-lg font-bold text-foreground/70 uppercase tracking-widest">Sem Ocorrências no Período</h3>
                            <p className="text-sm mt-1">Utilize a barra de pesquisa ou comece a registar novos eventos disciplinares.</p>
                        </div>
                    )}
                    <div className="p-4 bg-muted/20 border-t flex justify-between items-center text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                        <span>Total de Eventos: {filteredEvents.length}</span>
                        <span className="italic">* Clique numa linha para ver detalhes e imprimir comunicado</span>
                    </div>
                </CardContent>
            </Card>

            {isFormOpen && (
                <OccurrenceFormDialog
                    isOpen={isFormOpen}
                    onClose={() => { setIsFormOpen(false); setEditingOccurrence(null); }}
                    onSave={handleSave}
                    occurrence={editingOccurrence}
                    students={allStudents}
                    isSaving={isSaving}
                />
            )}

            {viewingOccurrence && (
                <OccurrenceDetailDialog 
                    isOpen={!!viewingOccurrence}
                    onClose={() => setViewingOccurrence(null)}
                    occurrence={viewingOccurrence}
                />
            )}

            <AlertDialog open={!!deletingOccurrence} onOpenChange={() => setDeletingOccurrence(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Trash2 className="h-5 w-5 text-destructive" />
                            Eliminar Registo Permanente?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Deseja remover este evento do prontuário de <strong className="text-foreground uppercase">{deletingOccurrence?.studentName}</strong>? Esta ação não pode ser desfeita.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90 font-bold uppercase text-xs">Confirmar Eliminação</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
