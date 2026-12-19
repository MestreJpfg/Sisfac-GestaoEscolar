'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, writeBatch, getDocs, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Save, NotebookPen, TrendingUp, AlertTriangle, GraduationCap, UserCheck, Info as InfoIcon, BookOpen, Layers, Clock, Calendar, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { disciplinas as availableDisciplines } from '@/lib/disciplinas.json';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { calculateAnnualAverage, calculateSubjectAverage, normalizeAcademicString } from '@/lib/academic-utils';

type EtapaGrade = {
    etapa1?: number | null;
    etapa2?: number | null;
    etapa3?: number | null;
    etapa4?: number | null;
};
type GradesMap = { [studentId: string]: EtapaGrade };

export default function GradesManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    // Filtros Compactos
    const [filters, setFilters] = useState({
        ensino: '',
        serie: '',
        classe: '',
        turno: '',
    });
    const [selectedDiscipline, setSelectedDiscipline] = useState('');
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());

    // Estados de Dados
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isLoadingOptions, setIsLoadingOptions] = useState(true);
    const [studentsInClass, setStudentsInClass] = useState<any[]>([]);
    const [isLoadingStudents, setIsLoadingStudents] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [grades, setGrades] = useState<GradesMap>({});

    const normalize = (val: any) => 
        String(val || '')
            .trim()
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    const availableYears = useMemo(() => {
        const currentYear = new Date().getFullYear();
        return Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());
    }, []);

    // Carregar alunos (Ativos apenas)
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
                console.error("Error fetching students:", error);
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
        return filters.ensino && filters.serie && filters.classe && filters.turno;
    }, [filters]);

    // Filtrar alunos da turma
    useEffect(() => {
        if (isClassSelected && allStudents.length > 0) {
            setIsLoadingStudents(true);
            const filtered = allStudents.filter(s => 
                normalize(s.ensino) === normalize(filters.ensino) &&
                normalize(s.serie) === normalize(filters.serie) &&
                normalize(s.classe) === normalize(filters.classe) &&
                normalize(s.turno) === normalize(filters.turno)
            ).sort((a,b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
            setStudentsInClass(filtered);
            setIsLoadingStudents(false);
        } else {
            setStudentsInClass([]);
        }
    }, [isClassSelected, filters, allStudents]);

    // Mapeamento dinâmico para encontrar a disciplina no boletim
    const findDisciplineKeyInBoletim = (boletimNotas: any, searchName: string) => {
        if (!boletimNotas || !searchName) return null;
        const normalizedSearch = normalizeAcademicString(searchName);
        
        // Tenta encontrar por chave normalizada exata
        if (boletimNotas[normalizedSearch]) return normalizedSearch;
        
        // Tenta encontrar por comparação de strings normalizadas em todas as chaves
        return Object.keys(boletimNotas).find(key => normalizeAcademicString(key) === normalizedSearch) || normalizedSearch;
    };

    // Carregar notas locais para edição
    useEffect(() => {
        if (studentsInClass.length > 0 && selectedDiscipline && selectedYear) {
            const newGrades: GradesMap = {};
            studentsInClass.forEach(student => {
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
        }
    }, [studentsInClass, selectedDiscipline, selectedYear]);

    // Estatísticas focadas na DISCIPLINA selecionada
    const stats = useMemo(() => {
        if (studentsInClass.length === 0 || !selectedDiscipline) return null;

        const disciplineAverages: number[] = [];
        let approved = 0;
        let recovery = 0;

        studentsInClass.forEach(s => {
            const currentDiscGrades = grades[s.id];
            const avg = calculateSubjectAverage(currentDiscGrades);
            
            if (avg !== null) {
                disciplineAverages.push(avg);
                if (avg >= 6.0) approved++;
                else recovery++;
            }
        });

        const avgGlobal = disciplineAverages.length > 0 ? disciplineAverages.reduce((a, b) => a + b, 0) / disciplineAverages.length : 0;

        return { 
            avgGlobal, 
            approved, 
            recovery, 
            total: disciplineAverages.length,
            successRate: disciplineAverages.length > 0 ? (approved / disciplineAverages.length) * 100 : 0
        };
    }, [studentsInClass, selectedDiscipline, grades]);

    const handleGradeChange = (studentId: string, etapa: keyof EtapaGrade, value: string) => {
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
        if (!firestore || !selectedDiscipline || !selectedYear) return;
        setIsSaving(true);
        try {
            const batch = writeBatch(firestore);
            const normDiscKey = normalizeAcademicString(selectedDiscipline);

            for (const student of studentsInClass) {
                const studentId = student.id;
                const studentRef = doc(firestore, 'alunos', studentId);
                const sGrades = grades[studentId];
                if (!sGrades) continue;

                // Buscar dados mais recentes para não sobrescrever boletins de outros anos ou disciplinas
                const sSnap = await getDoc(studentRef);
                const sData = sSnap.exists() ? sSnap.data() : {};
                const currentBoletim = JSON.parse(JSON.stringify(sData.boletim || {}));

                if (!currentBoletim[selectedYear]) currentBoletim[selectedYear] = { info: {}, notas: {} };
                if (!currentBoletim[selectedYear].notas) currentBoletim[selectedYear].notas = {};
                
                // Manter a chave que já existe ou usar a nova normalizada
                const targetKey = findDisciplineKeyInBoletim(currentBoletim[selectedYear].notas, selectedDiscipline) || normDiscKey;
                
                const avg = calculateSubjectAverage(sGrades);
                currentBoletim[selectedYear].notas[targetKey] = { ...sGrades, mediaFinal: avg };
                
                batch.update(studentRef, { boletim: currentBoletim, updatedAt: new Date().toISOString() });
            }
            
            await batch.commit();
            toast({ title: "Notas Sincronizadas", description: "O desempenho da turma foi atualizado com sucesso." });
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Erro ao Salvar" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Barra de Filtros Compacta */}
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
                            <SelectTrigger className="h-7 w-28 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue placeholder="Série" /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Users className="h-4 w-4 text-primary" />
                        <Select value={filters.classe} onValueChange={v => setFilters({...filters, classe: v, turno: ''})} disabled={!filters.serie}>
                            <SelectTrigger className="h-7 w-20 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue placeholder="Turma" /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">TURMA {o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Clock className="h-4 w-4 text-primary" />
                        <Select value={filters.turno} onValueChange={v => setFilters({...filters, turno: v})} disabled={!filters.classe}>
                            <SelectTrigger className="h-7 w-28 border-none p-0 focus:ring-0 text-[11px] font-black uppercase"><SelectValue placeholder="Turno" /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o} className="text-[11px] font-bold">{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>

                    <div className="ml-auto flex items-center gap-3">
                         <div className="flex items-center gap-2 px-4 py-1.5 bg-primary/5 rounded-lg border border-primary/20 shadow-sm">
                            <NotebookPen className="h-4 w-4 text-primary" />
                            <Select value={selectedDiscipline} onValueChange={setSelectedDiscipline}>
                                <SelectTrigger className="h-7 w-48 border-none p-0 focus:ring-0 text-[11px] font-black uppercase text-primary"><SelectValue placeholder="Escolha a Disciplina" /></SelectTrigger>
                                <SelectContent>{availableDisciplines.map(d => <SelectItem key={d} value={d} className="text-[11px] font-bold uppercase">{d}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        {selectedDiscipline && (
                            <Button onClick={handleSaveChanges} disabled={isSaving} size="sm" className="h-9 px-6 font-black uppercase text-[10px] shadow-lg shadow-primary/20">
                                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Save className="h-3.5 w-3.5 mr-2" />}
                                Salvar Ciclo
                            </Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {isClassSelected && selectedDiscipline ? (
                isLoadingStudents ? (
                    <div className="flex flex-col items-center justify-center py-32">
                        <Loader2 className="h-12 w-12 animate-spin text-primary opacity-20" />
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] mt-4 text-muted-foreground animate-pulse">A consolidar indicadores de desempenho...</p>
                    </div>
                ) : (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {/* Indicadores de Desempenho da Disciplina */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <StatCard icon={TrendingUp} label="Média da Disciplina" value={stats?.avgGlobal.toFixed(1).replace('.', ',') || '0,0'} color="text-primary" />
                            <StatCard icon={UserCheck} label="Aprovados" value={stats?.approved || 0} color="text-green-600" />
                            <StatCard icon={AlertTriangle} label="Em Recuperação" value={stats?.recovery || 0} color="text-destructive" />
                            <StatCard icon={GraduationCap} label="Taxa de Êxito" value={stats ? `${stats.successRate.toFixed(1)}%` : '0%'} color="text-blue-600" />
                        </div>

                        {/* Tabela de Lançamento e Análise */}
                        <Card className="border-primary/10 overflow-hidden shadow-md">
                            <CardHeader className="bg-muted/30 border-b py-3 flex flex-row items-center justify-between">
                                <div className="space-y-0.5">
                                    <CardTitle className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                                        <BookOpen className="h-4 w-4 text-primary" /> 
                                        {selectedDiscipline} • {filters.serie} {filters.classe} ({filters.turno})
                                    </CardTitle>
                                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Ciclo de Avaliação {selectedYear}</p>
                                </div>
                                <Badge variant="outline" className="h-6 font-black text-[9px] uppercase border-primary/20 bg-background text-primary">
                                    Meta: 6,0
                                </Badge>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader className="bg-muted/50">
                                            <TableRow className="h-10">
                                                <TableHead className="font-black uppercase text-[9px] w-12 text-center">Nº</TableHead>
                                                <TableHead className="font-black uppercase text-[9px]">Nome do Estudante</TableHead>
                                                <TableHead className="text-center font-black uppercase text-[9px] w-24">1º Bim</TableHead>
                                                <TableHead className="text-center font-black uppercase text-[9px] w-24">2º Bim</TableHead>
                                                <TableHead className="text-center font-black uppercase text-[9px] w-24">3º Bim</TableHead>
                                                <TableHead className="text-center font-black uppercase text-[9px] w-24">4º Bim</TableHead>
                                                <TableHead className="text-center font-black uppercase text-[9px] w-24 bg-primary/5">Média</TableHead>
                                                <TableHead className="text-right pr-6 font-black uppercase text-[9px] w-32">Situação</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {studentsInClass.map((student, index) => {
                                                const sGrades = grades[student.id];
                                                const avg = calculateSubjectAverage(sGrades);
                                                const isRecovery = avg !== null && avg < 6.0;

                                                return (
                                                    <TableRow key={student.id} className="hover:bg-primary/5 transition-colors border-primary/5 group h-12">
                                                        <TableCell className="text-center font-mono text-[10px] text-muted-foreground">{index + 1}</TableCell>
                                                        <TableCell className="py-2">
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-xs uppercase group-hover:text-primary transition-colors truncate max-w-[250px]">{student.nome}</span>
                                                                <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">RM: {student.rm}</span>
                                                            </div>
                                                        </TableCell>
                                                        {(['etapa1', 'etapa2', 'etapa3', 'etapa4'] as const).map(etapa => (
                                                            <TableCell key={etapa} className="p-1">
                                                                <Input
                                                                    type="text"
                                                                    value={sGrades?.[etapa] === null || sGrades?.[etapa] === undefined ? '' : String(sGrades[etapa]).replace('.', ',')}
                                                                    onChange={(e) => handleGradeChange(student.id, etapa, e.target.value)}
                                                                    placeholder="-"
                                                                    className={cn(
                                                                        "w-14 h-8 mx-auto text-center font-black text-[11px] p-0 border-none transition-all",
                                                                        sGrades?.[etapa] !== null && sGrades![etapa]! < 6.0 ? "text-destructive bg-destructive/5" : "text-foreground bg-muted/30",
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
                                                                {avg === null ? 'Pendente' : isRecovery ? 'Recuperação' : 'Aprovado'}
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
                                    Critério de Aprovação: Média Final ≥ 6,0. As notas são sincronizadas ao clicar em "Salvar Ciclo".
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
                        Selecione uma turma e uma disciplina para visualizar os indicadores de aproveitamento e gerir as médias bimestrais.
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
