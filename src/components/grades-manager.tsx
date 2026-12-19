
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, writeBatch, getDocs, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Save, Users, NotebookPen, TrendingUp, AlertTriangle, CheckCircle2, GraduationCap, BarChart3, ArrowRight, UserCheck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { disciplinas as availableDisciplines } from '@/lib/disciplinas.json';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';
import { calculateAnnualAverage, calculateSubjectAverage } from '@/lib/academic-utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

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
    
    // Filtros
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

    // Carregar todos os alunos para popular filtros
    useEffect(() => {
        const fetchStudents = async () => {
            if (!firestore) return;
            setIsLoadingOptions(true);
            try {
                const q = query(collection(firestore, "alunos"));
                const querySnapshot = await getDocs(q);
                const studentsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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
        if (!allStudents) return { ensinos: [], series: [], classes: [], turnos: [] };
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

    // Filtrar alunos da turma selecionada
    useEffect(() => {
        if (isClassSelected && allStudents.length > 0) {
            setIsLoadingStudents(true);
            const filtered = allStudents.filter(s => 
                s && s.status !== 'TRANSFERIDO' &&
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

    // ID da disciplina para chaves de objeto
    const disciplineId = useMemo(() => {
        if (!selectedDiscipline) return '';
        return selectedDiscipline.trim().toLowerCase()
          .replace(/[áàâã]/g, 'a').replace(/[éê]/g, 'e').replace(/[í]/g, 'i').replace(/[óôõ]/g, 'o').replace(/[ú]/g, 'u')
          .replace(/ç/g, 'c').replace(/º/g, '').replace(/\./g, '').replace(/\//g, '-').replace(/\s+/g, '_');
    }, [selectedDiscipline]);

    // Carregar notas da disciplina selecionada para edição
    useEffect(() => {
        if (studentsInClass.length > 0 && disciplineId && selectedYear) {
            const newGrades: GradesMap = {};
            studentsInClass.forEach(student => {
                const discGrades = student.boletim?.[selectedYear]?.notas?.[disciplineId];
                newGrades[student.id] = {
                    etapa1: discGrades?.etapa1 ?? null,
                    etapa2: discGrades?.etapa2 ?? null,
                    etapa3: discGrades?.etapa3 ?? null,
                    etapa4: discGrades?.etapa4 ?? null,
                };
            });
            setGrades(newGrades);
        }
    }, [studentsInClass, disciplineId, selectedYear]);

    // Estatísticas da Turma
    const stats = useMemo(() => {
        if (studentsInClass.length === 0) return null;

        const results = studentsInClass.map(s => calculateAnnualAverage(s.boletim?.[selectedYear]));
        const validAverages = results.filter(a => a > 0);
        
        const classAvg = validAverages.length > 0 ? validAverages.reduce((a, b) => a + b, 0) / validAverages.length : 0;
        const approvedCount = validAverages.filter(a => a >= 6.0).length;
        const inRecoveryCount = validAverages.filter(a => a < 6.0 && a > 0).length;
        const topGrade = Math.max(...results, 0);

        // Dados para o Gráfico
        const distribution = [
            { name: '< 5,0', value: validAverages.filter(a => a < 5.0).length, color: '#ef4444' },
            { name: '5,0 - 6,0', value: validAverages.filter(a => a >= 5.0 && a < 6.0).length, color: '#f59e0b' },
            { name: '6,0 - 8,0', value: validAverages.filter(a => a >= 6.0 && a < 8.0).length, color: '#3b82f6' },
            { name: '8,0 - 10', value: validAverages.filter(a => a >= 8.0).length, color: '#10b981' },
        ];

        return { classAvg, approvedCount, inRecoveryCount, topGrade, distribution, totalEvaluated: validAverages.length };
    }, [studentsInClass, selectedYear]);

    const handleGradeChange = (studentId: string, etapa: keyof EtapaGrade, value: string) => {
        const num = value === '' ? null : parseFloat(value.replace(',', '.'));
        if (value !== '' && (isNaN(num!) || num! < 0 || num! > 10)) return;
        setGrades(prev => ({ ...prev, [studentId]: { ...prev[studentId], [etapa]: num } }));
    };

    const handleSaveChanges = async () => {
        if (!firestore || !disciplineId || !selectedYear) return;
        setIsSaving(true);
        try {
            const batch = writeBatch(firestore);
            for (const student of studentsInClass) {
                const studentId = student.id;
                const studentRef = doc(firestore, 'alunos', studentId);
                const sGrades = grades[studentId];
                if (!sGrades) continue;

                const sSnap = await getDoc(studentRef);
                const sData = sSnap.exists() ? sSnap.data() : {};
                const boletim = JSON.parse(JSON.stringify(sData.boletim || {}));

                if (!boletim[selectedYear]) boletim[selectedYear] = { info: {}, notas: {} };
                if (!boletim[selectedYear].notas) boletim[selectedYear].notas = {};
                
                const validGrades = Object.values(sGrades).filter((g): g is number => g !== null && !isNaN(g));
                const media = validGrades.length > 0 ? validGrades.reduce((a, b) => a + b, 0) / validGrades.length : null;

                boletim[selectedYear].notas[disciplineId] = { ...sGrades, mediaFinal: media };
                batch.update(studentRef, { boletim });
            }
            await batch.commit();
            toast({ title: "Notas Sincronizadas", description: "O dashboard de desempenho foi atualizado." });
        } catch (error) {
            toast({ variant: "destructive", title: "Erro ao Salvar" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-8">
            <Card className="border-primary/10 shadow-sm">
                <CardHeader className="bg-muted/10 border-b">
                    <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                        <NotebookPen className="h-4 w-4 text-primary" /> Parâmetros de Consulta
                    </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Ciclo Letivo</label>
                            <Select value={selectedYear} onValueChange={setSelectedYear}>
                                <SelectTrigger className="bg-background"><SelectValue /></SelectTrigger>
                                <SelectContent>{availableYears.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Segmento</label>
                            <Select value={filters.ensino} onValueChange={v => setFilters({...filters, ensino: v, serie: '', classe: '', turno: ''})}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Escolha..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Série</label>
                            <Select value={filters.serie} onValueChange={v => setFilters({...filters, serie: v, classe: '', turno: ''})} disabled={!filters.ensino}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Série..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Turma</label>
                            <Select value={filters.classe} onValueChange={v => setFilters({...filters, classe: v, turno: ''})} disabled={!filters.serie}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Turma..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Turno</label>
                            <Select value={filters.turno} onValueChange={v => setFilters({...filters, turno: v})} disabled={!filters.classe}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Turno..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {isClassSelected ? (
                isLoadingStudents ? (
                    <div className="flex flex-col items-center justify-center py-20">
                        <Loader2 className="h-12 w-12 animate-spin text-primary opacity-20" />
                        <p className="text-xs font-black uppercase tracking-widest mt-4 text-muted-foreground">Calculando métricas da turma...</p>
                    </div>
                ) : (
                    <div className="space-y-8 animate-in fade-in duration-700">
                        {/* KPI Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <KpiCard icon={TrendingUp} label="Média Global" value={stats?.classAvg.toFixed(2).replace('.', ',') || '0,00'} color="text-blue-500" />
                            <KpiCard icon={UserCheck} label="Taxa Aprovação" value={stats ? `${((stats.approvedCount / (stats.totalEvaluated || 1)) * 100).toFixed(1)}%` : '0%'} color="text-green-500" />
                            <KpiCard icon={AlertTriangle} label="Em Recuperação" value={stats?.inRecoveryCount || 0} color="text-orange-500" />
                            <KpiCard icon={GraduationCap} label="Maior Nota" value={stats?.topGrade.toFixed(1).replace('.', ',') || '0,0'} color="text-yellow-500" />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Distribution Chart */}
                            <Card className="lg:col-span-1 border-primary/10">
                                <CardHeader className="pb-2"><CardTitle className="text-xs font-black uppercase">Distribuição de Notas</CardTitle></CardHeader>
                                <CardContent className="h-64">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={stats?.distribution}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                                            <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                                            <YAxis hide />
                                            <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                                            <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={40}>
                                                {stats?.distribution.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </CardContent>
                                <CardFooter className="pt-0 justify-center">
                                    <p className="text-[9px] font-bold uppercase text-muted-foreground italic">Frequência de alunos por faixa de média</p>
                                </CardFooter>
                            </Card>

                            {/* Performance List */}
                            <Card className="lg:col-span-2 border-primary/10 overflow-hidden">
                                <CardHeader className="bg-muted/5 border-b py-4">
                                    <div className="flex justify-between items-center">
                                        <CardTitle className="text-sm font-black uppercase flex items-center gap-2">
                                            <BarChart3 className="h-4 w-4 text-primary" /> Diário de Rendimento
                                        </CardTitle>
                                        <div className="flex items-center gap-3">
                                            <Label className="text-[10px] font-black uppercase text-muted-foreground">Lançar por:</Label>
                                            <Select value={selectedDiscipline} onValueChange={setSelectedDiscipline}>
                                                <SelectTrigger className="h-8 w-40 bg-background text-[10px] font-bold uppercase"><SelectValue placeholder="Disciplina..." /></SelectTrigger>
                                                <SelectContent>{availableDisciplines.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto max-h-[500px]">
                                        <Table>
                                            <TableHeader className="bg-muted/50 sticky top-0 z-10">
                                                <TableRow>
                                                    <TableHead className="font-bold uppercase text-[9px] w-64">Estudante</TableHead>
                                                    {selectedDiscipline ? (
                                                        <>
                                                            <TableHead className="text-center font-bold uppercase text-[9px]">B1</TableHead>
                                                            <TableHead className="text-center font-bold uppercase text-[9px]">B2</TableHead>
                                                            <TableHead className="text-center font-bold uppercase text-[9px]">B3</TableHead>
                                                            <TableHead className="text-center font-bold uppercase text-[9px]">B4</TableHead>
                                                            <TableHead className="text-center font-black uppercase text-[9px] bg-primary/5">Méd. Disc</TableHead>
                                                        </>
                                                    ) : (
                                                        <TableHead className="text-center font-black uppercase text-[9px] bg-primary/5">Média Geral Anual</TableHead>
                                                    )}
                                                    <TableHead className="text-right pr-6 font-bold uppercase text-[9px]">Situação</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {studentsInClass.map((student) => {
                                                    const annualAvg = calculateAnnualAverage(student.boletim?.[selectedYear]);
                                                    const discGrades = grades[student.id];
                                                    const discAvg = calculateSubjectAverage(discGrades);

                                                    return (
                                                        <TableRow key={student.id} className="hover:bg-primary/5 transition-colors border-primary/5 group">
                                                            <TableCell className="py-3">
                                                                <div className="flex flex-col">
                                                                    <span className="font-bold text-xs uppercase group-hover:text-primary transition-colors truncate max-w-[200px]">{student.nome}</span>
                                                                    <span className="text-[8px] font-black text-muted-foreground uppercase tracking-tighter">RM: {student.rm}</span>
                                                                </div>
                                                            </TableCell>
                                                            {selectedDiscipline ? (
                                                                <>
                                                                    {(['etapa1', 'etapa2', 'etapa3', 'etapa4'] as const).map(etapa => (
                                                                        <TableCell key={etapa} className="p-1">
                                                                            <Input
                                                                                type="text"
                                                                                value={discGrades?.[etapa] === null || discGrades?.[etapa] === undefined ? '' : String(discGrades?.[etapa]).replace('.', ',')}
                                                                                onChange={(e) => handleGradeChange(student.id, etapa, e.target.value)}
                                                                                className="w-10 h-7 mx-auto text-center font-black text-[10px] p-0 border-none bg-muted/30 focus:bg-background"
                                                                                placeholder="-"
                                                                            />
                                                                        </TableCell>
                                                                    ))}
                                                                    <TableCell className="text-center bg-primary/5">
                                                                        <span className={cn("text-xs font-black", discAvg !== null && discAvg < 6 ? "text-destructive" : "text-primary")}>
                                                                            {discAvg !== null ? discAvg.toFixed(1).replace('.', ',') : '-'}
                                                                        </span>
                                                                    </TableCell>
                                                                </>
                                                            ) : (
                                                                <TableCell className="text-center bg-primary/5">
                                                                    <span className={cn("text-sm font-black", annualAvg > 0 && annualAvg < 6 ? "text-destructive" : "text-primary")}>
                                                                        {annualAvg > 0 ? annualAvg.toFixed(2).replace('.', ',') : '-'}
                                                                    </span>
                                                                </TableCell>
                                                            )}
                                                            <TableCell className="text-right pr-4">
                                                                <Badge variant="outline" className={cn(
                                                                    "text-[8px] font-black uppercase px-2 h-5",
                                                                    annualAvg === 0 ? "border-muted text-muted-foreground" :
                                                                    annualAvg < 6.0 ? "border-destructive text-destructive bg-destructive/5" : "border-green-500 text-green-600 bg-green-50"
                                                                )}>
                                                                    {annualAvg === 0 ? 'Sem Dados' : annualAvg < 6.0 ? 'Recuperação' : 'Aprovado'}
                                                                </Badge>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                                {selectedDiscipline && (
                                    <CardFooter className="bg-muted/20 border-t py-3 flex justify-between items-center">
                                        <p className="text-[9px] font-bold text-muted-foreground italic flex items-center gap-1">
                                            <Info className="h-3 w-3" /> Alterações feitas aqui serão sincronizadas no ato de salvar.
                                        </p>
                                        <Button onClick={handleSaveChanges} disabled={isSaving} size="sm" className="h-8 text-[10px] font-black uppercase px-6 shadow-lg shadow-primary/20">
                                            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Save className="h-3.5 w-3.5 mr-2" />}
                                            Salvar Alterações
                                        </Button>
                                    </CardFooter>
                                )}
                            </Card>
                        </div>
                    </div>
                )
            ) : (
                <div className="p-32 text-center flex flex-col items-center justify-center border-2 border-dashed rounded-3xl bg-muted/5 group hover:bg-muted/10 transition-colors">
                    <TrendingUp className="h-20 w-20 text-primary/10 group-hover:scale-110 transition-transform duration-500" />
                    <h3 className="mt-6 text-xl font-bold uppercase tracking-widest text-muted-foreground">Dashboard de Rendimento</h3>
                    <p className="text-sm text-muted-foreground/50 max-w-sm mx-auto mt-2 font-medium">
                        Selecione uma turma para visualizar as estatísticas de aprovação e lançar notas bimestrais.
                    </p>
                </div>
            )}
        </div>
    );
}

function KpiCard({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number, color: string }) {
    return (
        <Card className="border-primary/5 shadow-sm overflow-hidden relative group">
            <div className={cn("absolute top-0 left-0 w-1 h-full", color.replace('text', 'bg'))}></div>
            <CardContent className="p-5 flex items-center gap-4">
                <div className={cn("p-2.5 rounded-xl bg-muted/50 group-hover:scale-110 transition-transform", color)}>
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-[9px] font-black uppercase text-muted-foreground tracking-[0.2em] mb-0.5">{label}</p>
                    <p className="text-2xl font-black tracking-tight">{value}</p>
                </div>
                <div className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowRight className="h-4 w-4 text-muted-foreground/30" />
                </div>
            </CardContent>
        </Card>
    );
}

function Info({ className }: { className?: string }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
        </svg>
    )
}
