'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, writeBatch, getDocs } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Save, NotebookPen, TrendingUp, AlertTriangle, GraduationCap, UserCheck, Info as InfoIcon, BookOpen, Layers, Clock, Calendar, Users, Printer, X, FileQuestion, CheckCircle, ShieldAlert } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { calculateAnnualAverage, calculateSubjectAverage, normalizeAcademicString, getCanonicalGradesMap, getCanonicalSubjectName } from '@/lib/academic-utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type EtapaGrade = {
    etapa1?: number | null;
    etapa2?: number | null;
    etapa3?: number | null;
    etapa4?: number | null;
    mediaFinal?: number | null;
};
type GradesMap = { [studentId: string]: EtapaGrade };
type PerformanceStatus = 'all' | 'approved' | 'recovery' | 'pending';

const getDisciplineAbbreviation = (key: string) => {
    const n = normalizeAcademicString(key);
    if (n.includes('portuguesa')) return "POR";
    if (n.includes('religioso')) return "REL";
    if (n === 'matematica') return "MAT";
    if (n === 'ciencias') return "CIE";
    if (n === 'geografia') return "GEO";
    if (n === 'historia') return "HIS";
    if (n === 'ingles' || n.includes('inglesa')) return "ING";
    if (n.includes('fisica')) return "EDF";
    if (n.includes('arte')) return "ART";
    return key.substring(0, 3).toUpperCase();
};

