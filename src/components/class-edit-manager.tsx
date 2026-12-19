
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, doc, getDoc } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Search, UserMinus, ArrowRightLeft, Users, CheckCircle2, AlertCircle, Info, Layers, BookOpen, Clock, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from './ui/badge';

export default function ClassEditManager() {
    const firestore = useFirestore();
    const { toast } = useToast();

    // Filtros de busca de turma
    const [filters, setFilters] = useState({ ensino: '', serie: '', classe: '', turno: '' });
    
    const studentsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, "alunos"));
    }, [firestore]);

    const { data: allStudents, isLoading: isLoadingData } = useCollection(studentsQuery);

    const activeStudents = useMemo(() => {
        return (allStudents || []).filter(s => !s.status || s.status === 'ATIVO');
    }, [allStudents]);

    // Estados para diálogos
    const [transferringStudent, setTransferringStudent] = useState<any | null>(null);
    const [movingStudent, setMovingStudent] = useState<any | null>(null);
    const [newClassInfo, setNewClassInfo] = useState({ serie: '', classe: '', turno: '' });
    const [isSaving, setIsSaving] = useState(false);

    const normalize = (val: any) => 
        String(val || '')
            .trim()
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    const uniqueOptions = useMemo(() => {
        if (!activeStudents) return { ensinos: [], series: [], classes: [], turnos: [] };
        
        const getUniqueValues = (key: string, data: any[]) =>
            [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

        let filtered = activeStudents;
        const ensinos = getUniqueValues('ensino', filtered);
        
        if (filters.ensino) filtered = filtered.filter(s => normalize(s.ensino) === normalize(filters.ensino));
        const series = getUniqueValues('serie', filtered);
        
        if (filters.serie) filtered = filtered.filter(s => normalize(s.serie) === normalize(filters.serie));
        const classes = getUniqueValues('classe', filtered);
        
        if (filters.classe) filtered = filtered.filter(s => normalize(s.classe) === normalize(filters.classe));
        const turnos = getUniqueValues('turno', filtered);

        return { ensinos, series, classes, turnos };
    }, [activeStudents, filters]);

    const isClassSelected = filters.ensino && filters.serie && filters.classe && filters.turno;

    const studentsInClass = useMemo(() => {
        if (!isClassSelected) return [];
        return activeStudents.filter(s => 
            normalize(s.ensino) === normalize(filters.ensino) &&
            normalize(s.serie) === normalize(filters.serie) &&
            normalize(s.classe) === normalize(filters.classe) &&
            normalize(s.turno) === normalize(filters.turno)
        ).sort((a, b) => a.nome.localeCompare(b.nome));
    }, [isClassSelected, filters, activeStudents]);

    const handleTransfer = async () => {
        if (!firestore || !transferringStudent) return;
        setIsSaving(true);

        try {
            const studentId = transferringStudent.id;
            const studentRef = doc(firestore, 'alunos', studentId);
            const exRef = doc(firestore, 'exalunos', studentId);

            const studentSnap = await getDoc(studentRef);
            if (studentSnap.exists()) {
                const data = studentSnap.data();
                setDocumentNonBlocking(exRef, { ...data, status: 'TRANSFERIDO', updatedAt: new Date().toISOString() }, { merge: true });
                deleteDocumentNonBlocking(studentRef);

                toast({ title: "Aluno Transferido", description: `${transferringStudent.nome} foi movido para a base de ex-alunos.` });
            }
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro na transferência" });
        } finally {
            setIsSaving(false);
            setTransferringStudent(null);
        }
    };

    const handleMove = async () => {
        if (!firestore || !movingStudent) return;
        setIsSaving(true);

        try {
            const studentRef = doc(firestore, 'alunos', movingStudent.id);
            const updatedData = {
                serie: newClassInfo.serie.toUpperCase(),
                classe: newClassInfo.classe.toUpperCase(),
                turno: newClassInfo.turno.toUpperCase(),
                updatedAt: new Date().toISOString()
            };

            setDocumentNonBlocking(studentRef, updatedData, { merge: true });
            toast({ title: "Turma Atualizada", description: `${movingStudent.nome} foi remanejado com sucesso.` });
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao mover aluno" });
        } finally {
            setIsSaving(false);
            setMovingStudent(null);
        }
    };

    const openMoveDialog = (student: any) => {
        setMovingStudent(student);
        setNewClassInfo({ serie: student.serie, classe: student.classe, turno: student.turno });
    };

    return (
        <div className="space-y-6">
            <Card className="border-primary/10 shadow-none bg-muted/20">
                <CardContent className="p-3 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Layers className="h-4 w-4 text-primary" />
                        <Select value={filters.ensino} onValueChange={v => setFilters({ ...filters, ensino: v, serie: '', classe: '', turno: '' })}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Ensino" /></SelectTrigger>
                            <SelectContent>{uniqueOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <Select value={filters.serie} onValueChange={v => setFilters({ ...filters, serie: v, classe: '', turno: '' })} disabled={!filters.ensino}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                            <SelectContent>{uniqueOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Users className="h-4 w-4 text-primary" />
                        <Select value={filters.classe} onValueChange={v => setFilters({ ...filters, classe: v, turno: '' })} disabled={!filters.serie}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                            <SelectContent>{uniqueOptions.classes.map(o => <SelectItem key={o} value={o}>TURMA {o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Clock className="h-4 w-4 text-primary" />
                        <Select value={filters.turno} onValueChange={v => setFilters({ ...filters, turno: v })} disabled={!filters.classe}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                            <SelectContent>{uniqueOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>

                    {(filters.ensino || filters.serie || filters.classe || filters.turno) && (
                        <Button variant="ghost" size="icon" onClick={() => setFilters({ ensino: '', serie: '', classe: '', turno: '' })} className="h-9 w-9 text-destructive ml-auto">
                            <X className="h-4 w-4" />
                        </Button>
                    )}
                </CardContent>
            </Card>

            {isClassSelected ? (
                isLoadingData ? (
                    <div className="flex flex-col items-center justify-center py-20">
                        <Loader2 className="animate-spin h-10 w-10 text-primary opacity-20" />
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-4">A sincronizar turma...</p>
                    </div>
                ) : studentsInClass.length > 0 ? (
                    <Card className="animate-in fade-in slide-in-from-bottom-2 border-primary/10 shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between bg-muted/10 border-b">
                            <div>
                                <CardTitle className="text-lg">Alunos da Turma</CardTitle>
                                <CardDescription className="font-bold text-xs uppercase text-primary">
                                    {filters.serie} {filters.classe} • {filters.turno} ({studentsInClass.length} alunos)
                                </CardDescription>
                            </div>
                            <Users className="h-8 w-8 text-primary/20" />
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="border rounded-md m-4">
                                <Table>
                                    <TableHeader className="bg-muted/50">
                                        <TableRow>
                                            <TableHead className="font-bold uppercase text-[10px]">Nome do Aluno</TableHead>
                                            <TableHead className="hidden sm:table-cell text-center font-bold uppercase text-[10px]">RM</TableHead>
                                            <TableHead className="text-right pr-6 font-bold uppercase text-[10px]">Ações de Gestão</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {studentsInClass.map(student => (
                                            <TableRow key={student.id} className="hover:bg-primary/5 transition-colors group">
                                                <TableCell className="py-4">
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-sm uppercase group-hover:text-primary transition-colors">{student.nome}</span>
                                                        {student.nee && <div className="mt-0.5"><Badge variant="destructive" className="h-4 text-[8px] px-1 font-black">AEE</Badge></div>}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="hidden sm:table-cell text-center font-mono text-xs text-muted-foreground">{student.rm}</TableCell>
                                                <TableCell className="text-right pr-4">
                                                    <div className="flex justify-end gap-2">
                                                        <Button variant="outline" size="sm" onClick={() => openMoveDialog(student)} className="h-8 text-[10px] font-bold uppercase hover:bg-primary/10 hover:text-primary">
                                                            <ArrowRightLeft className="h-3.5 w-3.5 mr-1.5" />
                                                            Remanejar
                                                        </Button>
                                                        <Button variant="outline" size="sm" onClick={() => setTransferringStudent(student)} className="h-8 text-[10px] font-bold uppercase text-destructive hover:bg-destructive/10 hover:text-destructive">
                                                            <UserMinus className="h-3.5 w-3.5 mr-1.5" />
                                                            Transferir
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground border-2 border-dashed rounded-lg bg-card/30">
                        <Info className="h-12 w-12 mb-4 opacity-20" />
                        <p className="font-bold uppercase text-xs tracking-widest">Nenhum aluno ativo nesta turma.</p>
                    </div>
                )
            ) : (
                <div className="flex flex-col items-center justify-center py-24 text-muted-foreground border-2 border-dashed rounded-lg bg-card/20 group hover:bg-card/30 transition-colors">
                    <Users className="h-20 w-20 text-primary/10 group-hover:scale-110 transition-transform duration-300" />
                    <h3 className="mt-4 text-xl font-bold tracking-tight">Aguardando Seleção</h3>
                    <p className="text-sm mt-1 max-w-xs text-center">Filtre por segmento e série para gerir a movimentação de alunos.</p>
                </div>
            )}

            {/* Diálogo de Remanejamento */}
            <Dialog open={!!movingStudent} onOpenChange={() => !isSaving && setMovingStudent(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-primary uppercase">
                            <ArrowRightLeft className="h-5 w-5" />
                            Remanejar Aluno
                        </DialogTitle>
                        <DialogDescription>Mude a série, classe ou turno de <strong className="text-foreground">{movingStudent?.nome}</strong>.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-6 py-4">
                        <div className="grid gap-2">
                            <Label className="text-[10px] uppercase font-bold">Série / Ano de Destino</Label>
                            <Input value={newClassInfo.serie} onChange={e => setNewClassInfo({...newClassInfo, serie: e.target.value})} placeholder="Ex: 5º ANO" className="uppercase font-bold" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label className="text-[10px] uppercase font-bold">Classe / Turma</Label>
                                <Input value={newClassInfo.classe} onChange={e => setNewClassInfo({...newClassInfo, classe: e.target.value})} placeholder="Ex: A" className="uppercase font-bold" />
                            </div>
                            <div className="grid gap-2">
                                <Label className="text-[10px] uppercase font-bold">Turno</Label>
                                <Input value={newClassInfo.turno} onChange={e => setNewClassInfo({...newClassInfo, turno: e.target.value})} placeholder="Ex: MANHÃ" className="uppercase font-bold" />
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="bg-muted/30 p-4 -mx-6 -mb-6 border-t mt-4">
                        <Button variant="outline" onClick={() => setMovingStudent(null)} disabled={isSaving} className="h-10 px-6 font-bold uppercase text-xs">Cancelar</Button>
                        <Button onClick={handleMove} disabled={isSaving} className="h-10 px-8 shadow-lg shadow-primary/20 font-bold uppercase text-xs">
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                            Confirmar Mudança
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Alerta de Transferência */}
            <AlertDialog open={!!transferringStudent} onOpenChange={setTransferringStudent}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2 text-destructive uppercase">
                            <AlertCircle className="h-5 w-5" />
                            Confirmar Transferência?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Deseja marcar <strong className="text-foreground uppercase">{transferringStudent?.nome}</strong> como transferido(a)? 
                            <br/><br/>
                            Ele(a) será movido para a base de dados de **Ex-Alunos** e deixará de aparecer nas chamadas e listagens ativas.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isSaving}>Voltar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleTransfer} className="bg-destructive hover:bg-destructive/90 font-bold uppercase text-xs h-10 px-6" disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Sim, Transferir Aluno"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
