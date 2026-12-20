'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, writeBatch, getDocs } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Save, NotebookPen, TrendingUp, AlertTriangle, GraduationCap, UserCheck, Info as InfoIcon, BookOpen, Layers, Clock, Calendar, Users, Printer, X, FileQuestion, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { disciplinas as rawDisciplines } from '@/lib/disciplinas.json';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { calculateAnnualAverage, calculateSubjectAverage, normalizeAcademicString } from '@/lib/academic-utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

type EtapaGrade = {
    etapa1?: number | null;
    etapa2?: number | null;
    etapa3?: number | null;
    etapa4?: number | null;
    mediaFinal?: number | null;
};
type GradesMap = { [studentId: string]: EtapaGrade };
type PerformanceStatus = 'all' | 'approved' | 'recovery' | 'pending';

const drawOfficialFooter = (doc: jsPDF) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 10;
    const footerY = pageHeight - 15;

    doc.setFillColor(0, 133, 127);
    doc.rect(margin, footerY, (pageWidth - 2 * margin) * 0.8, 1.5, 'F');
    doc.setFillColor(243, 138, 0);
    doc.rect(margin + (pageWidth - 2 * margin) * 0.8, footerY, (pageWidth - 2 * margin) * 0.2, 1.5, 'F');

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('EDUCAÇÃO', margin, footerY + 5);
    doc.setFontSize(6.5);
    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', margin + 22, footerY + 5);
};

