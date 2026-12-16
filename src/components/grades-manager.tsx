
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, where, doc, writeBatch, getDocs, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Save, Users, NotebookPen, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { disciplinas as availableDisciplines } from '@/lib/disciplinas.json';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';

type EtapaGrade = {
    etapa1?: number | null;
    etapa2?: number | null;
    etapa3?: number | null;
    etapa4?: number | null;
};
type Grades = { [studentId: string]: EtapaGrade };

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

    // Dados
    const [grades, setGrades] = useState<Grades>({});
    const [isSaving, setIsSaving] = useState(false);
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isLoadingOptions, setIsLoadingOptions] = useState(true);
    const [studentsInClass, setStudentsInClass] = useState<any[]>([]);
    const [isLoadingStudents, setIsLoadingStudents] = useState(false);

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
                console.error("Error fetching students for filters:", error);
                toast({ variant: "destructive", title: "Erro ao Carregar Alunos" });
            } finally {
                setIsLoadingOptions(false);
            }
        };
        fetchStudents();
    }, [firestore, toast]);
    
    const uniqueFilterOptions = useMemo(() => {
        if (!allStudents) return { ensinos: [], series: [], classes: [], turnos: [] };
        
        const getUniqueValues = (key: string, data: any[]) =>
            [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

        let filteredForOptions = allStudents;
        const ensinos = getUniqueValues('ensino', filteredForOptions);

        if(filters.ensino) filteredForOptions = filteredForOptions.filter(s => normalize(s.ensino) === normalize(filters.ensino));
        const series = getUniqueValues('serie', filteredForOptions);

        if(filters.serie) filteredForOptions = filteredForOptions.filter(s => normalize(s.serie) === normalize(filters.serie));
        const classes = getUniqueValues('classe', filteredForOptions);
        
        if(filters.classe) filteredForOptions = filteredForOptions.filter(s => normalize(s.classe) === normalize(filters.classe));
        const turnos = getUniqueValues('turno', filteredForOptions);
        
        return { ensinos, series, classes, turnos };
    }, [allStudents, filters]);
    
    const isReadyToLoad = useMemo(() => {
        return filters.ensino && filters.serie && filters.classe && filters.turno && selectedDiscipline && selectedYear;
    }, [filters, selectedDiscipline, selectedYear]);

    useEffect(() => {
        if (isReadyToLoad && allStudents.length > 0) {
            setIsLoadingStudents(true);
            const filtered = allStudents.filter(s => 
                s &&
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
    }, [isReadyToLoad, filters, allStudents]);

    const disciplineId = useMemo(() => {
        if (!selectedDiscipline) return '';
        return selectedDiscipline.trim().toLowerCase()
          .replace(/ç/g, 'c')
          .replace(/[áàâã]/g, 'a')
          .replace(/[éê]/g, 'e')
          .replace(/[í]/g, 'i')
          .replace(/[óôõ]/g, 'o')
          .replace(/[ú]/g, 'u')
          .replace(/º/g, '')
          .replace(/\./g, '')
          .replace(/\//g, '-') 
          .replace(/[\[\]*~]/g, '') 
          .replace(/\s+/g, '_');
      }, [selectedDiscipline]);

    useEffect(() => {
        if (studentsInClass.length > 0 && disciplineId && selectedYear) {
            const newGrades: Grades = {};
            studentsInClass.forEach(student => {
                if (!student) return;
                const disciplineGrades = student.boletim?.[selectedYear]?.notas?.[disciplineId];
                newGrades[student.id] = {
                    etapa1: disciplineGrades?.etapa1 ?? null,
                    etapa2: disciplineGrades?.etapa2 ?? null,
                    etapa3: disciplineGrades?.etapa3 ?? null,
                    etapa4: disciplineGrades?.etapa4 ?? null,
                };
            });
            setGrades(newGrades);
        } else {
            setGrades({});
        }
    }, [studentsInClass, disciplineId, selectedYear]);

    const handleFilterChange = (name: string, value: string) => {
        const newValue = value === 'all' ? '' : value;
        setFilters(prev => {
            const newFilters = { ...prev, [name]: newValue };
            if (name === 'ensino') { newFilters.serie = ''; newFilters.classe = ''; newFilters.turno = ''; }
            else if (name === 'serie') { newFilters.classe = ''; newFilters.turno = ''; }
            else if (name === 'classe') { newFilters.turno = ''; }
            return newFilters;
        });
        if (['ensino', 'serie'].includes(name)) {
            setSelectedDiscipline('');
        }
    };

    const handleGradeChange = (studentId: string, etapa: keyof EtapaGrade, value: string) => {
        const numericValue = value === '' ? null : parseFloat(value.replace(',', '.'));
        if (value !== '' && (isNaN(numericValue!) || numericValue! < 0 || numericValue! > 10)) {
            return; 
        }
        setGrades(prev => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                [etapa]: numericValue,
            }
        }));
    };
    
    const calculateAverage = (studentId: string): number | null => {
        const studentGrades = grades[studentId];
        if (!studentGrades) return null;

        const validGrades = Object.values(studentGrades).filter(
            (nota): nota is number => nota !== null && nota !== undefined && !isNaN(nota)
        );

        if (validGrades.length === 0) return null;

        return validGrades.reduce((a, b) => a + b, 0) / validGrades.length;
    };

    const handleSaveChanges = async () => {
        if (!firestore || !studentsInClass || !disciplineId || !selectedYear || Object.keys(grades).length === 0) return;
    
        setIsSaving(true);
        
        try {
            const batch = writeBatch(firestore);
            
            for (const student of studentsInClass) {
                if (!student) continue;
                const studentId = student.id;
                const studentDocRef = doc(firestore, 'alunos', studentId);
                const studentGrades = grades[studentId];
                if (!studentGrades) continue;

                const studentSnap = await getDoc(studentDocRef);
                const studentData = studentSnap.exists() ? studentSnap.data() : {};
                const boletim = JSON.parse(JSON.stringify(studentData?.boletim || {}));

                if (!boletim[selectedYear]) boletim[selectedYear] = { info: {}, notas: {} };
                if (!boletim[selectedYear].info) boletim[selectedYear].info = {};
                if (!boletim[selectedYear].notas) boletim[selectedYear].notas = {};
                if (!boletim[selectedYear].notas[disciplineId]) boletim[selectedYear].notas[disciplineId] = {};

                boletim[selectedYear].info = {
                    serie: student.serie,
                    classe: student.classe,
                    turno: student.turno,
                    updatedAt: new Date().toISOString()
                };

                boletim[selectedYear].notas[disciplineId] = {
                    ...studentGrades,
                    mediaFinal: calculateAverage(studentId)
                };
    
                batch.update(studentDocRef, { boletim });
            }
            
            await batch.commit();
    
            toast({
                title: "Notas Salvas!",
                description: "As médias foram recalculadas e os boletins atualizados.",
            });
        } catch (error) {
            console.error("Error saving grades:", error);
            toast({
                variant: "destructive",
                title: "Erro ao Salvar",
                description: "Verifique a sua ligação e tente novamente.",
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <Card className="border-primary/10 shadow-sm">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <NotebookPen className="h-5 w-5 text-primary" />
                        Parâmetros Académicos
                    </CardTitle>
                    <CardDescription>Escolha a turma, o ano e a disciplina para lançar as médias bimestrais.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoadingOptions ? (
                        <div className="flex items-center justify-center h-24">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                             <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Ano Letivo</label>
                                <Select value={selectedYear} onValueChange={setSelectedYear}>
                                    <SelectTrigger className="bg-background"><SelectValue placeholder="Ano..." /></SelectTrigger>
                                    <SelectContent>{availableYears.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Segmento</label>
                                <Select value={filters.ensino} onValueChange={(v) => handleFilterChange('ensino', v)}>
                                    <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                    <SelectContent>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Série</label>
                                <Select value={filters.serie} onValueChange={(v) => handleFilterChange('serie', v)} disabled={!filters.ensino}>
                                    <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                    <SelectContent>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Turma</label>
                                <Select value={filters.classe} onValueChange={(v) => handleFilterChange('classe', v)} disabled={!filters.serie}>
                                    <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                    <SelectContent>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Turno</label>
                                <Select value={filters.turno} onValueChange={(v) => handleFilterChange('turno', v)} disabled={!filters.classe}>
                                    <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                    <SelectContent>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Disciplina</label>
                                <Select value={selectedDiscipline} onValueChange={setSelectedDiscipline} disabled={!filters.turno}>
                                    <SelectTrigger className="bg-background border-primary/20"><SelectValue placeholder="Selecione a disciplina..." /></SelectTrigger>
                                    <SelectContent>{availableDisciplines.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {isReadyToLoad ? (
                isLoadingStudents ? (
                    <div className="flex flex-col justify-center items-center h-64 border rounded-lg bg-card/50">
                        <Loader2 className="h-10 w-10 animate-spin text-primary" />
                        <p className="mt-4 text-sm text-muted-foreground">A carregar diário de classe...</p>
                    </div>
                ) : studentsInClass.length > 0 ? (
                    <Card className="border-primary/10 shadow-md">
                        <CardHeader className="bg-muted/10 border-b">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <div className="space-y-1">
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        Lançamento: <span className="text-primary">{selectedDiscipline}</span>
                                    </CardTitle>
                                    <CardDescription className="font-bold uppercase text-xs">
                                        {filters.serie} {filters.classe} • {filters.turno} • {selectedYear}
                                    </CardDescription>
                                </div>
                                <Button onClick={handleSaveChanges} disabled={isSaving} className="shadow-lg shadow-primary/20 min-w-[160px]">
                                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                    Finalizar Notas
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            {/* Mobile View: Cards stack */}
                            <div className="block lg:hidden divide-y">
                                {studentsInClass.map((student) => {
                                    const avg = calculateAverage(student.id);
                                    return (
                                        <div key={student.id} className="p-4 space-y-4">
                                            <div className="flex justify-between items-start">
                                                <p className="font-black text-sm uppercase">{student.nome}</p>
                                                {avg !== null && (
                                                    <Badge variant={avg < 6 ? 'destructive' : 'default'} className="h-5 text-[10px]">
                                                        Média: {avg.toFixed(1).replace('.', ',')}
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                {(['etapa1', 'etapa2', 'etapa3', 'etapa4'] as const).map(etapa => (
                                                    <div key={etapa} className="space-y-1">
                                                        <label className="text-[10px] font-bold uppercase text-muted-foreground">{etapa.replace('etapa', 'Bim ')}</label>
                                                        <Input
                                                            type="text"
                                                            value={grades[student.id]?.[etapa] === null || grades[student.id]?.[etapa] === undefined ? '' : String(grades[student.id]?.[etapa]).replace('.', ',')}
                                                            onChange={(e) => handleGradeChange(student.id, etapa, e.target.value)}
                                                            className="text-center font-bold h-9"
                                                            placeholder="-"
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop View: Wide Table with sticky name */}
                            <div className="hidden lg:block overflow-x-auto relative">
                               <Table>
                                    <TableHeader className="bg-muted/50">
                                        <TableRow>
                                            <TableHead className="w-[300px] sticky left-0 bg-muted/95 z-20 font-bold uppercase text-[10px]">Aluno</TableHead>
                                            <TableHead className="text-center font-bold uppercase text-[10px]">1º Bimestre</TableHead>
                                            <TableHead className="text-center font-bold uppercase text-[10px]">2º Bimestre</TableHead>
                                            <TableHead className="text-center font-bold uppercase text-[10px]">3º Bimestre</TableHead>
                                            <TableHead className="text-center font-bold uppercase text-[10px]">4º Bimestre</TableHead>
                                            <TableHead className="text-center font-black uppercase text-[10px] sticky right-0 bg-muted/95 z-20">Média Final</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {studentsInClass.map((student) => {
                                            const avg = calculateAverage(student.id);
                                            return (
                                                <TableRow key={student.id} className="hover:bg-primary/5 transition-colors">
                                                    <TableCell className="font-bold text-sm sticky left-0 bg-background/95 z-10 border-r shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase whitespace-nowrap overflow-hidden text-ellipsis max-w-[300px]">
                                                        {student.nome}
                                                    </TableCell>
                                                    {(['etapa1', 'etapa2', 'etapa3', 'etapa4'] as const).map(etapa => (
                                                        <TableCell key={etapa} className="text-center">
                                                            <Input
                                                                type="text"
                                                                value={grades[student.id]?.[etapa] === null || grades[student.id]?.[etapa] === undefined ? '' : String(grades[student.id]?.[etapa]).replace('.', ',')}
                                                                onChange={(e) => handleGradeChange(student.id, etapa, e.target.value)}
                                                                className="w-16 h-8 mx-auto text-center font-bold focus:ring-primary border-muted"
                                                                placeholder="-"
                                                            />
                                                        </TableCell>
                                                    ))}
                                                    <TableCell className="text-center sticky right-0 bg-background/95 z-10 border-l shadow-[-2px_0_5px_rgba(0,0,0,0.05)]">
                                                        <span className={cn(
                                                            "font-black text-sm",
                                                            avg === null ? "text-muted-foreground" : (avg < 6 ? "text-destructive" : "text-primary")
                                                        )}>
                                                            {avg !== null ? avg.toFixed(1).replace('.', ',') : '-'}
                                                        </span>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                            <div className="p-4 bg-muted/10 border-t flex justify-between items-center text-[10px] text-muted-foreground italic">
                                <span>* Pressione TAB para navegar rapidamente entre os campos.</span>
                                <span>{studentsInClass.length} alunos listados</span>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                     <div className="p-20 text-center flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-card/50">
                        <Users className="h-16 w-16 text-muted-foreground opacity-20 mb-4" />
                        <h3 className="text-lg font-bold tracking-tight">Turma sem Alunos Ativos</h3>
                        <p className="text-sm text-muted-foreground max-w-xs mx-auto">Verifique se os alunos foram devidamente enturmados para o ano letivo selecionado.</p>
                    </div>
                )
            ) : (
                <div className="p-24 text-center flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-card/20 group hover:bg-card/30 transition-colors">
                    <NotebookPen className="h-20 w-20 text-primary/10 group-hover:scale-110 transition-transform duration-300" />
                    <h3 className="mt-4 text-xl font-bold tracking-tight text-muted-foreground">Aguardando Parâmetros</h3>
                    <p className="text-sm text-muted-foreground/60 max-w-sm mx-auto mt-1">Selecione o ano e a turma nos filtros acima para carregar a grelha de notas.</p>
                </div>
            )}
        </div>
    );
}
