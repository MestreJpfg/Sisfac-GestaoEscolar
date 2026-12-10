
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, doc, writeBatch, getDocs } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarIcon, Loader2, UserCheck, UserX, User, Save, Users } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

type AttendanceStatus = 'Presente' | 'Ausente' | 'Justificado';

interface AttendanceRecord {
    id: string;
    studentId: string;
    classId: string;
    date: string;
    status: AttendanceStatus;
}

const EMPTY_ARRAY: any[] = [];
const EMPTY_MAP = new Map<string, AttendanceStatus>();

export default function AttendanceManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [filters, setFilters] = useState({
        ensino: '',
        serie: '',
        classe: '',
        turno: '',
    });
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
    const [attendance, setAttendance] = useState<Map<string, AttendanceStatus>>(EMPTY_MAP);
    const [isSaving, setIsSaving] = useState(false);
    
    // Consulta memoizada para evitar loops de re-subscrição
    const studentsQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, "alunos"));
    }, [firestore]);

    const { data: allStudentsData, isLoading: isLoadingAll } = useCollection(studentsQuery);
    
    const allStudents = useMemo(() => {
        if (!allStudentsData) return EMPTY_ARRAY;
        return allStudentsData.filter(s => !s.status || s.status === 'ATIVO');
    }, [allStudentsData]);

    const normalize = (val: any) => 
        String(val || '')
            .trim()
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    // Opções de filtro derivadas de forma síncrona para evitar delays nos Selects
    const uniqueFilterOptions = useMemo(() => {
        if (allStudents.length === 0) return { ensinos: EMPTY_ARRAY, series: EMPTY_ARRAY, classes: EMPTY_ARRAY, turnos: EMPTY_ARRAY };
        
        const getUniqueValues = (key: string, data: any[]) =>
            [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

        const ensinos = getUniqueValues('ensino', allStudents);
        
        let filteredSeries = allStudents;
        if (filters.ensino) filteredSeries = filteredSeries.filter(s => normalize(s.ensino) === normalize(filters.ensino));
        const series = getUniqueValues('serie', filteredSeries);

        let filteredClasses = filteredSeries;
        if (filters.serie) filteredClasses = filteredClasses.filter(s => normalize(s.serie) === normalize(filters.serie));
        const classes = getUniqueValues('classe', filteredClasses);
        
        let filteredTurnos = filteredClasses;
        if (filters.classe) filteredTurnos = filteredTurnos.filter(s => normalize(s.classe) === normalize(filters.classe));
        const turnos = getUniqueValues('turno', filteredTurnos);
        
        return { ensinos, series, classes, turnos };
    }, [allStudents, filters]);
    
    const isClassSelected = useMemo(() => {
        return !!(filters.ensino && filters.serie && filters.classe && filters.turno);
    }, [filters]);

    const studentsInClass = useMemo(() => {
        if (!isClassSelected || allStudents.length === 0) return EMPTY_ARRAY;
        return allStudents.filter(s => 
            normalize(s.ensino) === normalize(filters.ensino) &&
            normalize(s.serie) === normalize(filters.serie) &&
            normalize(s.classe) === normalize(filters.classe) &&
            normalize(s.turno) === normalize(filters.turno)
        ).sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    }, [isClassSelected, filters, allStudents]);

    const classId = useMemo(() => {
        if (!isClassSelected) return null;
        return `${normalize(filters.ensino)}-${normalize(filters.serie)}-${normalize(filters.classe)}-${normalize(filters.turno)}`.replace(/\s+/g, '_');
    }, [isClassSelected, filters]);

    // Busca as presenças gravadas para a turma e data selecionadas
    useEffect(() => {
        let isMounted = true;
        const fetchAttendance = async () => {
            if (!firestore || !classId || !selectedDate || studentsInClass.length === 0) {
                 setAttendance(EMPTY_MAP);
                return;
            };

            const formattedDate = format(selectedDate, 'yyyy-MM-dd');
            const studentIds = studentsInClass.map(s => s.id);
            const existingAttendance = new Map<string, AttendanceStatus>();

            try {
                // Busca em pedaços de 30 para evitar limites de 'in' do Firestore
                const chunkSize = 30;
                for (let i = 0; i < studentIds.length; i += chunkSize) {
                    const chunk = studentIds.slice(i, i + chunkSize);
                    const q = query(
                        collection(firestore, 'attendance'),
                        where('studentId', 'in', chunk),
                        where('date', '==', formattedDate)
                    );
                    const snapshot = await getDocs(q);
                    snapshot.forEach(doc => {
                        const data = doc.data() as AttendanceRecord;
                        existingAttendance.set(data.studentId, data.status);
                    });
                }
                
                if (isMounted) {
                    const newAttendance = new Map<string, AttendanceStatus>();
                    studentsInClass.forEach(student => {
                        newAttendance.set(student.id, existingAttendance.get(student.id) || 'Presente');
                    });
                    setAttendance(newAttendance);
                }
            } catch (e) {
                console.error("Erro ao buscar frequência:", e);
            }
        };

        fetchAttendance();
        return () => { isMounted = false; };
    }, [firestore, classId, selectedDate, studentsInClass]);

    const handleFilterChange = (name: string, value: string) => {
        const newValue = value === 'all' ? '' : value;
        setFilters(prev => {
            const newFilters = { ...prev, [name]: newValue };
            if (name === 'ensino') {
                newFilters.serie = '';
                newFilters.classe = '';
                newFilters.turno = '';
            } else if (name === 'serie') {
                newFilters.classe = '';
                newFilters.turno = '';
            } else if (name === 'classe') {
                newFilters.turno = '';
            }
            return newFilters;
        });
    };

    const handleSaveAttendance = async () => {
        if (!firestore || !classId || !selectedDate || attendance.size === 0) return;
        setIsSaving(true);
        const batch = writeBatch(firestore);
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        
        attendance.forEach((status, studentId) => {
            const attendanceId = `${studentId}_${formattedDate}`;
            const docRef = doc(firestore, 'attendance', attendanceId);
            if (status === 'Ausente' || status === 'Justificado') {
                const record: AttendanceRecord = { id: attendanceId, studentId, classId, date: formattedDate, status };
                batch.set(docRef, record);
            } else { 
                batch.delete(docRef);
            }
        });

        try {
            await batch.commit();
            toast({ title: "Frequência Salva!", description: `A chamada para ${format(selectedDate, 'dd/MM/yyyy')} foi salva com sucesso.` });
        } catch (error) {
            toast({ variant: "destructive", title: "Erro ao Salvar" });
        } finally {
            setIsSaving(false);
        }
    };

    const counts = useMemo(() => {
        const statusCounts = { Presente: 0, Ausente: 0, Justificado: 0 };
        attendance.forEach(status => { statusCounts[status]++; });
        return statusCounts;
    }, [attendance]);

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Selecionar Turma e Data</CardTitle>
                    <CardDescription>Escolha uma turma para registar a frequência diária.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        <Select value={filters.ensino} onValueChange={(v) => handleFilterChange('ensino', v)} disabled={isLoadingAll}>
                            <SelectTrigger>
                                <SelectValue placeholder={isLoadingAll ? "A carregar..." : "Ensino..."} />
                            </SelectTrigger>
                            <SelectContent>
                                {uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={filters.serie} onValueChange={(v) => handleFilterChange('serie', v)} disabled={!filters.ensino || isLoadingAll}>
                            <SelectTrigger>
                                <SelectValue placeholder={isLoadingAll ? "A carregar..." : "Série..."} />
                            </SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.classe} onValueChange={(v) => handleFilterChange('classe', v)} disabled={!filters.serie || isLoadingAll}>
                            <SelectTrigger>
                                <SelectValue placeholder={isLoadingAll ? "A carregar..." : "Classe..."} />
                            </SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.turno} onValueChange={(v) => handleFilterChange('turno', v)} disabled={!filters.classe || isLoadingAll}>
                            <SelectTrigger>
                                <SelectValue placeholder={isLoadingAll ? "A carregar..." : "Turno..."} />
                            </SelectTrigger>
                            <SelectContent>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant={"outline"} className={cn("justify-start text-left font-normal", !selectedDate && "text-muted-foreground")}>
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {selectedDate ? format(selectedDate, "PPP", { locale: ptBR }) : <span>Data</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar mode="single" selected={selectedDate} onSelect={(date) => { if (date) setSelectedDate(date) }} initialFocus disabled={(date) => date > new Date()} />
                            </PopoverContent>
                        </Popover>
                    </div>
                </CardContent>
            </Card>

            {isClassSelected ? (
                isLoadingAll ? (
                    <div className="flex justify-center items-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                ) : studentsInClass.length > 0 ? (
                    <Card>
                        <CardHeader>
                            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                                <div>
                                    <CardTitle>Lista de Chamada</CardTitle>
                                    <CardDescription>{filters.serie} {filters.classe} ({filters.turno})</CardDescription>
                                </div>
                                <div className="flex items-center gap-4 text-sm font-medium">
                                    <span className="flex items-center gap-1 text-green-600"><UserCheck size={16}/> {counts.Presente}</span>
                                    <span className="flex items-center gap-1 text-red-600"><UserX size={16}/> {counts.Ausente}</span>
                                    <span className="flex items-center gap-1 text-yellow-600"><User size={16}/> {counts.Justificado}</span>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {studentsInClass.map((student) => (
                                    <div key={student.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border rounded-md hover:bg-muted/50 transition-colors">
                                        <div className="flex items-center gap-2 mb-3 sm:mb-0">
                                            <span className="font-medium">{student.nome}</span>
                                            {student.nee && <Badge variant="destructive" className="text-[10px] h-5">AEE</Badge>}
                                        </div>
                                        <RadioGroup 
                                            value={attendance.get(student.id) || 'Presente'} 
                                            onValueChange={(value) => setAttendance(prev => new Map(prev).set(student.id, value as AttendanceStatus))} 
                                            className="flex items-center gap-4"
                                        >
                                            <div className="flex items-center space-x-2"><RadioGroupItem value="Presente" id={`p-${student.id}`} /><Label htmlFor={`p-${student.id}`} className="text-green-600">P</Label></div>
                                            <div className="flex items-center space-x-2"><RadioGroupItem value="Ausente" id={`a-${student.id}`} /><Label htmlFor={`a-${student.id}`} className="text-red-600">F</Label></div>
                                            <div className="flex items-center space-x-2"><RadioGroupItem value="Justificado" id={`j-${student.id}`} /><Label htmlFor={`j-${student.id}`} className="text-yellow-600">J</Label></div>
                                        </RadioGroup>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-6 flex justify-end">
                                <Button onClick={handleSaveAttendance} disabled={isSaving}>
                                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} 
                                    Gravar Chamada
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                     <div className="p-12 text-center border-2 border-dashed rounded-lg bg-card/50">
                        <Users className="mx-auto h-12 w-12 text-muted-foreground opacity-20" />
                        <h3 className="mt-4 text-lg font-medium">Nenhum Aluno Ativo Encontrado</h3>
                        <p className="text-sm text-muted-foreground">Verifique se os filtros de turma estão correctos.</p>
                    </div>
                )
            ) : (
                <div className="p-20 text-center border-2 border-dashed rounded-lg bg-card/50">
                    <Users className="mx-auto h-12 w-12 text-muted-foreground opacity-20" />
                    <h3 className="mt-4 text-lg font-medium">Aguardando Seleção de Turma</h3>
                    <p className="text-sm text-muted-foreground">Utilize os filtros acima para listar os alunos.</p>
                </div>
            )}
        </div>
    );
}
