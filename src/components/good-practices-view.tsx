'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, getDocs, where, deleteDoc, writeBatch } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Star, Search, UserPlus, Trash2, Printer, Loader2, Award, FileStack, Layers, Users, Eraser, AlertTriangle, Baby, CheckCircle2, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Label } from './ui/label';
import { useDebounce } from '@/hooks/use-debounce';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import GoodPracticesCertificate from './good-practices-certificate';
import { cn } from '@/lib/utils';
import { ScrollArea } from './ui/scroll-area';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const SLOT_TYPES = [1, 2, 3];
const SERIES_INFANTIL = ["INFANTIL IV", "INFANTIL V"];
const SERIES_FUND1 = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO"];
const SERIES_FUND2 = ["6º ANO", "7º ANO", "8º ANO", "9º ANO"];

export default function GoodPracticesView() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const [selectedSerie, setSelectedSerie] = useState<string>('');
    const [selectedClasse, setSelectedClasse] = useState<string>('');
    const [selectedTurno, setSelectedTurno] = useState<string>('');
    const [selectedSemester, setSelectedSemester] = useState<string>(new Date().getMonth() < 6 ? "1" : "2");

    const [savedSelections, setSavedSelections] = useState<any[]>([]);
    const [allSelections, setAllSelections] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isGlobalLoading, setIsGlobalLoading] = useState(false);
    
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [activeSlot, setActiveSlot] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearch = useDebounce(searchTerm, 300);
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isGenerating, setIsGenerating] = useState<string | null>(null);
    const [batchProgress, setBatchProgress] = useState<{current: number, total: number} | null>(null);
    
    const [isClearAlertOpen, setIsClearAlertOpen] = useState(false);
    const [isClearing, setIsClearing] = useState(false);

    const currentYear = new Date().getFullYear().toString();

    useEffect(() => {
        const fetchStudents = async () => {
            if (!firestore) return;
            const q = query(collection(firestore, 'alunos'), where('status', '==', 'ATIVO'));
            const snap = await getDocs(q);
            setAllStudents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        };
        fetchStudents();
    }, [firestore]);

    const fetchAllSelections = async () => {
        if (!firestore) return;
        setIsGlobalLoading(true);
        try {
            const q = query(collection(firestore, 'good_practices'), where('year', '==', currentYear));
            const snap = await getDocs(q);
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            setAllSelections(data);
            return data;
        } catch (error) {
            console.error(error);
            return [];
        } finally {
            setIsGlobalLoading(false);
        }
    };

    useEffect(() => {
        fetchAllSelections();
    }, [firestore, currentYear]);

    useEffect(() => {
        const fetchSelections = async () => {
            if (!firestore || !selectedSerie || !selectedClasse || !selectedTurno) {
                setSavedSelections([]);
                return;
            };
            setIsLoading(true);
            try {
                const q = query(
                    collection(firestore, 'good_practices'),
                    where('year', '==', currentYear),
                    where('serie', '==', selectedSerie),
                    where('classe', '==', selectedClasse),
                    where('turno', '==', selectedTurno)
                );
                const snap = await getDocs(q);
                setSavedSelections(snap.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSelections();
    }, [firestore, selectedSerie, selectedClasse, selectedTurno, currentYear]);

    const normalize = (val: any) => 
        String(val || '')
            .trim()
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    const filterOptions = useMemo(() => {
        const getUnique = (key: string, data: any[]) => 
            [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

        const series = getUnique('serie', allStudents);
        
        let filteredForClasses = allStudents;
        if (selectedSerie) {
            filteredForClasses = filteredForClasses.filter(s => normalize(s.serie) === normalize(selectedSerie));
        }
        const classes = getUnique('classe', filteredForClasses);

        let filteredForTurnos = filteredForClasses;
        if (selectedClasse) {
            filteredForTurnos = filteredForTurnos.filter(s => normalize(s.classe) === normalize(selectedClasse));
        }
        const turnos = getUnique('turno', filteredForTurnos);

        return { series, classes, turnos };
    }, [allStudents, selectedSerie, selectedClasse]);

    const getStatusStyles = (count: number, max: number) => {
        if (count === 0) return "text-foreground font-medium";
        if (count >= max) return "text-green-600 font-black";
        return "text-yellow-600 font-bold";
    };

    const getSerieStatus = (serie: string) => {
        const normSerie = normalize(serie);
        const turmasDaSerie = new Set<string>();
        allStudents.forEach(s => {
            if (normalize(s.serie) === normSerie) {
                turmasDaSerie.add(`${normalize(s.classe)}|${normalize(s.turno)}`);
            }
        });
        const max = turmasDaSerie.size * 3;
        const count = allSelections.filter(s => normalize(s.serie) === normSerie).length;
        return getStatusStyles(count, max);
    };

    const getClasseStatus = (serie: string, classe: string) => {
        const normSerie = normalize(serie);
        const normClasse = normalize(classe);
        const turnosDaClasse = new Set<string>();
        allStudents.forEach(s => {
            if (normalize(s.serie) === normSerie && normalize(s.classe) === normClasse) {
                turnosDaClasse.add(normalize(s.turno));
            }
        });
        const max = turnosDaClasse.size * 3;
        const count = allSelections.filter(s => normalize(s.serie) === normSerie && normalize(s.classe) === normClasse).length;
        return getStatusStyles(count, max);
    };

    const getTurnoStatus = (serie: string, classe: string, turno: string) => {
        const count = allSelections.filter(s => 
            normalize(s.serie) === normalize(serie) && 
            normalize(s.classe) === normalize(classe) && 
            normalize(s.turno) === normalize(turno)
        ).length;
        return getStatusStyles(count, 3);
    };

    const segmentStats = useMemo(() => {
        const getClassesForSeries = (seriesList: string[]) => {
            const uniqueClasses = new Set<string>();
            allStudents.forEach(s => {
                const normS = normalize(s.serie);
                if (seriesList.includes(normS)) {
                    uniqueClasses.add(`${normS}|${normalize(s.classe)}|${normalize(s.turno)}`);
                }
            });
            return uniqueClasses.size;
        };

        const infantilMax = getClassesForSeries(SERIES_INFANTIL) * 3;
        const fund1Max = getClassesForSeries(SERIES_FUND1) * 3;
        const fund2Max = getClassesForSeries(SERIES_FUND2) * 3;
        const totalMax = infantilMax + fund1Max + fund2Max;

        const infantilCurrent = allSelections.filter(s => SERIES_INFANTIL.includes(normalize(s.serie))).length;
        const fund1Current = allSelections.filter(s => SERIES_FUND1.includes(normalize(s.serie))).length;
        const fund2Current = allSelections.filter(s => SERIES_FUND2.includes(normalize(s.serie))).length;
        const totalCurrent = allSelections.length;

        return {
            infantil: { current: infantilCurrent, max: infantilMax },
            fund1: { current: fund1Current, max: fund1Max },
            fund2: { current: fund2Current, max: fund2Max },
            total: { current: totalCurrent, max: totalMax }
        };
    }, [allStudents, allSelections]);

    const studentSuggestions = useMemo(() => {
        if (!selectedSerie || !selectedClasse || !selectedTurno) return [];
        
        let filtered = allStudents.filter(s => 
            normalize(s.serie) === normalize(selectedSerie) &&
            normalize(s.classe) === normalize(selectedClasse) &&
            normalize(s.turno) === normalize(selectedTurno)
        );
        
        if (debouncedSearch.trim().length > 0) {
            const lower = debouncedSearch.toLowerCase();
            filtered = filtered.filter(s => s.nome.toLowerCase().includes(lower));
        }
        
        return filtered.sort((a, b) => a.nome.localeCompare(b.nome));
    }, [debouncedSearch, allStudents, selectedSerie, selectedClasse, selectedTurno]);

    const handleOpenSearch = (slot: number) => {
        setActiveSlot(slot);
        setSearchTerm('');
        setIsSearchOpen(true);
    };

    const handleAddStudent = async (student: any) => {
        if (!firestore || !activeSlot) return;
        
        const idPart = `${selectedSerie}_${selectedClasse}_${selectedTurno}`.replace(/\s+/g, '_');
        const selectionId = `${currentYear}_${idPart}_${activeSlot}`;
        const docRef = doc(firestore, 'good_practices', selectionId);
        
        const newSelection = {
            id: selectionId,
            studentId: student.id,
            studentName: student.nome,
            serie: selectedSerie,
            classe: selectedClasse,
            turno: selectedTurno,
            year: currentYear,
            slot: activeSlot,
            reason: 'Destaque por Boas Práticas',
            updatedAt: new Date().toISOString()
        };

        setDocumentNonBlocking(docRef, newSelection, { merge: true });
        setSavedSelections(prev => [...prev.filter(s => s.slot !== activeSlot), newSelection]);
        setAllSelections(prev => [...prev.filter(s => s.id !== selectionId), newSelection]);
        
        toast({ title: "Aluno Selecionado", description: `${student.nome} foi adicionado ao Slot ${activeSlot}.` });
        setIsSearchOpen(false);
    };

    const handleUpdateReason = (slot: number, reason: string) => {
        if (!firestore) return;
        const selection = savedSelections.find(s => s.slot === slot);
        if (!selection) return;

        const docRef = doc(firestore, 'good_practices', selection.id);
        const updated = { ...selection, reason };
        
        setDocumentNonBlocking(docRef, { reason }, { merge: true });
        setSavedSelections(prev => prev.map(s => s.slot === slot ? updated : s));
        setAllSelections(prev => prev.map(s => s.id === selection.id ? updated : s));
    };

    const handleRemove = async (selection: any) => {
        if (!firestore) return;
        try {
            await deleteDoc(doc(firestore, 'good_practices', selection.id));
            setSavedSelections(prev => prev.filter(s => s.id !== selection.id));
            setAllSelections(prev => prev.filter(s => s.id !== selection.id));
            toast({ title: "Removido com sucesso" });
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao remover" });
        }
    };

    const handleClearAll = async () => {
        if (!firestore || allSelections.length === 0) return;
        setIsClearing(true);
        try {
            const batch = writeBatch(firestore);
            allSelections.forEach(s => {
                batch.delete(doc(firestore, 'good_practices', s.id));
            });
            await batch.commit();
            setAllSelections([]);
            setSavedSelections([]);
            toast({ title: "Base de mérito limpa com sucesso", description: "Todos os destaques foram removidos." });
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao limpar base" });
        } finally {
            setIsClearing(false);
            setIsClearAlertOpen(false);
        }
    };

    const generateBatchPDF = async (selections: any[], filename: string) => {
        if (selections.length === 0) {
            toast({ variant: 'destructive', title: "Nada a imprimir", description: "Não existem alunos selecionados nesta categoria." });
            return;
        }

        setIsGenerating('batch');
        setBatchProgress({ current: 0, total: selections.length });

        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '0';
        document.body.appendChild(container);

        try {
            const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(container));

            for (let i = 0; i < selections.length; i++) {
                setBatchProgress({ current: i + 1, total: selections.length });
                
                await new Promise<void>(resolve => {
                    reactRoot.render(<GoodPracticesCertificate selection={selections[i]} semester={parseInt(selectedSemester)} />);
                    setTimeout(resolve, 1200); 
                });

                const canvas = await html2canvas(container, { 
                    scale: 2, 
                    useCORS: true, 
                    backgroundColor: '#ffffff',
                    logging: false 
                });
                const imgData = canvas.toDataURL('image/jpeg', 0.95);
                
                if (i > 0) pdf.addPage();
                pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
            }

            pdf.save(`${filename}_${currentYear}.pdf`);
            reactRoot.unmount();
            toast({ title: "PDF Gerado!", description: `${selections.length} certificados prontos para impressão.` });
        } catch (error) {
            console.error(error);
            toast({ variant: 'destructive', title: "Erro ao gerar PDF" });
        } finally {
            document.body.removeChild(container);
            setIsGenerating(null);
            setBatchProgress(null);
        }
    };

    const handlePrintCertificate = async (selection: any) => {
        setIsGenerating(selection.id);
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '0';
        document.body.appendChild(container);

        try {
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(container));
            await new Promise<void>(resolve => {
                reactRoot.render(<GoodPracticesCertificate selection={selection} semester={parseInt(selectedSemester)} />);
                setTimeout(resolve, 1000);
            });

            const canvas = await html2canvas(container, { 
                scale: 2, 
                useCORS: true, 
                backgroundColor: '#ffffff',
                logging: false 
            });
            const imgData = canvas.toDataURL('image/jpeg', 0.98);
            const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
            pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
            pdf.save(`Certificado_BoasPraticas_${selection.studentName.replace(/\s+/g, '_')}.pdf`);
            reactRoot.unmount();
        } catch (error) {
            console.error(error);
        } finally {
            document.body.removeChild(container);
            setIsGenerating(null);
        }
    };

    const isClassSelected = selectedSerie && selectedClasse && selectedTurno;

    return (
        <div className="space-y-8 max-w-5xl mx-auto">
            <Card className="border-primary/20 bg-primary/5 shadow-sm">
                <CardHeader className="pb-3">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                            <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                                <Printer className="h-4 w-4 text-primary" /> Painel de Impressão Coletiva
                            </CardTitle>
                            <CardDescription className="text-[10px] uppercase font-bold">Emissão de certificados em massa para o ciclo {currentYear}</CardDescription>
                        </div>
                        <div className="flex items-center gap-2 bg-background/50 p-1.5 rounded-lg border border-primary/10">
                            <Clock className="h-3.5 w-3.5 text-primary" />
                            <Label className="text-[9px] font-black uppercase mr-2">Período:</Label>
                            <Select value={selectedSemester} onValueChange={setSelectedSemester}>
                                <SelectTrigger className="h-7 w-28 text-[9px] font-bold uppercase bg-background">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1" className="text-[9px] font-bold uppercase">1º Semestre</SelectItem>
                                    <SelectItem value="2" className="text-[9px] font-bold uppercase">2º Semestre</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-3 items-center">
                    <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-9 text-[10px] font-black uppercase gap-2 border-primary/20 hover:bg-primary/10"
                        disabled={!!isGenerating || isGlobalLoading}
                        onClick={() => generateBatchPDF(allSelections, "Certificados_Todos_Alunos")}
                    >
                        {isGenerating === 'batch' ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileStack className="h-3 w-3" />}
                        Todos ({segmentStats.total.current} / {segmentStats.total.max})
                    </Button>
                    <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-9 text-[10px] font-black uppercase gap-2 border-primary/20 hover:bg-primary/10"
                        disabled={!!isGenerating || isGlobalLoading}
                        onClick={() => generateBatchPDF(allSelections.filter(s => SERIES_INFANTIL.includes(normalize(s.serie))), "Certificados_Infantil")}
                    >
                        <Baby className="h-3 w-3" /> Infantil ({segmentStats.infantil.current} / {segmentStats.infantil.max})
                    </Button>
                    <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-9 text-[10px] font-black uppercase gap-2 border-primary/20 hover:bg-primary/10"
                        disabled={!!isGenerating || isGlobalLoading}
                        onClick={() => generateBatchPDF(allSelections.filter(s => SERIES_FUND1.includes(normalize(s.serie))), "Certificados_Fund1")}
                    >
                        <Layers className="h-3 w-3" /> Fund. I ({segmentStats.fund1.current} / {segmentStats.fund1.max})
                    </Button>
                    <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-9 text-[10px] font-black uppercase gap-2 border-primary/20 hover:bg-primary/10"
                        disabled={!!isGenerating || isGlobalLoading}
                        onClick={() => generateBatchPDF(allSelections.filter(s => SERIES_FUND2.includes(normalize(s.serie))), "Certificados_Fund2")}
                    >
                        <Layers className="h-3 w-3" /> Fund. II ({segmentStats.fund2.current} / {segmentStats.fund2.max})
                    </Button>

                    <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-9 text-[10px] font-black uppercase gap-2 text-destructive hover:bg-destructive/10 ml-auto"
                        disabled={!!isGenerating || isGlobalLoading || allSelections.length === 0}
                        onClick={() => setIsClearAlertOpen(true)}
                    >
                        <Eraser className="h-3.5 w-3.5" /> Limpar Base
                    </Button>

                    {batchProgress && (
                        <div className="flex items-center gap-3 animate-pulse">
                            <span className="text-[10px] font-black text-primary uppercase">
                                Processando: {batchProgress.current} / {batchProgress.total}
                            </span>
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card className="border-primary/10 shadow-none bg-muted/10">
                <CardContent className="p-6 flex flex-col items-center gap-6">
                    <div className="text-center space-y-1">
                        <h3 className="text-lg font-black uppercase tracking-tight flex items-center justify-center gap-2 text-primary">
                            <Star className="h-5 w-5 fill-current" />
                            Seleção de Mérito por Turma
                        </h3>
                        <p className="text-xs text-muted-foreground font-medium uppercase">
                            Cada turma ativa pode ter até 3 alunos destaque por ciclo letivo.
                        </p>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
                        <div className="space-y-1.5">
                            <Label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Série</Label>
                            <Select value={selectedSerie} onValueChange={(v) => { setSelectedSerie(v); setSelectedClasse(''); setSelectedTurno(''); }}>
                                <SelectTrigger className="h-11 bg-background border-primary/20">
                                    <SelectValue placeholder="Escolha..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {filterOptions.series.map(o => (
                                        <SelectItem key={o} value={o} className={getSerieStatus(o)}>
                                            {o}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Turma</Label>
                            <Select value={selectedClasse} onValueChange={(v) => { setSelectedClasse(v); setSelectedTurno(''); }} disabled={!selectedSerie}>
                                <SelectTrigger className="h-11 bg-background border-primary/20">
                                    <SelectValue placeholder="Escolha..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {filterOptions.classes.map(o => (
                                        <SelectItem key={o} value={o} className={getClasseStatus(selectedSerie, o)}>
                                            TURMA {o}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Turno</Label>
                            <Select value={selectedTurno} onValueChange={setSelectedTurno} disabled={!selectedClasse}>
                                <SelectTrigger className="h-11 bg-background border-primary/20">
                                    <SelectValue placeholder="Escolha..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {filterOptions.turnos.map(o => (
                                        <SelectItem key={o} value={o} className={getTurnoStatus(selectedSerie, selectedClasse, o)}>
                                            {o}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {isClassSelected && savedSelections.length > 0 && (
                        <Button 
                            variant="secondary" 
                            className="w-full h-11 font-black uppercase text-[10px] gap-2 shadow-sm"
                            disabled={!!isGenerating}
                            onClick={() => generateBatchPDF(savedSelections, `Certificados_${selectedSerie}_${selectedClasse}`)}
                        >
                            <Printer className="h-4 w-4" /> Imprimir 3 Destaques desta Turma ({selectedSemester}º Semestre)
                        </Button>
                    )}
                </CardContent>
            </Card>

            {isClassSelected ? (
                isLoading ? (
                    <div className="flex flex-col items-center justify-center py-20">
                        <Loader2 className="h-10 w-10 animate-spin text-primary opacity-20" />
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4">
                        {SLOT_TYPES.map(slot => {
                            const selection = savedSelections.find(s => s.slot === slot);
                            return (
                                <Card key={slot} className={cn(
                                    "relative group transition-all border-2",
                                    selection ? "border-primary/20 bg-primary/5 shadow-md" : "border-dashed border-muted-foreground/20 bg-muted/5"
                                )}>
                                    <div className="absolute -top-3 left-4">
                                        <Badge className="bg-primary font-black uppercase text-[9px] tracking-widest h-6 px-3">
                                            Vaga {slot}
                                        </Badge>
                                    </div>
                                    
                                    <CardContent className="p-6 pt-10">
                                        {selection ? (
                                            <div className="space-y-6">
                                                <div className="text-center space-y-1">
                                                    <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                                                        <Award className="h-8 w-8 text-primary" />
                                                    </div>
                                                    <h4 className="font-black text-sm uppercase leading-tight">{selection.studentName}</h4>
                                                    <p className="text-[10px] font-bold text-muted-foreground uppercase">{selection.serie} {selection.classe} • {selection.turno}</p>
                                                </div>

                                                <div className="space-y-2">
                                                    <Label className="text-[9px] font-black uppercase text-muted-foreground">Motivo do Reconhecimento</Label>
                                                    <Input 
                                                        value={selection.reason} 
                                                        onChange={(e) => handleUpdateReason(slot, e.target.value)}
                                                        className="h-9 text-xs font-medium bg-background"
                                                        placeholder="Ex: Melhoria de comportamento..."
                                                    />
                                                </div>

                                                <div className="grid grid-cols-2 gap-2 pt-2">
                                                    <Button 
                                                        onClick={() => handlePrintCertificate(selection)} 
                                                        variant="default" 
                                                        className="h-9 text-[9px] font-black uppercase shadow-lg shadow-primary/20"
                                                        disabled={!!isGenerating}
                                                    >
                                                        {isGenerating === selection.id ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <Printer className="h-3 w-3 mr-1.5" />}
                                                        Certificado
                                                    </Button>
                                                    <Button 
                                                        variant="ghost" 
                                                        onClick={() => handleRemove(selection)}
                                                        className="h-9 text-[9px] font-black uppercase text-destructive hover:bg-destructive/10"
                                                    >
                                                        <Trash2 className="h-3 w-3 mr-1.5" /> Remover
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center py-10 space-y-4">
                                                <div className="h-12 w-12 rounded-full border-2 border-dashed border-muted-foreground/30 flex items-center justify-center">
                                                    <UserPlus className="h-6 w-6 text-muted-foreground/40" />
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-4">Slot Disponível</p>
                                                    <Button onClick={() => handleOpenSearch(slot)} variant="outline" size="sm" className="font-bold uppercase text-[10px] h-8 px-6">
                                                        Escolher Aluno
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            )
                        })}
                    </div>
                )
            ) : (
                <div className="text-center py-32 bg-muted/5 border-2 border-dashed rounded-2xl">
                    <Users className="h-16 w-16 mx-auto mb-4 text-muted-foreground/10" />
                    <h3 className="text-lg font-bold uppercase tracking-widest text-muted-foreground/40">Selecione uma Turma Completa</h3>
                    <p className="text-sm text-muted-foreground/30">Filtre por Série, Turma e Turno para gerir os destaques individuais.</p>
                </div>
            )}

            <Dialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                <DialogContent className="sm:max-w-md h-[80vh] flex flex-col p-0 overflow-hidden">
                    <DialogHeader className="p-6 bg-muted/30 border-b">
                        <DialogTitle className="uppercase font-black text-primary flex items-center gap-2">
                            <Users className="h-5 w-5" /> Alunos da Turma
                        </DialogTitle>
                        <DialogDescription className="text-xs font-bold uppercase">
                            {selectedSerie} {selectedClasse} • {selectedTurno}
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="px-6 py-4 border-b bg-background">
                        <div className="relative group">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                            <Input 
                                placeholder="Filtrar por nome nesta turma..." 
                                value={searchTerm} 
                                onChange={(e) => setSearchTerm(e.target.value)} 
                                className="h-10 pl-10"
                            />
                        </div>
                    </div>

                    <ScrollArea className="flex-1 px-6">
                        <div className="py-4 space-y-2">
                            {studentSuggestions.length > 0 ? (
                                studentSuggestions.map(s => (
                                    <div 
                                        key={s.id} 
                                        className="p-3 border rounded-xl hover:bg-primary/5 cursor-pointer flex justify-between items-center group transition-colors bg-card shadow-sm"
                                        onClick={() => handleAddStudent(s)}
                                    >
                                        <div>
                                            <p className="font-black text-sm uppercase group-hover:text-primary">{s.nome}</p>
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase">RM: {s.rm}</p>
                                        </div>
                                        <CheckCircle2 className="h-5 w-5 text-muted-foreground/20 group-hover:text-primary transition-colors" />
                                    </div>
                                ))
                            ) : (
                                <div className="text-center py-20 text-muted-foreground opacity-30 flex flex-col items-center">
                                    <Search className="h-12 w-12 mb-2" />
                                    <p className="text-xs font-black uppercase tracking-widest">Nenhum aluno encontrado</p>
                                </div>
                            )}
                        </div>
                    </ScrollArea>
                </DialogContent>
            </Dialog>

            <AlertDialog open={isClearAlertOpen} onOpenChange={setIsClearAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                            <AlertTriangle className="h-5 w-5" />
                            Limpar Toda a Base de Mérito?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta ação irá eliminar permanentemente <strong className="text-foreground">todos os {allSelections.length} alunos selecionados</strong> para Boas Práticas no ano letivo de {currentYear}. Esta operação não pode ser desfeita.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isClearing}>Cancelar</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleClearAll} 
                            disabled={isClearing}
                            className="bg-destructive hover:bg-destructive/90 font-bold uppercase text-xs"
                        >
                            {isClearing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Eraser className="h-4 w-4 mr-2" />}
                            Sim, Limpar Tudo
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}