export default function GradesManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const [filters, setFilters] = useState({ ensino: '', serie: '', classe: '', turno: '' });
    const [selectedDiscipline, setSelectedDiscipline] = useState('Resultado Final');
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
    const [performanceFilter, setPerformanceFilter] = useState<PerformanceStatus>('all');
    
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isLoadingOptions, setIsLoadingOptions] = useState(true);
    const [studentsInView, setStudentsInView] = useState<any[]>([]);
    const [isLoadingStudents, setIsLoadingStudents] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [grades, setGrades] = useState<GradesMap>({});

    const normalize = (val: any) => 
        String(val || '')
            .trim()
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    const availableDisciplines = [
        "Resultado Final", "Língua Portuguesa", "Matemática", "Ciências", "História", 
        "Geografia", "Inglês", "Arte/Literatura", "Educação Física", "Ensino Religioso"
    ];

    const availableYears = useMemo(() => {
        const currentYear = new Date().getFullYear();
        return Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());
    }, []);

    useEffect(() => {
        const fetchStudents = async () => {
            if (!firestore) return;
            setIsLoadingOptions(true);
            try {
                const q = query(collection(firestore, "alunos"));
                const querySnapshot = await getDocs(q);
                const studentsData = querySnapshot.docs
                    .map(doc => ({ id: doc.id, ...doc.data() }))
                    .filter(s => !s.status || s.status === 'ATIVO');
                setAllStudents(studentsData);
            } catch (error) { console.error(error); } finally { setIsLoadingOptions(false); }
        };
        fetchStudents();
    }, [firestore]);
    
    const uniqueFilterOptions = useMemo(() => {
        const getUnique = (key: string, data: any[]) =>
            [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

        let filtered = allStudents;
        const ensinos = getUnique('ensino', filtered);
        if(filters.ensino) filtered = filtered.filter(s => normalize(s.ensino) === normalize(filters.ensino));
        const series = getUnique('serie', filtered);
        if(filters.serie) filtered = filtered.filter(s => normalize(s.serie) === normalize(filters.serie));
        const classes = getUnique('classe', filtered);
        if(filters.classe) filtered = filtered.filter(s => normalize(s.classe) === normalize(filters.classe));
        const turnos = getUnique('turno', filtered);
        
        return { ensinos, series, classes, turnos };
    }, [allStudents, filters]);
    
    const isDataVisible = !!filters.ensino;

    useEffect(() => {
        if (isDataVisible && allStudents.length > 0) {
            setIsLoadingStudents(true);
            const baseList = allStudents.filter(s => {
                const matchEnsino = normalize(s.ensino) === normalize(filters.ensino);
                const matchSerie = !filters.serie || filters.serie === 'all' || normalize(s.serie) === normalize(filters.serie);
                const matchClasse = !filters.classe || filters.classe === 'all' || normalize(s.classe) === normalize(filters.classe);
                const matchTurno = !filters.turno || filters.turno === 'all' || normalize(s.turno) === normalize(filters.turno);
                return matchEnsino && matchSerie && matchClasse && matchTurno;
            });

            const filteredByPerformance = baseList.filter(student => {
                if (performanceFilter === 'all') return true;
                const yearData = student.boletim?.[selectedYear];
                const ensino = student.ensino || '';
                const canonicalMap = getCanonicalGradesMap(yearData?.notas || {}, ensino);
                
                if (selectedDiscipline === 'Resultado Final') {
                    const annualAvg = calculateAnnualAverage(yearData, ensino);
                    const hasRecovery = Object.values(canonicalMap).some(n => {
                        const m = calculateSubjectAverage(n);
                        return m !== null && m < 6.0;
                    });
                    
                    const isF2 = ensino.toUpperCase().includes('FUNDAMENTAL II');
                    const requiredCount = isF2 ? 9 : 8; 
                    const actualCount = Object.keys(canonicalMap).length;
                    const isPending = actualCount < requiredCount || Object.values(canonicalMap).some(n => n.etapa1 == null || n.etapa2 == null || n.etapa3 == null || n.etapa4 == null);

                    if (performanceFilter === 'approved') return annualAvg >= 6.0 && !hasRecovery;
                    if (performanceFilter === 'recovery') return hasRecovery;
                    if (performanceFilter === 'pending') return isPending;
                } else {
                    const canonKey = getCanonicalSubjectName(selectedDiscipline, ensino);
                    const discGrades = canonKey ? canonicalMap[canonKey] : null;
                    const avg = calculateSubjectAverage(discGrades);
                    const isPending = !discGrades || discGrades.etapa1 == null || discGrades.etapa2 == null || discGrades.etapa3 == null || discGrades.etapa4 == null;
                    
                    if (performanceFilter === 'approved') return avg !== null && avg >= 6.0;
                    if (performanceFilter === 'recovery') return avg !== null && avg < 6.0;
                    if (performanceFilter === 'pending') return isPending;
                }
                return true;
            });
            setStudentsInView(filteredByPerformance.sort((a,b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR')));
            setIsLoadingStudents(false);
        } else { setStudentsInView([]); }
    }, [isDataVisible, filters, allStudents, performanceFilter, selectedDiscipline, selectedYear]);

    useEffect(() => {
        if (studentsInView.length > 0 && selectedDiscipline !== 'Resultado Final' && selectedYear) {
            const newGrades: GradesMap = {};
            studentsInView.forEach(student => {
                const yearData = student.boletim?.[selectedYear];
                const canonKey = getCanonicalSubjectName(selectedDiscipline, student.ensino);
                const canonicalMap = getCanonicalGradesMap(yearData?.notas || {}, student.ensino);
                const discGrades = canonKey ? canonicalMap[canonKey] : null;
                newGrades[student.id] = { etapa1: discGrades?.etapa1 ?? null, etapa2: discGrades?.etapa2 ?? null, etapa3: discGrades?.etapa3 ?? null, etapa4: discGrades?.etapa4 ?? null };
            });
            setGrades(newGrades);
        } else { setGrades({}); }
    }, [studentsInView, selectedDiscipline, selectedYear]);

    const globalStats = useMemo(() => {
        const baseStudents = allStudents.filter(s => {
            const matchEnsino = normalize(s.ensino) === normalize(filters.ensino);
            const matchSerie = !filters.serie || filters.serie === 'all' || normalize(s.serie) === normalize(filters.serie);
            const matchClasse = !filters.classe || filters.classe === 'all' || normalize(s.classe) === normalize(filters.classe);
            const matchTurno = !filters.turno || filters.turno === 'all' || normalize(s.turno) === normalize(filters.turno);
            return matchEnsino && matchSerie && matchClasse && matchTurno;
        });
        if (baseStudents.length === 0) return null;
        let totalApproved = 0, totalRecovery = 0, sumAverages = 0, countAverages = 0;
        baseStudents.forEach(student => {
            const yearData = student.boletim?.[selectedYear];
            const ensino = student.ensino || '';
            const canonicalMap = getCanonicalGradesMap(yearData?.notas || {}, ensino);
            if (selectedDiscipline === 'Resultado Final') {
                const avg = calculateAnnualAverage(yearData, ensino);
                if (avg > 0) { sumAverages += avg; countAverages++; }
                const hasFailure = Object.values(canonicalMap).some(n => { const m = calculateSubjectAverage(n); return m !== null && m < 6.0; });
                if (hasFailure || (avg > 0 && avg < 6.0)) totalRecovery++;
                else if (avg >= 6.0) totalApproved++;
            } else {
                const canonKey = getCanonicalSubjectName(selectedDiscipline, ensino);
                const discGrades = canonKey ? canonicalMap[canonKey] : null;
                const m = calculateSubjectAverage(discGrades);
                if (m !== null) { sumAverages += m; countAverages++; if (m < 6.0) totalRecovery++; else totalApproved++; }
            }
        });
        return { avgGlobal: countAverages > 0 ? sumAverages / countAverages : 0, approved: totalApproved, recovery: totalRecovery, total: baseStudents.length, successRate: countAverages > 0 ? (totalApproved / countAverages) * 100 : 0 };
    }, [allStudents, filters, selectedYear, selectedDiscipline]);

    const handleGradeChange = (studentId: string, etapa: string, value: string) => {
        const val = value.replace(',', '.');
        if (val === '') { setGrades(prev => ({ ...prev, [studentId]: { ...prev[studentId], [etapa]: null } })); return; }
        const num = parseFloat(val);
        if (!isNaN(num) && num >= 0 && num <= 10) { setGrades(prev => ({ ...prev, [studentId]: { ...prev[studentId], [etapa]: num } })); }
    };

    const handleSaveChanges = async () => {
        if (!firestore || selectedDiscipline === 'Resultado Final' || !selectedYear) return;
        setIsSaving(true);
        try {
            const batch = writeBatch(firestore);
            let updateCount = 0;
            for (const student of studentsInView) {
                const sGrades = grades[student.id]; if (!sGrades) continue;
                const yearData = student.boletim?.[selectedYear];
                const canonKey = getCanonicalSubjectName(selectedDiscipline, student.ensino); if (!canonKey) continue;
                const canonicalMap = getCanonicalGradesMap(yearData?.notas || {}, student.ensino);
                const currentGrades = canonicalMap[canonKey] || {};
                
                if (sGrades.etapa1 === (currentGrades.etapa1 ?? null) && sGrades.etapa2 === (currentGrades.etapa2 ?? null) && sGrades.etapa3 === (currentGrades.etapa3 ?? null) && sGrades.etapa4 === (currentGrades.etapa4 ?? null)) continue;
                const avg = calculateSubjectAverage(sGrades);
                const dbKey = normalizeAcademicString(canonKey);
                batch.update(doc(firestore, 'alunos', student.id), { [`boletim.${selectedYear}.notas.${dbKey}`]: { ...sGrades, mediaFinal: avg }, [`boletim.${selectedYear}.info`]: { serie: student.serie || null, classe: student.classe || null, turno: student.turno || null }, updatedAt: new Date().toISOString() });
                updateCount++;
            }
            if (updateCount > 0) { await batch.commit(); toast({ title: "Notas Sincronizadas", description: `${updateCount} fichas foram atualizadas.` }); }
        } catch (error) { toast({ variant: "destructive", title: "Erro ao Salvar" }); } finally { setIsSaving(false); }
    };

    const handlePrintRecoveryList = async () => {
        if (studentsInView.length === 0) return;
        const { default: jsPDF } = await import('jspdf');
        const { default: autoTable } = await import('jspdf-autotable');
        
        const doc = new jsPDF();
        const timestamp = format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR });
        
        const drawHeader = (pdf: any) => {
            const pageWidth = pdf.internal.pageSize.getWidth();
            
            pdf.setFontSize(10);
            pdf.setFont('helvetica', 'bold');
            pdf.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', pageWidth / 2, 12, { align: 'center' });
            
            pdf.setFontSize(14);
            pdf.setTextColor(198, 40, 40); // Vermelho institucional de alerta
            pdf.text(`RELATÓRIO DE RECUPERAÇÃO - ${selectedYear}`, pageWidth / 2, 20, { align: 'center' });
            
            pdf.setTextColor(0, 0, 0);
            pdf.setFontSize(8);
            pdf.setFont('helvetica', 'normal');
            pdf.text(`EMISSÃO: ${timestamp}`, pageWidth - 14, 26, { align: 'right' });
            pdf.text(`SEGMENTO: ${filters.ensino}`, 14, 26);
        };

        const recoveryDataByClass: Record<string, any[]> = {};
        
        // Coletar alunos em recuperação na visão atual
        studentsInView.forEach(student => {
            const yearData = student.boletim?.[selectedYear];
            const canonicalMap = getCanonicalGradesMap(yearData?.notas || {}, student.ensino);
            const failingSubjects: string[] = [], failingAverages: string[] = [];
            
            Object.entries(canonicalMap).forEach(([key, n]) => {
                const m = calculateSubjectAverage(n);
                if (m !== null && m < 6.0) { 
                    failingSubjects.push(getDisciplineAbbreviation(key)); 
                    failingAverages.push(m.toFixed(1).replace('.', ',')); 
                }
            });

            if (failingSubjects.length > 0) {
                const classKey = `${student.serie || 'SEM SÉRIE'} ${student.classe || ''} (${student.turno || 'S/T'})`.toUpperCase();
                if (!recoveryDataByClass[classKey]) recoveryDataByClass[classKey] = [];
                recoveryDataByClass[classKey].push([
                    student.nome.toUpperCase(), 
                    failingSubjects.join(' • '), 
                    failingAverages.join(' / ')
                ]);
            }
        });

        const classKeys = Object.keys(recoveryDataByClass).sort();
        if (classKeys.length === 0) { 
            toast({ title: "Tudo em Ordem", description: "Nenhum aluno em recuperação nesta listagem." }); 
            return; 
        }

        let currentY = 32;
        drawHeader(doc);

        classKeys.forEach((key) => {
            const pageHeight = doc.internal.pageSize.getHeight();
            
            // Verificar quebra de página antes do título da turma
            if (currentY > pageHeight - 40) {
                doc.addPage();
                drawHeader(doc);
                currentY = 32;
            }

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(198, 40, 40);
            doc.text(`TURMA: ${key}`, 14, currentY);
            doc.setTextColor(0, 0, 0);

            autoTable(doc, { 
                startY: currentY + 4, 
                head: [['NOME DO ESTUDANTE', 'DISCIPLINAS EM DÉBITO', 'MÉDIAS']], 
                body: recoveryDataByClass[key], 
                theme: 'grid', 
                headStyles: { 
                    fillColor: [198, 40, 40], 
                    textColor: [255, 255, 255], 
                    fontStyle: 'bold',
                    fontSize: 8,
                    halign: 'center'
                }, 
                styles: { 
                    fontSize: 7, 
                    cellPadding: 2,
                    valign: 'middle'
                },
                columnStyles: {
                    0: { cellWidth: 'auto' },
                    1: { cellWidth: 55, halign: 'left' },
                    2: { cellWidth: 20, halign: 'center' }
                }
            });
            
            currentY = (doc as any).lastAutoTable.finalY + 12;
        });

        // Rodapé em todas as páginas
        const pageCount = doc.internal.pages.length - 1;
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            doc.setFontSize(7);
            doc.setTextColor(150, 150, 150);
            doc.text(`Página ${i} de ${pageCount}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
            
            // Barra institucional no rodapé
            doc.setFillColor(198, 40, 40);
            doc.rect(14, pageHeight - 15, pageWidth - 28, 0.5, 'F');
        }

        doc.save(`Relatorio_Recuperacao_${selectedYear}_${filters.ensino.replace(/\s+/g, '_')}.pdf`);
    };

    return (
        <div className="space-y-6">
            <Card className="border-primary/10 shadow-none bg-muted/20">
                <CardContent className="p-3 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm"><Calendar className="h-4 w-4 text-primary" /><Select value={selectedYear} onValueChange={setSelectedYear}><SelectTrigger className="h-7 w-24 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue /></SelectTrigger><SelectContent>{availableYears.map(y => <SelectItem key={y} value={y} className="text-[11px] font-bold">Ciclo {y}</SelectItem>)}</SelectContent></Select></div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm"><Layers className="h-4 w-4 text-primary" /><Select value={filters.ensino} onValueChange={v => setFilters({...filters, ensino: v, serie: '', classe: '', turno: ''})}><SelectTrigger className="h-7 w-32 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue placeholder="Ensino" /></SelectTrigger><SelectContent>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}</SelectContent></Select></div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm"><BookOpen className="h-4 w-4 text-primary" /><Select value={filters.serie} onValueChange={v => setFilters({...filters, serie: v, classe: '', turno: ''})} disabled={!filters.ensino}><SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger><SelectContent><SelectItem value="all">TODAS</SelectItem>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}</SelectContent></Select></div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm"><Users className="h-4 w-4 text-primary" /><Select value={filters.classe} onValueChange={v => setFilters({...filters, classe: v, turno: ''})} disabled={!filters.serie || filters.serie === 'all'}><SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger><SelectContent><SelectItem value="all">TODAS</SelectItem>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">TURMA {o}</SelectItem>)}</SelectContent></Select></div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm"><Clock className="h-4 w-4 text-primary" /><Select value={filters.turno} onValueChange={v => setFilters({...filters, turno: v})} disabled={!filters.classe || filters.classe === 'all'}><SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger><SelectContent><SelectItem value="all">TODOS</SelectItem>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}</SelectContent></Select></div>
                </CardContent>
            </Card>

            {isDataVisible ? (
                isLoadingStudents ? (
                    <div className="flex flex-col items-center justify-center py-32"><Loader2 className="h-12 w-12 animate-spin text-primary opacity-20" /><p className="text-[10px] font-black uppercase tracking-[0.3em] mt-4 text-muted-foreground">A sincronizar...</p></div>
                ) : (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                            <StatCard icon={TrendingUp} label={selectedDiscipline === 'Resultado Final' ? "Média Global" : "Média Disciplina"} value={globalStats?.avgGlobal.toFixed(1).replace('.', ',') || '0,0'} color="text-primary" />
                            <StatCard icon={UserCheck} label="Aprovados" value={globalStats?.approved || 0} color="text-green-600" />
                            <StatCard icon={AlertTriangle} label="Recuperação" value={globalStats?.recovery || 0} color="text-destructive" />
                            <StatCard icon={GraduationCap} label="Taxa de Êxito" value={globalStats ? `${globalStats.successRate.toFixed(1)}%` : '0%'} color="text-blue-600" />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 px-1">
                            <p className="text-[9px] font-black uppercase text-muted-foreground mr-2 tracking-widest">Filtrar Situação:</p>
                            <div className="flex flex-wrap bg-muted/30 p-1 rounded-xl border border-primary/5">
                                <Button variant="ghost" size="sm" onClick={() => setPerformanceFilter('all')} className={cn("h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all", performanceFilter === 'all' ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>Todos</Button>
                                <Button variant="ghost" size="sm" onClick={() => setPerformanceFilter('approved')} className={cn("h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all gap-2", performanceFilter === 'approved' ? "bg-background text-green-600 shadow-sm" : "text-muted-foreground hover:text-foreground")}><CheckCircle className="h-3 w-3" /> Aprovados</Button>
                                <Button variant="ghost" size="sm" onClick={() => setPerformanceFilter('recovery')} className={cn("h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all gap-2", performanceFilter === 'recovery' ? "bg-background text-destructive shadow-sm" : "text-muted-foreground hover:text-foreground")}><AlertTriangle className="h-3 w-3" /> Recuperação</Button>
                                <Button variant="ghost" size="sm" onClick={() => setPerformanceFilter('pending')} className={cn("h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all gap-2", performanceFilter === 'pending' ? "bg-background text-orange-600 shadow-sm" : "text-muted-foreground hover:text-foreground")}><FileQuestion className="h-3 w-3" /> Pendentes</Button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 px-1">
                             <div className="flex items-center gap-2 px-4 py-1.5 bg-primary/5 rounded-lg border border-primary/20 shadow-sm w-full sm:w-auto">
                                <NotebookPen className="h-4 w-4 text-primary" />
                                <Select value={selectedDiscipline} onValueChange={setSelectedDiscipline}>
                                    <SelectTrigger className="h-7 w-full sm:w-48 border-none p-0 focus:ring-0 text-[11px] font-black uppercase text-primary"><SelectValue /></SelectTrigger>
                                    <SelectContent>{availableDisciplines.map(d => <SelectItem key={d} value={d} className="text-[11px] font-bold uppercase">{d}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            {selectedDiscipline !== 'Resultado Final' && (
                                <Button onClick={handleSaveChanges} disabled={isSaving} size="sm" className="h-9 px-6 font-black uppercase text-[10px] shadow-lg flex-1 sm:flex-none">
                                    {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Save className="h-3.5 w-3.5 mr-2" />} Salvar Alterações
                                </Button>
                            )}
                            <Button onClick={handlePrintRecoveryList} variant="outline" size="sm" className="h-9 px-6 font-black uppercase text-[10px] border-destructive text-destructive flex-1 sm:flex-none"><Printer className="h-3.5 w-3.5 mr-2" /> Lista de Recuperação</Button>
                        </div>

                        <Card className="border-primary/10 overflow-hidden shadow-md">
                            <CardHeader className="bg-muted/30 border-b py-3"><CardTitle className="text-sm font-black uppercase tracking-tight">{selectedDiscipline}</CardTitle></CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader className="bg-muted/50">
                                        <TableRow className="h-10">
                                            <TableHead className="w-12 text-center text-[9px]">Nº</TableHead>
                                            <TableHead className="font-black uppercase text-[9px]">Estudante / Identificação</TableHead>
                                            {selectedDiscipline === 'Resultado Final' ? (
                                                <>
                                                    <TableHead className="text-center text-[9px]">Média Anual</TableHead>
                                                    <TableHead className="text-right pr-6 text-[9px]">Situação Académica</TableHead>
                                                </>
                                            ) : (
                                                <>
                                                    <TableHead className="text-center text-[9px] w-20">1º B</TableHead><TableHead className="text-center text-[9px] w-20">2º B</TableHead>
                                                    <TableHead className="text-center text-[9px] w-20">3º B</TableHead><TableHead className="text-center text-[9px] w-20">4º B</TableHead>
                                                    <TableHead className="text-center text-[9px] bg-primary/5">Média</TableHead>
                                                    <TableHead className="text-right pr-6 text-[9px]">Situação</TableHead>
                                                </>
                                            )}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {studentsInView.map((student, idx) => {
                                            const yearData = student.boletim?.[selectedYear];
                                            const studentInfoLabel = `${student.serie} ${student.classe} • ${student.turno}`.toUpperCase();

                                            if (selectedDiscipline === 'Resultado Final') {
                                                const avg = calculateAnnualAverage(yearData, student.ensino);
                                                const canonicalMap = getCanonicalGradesMap(yearData?.notas || {}, student.ensino);
                                                const failingSubjects: string[] = [];
                                                Object.entries(canonicalMap).forEach(([key, n]) => {
                                                    const m = calculateSubjectAverage(n);
                                                    if (m !== null && m < 6.0) failingSubjects.push(getDisciplineAbbreviation(key));
                                                });

                                                return (
                                                    <TableRow key={student.id} className="h-14">
                                                        <TableCell className="text-center text-[10px]">{idx + 1}</TableCell>
                                                        <TableCell>
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-sm uppercase">{student.nome}</span>
                                                                <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                                                                    {studentInfoLabel}
                                                                </span>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-center">
                                                            <span className={cn("text-lg font-black", avg >= 9 ? "text-primary" : avg >= 6 ? "text-foreground" : "text-destructive")}>
                                                                {avg > 0 ? avg.toFixed(1).replace('.', ',') : '-'}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="text-right pr-6">
                                                            <div className="flex flex-col items-end gap-1.5">
                                                                <Badge variant={avg >= 6 && failingSubjects.length === 0 ? 'default' : 'destructive'} className="uppercase font-black text-[9px] px-3">
                                                                    {avg >= 6 && failingSubjects.length === 0 ? 'APROVADO' : 'RECUPERAÇÃO'}
                                                                </Badge>
                                                                {failingSubjects.length > 0 && (
                                                                    <div className="flex flex-wrap justify-end gap-1 max-w-[200px]">
                                                                        {failingSubjects.map(s => (
                                                                            <Badge key={s} variant="outline" className="text-[8px] h-4 py-0 leading-none bg-destructive/5 text-destructive border-destructive/20">{s}</Badge>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            }
                                            const sGrades = grades[student.id];
                                            const avg = calculateSubjectAverage(sGrades);
                                            return (
                                                <TableRow key={student.id} className="h-12">
                                                    <TableCell className="text-center text-[10px]">{idx + 1}</TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col">
                                                            <span className="font-bold text-xs uppercase">{student.nome}</span>
                                                            <span className="text-[9px] text-muted-foreground uppercase">{studentInfoLabel}</span>
                                                        </div>
                                                    </TableCell>
                                                    {(['etapa1', 'etapa2', 'etapa3', 'etapa4'] as const).map(e => (
                                                        <TableCell key={e} className="p-1"><Input value={(sGrades?.[e] === null) ? '' : String(sGrades?.[e]).replace('.', ',')} onChange={(ev) => handleGradeChange(student.id, e, ev.target.value)} className="w-12 h-7 text-center mx-auto text-[10px] font-bold" /></TableCell>
                                                    ))}
                                                    <TableCell className="text-center bg-primary/5 font-black">{avg !== null ? avg.toFixed(1).replace('.', ',') : '-'}</TableCell>
                                                    <TableCell className="text-right pr-6"><Badge variant={avg === null ? 'outline' : avg >= 6 ? 'default' : 'destructive'}>{avg === null ? 'PENDENTE' : avg >= 6 ? 'APROVADO' : 'RECUPERAÇÃO'}</Badge></TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                )
            ) : (
                <div className="p-32 text-center border-2 border-dashed rounded-[2.5rem] bg-muted/5"><TrendingUp className="h-12 w-12 text-primary/20 mx-auto" /><h3 className="mt-8 text-xl font-black uppercase tracking-widest text-muted-foreground">Monitor de Desempenho</h3></div>
            )}
        </div>
    );
}

function StatCard({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number, color: string }) {
    return (
        <Card className="border-primary/5 shadow-sm overflow-hidden relative group">
            <div className={cn("absolute top-0 left-0 w-1 h-full", color.replace('text', 'bg'))}></div>
            <CardContent className="p-4 flex items-center gap-4">
                <div className={cn("p-2.5 rounded-xl bg-muted/50 group-hover:scale-110 transition-transform", color)}><Icon className="h-5 w-5" /></div>
                <div><p className="text-[9px] font-black uppercase text-muted-foreground tracking-[0.2em] mb-0.5">{label}</p><p className="text-xl md:text-2xl font-black tracking-tight">{value}</p></div>
            </CardContent>
        </Card>
    );
}