const getDisciplineAbbreviation = (key: string) => {
    const n = normalizeAcademicString(key);
    if (n.includes('portuguesa') || n === 'portugues' || n === 'port' || n === 'lp') return "POR";
    if (n.includes('religioso') || n === 'rel' || n === 'er' || n === 'ensrel') return "REL";
    if (n === 'matematica' || n === 'mat') return "MAT";
    if (n === 'ciencias' || n === 'cien' || n === 'cn') return "CIE";
    if (n === 'geografia' || n === 'geo') return "GEO";
    if (n === 'historia' || n === 'his') return "HIS";
    if (n === 'ingles' || n === 'ing') return "ING";
    if (n.includes('fisica') || n === 'edf') return "EDF";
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

    const availableDisciplines = useMemo(() => {
        const base = rawDisciplines.filter(d => d !== "Arte/Literatura");
        return ["Resultado Final", ...base];
    }, []);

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
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoadingOptions(false);
            }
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
    
    const isClassSelected = useMemo(() => {
        return !!(filters.ensino && filters.serie && filters.classe && filters.turno);
    }, [filters]);

    const isDataVisible = useMemo(() => {
        return !!filters.ensino;
    }, [filters.ensino]);

    const findDisciplineKeyInBoletim = (boletimNotas: any, searchName: string) => {
        if (!boletimNotas || !searchName) return null;
        const normalizedSearch = normalizeAcademicString(searchName);
        
        if (normalizedSearch === 'arte') {
            return Object.keys(boletimNotas).find(key => {
                const k = normalizeAcademicString(key);
                return k === 'arte' || k === 'artes' || k === 'arteliteratura' || k === 'arte_literatura' || k === 'arte-literatura';
            }) || 'arte';
        }

        if (boletimNotas[normalizedSearch]) return normalizedSearch;
        return Object.keys(boletimNotas).find(key => normalizeAcademicString(key) === normalizedSearch) || normalizedSearch;
    };

    const shouldIgnoreDisciplineForStudent = (key: string, studentEnsino: string) => {
        const normKey = normalizeAcademicString(key);
        
        // Lista expandida de chaves de metadados para ignorar no loop de disciplinas
        const metadataKeys = [
            'aluno', 'nome', 'rm', 'matricula', 'id', 'censo', 'cpf', 
            'serie', 'classe', 'turma', 'turno', 'ensino', 'filiacao', 
            'nascimento', 'telefone', 'endereco', 'responsavel', 
            'mae', 'pai', 'situacao', 'status', 'data', 'resultado', 'info'
        ];
        
        if (metadataKeys.some(m => normKey.includes(m))) return true;

        const ensino = (studentEnsino || '').toUpperCase();
        const isFund1 = ensino.includes('FUNDAMENTAL I') || ensino.includes('EFI');
        const isFund2 = ensino.includes('FUNDAMENTAL II') || ensino.includes('EFII');

        // Ignorar Arte/Literatura no Fund 1
        if (isFund1 && normKey.includes('literatura')) return true;
        // Ignorar Arte simples no Fund 2
        if (isFund2 && normKey === 'arte') return true;
        
        return false;
    };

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
                const notas = yearData?.notas || {};
                const ensino = student.ensino || '';
                
                if (selectedDiscipline === 'Resultado Final') {
                    const annualAvg = calculateAnnualAverage(yearData);
                    
                    const hasRecoveryInSomeSubject = Object.entries(notas).some(([key, n]: [string, any]) => {
                        if (shouldIgnoreDisciplineForStudent(key, ensino)) return false;
                        const m = calculateSubjectAverage(n);
                        return m !== null && m < 6.0;
                    });

                    const isEffectivelyApproved = annualAvg >= 6.0 && !hasRecoveryInSomeSubject;
                    const isEffectivelyInRecovery = annualAvg < 6.0 || hasRecoveryInSomeSubject;

                    const isPending = Object.entries(notas).some(([key, n]: [string, any]) => {
                        if (shouldIgnoreDisciplineForStudent(key, ensino)) return false;
                        // Uso de loose equality (== null) para capturar null ou undefined
                        return !n || n.etapa1 == null || n.etapa2 == null || n.etapa3 == null || n.etapa4 == null;
                    });

                    if (performanceFilter === 'approved') return isEffectivelyApproved && annualAvg > 0;
                    if (performanceFilter === 'recovery') return isEffectivelyInRecovery && annualAvg > 0;
                    if (performanceFilter === 'pending') return isPending || !yearData;
                } else {
                    const discKey = findDisciplineKeyInBoletim(notas, selectedDiscipline);
                    const discGrades = discKey ? notas?.[discKey] : null;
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
        } else {
            setStudentsInView([]);
        }
    }, [isDataVisible, filters, allStudents, performanceFilter, selectedDiscipline, selectedYear]);

    useEffect(() => {
        if (studentsInView.length > 0 && selectedDiscipline !== 'Resultado Final' && selectedYear) {
            const newGrades: GradesMap = {};
            studentsInView.forEach(student => {
                const yearData = student.boletim?.[selectedYear];
                const discKey = findDisciplineKeyInBoletim(yearData?.notas, selectedDiscipline);
                const discGrades = discKey ? yearData?.notas?.[discKey] : null;

                newGrades[student.id] = {
                    etapa1: discGrades?.etapa1 ?? null,
                    etapa2: discGrades?.etapa2 ?? null,
                    etapa3: discGrades?.etapa3 ?? null,
                    etapa4: discGrades?.etapa4 ?? null,
                };
            });
            setGrades(newGrades);
        } else {
            setGrades({});
        }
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

        let totalApproved = 0;
        let totalRecovery = 0;
        let sumAverages = 0;
        let countAverages = 0;

        baseStudents.forEach(student => {
            const yearData = student.boletim?.[selectedYear];
            const notas = yearData?.notas || {};
            const ensino = student.ensino || '';
            
            if (selectedDiscipline === 'Resultado Final') {
                const avg = calculateAnnualAverage(yearData);
                if (avg > 0) {
                    sumAverages += avg;
                    countAverages++;
                }

                const hasFailure = Object.entries(notas).some(([key, n]: [string, any]) => {
                    if (shouldIgnoreDisciplineForStudent(key, ensino)) return false;
                    if (!n) return false;
                    const m = calculateSubjectAverage(n);
                    return m !== null && m < 6.0;
                });

                if (hasFailure || (avg > 0 && avg < 6.0)) totalRecovery++;
                else if (avg >= 6.0) totalApproved++;
            } else {
                const discKey = findDisciplineKeyInBoletim(notas, selectedDiscipline);
                const discGradesFromDb = discKey ? notas?.[discKey] : null;
                const m = calculateSubjectAverage(discGradesFromDb);

                if (m !== null) {
                    sumAverages += m;
                    countAverages++;
                    if (m < 6.0) totalRecovery++;
                    else totalApproved++;
                }
            }
        });

        return {
            avgGlobal: countAverages > 0 ? sumAverages / countAverages : 0,
            approved: totalApproved,
            recovery: totalRecovery,
            total: baseStudents.length,
            successRate: countAverages > 0 ? (totalApproved / countAverages) * 100 : 0
        };
    }, [allStudents, filters, selectedYear, selectedDiscipline]);

    const handleGradeChange = (studentId: string, etapa: string, value: string) => {
        if (!isClassSelected) return;
        const val = value.replace(',', '.');
        if (val === '') {
            setGrades(prev => ({ ...prev, [studentId]: { ...prev[studentId], [etapa]: null } }));
            return;
        }
        const num = parseFloat(val);
        if (!isNaN(num) && num >= 0 && num <= 10) {
            setGrades(prev => ({ ...prev, [studentId]: { ...prev[studentId], [etapa]: num } }));
        }
    };

    const handleSaveChanges = async () => {
        if (!firestore || !isClassSelected || selectedDiscipline === 'Resultado Final' || !selectedYear) return;
        setIsSaving(true);
        try {
            const batch = writeBatch(firestore);
            const normDiscKey = normalizeAcademicString(selectedDiscipline);
            let updateCount = 0;

            for (const student of studentsInView) {
                const studentId = student.id;
                const sGrades = grades[studentId];
                if (!sGrades) continue;

                const yearData = student.boletim?.[selectedYear];
                const discKey = findDisciplineKeyInBoletim(yearData?.notas, selectedDiscipline) || normDiscKey;
                const currentGradesInDb = yearData?.notas?.[discKey] || {};

                const hasChanged = 
                    sGrades.etapa1 !== (currentGradesInDb.etapa1 ?? null) ||
                    sGrades.etapa2 !== (currentGradesInDb.etapa2 ?? null) ||
                    sGrades.etapa3 !== (currentGradesInDb.etapa3 ?? null) ||
                    sGrades.etapa4 !== (currentGradesInDb.etapa4 ?? null);

                if (!hasChanged) continue;

                const studentRef = doc(firestore, 'alunos', studentId);
                const avg = calculateSubjectAverage(sGrades);
                
                const gradePath = `boletim.${selectedYear}.notas.${discKey}`;
                const infoPath = `boletim.${selectedYear}.info`;
                
                batch.update(studentRef, {
                    [gradePath]: { ...sGrades, mediaFinal: avg },
                    [`${infoPath}.serie`]: student.serie || null,
                    [`${infoPath}.classe`]: student.classe || null,
                    [`${infoPath}.turno`]: student.turno || null,
                    updatedAt: new Date().toISOString()
                });
                
                updateCount++;
            }
            
            if (updateCount > 0) {
                await batch.commit();
                toast({ title: "Notas Sincronizadas", description: `${updateCount} fichas foram atualizadas.` });
            } else {
                toast({ title: "Nenhuma alteração detectada" });
            }
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Erro ao Salvar" });
        } finally {
            setIsSaving(false);
        }
    };

    const handlePrintRecoveryList = () => {
        if (studentsInView.length === 0) return;
        
        const doc = new jsPDF();
        const title = `LISTA DE ALUNOS EM RECUPERAÇÃO - ${selectedYear}`;
        const recoveryDataByClass: Record<string, any[]> = {};
        
        studentsInView.forEach(student => {
            const yearData = student.boletim?.[selectedYear];
            const notas = yearData?.notas || {};
            const ensino = student.ensino || '';
            
            const failingSubjects: string[] = [];
            const failingAverages: string[] = [];

            Object.entries(notas).forEach(([key, n]: [string, any]) => {
                if (!n || ['aluno', 'nome', 'rm', 'matricula'].includes(key.toLowerCase())) return;
                if (shouldIgnoreDisciplineForStudent(key, ensino)) return;
                
                const m = calculateSubjectAverage(n);
                if (m !== null && m < 6.0) {
                    const cleanName = getDisciplineAbbreviation(key);
                    failingSubjects.push(cleanName);
                    failingAverages.push(m.toFixed(1).replace('.', ','));
                }
            });

            if (failingSubjects.length > 0) {
                const classKey = `${student.serie || 'SEM SÉRIE'} ${student.classe || ''} (${student.turno || 'S/T'})`.trim().toUpperCase();
                if (!recoveryDataByClass[classKey]) recoveryDataByClass[classKey] = [];
                
                recoveryDataByClass[classKey].push([
                    student.nome.toUpperCase(),
                    failingSubjects.join(' • '),
                    failingAverages.join('\n')
                ]);
            }
        });

        const classKeys = Object.keys(recoveryDataByClass).sort();

        if (classKeys.length === 0) {
            toast({ title: "Tudo em Ordem", description: "Não há alunos em RECUPERAÇÃO na seleção atual." });
            return;
        }

        let currentY = 20;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 12, { align: 'center' });

        doc.setFontSize(14);
        doc.text(title, doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });
        
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        const scopeText = filters.ensino ? `SEGMENTO: ${filters.ensino}` : 'RELATÓRIO GERAL';
        doc.text(scopeText, doc.internal.pageSize.getWidth() / 2, 27, { align: 'center' });

        currentY = 35;

        classKeys.forEach((classKey) => {
            const rows = recoveryDataByClass[classKey];
            
            if (currentY > 250) {
                drawOfficialFooter(doc);
                doc.addPage();
                currentY = 20;
            }

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(198, 40, 40);
            doc.text(`TURMA: ${classKey}`, 14, currentY);
            doc.setTextColor(0, 0, 0);
            currentY += 4;

            autoTable(doc, {
                startY: currentY,
                head: [['NOME DO ESTUDANTE', 'COMPONENTE(S) PENDENTE(S)', 'MÉDIAS']],
                body: rows,
                theme: 'grid',
                headStyles: { fillColor: [198, 40, 40], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
                styles: { fontSize: 7, cellPadding: 2, valign: 'middle' },
                columnStyles: {
                    0: { fontStyle: 'bold', cellWidth: 'auto' },
                    1: { cellWidth: 70 },
                    2: { halign: 'center', cellWidth: 20 }
                },
                margin: { left: 14, right: 14 },
                didDrawPage: () => drawOfficialFooter(doc)
            });

            currentY = (doc as any).lastAutoTable.finalY + 12;
        });

        doc.save(`Recuperacao_Agrupada_${selectedYear}.pdf`);
    };

    return (
        <div className="space-y-6">
            <Card className="border-primary/10 shadow-none bg-muted/20">
                <CardContent className="p-3 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Calendar className="h-4 w-4 text-primary" />
                        <Select value={selectedYear} onValueChange={setSelectedYear}>
                            <SelectTrigger className="h-7 w-24 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue /></SelectTrigger>
                            <SelectContent>{availableYears.map(y => <SelectItem key={y} value={y} className="text-[11px] font-bold">Ciclo {y}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Layers className="h-4 w-4 text-primary" />
                        <Select value={filters.ensino} onValueChange={v => setFilters({...filters, ensino: v, serie: '', classe: '', turno: ''})}>
                            <SelectTrigger className="h-7 w-32 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue placeholder="Ensino" /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <Select value={filters.serie} onValueChange={v => setFilters({...filters, serie: v, classe: '', turno: ''})} disabled={!filters.ensino}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all" className="text-[11px] font-bold">TODAS AS SÉRIES</SelectItem>
                                {uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Users className="h-4 w-4 text-primary" />
                        <Select value={filters.classe} onValueChange={v => setFilters({...filters, classe: v, turno: ''})} disabled={!filters.serie || filters.serie === 'all'}>
                            <SelectTrigger className="h-7 w-20 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue placeholder="Turma" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all" className="text-[11px] font-bold">TODAS</SelectItem>
                                {uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">TURMA {o}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Clock className="h-4 w-4 text-primary" />
                        <Select value={filters.turno} onValueChange={v => setFilters({...filters, turno: v})} disabled={!filters.classe || filters.classe === 'all'}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all" className="text-[11px] font-bold">TODOS</SelectItem>
                                {uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="ml-auto flex items-center gap-3">
                         <div className="flex items-center gap-2 px-4 py-1.5 bg-primary/5 rounded-lg border border-primary/20 shadow-sm">
                            <NotebookPen className="h-4 w-4 text-primary" />
                            <Select value={selectedDiscipline} onValueChange={setSelectedDiscipline}>
                                <SelectTrigger className="h-7 w-48 border-none p-0 focus:ring-0 text-[11px] font-black uppercase text-primary"><SelectValue /></SelectTrigger>
                                <SelectContent>{availableDisciplines.map(d => <SelectItem key={d} value={d} className="text-[11px] font-bold uppercase">{d}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        {isClassSelected && selectedDiscipline !== 'Resultado Final' && (
                            <Button onClick={handleSaveChanges} disabled={isSaving} size="sm" className="h-9 px-6 font-black uppercase text-[10px] shadow-lg shadow-primary/20">
                                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Save className="h-3.5 w-3.5 mr-2" />}
                                Salvar Alterações
                            </Button>
                        )}
                        {isDataVisible && (
                            <Button onClick={handlePrintRecoveryList} variant="outline" size="sm" className="h-9 px-6 font-black uppercase text-[10px] border-destructive text-destructive hover:bg-destructive/5">
                                <Printer className="h-3.5 w-3.5 mr-2" />
                                Lista de Recuperação
                            </Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {isDataVisible && (
                <div className="flex flex-wrap items-center gap-2 px-1">
                    <p className="text-[9px] font-black uppercase text-muted-foreground mr-2 tracking-widest">Filtrar Situação:</p>
                    <div className="flex bg-muted/30 p-1 rounded-xl border border-primary/5">
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => setPerformanceFilter('all')}
                            className={cn(
                                "h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all",
                                performanceFilter === 'all' ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            Todos
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => setPerformanceFilter('approved')}
                            className={cn(
                                "h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all gap-2",
                                performanceFilter === 'approved' ? "bg-background text-green-600 shadow-sm" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <CheckCircle className="h-3 w-3" /> Aprovados
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => setPerformanceFilter('recovery')}
                            className={cn(
                                "h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all gap-2",
                                performanceFilter === 'recovery' ? "bg-background text-destructive shadow-sm" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <AlertTriangle className="h-3 w-3" /> Recuperação
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => setPerformanceFilter('pending')}
                            className={cn(
                                "h-8 text-[10px] font-black uppercase px-4 rounded-lg transition-all gap-2",
                                performanceFilter === 'pending' ? "bg-background text-orange-600 shadow-sm" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <FileQuestion className="h-3 w-3" /> Pendentes
                        </Button>
                    </div>
                </div>
            )}

            {isDataVisible ? (
                isLoadingStudents ? (
                    <div className="flex flex-col items-center justify-center py-32">
                        <Loader2 className="h-12 w-12 animate-spin text-primary opacity-20" />
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] mt-4 text-muted-foreground animate-pulse">A consolidar indicadores de desempenho...</p>
                    </div>
                ) : (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <StatCard icon={TrendingUp} label={selectedDiscipline === 'Resultado Final' ? "Média Global" : "Média Disciplina"} value={globalStats?.avgGlobal.toFixed(1).replace('.', ',') || '0,0'} color="text-primary" />
                            <StatCard icon={UserCheck} label="Aprovados" value={globalStats?.approved || 0} color="text-green-600" />
                            <StatCard icon={AlertTriangle} label="Recuperação" value={globalStats?.recovery || 0} color="text-destructive" />
                            <StatCard icon={GraduationCap} label="Taxa de Êxito" value={globalStats ? `${globalStats.successRate.toFixed(1)}%` : '0%'} color="text-blue-600" />
                        </div>

                        <Card className="border-primary/10 overflow-hidden shadow-md">
                            <CardHeader className="bg-muted/30 border-b py-3 flex flex-row items-center justify-between">
                                <div className="space-y-0.5">
                                    <CardTitle className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                                        <BookOpen className="h-4 w-4 text-primary" /> 
                                        {selectedDiscipline} • {filters.ensino} {filters.serie !== 'all' ? `• ${filters.serie}` : ''}
                                    </CardTitle>
                                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Ciclo de Avaliação {selectedYear}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                     {performanceFilter !== 'all' && (
                                        <Badge variant="secondary" className="h-6 font-black text-[9px] uppercase bg-primary/10 text-primary border-none">
                                            Exibindo: {performanceFilter === 'approved' ? 'Aprovados' : performanceFilter === 'recovery' ? 'RECUPERAÇÃO' : 'PENDENTES'} ({studentsInView.length})
                                        </Badge>
                                    )}
                                    <Badge variant="outline" className="h-6 font-black text-[9px] uppercase border-primary/20 bg-background text-primary">
                                        Meta Mínima: 6,0
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader className="bg-muted/50">
                                            <TableRow className="h-10">
                                                <TableHead className="font-black uppercase text-[9px] w-12 text-center">Nº</TableHead>
                                                <TableHead className="font-black uppercase text-[9px]">Nome do Estudante</TableHead>
                                                {selectedDiscipline === 'Resultado Final' ? (
                                                    <>
                                                        <TableHead className="text-center font-black uppercase text-[9px]">Média Anual</TableHead>
                                                        <TableHead className="text-center font-black uppercase text-[9px]">Componentes Pendentes</TableHead>
                                                        <TableHead className="text-right pr-6 font-black uppercase text-[9px]">Situação Final</TableHead>
                                                    </>
                                                ) : (
                                                    <>
                                                        <TableHead className="text-center font-black uppercase text-[9px] w-24">1º Bim</TableHead>
                                                        <TableHead className="text-center font-black uppercase text-[9px] w-24">2º Bim</TableHead>
                                                        <TableHead className="text-center font-black uppercase text-[9px] w-24">3º Bim</TableHead>
                                                        <TableHead className="text-center font-black uppercase text-[9px] w-24">4º Bim</TableHead>
                                                        <TableHead className="text-center font-black uppercase text-[9px] w-24 bg-primary/5">Média</TableHead>
                                                        <TableHead className="text-right pr-6 font-black uppercase text-[9px] w-32">Situação</TableHead>
                                                    </>
                                                )}
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {studentsInView.map((student, index) => {
                                                const yearData = student.boletim?.[selectedYear];
                                                const ensino = student.ensino || '';
                                                
                                                if (selectedDiscipline === 'Resultado Final') {
                                                    const annualAvg = calculateAnnualAverage(yearData);
                                                    const failingSubjects = Object.entries(yearData?.notas || {}).filter(([k, n]: [string, any]) => {
                                                        if (shouldIgnoreDisciplineForStudent(k, ensino)) return false;
                                                        if (!n) return false;
                                                        const m = calculateSubjectAverage(n);
                                                        return m !== null && m < 6.0;
                                                    });
                                                    const isRecovery = failingSubjects.length > 0 || (annualAvg > 0 && annualAvg < 6.0);

                                                    return (
                                                        <TableRow key={student.id} className="hover:bg-primary/5 transition-colors group h-12">
                                                            <TableCell className="text-center font-mono text-[10px] text-muted-foreground">{index + 1}</TableCell>
                                                            <TableCell className="py-2">
                                                                <div className="flex flex-col">
                                                                    <span className="font-bold text-xs uppercase group-hover:text-primary transition-colors">{student.nome}</span>
                                                                    <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">RM: {student.rm} • {student.serie} {student.classe}</span>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="text-center">
                                                                <span className={cn("text-sm font-black font-mono", annualAvg < 6.0 && annualAvg > 0 ? "text-destructive" : "text-primary")}>
                                                                    {annualAvg > 0 ? annualAvg.toFixed(1).replace('.', ',') : '-'}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell className="text-center">
                                                                {failingSubjects.length > 0 ? (
                                                                    <div className="flex flex-wrap justify-center gap-1">
                                                                        {failingSubjects.map(([k]) => (
                                                                            <Badge key={k} variant="outline" className="text-[8px] border-destructive text-destructive font-black uppercase px-1 h-4">
                                                                                {getDisciplineAbbreviation(k)}
                                                                            </Badge>
                                                                        ))}
                                                                    </div>
                                                                ) : <span className="text-[10px] font-bold text-green-600">NENHUMA</span>}
                                                            </TableCell>
                                                            <TableCell className="text-right pr-6">
                                                                <Badge variant="outline" className={cn(
                                                                    "text-[8px] font-black uppercase px-2 h-5",
                                                                    isRecovery ? "border-destructive text-destructive bg-destructive/5" : "border-green-600 text-green-700 bg-green-50"
                                                                )}>
                                                                    {isRecovery ? 'RECUPERAÇÃO' : 'APROVADO'}
                                                                </Badge>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                }

                                                const sGrades = grades[student.id];
                                                const avg = calculateSubjectAverage(sGrades);
                                                const isRecovery = avg !== null && avg < 6.0;

                                                return (
                                                    <TableRow key={student.id} className="hover:bg-primary/5 transition-colors border-primary/5 group h-12">
                                                        <TableCell className="text-center font-mono text-[10px] text-muted-foreground">{index + 1}</TableCell>
                                                        <TableCell className="py-2">
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-xs uppercase group-hover:text-primary transition-colors">{student.nome}</span>
                                                                <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">RM: {student.rm} • {student.serie} {student.classe}</span>
                                                            </div>
                                                        </TableCell>
                                                        {(['etapa1', 'etapa2', 'etapa3', 'etapa4'] as const).map(etapa => (
                                                            <TableCell key={etapa} className="p-1">
                                                                <Input
                                                                    type="text"
                                                                    value={(sGrades?.[etapa] === null || sGrades?.[etapa] === undefined) ? '' : String(sGrades[etapa]).replace('.', ',')}
                                                                    onChange={(e) => handleGradeChange(student.id, etapa, e.target.value)}
                                                                    placeholder="-"
                                                                    disabled={!isClassSelected}
                                                                    className={cn(
                                                                        "w-14 h-8 mx-auto text-center font-black text-[11px] p-0 border-none transition-all",
                                                                        !isClassSelected && "bg-transparent cursor-default",
                                                                        (sGrades?.[etapa] !== null && sGrades?.[etapa] !== undefined && sGrades[etapa]! < 6.0) ? "text-destructive bg-destructive/5" : "text-foreground bg-muted/30",
                                                                        "focus:ring-2 focus:ring-primary focus:bg-background"
                                                                    )}
                                                                />
                                                            </TableCell>
                                                        ))}
                                                        <TableCell className="text-center bg-primary/5">
                                                            <span className={cn(
                                                                "text-sm font-black font-mono",
                                                                isRecovery ? "text-destructive" : avg !== null ? "text-primary" : "text-muted-foreground/30"
                                                            )}>
                                                                {avg !== null ? avg.toFixed(1).replace('.', ',') : '-'}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="text-right pr-6">
                                                            <Badge variant="outline" className={cn(
                                                                "text-[8px] font-black uppercase px-2 h-5 tracking-tighter",
                                                                avg === null ? "border-muted text-muted-foreground opacity-30" :
                                                                isRecovery ? "border-destructive text-destructive bg-destructive/5 animate-pulse" : "border-green-600 text-green-700 bg-green-50"
                                                            )}>
                                                                {avg === null ? 'PENDENTE' : isRecovery ? 'RECUPERAÇÃO' : 'APROVADO'}
                                                            </Badge>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                            <CardFooter className="bg-muted/20 border-t py-3 flex justify-between items-center">
                                <p className="text-[10px] font-bold text-muted-foreground italic flex items-center gap-1.5">
                                    <InfoIcon className="h-3.5 w-3.5 text-primary" /> 
                                    {!isClassSelected ? "Para editar notas, selecione uma Turma e Turno específicos." : "Critério: Média Final ≥ 6,0. As notas são sincronizadas ao clicar em 'Salvar Alterações'."}
                                </p>
                            </CardFooter>
                        </Card>
                    </div>
                )
            ) : (
                <div className="p-32 text-center flex flex-col items-center justify-center border-2 border-dashed rounded-[2.5rem] bg-muted/5 group hover:bg-muted/10 transition-all duration-500">
                    <div className="h-24 w-24 rounded-full bg-primary/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-500">
                        <TrendingUp className="h-12 w-12 text-primary/20" />
                    </div>
                    <h3 className="mt-8 text-2xl font-black uppercase tracking-widest text-muted-foreground">Monitor de Desempenho</h3>
                    <p className="text-sm text-muted-foreground/50 max-w-sm mx-auto mt-3 font-medium leading-relaxed">
                        Selecione um Segmento de Ensino para visualizar os indicadores de aproveitamento e gerar relatórios de RECUPERAÇÃO.
                    </p>
                </div>
            )}
        </div>
    );
}

function StatCard({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number, color: string }) {
    return (
        <Card className="border-primary/5 shadow-sm overflow-hidden relative group hover:border-primary/20 transition-all">
            <div className={cn("absolute top-0 left-0 w-1 h-full", color.replace('text', 'bg'))}></div>
            <CardContent className="p-4 flex items-center gap-4">
                <div className={cn("p-2.5 rounded-xl bg-muted/50 group-hover:scale-110 transition-transform", color)}>
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-[9px] font-black uppercase text-muted-foreground tracking-[0.2em] mb-0.5">{label}</p>
                    <p className="text-2xl font-black tracking-tight">{value}</p>
                </div>
            </CardContent>
        </Card>
    );
}
