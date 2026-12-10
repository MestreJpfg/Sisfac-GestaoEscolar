
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, doc, writeBatch, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Save, Users, NotebookPen } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { disciplinas as availableDisciplines } from '@/lib/disciplinas.json';

type EtapaGrade = {
    etapa1?: number | null;
    etapa2?: number | null;
    etapa3?: number | null;
    etapa4?: number | null;
};
type Grades = { [studentId: string]: EtapaGrade };

const EMPTY_ARRAY: any[] = [];
const EMPTY_GRADES: Grades = {};

export default function GradesManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const [filters, setFilters] = useState({ ensino: '', serie: '', classe: '', turno: '' });
    const [selectedDiscipline, setSelectedDiscipline] = useState('');
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
    const [grades, setGrades] = useState<Grades>(EMPTY_GRADES);
    const [isSaving, setIsSaving] = useState(false);

    const studentsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, "alunos"));
    }, [firestore]);

    const { data: allStudentsData, isLoading: isLoadingOptions } = useCollection(studentsQuery);
    
    const allStudents = useMemo(() => allStudentsData || EMPTY_ARRAY, [allStudentsData]);

    const normalize = (val: any) => String(val || '').trim().toUpperCase();

    const availableYears = useMemo(() => {
        const currentYear = new Date().getFullYear();
        return Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());
    }, []);

    const uniqueFilterOptions = useMemo(() => {
        if (!allStudents.length) return { ensinos: EMPTY_ARRAY, series: EMPTY_ARRAY, classes: EMPTY_ARRAY, turnos: EMPTY_ARRAY };
        
        const getUniqueValues = (key: string, data: any[]) =>
            [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

        let filtered = allStudents;
        const ensinos = getUniqueValues('ensino', filtered);
        if(filters.ensino) filtered = filtered.filter(s => normalize(s.ensino) === normalize(filters.ensino));
        const series = getUniqueValues('serie', filtered);
        if(filters.serie) filtered = filtered.filter(s => normalize(s.serie) === normalize(filters.serie));
        const classes = getUniqueValues('classe', filtered);
        if(filters.classe) filtered = filtered.filter(s => normalize(s.classe) === normalize(filters.classe));
        const turnos = getUniqueValues('turno', filtered);
        
        return { ensinos, series, classes, turnos };
    }, [allStudents, filters]);
    
    const isReadyToLoad = useMemo(() => {
        return !!(filters.ensino && filters.serie && filters.classe && filters.turno && selectedDiscipline && selectedYear);
    }, [filters, selectedDiscipline, selectedYear]);

    // Alunos da turma agora calculados via useMemo para estabilidade total e prevenção de loops
    const studentsInClass = useMemo(() => {
        if (!isReadyToLoad) return EMPTY_ARRAY;
        return allStudents.filter(s => 
            normalize(s.ensino) === normalize(filters.ensino) &&
            normalize(s.serie) === normalize(filters.serie) &&
            normalize(s.classe) === normalize(filters.classe) &&
            normalize(s.turno) === normalize(filters.turno)
        ).sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    }, [isReadyToLoad, filters, allStudents]);

    const disciplineId = useMemo(() => {
        if (!selectedDiscipline) return '';
        return selectedDiscipline.trim().toLowerCase()
          .replace(/ç/g, 'c').replace(/[áàâã]/g, 'a').replace(/[éê]/g, 'e').replace(/[í]/g, 'i')
          .replace(/[óôõ]/g, 'o').replace(/[ú]/g, 'u').replace(/º/g, '').replace(/\./g, '')
          .replace(/\//g, '-').replace(/\s+/g, '_');
    }, [selectedDiscipline]);

    // Sincroniza notas quando o set de alunos ou a disciplina muda
    useEffect(() => {
        if (studentsInClass.length > 0 && disciplineId && selectedYear) {
            const newGrades: Grades = {};
            studentsInClass.forEach(student => {
                const discNotas = student.boletim?.[selectedYear]?.notas?.[disciplineId];
                newGrades[student.id] = {
                    etapa1: discNotas?.etapa1 ?? null,
                    etapa2: discNotas?.etapa2 ?? null,
                    etapa3: discNotas?.etapa3 ?? null,
                    etapa4: discNotas?.etapa4 ?? null,
                };
            });
            setGrades(newGrades);
        } else {
            setGrades(EMPTY_GRADES);
        }
    }, [studentsInClass, disciplineId, selectedYear]);

    const handleFilterChange = (name: string, value: string) => {
        const newValue = value === 'all' ? '' : value;
        setFilters(prev => {
            const next = { ...prev, [name]: newValue };
            if (name === 'ensino') { next.serie = ''; next.classe = ''; next.turno = ''; }
            else if (name === 'serie') { next.classe = ''; next.turno = ''; }
            else if (name === 'classe') { next.turno = ''; }
            return next;
        });
        if (['ensino', 'serie'].includes(name)) setSelectedDiscipline('');
    };

    const handleGradeChange = (studentId: string, etapa: keyof EtapaGrade, value: string) => {
        const num = value === '' ? null : parseFloat(value.replace(',', '.'));
        if (value !== '' && (num === null || isNaN(num!) || num! < 0 || num! > 10)) {
            toast({ variant: 'destructive', title: 'Nota Inválida', description: 'Insira um valor entre 0 e 10.' });
            return;
        }
        setGrades(prev => ({ ...prev, [studentId]: { ...prev[studentId], [etapa]: num } }));
    };
    
    const calculateAverage = (studentId: string) => {
        const g = grades[studentId];
        if (!g) return '-';
        const valid = Object.values(g).filter((n): n is number => n !== null && n !== undefined && !isNaN(n));
        return valid.length === 0 ? '-' : (valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1).replace('.', ',');
    };

    const handleSaveChanges = async () => {
        if (!firestore || !studentsInClass.length || !disciplineId || !selectedYear) return;
        setIsSaving(true);
        try {
            const batch = writeBatch(firestore);
            for (const student of studentsInClass) {
                const studentId = student.id;
                const studentDocRef = doc(firestore, 'alunos', studentId);
                const studentGrades = grades[studentId];
                if (!studentGrades) continue;

                const studentData = (await getDoc(studentDocRef)).data();
                const boletim = JSON.parse(JSON.stringify(studentData?.boletim || {}));

                if (!boletim[selectedYear]) boletim[selectedYear] = { info: {}, notas: {} };
                if (!boletim[selectedYear].notas) boletim[selectedYear].notas = {};
                if (!boletim[selectedYear].notas[disciplineId]) boletim[selectedYear].notas[disciplineId] = {};

                boletim[selectedYear].info = { serie: student.serie, classe: student.classe, turno: student.turno };
                boletim[selectedYear].notas[disciplineId] = {
                    ...studentGrades,
                    mediaFinal: (() => {
                        const v = Object.values(studentGrades).filter((n): n is number => n !== null && !isNaN(n));
                        return v.length > 0 ? parseFloat((v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)) : null;
                    })()
                };
                batch.set(studentDocRef, { boletim }, { merge: true });
            }
            await batch.commit();
            toast({ title: "Notas Salvas!" });
        } catch (error) {
            toast({ variant: "destructive", title: "Erro ao Salvar" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Lançamento de Notas</CardTitle>
                    <CardDescription>Selecione a turma e disciplina para lançar as notas.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <Select value={selectedYear} onValueChange={setSelectedYear}>
                            <SelectTrigger><SelectValue placeholder="Ano Letivo..." /></SelectTrigger>
                            <SelectContent>{availableYears.map(y => <SelectItem key={y} value={y}>Ano de {y}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.ensino} onValueChange={(v) => handleFilterChange('ensino', v)}>
                            <SelectTrigger><SelectValue placeholder="Ensino..." /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.serie} onValueChange={(v) => handleFilterChange('serie', v)} disabled={!filters.ensino}>
                            <SelectTrigger><SelectValue placeholder="Série..." /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.classe} onValueChange={(v) => handleFilterChange('classe', v)} disabled={!filters.serie}>
                            <SelectTrigger><SelectValue placeholder="Classe..." /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.turno} onValueChange={(v) => handleFilterChange('turno', v)} disabled={!filters.classe}>
                            <SelectTrigger><SelectValue placeholder="Turno..." /></SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={selectedDiscipline} onValueChange={setSelectedDiscipline} disabled={!filters.turno}>
                            <SelectTrigger><SelectValue placeholder="Disciplina..." /></SelectTrigger>
                            <SelectContent>{availableDisciplines.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {isReadyToLoad ? (
                studentsInClass.length > 0 ? (
                    <Card>
                        <CardHeader>
                            <CardTitle>Notas: <span className="text-primary">{selectedDiscipline}</span></CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto">
                               <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[30%] min-w-[200px]">Aluno</TableHead>
                                            <TableHead className="text-center">Etapa 1</TableHead>
                                            <TableHead className="text-center">Etapa 2</TableHead>
                                            <TableHead className="text-center">Etapa 3</TableHead>
                                            <TableHead className="text-center">Etapa 4</TableHead>
                                            <TableHead className="text-center font-bold">Média</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {studentsInClass.map((student) => (
                                            <TableRow key={student.id}>
                                                <TableCell className="font-medium">{student.nome}</TableCell>
                                                {(['etapa1', 'etapa2', 'etapa3', 'etapa4'] as const).map(etapa => (
                                                    <TableCell key={etapa} className="text-center">
                                                        <Input
                                                            type="text"
                                                            value={grades[student.id]?.[etapa] === null || grades[student.id]?.[etapa] === undefined ? '' : String(grades[student.id]?.[etapa]).replace('.', ',')}
                                                            onChange={(e) => handleGradeChange(student.id, etapa, e.target.value)}
                                                            className="w-16 mx-auto text-center h-8"
                                                        />
                                                    </TableCell>
                                                ))}
                                                <TableCell className="text-center font-bold">{calculateAverage(student.id)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                            <div className="mt-6 flex justify-end">
                                <Button onClick={handleSaveChanges} disabled={isSaving}>
                                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                    Salvar Notas
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <Card><CardContent className="p-12 text-center text-muted-foreground">Nenhum aluno encontrado.</CardContent></Card>
                )
            ) : (
                <Card><CardContent className="p-12 text-center text-muted-foreground">Preencha os filtros para carregar as notas.</CardContent></Card>
            )}
        </div>
    );
}
