'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, where, doc, writeBatch, getDocs } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarIcon, Loader2, UserCheck, UserX, User, Save, Users, FilterX } from 'lucide-react';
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
    const [attendance, setAttendance] = useState<Map<string, AttendanceStatus>>(new Map());
    const [isSaving, setIsSaving] = useState(false);
    
    const studentsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, "alunos"));
    }, [firestore]);

    const { data: allStudentsData, isLoading: isLoadingOptions } = useCollection(studentsQuery);
    
    const allStudents = useMemo(() => {
        return (allStudentsData || []).filter(s => !s.status || s.status === 'ATIVO');
    }, [allStudentsData]);
    
    const [studentsInClass, setStudentsInClass] = useState<any[]>([]);
    const [isLoadingStudents, setIsLoadingStudents] = useState(false);

    const normalize = (val: any) => 
        String(val || '')
            .trim()
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    const uniqueFilterOptions = useMemo(() => {
        const getUniqueValues = (key: string, data: any[]) =>
            [...new Set(data.map(s => String(s[key] || '').trim().toUpperCase()).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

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
    
    const isClassSelected = useMemo(() => {
        return filters.ensino && filters.serie && filters.classe && filters.turno;
    }, [filters]);

    const classId = useMemo(() => {
        if (!isClassSelected) return null;
        return `${normalize(filters.ensino)}-${normalize(filters.serie)}-${normalize(filters.classe)}-${normalize(filters.turno)}`.replace(/\s+/g, '_');
    }, [isClassSelected, filters]);

     useEffect(() => {
        if (isClassSelected && allStudents.length > 0) {
            setIsLoadingStudents(true);
            const filtered = allStudents.filter(s => 
                normalize(s.ensino) === normalize(filters.ensino) &&
                normalize(s.serie) === normalize(filters.serie) &&
                normalize(s.classe) === normalize(filters.classe) &&
                normalize(s.turno) === normalize(filters.turno)
            ).sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR'));
            setStudentsInClass(filtered);
            setIsLoadingStudents(false);
        } else {
            setStudentsInClass([]);
        }
    }, [isClassSelected, filters, allStudents]);

    useEffect(() => {
        const fetchAttendance = async () => {
            if (!firestore || !classId || !selectedDate || studentsInClass.length === 0) {
                 setAttendance(new Map(studentsInClass.map(s => [s.id, 'Presente'])));
                return;
            };

            const formattedDate = format(selectedDate, 'yyyy-MM-dd');
            const studentIds = studentsInClass.map(s => s.id);
            const existingAttendance = new Map<string, AttendanceStatus>();

            const chunkSize = 30;
            for (let i = 0; i < studentIds.length; i += chunkSize) {
                const chunk = studentIds.slice(i, i + chunkSize);
                const attendanceQuery = query(
                    collection(firestore, 'attendance'),
                    where('studentId', 'in', chunk),
                    where('date', '==', formattedDate)
                );
                const snapshot = await getDocs(attendanceQuery);
                snapshot.forEach(doc => {
                    const data = doc.data() as AttendanceRecord;
                    existingAttendance.set(data.studentId, data.status);
                });
            }
            
            const newAttendance = new Map<string, AttendanceStatus>();
            studentsInClass.forEach(student => {
                newAttendance.set(student.id, existingAttendance.get(student.id) || 'Presente');
            });
            setAttendance(newAttendance);
        };
        fetchAttendance();
    }, [firestore, classId, selectedDate, studentsInClass]);

    const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
        setAttendance(prev => new Map(prev).set(studentId, status));
    };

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
        
        try {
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
            
            await batch.commit();
            toast({ title: "Frequência Salva!", description: `A lista de chamada para ${format(selectedDate, 'dd/MM/yyyy')} foi salva com sucesso.` });
        } catch (error) {
            toast({ variant: "destructive", title: "Erro ao Salvar", description: "Verifique a sua ligação e tente novamente." });
        } finally {
            setIsSaving(false);
        }
    };

    const counts = useMemo(() => {
        const statusCounts = { Presente: 0, Ausente: 0, Justificado: 0 };
        attendance.forEach(status => { if(statusCounts[status] !== undefined) statusCounts[status]++; });
        return statusCounts;
    }, [attendance]);

    return (
        <div className="space-y-6">
            <Card className="border-primary/10 shadow-sm">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <CalendarIcon className="h-5 w-5 text-primary" />
                        Seleção de Turma e Data
                    </CardTitle>
                    <CardDescription>Defina os parâmetros para iniciar o registo de presença.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="space-y-1.5">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Segmento</Label>
                            <Select value={filters.ensino} onValueChange={(v) => handleFilterChange('ensino', v)} disabled={isLoadingOptions}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Série</Label>
                            <Select value={filters.serie} onValueChange={(v) => handleFilterChange('serie', v)} disabled={isLoadingOptions || !filters.ensino}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Classe</Label>
                            <Select value={filters.classe} onValueChange={(v) => handleFilterChange('classe', v)} disabled={isLoadingOptions || !filters.serie}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Turno</Label>
                            <Select value={filters.turno} onValueChange={(v) => handleFilterChange('turno', v)} disabled={isLoadingOptions || !filters.classe}>
                                <SelectTrigger className="bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                <SelectContent>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Data</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal bg-background", !selectedDate && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4 text-primary" />
                                        {selectedDate ? format(selectedDate, "dd/MM/yyyy") : <span>Escolha...</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="end">
                                    <Calendar mode="single" selected={selectedDate} onSelect={setSelectedDate} initialFocus disabled={(date) => date > new Date()} />
                                </PopoverContent>
                            </Popover>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {isClassSelected ? (
                isLoadingStudents ? (
                    <div className="flex flex-col justify-center items-center h-64 border rounded-lg bg-card/50">
                        <Loader2 className="h-10 w-10 animate-spin text-primary" />
                        <p className="mt-4 text-sm text-muted-foreground">A carregar lista de alunos...</p>
                    </div>
                ) : studentsInClass.length > 0 ? (
                    <Card className="border-primary/10 shadow-md">
                        <CardHeader className="bg-muted/10 border-b">
                            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                                <div className="space-y-1">
                                    <CardTitle className="text-lg">Registo de Presença</CardTitle>
                                    <CardDescription className="text-xs font-bold uppercase text-primary">
                                        {filters.serie} {filters.classe} • {filters.turno}
                                    </CardDescription>
                                </div>
                                <div className="flex items-center gap-4 bg-background p-2 rounded-lg border shadow-sm">
                                    <div className="flex flex-col items-center px-3 border-r">
                                        <span className="text-[9px] uppercase font-bold text-muted-foreground">Presentes</span>
                                        <span className="text-sm font-black text-green-600">{counts.Presente}</span>
                                    </div>
                                    <div className="flex flex-col items-center px-3 border-r">
                                        <span className="text-[9px] uppercase font-bold text-muted-foreground">Ausentes</span>
                                        <span className="text-sm font-black text-red-600">{counts.Ausente}</span>
                                    </div>
                                    <div className="flex flex-col items-center px-3">
                                        <span className="text-[9px] uppercase font-bold text-muted-foreground">Justificados</span>
                                        <span className="text-sm font-black text-yellow-600">{counts.Justificado}</span>
                                    </div>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y max-h-[60vh] overflow-y-auto">
                                {studentsInClass.map((student, idx) => (
                                    <div key={student.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 hover:bg-primary/5 transition-colors group">
                                        <div className="flex items-center gap-3 mb-4 sm:mb-0">
                                            <span className="text-[10px] font-mono text-muted-foreground w-6">{idx + 1}.</span>
                                            <div className="flex flex-col">
                                                <span className="font-bold text-sm group-hover:text-primary transition-colors">{student.nome}</span>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className="text-[10px] text-muted-foreground uppercase">RM: {student.rm}</span>
                                                    {student.nee && <Badge variant="destructive" className="text-[8px] h-4 py-0 leading-none px-1.5 uppercase font-black">AEE</Badge>}
                                                </div>
                                            </div>
                                        </div>
                                        <RadioGroup 
                                            value={attendance.get(student.id) || 'Presente'} 
                                            onValueChange={(value) => handleStatusChange(student.id, value as AttendanceStatus)} 
                                            className="flex items-center gap-2 sm:gap-6"
                                        >
                                            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full hover:bg-green-500/10 cursor-pointer">
                                                <RadioGroupItem value="Presente" id={`p-${student.id}`} className="border-green-600 text-green-600" />
                                                <Label htmlFor={`p-${student.id}`} className="text-xs font-bold text-green-700 cursor-pointer">P</Label>
                                            </div>
                                            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full hover:bg-red-500/10 cursor-pointer">
                                                <RadioGroupItem value="Ausente" id={`a-${student.id}`} className="border-red-600 text-red-600" />
                                                <Label htmlFor={`a-${student.id}`} className="text-xs font-bold text-red-700 cursor-pointer">F</Label>
                                            </div>
                                            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full hover:bg-yellow-500/10 cursor-pointer">
                                                <RadioGroupItem value="Justificado" id={`j-${student.id}`} className="border-yellow-600 text-yellow-600" />
                                                <Label htmlFor={`j-${student.id}`} className="text-xs font-bold text-yellow-700 cursor-pointer">J</Label>
                                            </div>
                                        </RadioGroup>
                                    </div>
                                ))}
                            </div>
                            <div className="p-6 bg-muted/20 border-t flex justify-between items-center">
                                <p className="text-[10px] text-muted-foreground italic">* P: Presente | F: Falta | J: Justificado</p>
                                <Button onClick={handleSaveAttendance} disabled={isSaving} className="shadow-lg shadow-primary/20 min-w-[140px]">
                                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                    Finalizar Chamada
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                     <div className="p-12 text-center flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-card/50">
                        <FilterX className="h-16 w-16 text-muted-foreground opacity-20 mb-4" />
                        <h3 className="text-lg font-bold tracking-tight">Nenhum Aluno Encontrado</h3>
                        <p className="text-sm text-muted-foreground max-w-xs mx-auto">Verifique se o segmento, série e turma selecionados possuem alunos matriculados ativos.</p>
                    </div>
                )
            ) : (
                <div className="p-20 text-center flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-card/20 group hover:bg-card/30 transition-colors">
                    <Users className="h-20 w-20 text-primary/10 group-hover:scale-110 transition-transform duration-300" />
                    <h3 className="mt-4 text-xl font-bold tracking-tight text-muted-foreground">Aguardando Seleção de Turma</h3>
                    <p className="text-sm text-muted-foreground/60 max-w-sm mx-auto mt-1">Utilize os filtros acima para listar os alunos e realizar a chamada diária.</p>
                </div>
            )}
        </div>
    );
}
