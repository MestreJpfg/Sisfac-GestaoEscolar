
'use client';

import { useState, useMemo, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DateRange } from 'react-day-picker';
import { Calendar as CalendarIcon, Loader2, Search, Download } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Input } from './ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import MonthlyAttendanceReport from './monthly-attendance-report';


interface ReportFilters {
    ensino: string;
    serie: string;
    classe: string;
    turno: string;
}

interface AttendanceRecord {
    id: string;
    studentId: string;
    classId: string;
    date: string;
    status: 'Ausente' | 'Justificado';
    studentName?: string;
    serie?: string;
    classe?: string;
    turno?: string;
}

const EMPTY_ARRAY: any[] = [];

export default function AttendanceReports() {
    const firestore = useFirestore();
    const { toast } = useToast();

    const studentsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, "alunos"));
    }, [firestore]);

    const { data: allStudentsData, isLoading: isLoadingStudentsOptions } = useCollection(studentsQuery);
    
    const allStudents = useMemo(() => {
        return allStudentsData || EMPTY_ARRAY;
    }, [allStudentsData]);
    
    // Daily Report State
    const [dailyFilters, setDailyFilters] = useState<ReportFilters>({ ensino: '', serie: '', classe: '', turno: '' });
    const [dailyDate, setDailyDate] = useState<Date | undefined>(new Date());
    const [dailyReportData, setDailyReportData] = useState<AttendanceRecord[]>(EMPTY_ARRAY);
    const [isLoadingDaily, setIsLoadingDaily] = useState(false);

    // Individual Report State
    const [individualSearch, setIndividualSearch] = useState('');
    const debouncedSearch = useDebounce(individualSearch, 500);
    const [individualDateRange, setIndividualDateRange] = useState<DateRange | undefined>();
    const [individualReportData, setIndividualReportData] = useState<AttendanceRecord[]>(EMPTY_ARRAY);
    const [isLoadingIndividual, setIsLoadingIndividual] = useState(false);

    // Pesquisa de alunos via useMemo (Impede loops de re-render ao derivar dados de forma estável)
    const searchedStudents = useMemo(() => {
        if (debouncedSearch.length < 3 || !allStudents.length) return EMPTY_ARRAY;
        const lower = debouncedSearch.toLowerCase();
        return allStudents.filter(s => s.nome.toLowerCase().includes(lower)).slice(0, 5);
    }, [debouncedSearch, allStudents]);

    const uniqueFilterOptions = useMemo(() => {
        if (!allStudents.length) return { ensinos: EMPTY_ARRAY, series: EMPTY_ARRAY, classes: EMPTY_ARRAY, turnos: EMPTY_ARRAY };
        
        const getUniqueValues = (key: string, data: any[]) =>
          [...new Set(data.map(s => s[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));
  
        let filtered = allStudents;
        const ensinos = getUniqueValues('ensino', filtered);
        if (dailyFilters.ensino) filtered = filtered.filter(s => s.ensino === dailyFilters.ensino);
        const series = getUniqueValues('serie', filtered);
        if (dailyFilters.serie) filtered = filtered.filter(s => s.serie === dailyFilters.serie);
        const classes = getUniqueValues('classe', filtered);
        const turnos = getUniqueValues('turno', allStudents);
        return { ensinos, series, classes, turnos };
    }, [allStudents, dailyFilters]);

    const handleDailyFilterChange = (name: keyof ReportFilters, value: string) => {
        const newValue = value === 'all' ? '' : value;
        setDailyFilters(prev => {
            const next = { ...prev, [name]: newValue };
            if (name === 'ensino') { next.serie = ''; next.classe = ''; next.turno = ''; }
            else if (name === 'serie') { next.classe = ''; }
            return next;
        });
    };

    const generateDailyReport = async () => {
        if (!firestore || !dailyDate || !allStudents.length) return;
        setIsLoadingDaily(true);
        try {
            const studentsToQuery = allStudents.filter(s => 
                (!dailyFilters.ensino || s.ensino === dailyFilters.ensino) &&
                (!dailyFilters.serie || s.serie === dailyFilters.serie) &&
                (!dailyFilters.classe || s.classe === dailyFilters.classe) &&
                (!dailyFilters.turno || s.turno === dailyFilters.turno)
            );

            if (studentsToQuery.length === 0) {
                setDailyReportData(EMPTY_ARRAY);
                setIsLoadingDaily(false);
                return;
            }

            const studentIds = studentsToQuery.map(s => s.id);
            const formattedDate = format(dailyDate, 'yyyy-MM-dd');
            const records: AttendanceRecord[] = [];

            const chunkSize = 30;
            for (let i = 0; i < studentIds.length; i += chunkSize) {
                const q = query(collection(firestore, 'attendance'), where('studentId', 'in', studentIds.slice(i, i + chunkSize)), where('date', '==', formattedDate));
                const snap = await getDocs(q);
                snap.forEach(doc => {
                    const data = doc.data() as AttendanceRecord;
                    const student = allStudents.find(s => s.id === data.studentId);
                    records.push({ ...data, studentName: student?.nome || 'N/A', serie: student?.serie || '-', classe: student?.classe || '-', turno: student?.turno || '-' });
                });
            }
            setDailyReportData(records.sort((a, b) => a.studentName!.localeCompare(b.studentName!)));
        } finally {
            setIsLoadingDaily(false);
        }
    };

    const generateIndividualReport = async () => {
        const selectedId = allStudents.find(s => s.nome === individualSearch)?.id;
        if (!firestore || !selectedId || !individualDateRange?.from || !individualDateRange?.to) return;
        setIsLoadingIndividual(true);
        try {
            const q = query(collection(firestore, 'attendance'), where('studentId', '==', selectedId), where('date', '>=', format(individualDateRange.from, 'yyyy-MM-dd')), where('date', '<=', format(individualDateRange.to, 'yyyy-MM-dd')), orderBy('date', 'asc'));
            const snap = await getDocs(q);
            setIndividualReportData(snap.docs.map(doc => doc.data() as AttendanceRecord));
        } finally {
            setIsLoadingIndividual(false);
        }
    };

    const exportToPDF = (title: string, head: string[][], body: any[][], subtitle?: string) => {
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text(title, 14, 15);
        if (subtitle) { doc.setFontSize(10); doc.text(subtitle, 14, 21); }
        autoTable(doc, { head, body, startY: subtitle ? 25 : 20, theme: 'striped', headStyles: { fillColor: [30, 136, 229] }, styles: { fontSize: 8 } });
        doc.save(`${title.replace(/\s+/g, '_')}.pdf`);
    };

    return (
        <Tabs defaultValue="diario" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="diario">Diário</TabsTrigger>
                <TabsTrigger value="mensal">Mensal</TabsTrigger>
                <TabsTrigger value="individual">Individual</TabsTrigger>
            </TabsList>
            <TabsContent value="diario" className="mt-6">
                <Card>
                    <CardHeader><CardTitle>Relatório Diário</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            <Select value={dailyFilters.ensino} onValueChange={(v) => handleDailyFilterChange('ensino', v)}><SelectTrigger><SelectValue placeholder="Ensino..." /></SelectTrigger><SelectContent>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
                            <Select value={dailyFilters.serie} onValueChange={(v) => handleDailyFilterChange('serie', v)} disabled={!dailyFilters.ensino}><SelectTrigger><SelectValue placeholder="Série..." /></SelectTrigger><SelectContent>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
                            <Select value={dailyFilters.classe} onValueChange={(v) => handleDailyFilterChange('classe', v)} disabled={!dailyFilters.serie}><SelectTrigger><SelectValue placeholder="Classe..." /></SelectTrigger><SelectContent>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
                            <Select value={dailyFilters.turno} onValueChange={(v) => handleDailyFilterChange('turno', v)}><SelectTrigger><SelectValue placeholder="Turno..." /></SelectTrigger><SelectContent>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
                            <Popover><PopoverTrigger asChild><Button variant="outline" className="justify-start"><CalendarIcon className="mr-2 h-4 w-4" />{dailyDate ? format(dailyDate, "PPP", { locale: ptBR }) : "Data"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dailyDate} onSelect={setDailyDate} disabled={(date) => date > new Date()} /></PopoverContent></Popover>
                        </div>
                        <Button onClick={generateDailyReport} disabled={isLoadingDaily}>{isLoadingDaily ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Search className="mr-2 h-4 w-4"/>} Gerar</Button>
                        {dailyReportData.length > 0 && (
                            <div className="pt-4 space-y-4">
                                <Button onClick={() => exportToPDF(`Relatorio_Faltas_${format(dailyDate!, 'dd-MM-yyyy')}`, [['Aluno', 'Turma', 'Status']], dailyReportData.map(r => [r.studentName, `${r.serie} ${r.classe}`, r.status]))} variant="outline"><Download className="mr-2 h-4 w-4"/>PDF</Button>
                                <div className="border rounded-md"><Table><TableHeader><TableRow><TableHead>Aluno</TableHead><TableHead>Turma</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{dailyReportData.map(r => (<TableRow key={r.id}><TableCell>{r.studentName}</TableCell><TableCell>{r.serie} {r.classe}</TableCell><TableCell>{r.status}</TableCell></TableRow>))}</TableBody></Table></div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="mensal" className="mt-6"><MonthlyAttendanceReport /></TabsContent>
            <TabsContent value="individual" className="mt-6">
                <Card>
                    <CardHeader><CardTitle>Relatório Individual</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="relative">
                            <Input placeholder="Pesquisar aluno..." value={individualSearch} onChange={e => setIndividualSearch(e.target.value)} />
                            {individualSearch && searchedStudents.length > 0 && !allStudents.some(s => s.nome === individualSearch) && (
                                <Card className="absolute z-10 w-full mt-1 shadow-lg"><CardContent className="p-2">{searchedStudents.map(s => (<div key={s.id} onClick={() => setIndividualSearch(s.nome)} className="p-2 hover:bg-muted rounded-md cursor-pointer">{s.nome}</div>))}</CardContent></Card>
                            )}
                        </div>
                        <Button onClick={generateIndividualReport} disabled={isLoadingIndividual}>Gerar</Button>
                        {individualReportData.length > 0 && (
                            <Table><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{individualReportData.map(r => <TableRow key={r.id}><TableCell>{r.date}</TableCell><TableCell>{r.status}</TableCell></TableRow>)}</TableBody></Table>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    );
}
