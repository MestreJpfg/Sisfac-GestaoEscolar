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
import { Calendar as CalendarIcon, Loader2, Search, Download, User, Info, FileText, Layers, BookOpen, Clock, Users } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Input } from './ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import MonthlyAttendanceReport from './monthly-attendance-report';
import { Label } from './ui/label';
import { Badge } from './ui/badge';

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

export default function AttendanceReports() {
    const firestore = useFirestore();
    const { toast } = useToast();

    // Subscrição em tempo real para os alunos
    const studentsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, "alunos"));
    }, [firestore]);

    const { data: allStudentsData, isLoading: isLoadingStudentsOptions } = useCollection(studentsQuery);
    
    const allStudents = useMemo(() => {
        return (allStudentsData || []).filter(s => s && (!s.status || s.status === 'ATIVO'));
    }, [allStudentsData]);
    
    // Daily Report State
    const [dailyFilters, setDailyFilters] = useState<ReportFilters>({ ensino: '', serie: '', classe: '', turno: '' });
    const [dailyDate, setDailyDate] = useState<Date | undefined>(new Date());
    const [dailyReportData, setDailyReportData] = useState<AttendanceRecord[]>([]);
    const [isLoadingDaily, setIsLoadingDaily] = useState(false);

    // Individual Report State
    const [individualSearch, setIndividualSearch] = useState('');
    const debouncedSearch = useDebounce(individualSearch, 500);
    const [searchedStudents, setSearchedStudents] = useState<any[]>([]);
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [individualDateRange, setIndividualDateRange] = useState<DateRange | undefined>();
    const [individualReportData, setIndividualReportData] = useState<AttendanceRecord[]>([]);
    const [isLoadingIndividual, setIsLoadingIndividual] = useState(false);

    const normalize = (val: any) => 
        String(val || '')
            .trim()
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    const uniqueFilterOptions = useMemo(() => {
        if (!allStudents) return { ensinos: [], series: [], classes: [], turnos: [] };
        const getUniqueValues = (key: string, data: any[]) =>
          [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));
  
        let filteredForOptions = allStudents;
        const ensinos = getUniqueValues('ensino', filteredForOptions);
  
        if (dailyFilters.ensino) {
          filteredForOptions = filteredForOptions.filter(s => normalize(s.ensino) === normalize(dailyFilters.ensino));
        }
        const series = getUniqueValues('serie', filteredForOptions);
  
        if (dailyFilters.serie) {
          filteredForOptions = filteredForOptions.filter(s => normalize(s.serie) === normalize(dailyFilters.serie));
        }
        const classes = getUniqueValues('classe', filteredForOptions);
        const turnos = getUniqueValues('turno', filteredForOptions);
  
        return { ensinos, series, classes, turnos };
    }, [allStudents, dailyFilters]);

    const handleDailyFilterChange = (name: keyof ReportFilters, value: string) => {
        const newValue = value === 'all' ? '' : value;
        setDailyFilters(prev => {
            const newFilters = { ...prev, [name]: newValue };
            if (name === 'ensino') { 
                newFilters.serie = ''; 
                newFilters.classe = ''; 
                newFilters.turno = ''; 
            } else if (name === 'serie') { 
                newFilters.classe = ''; 
            }
            return newFilters;
        });
    };

    const generateDailyReport = async () => {
        if (!firestore || !dailyDate || !allStudents) {
            toast({ variant: 'destructive', title: 'A carregar...', description: 'Aguarde os dados dos alunos.' });
            return;
        }

        setIsLoadingDaily(true);
        setDailyReportData([]);

        let studentsToQuery = allStudents.filter(s => {
            return (!dailyFilters.ensino || normalize(s.ensino) === normalize(dailyFilters.ensino)) &&
                   (!dailyFilters.serie || normalize(s.serie) === normalize(dailyFilters.serie)) &&
                   (!dailyFilters.classe || normalize(s.classe) === normalize(dailyFilters.classe)) &&
                   (!dailyFilters.turno || normalize(s.turno) === normalize(dailyFilters.turno));
        });

        if (studentsToQuery.length === 0) {
            toast({ title: 'Sem alunos', description: 'Não há alunos que correspondam aos filtros.' });
            setIsLoadingDaily(false);
            return;
        }

        const studentIds = studentsToQuery.map(s => s.id);
        const formattedDate = format(dailyDate, 'yyyy-MM-dd');
        const records: AttendanceRecord[] = [];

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
                const student = allStudents.find(s => s.id === data.studentId);
                records.push({ 
                    ...data, 
                    studentName: student?.nome || 'Desconhecido',
                    serie: student?.serie || '-',
                    classe: student?.classe || '-',
                    turno: student?.turno || '-'
                });
            });
        }
        
        records.sort((a, b) => (a.studentName || '').localeCompare(b.studentName || '', 'pt-BR'));

        setDailyReportData(records);
        setIsLoadingDaily(false);
        if (records.length === 0) {
            toast({ title: 'Tudo em ordem!', description: 'Nenhuma falta registada para esta seleção na data escolhida.' });
        }
    };

    const generateIndividualReport = async () => {
        if (!firestore || !selectedStudent || !individualDateRange?.from || !individualDateRange?.to) {
            toast({ variant: 'destructive', title: 'Filtros incompletos', description: 'Selecione um aluno e um intervalo de datas.' });
            return;
        }
        setIsLoadingIndividual(true);
        setIndividualReportData([]);

        const startDate = format(individualDateRange.from, 'yyyy-MM-dd');
        const endDate = format(individualDateRange.to, 'yyyy-MM-dd');

        const q = query(
            collection(firestore, 'attendance'),
            where('studentId', '==', selectedStudent.id),
            where('date', >=, startDate),
            where('date', <=, endDate),
            orderBy('date', 'asc')
        );

        const snapshot = await getDocs(q);
        const records = snapshot.docs.map(doc => doc.data() as AttendanceRecord);
        
        setIndividualReportData(records);
        setIsLoadingIndividual(false);
        if (records.length === 0) {
            toast({ title: 'Assiduidade 100%', description: 'Nenhuma falta registada para este aluno no período.' });
        }
    };

    useEffect(() => {
        if (debouncedSearch.length < 3) {
            setSearchedStudents([]);
            return;
        }
        const searchLower = normalize(debouncedSearch).toLowerCase();
        setSearchedStudents(
            allStudents?.filter(s => s && normalize(s.nome).toLowerCase().includes(searchLower)).slice(0, 5) || []
        );
    }, [debouncedSearch, allStudents]);

    const exportToPDF = (data: any[], title: string, head: string[][], body: any[][], subtitle?: string) => {
        const doc = new jsPDF();
        
        const drawOfficialFooterJS = (pdf: jsPDF) => {
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 10;
            const footerY = pageHeight - 15;

            pdf.setFillColor(0, 133, 127);
            pdf.rect(margin, footerY, (pageWidth - 2 * margin) * 0.8, 1.5, 'F');
            pdf.setFillColor(243, 138, 0);
            pdf.rect(margin + (pageWidth - 2 * margin) * 0.8, footerY, (pageWidth - 2 * margin) * 0.2, 1.5, 'F');
            pdf.setTextColor(0, 0, 0);
            pdf.setFontSize(7);
            pdf.setFont('helvetica', 'bold');
            pdf.text('EDUCAÇÃO', margin, footerY + 5);
            pdf.setFontSize(6.5);
            pdf.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', margin + 22, footerY + 5);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(5.5);
            pdf.text('AV. RECREIO, 1540 - LAGOA REDONDA | INEP 23070188', margin + 22, footerY + 8);
        };

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('Relatório de Assiduidade', 14, 15);
        
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(title, 14, 21);
        if (subtitle) {
            doc.setFontSize(8);
            doc.text(subtitle, 14, 26);
        }
        
        autoTable(doc, {
            head: head,
            body: body,
            startY: subtitle ? 30 : 25,
            theme: 'striped',
            headStyles: { fillColor: [30, 136, 229] },
            styles: { fontSize: 8 },
            didDrawPage: () => drawOfficialFooterJS(doc)
        });

        doc.save(`${title.replace(/\s+/g, '_')}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
    };

    const renderDailyReport = () => (
        <Card className="border-primary/10">
            <CardHeader className="bg-muted/10 border-b">
                <CardTitle className="text-lg">Faltas e Justificativas Diárias</CardTitle>
                <CardDescription>Visualize quem faltou em uma data específica por turma.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
                 <div className="flex flex-wrap items-center gap-3 bg-muted/20 p-3 rounded-xl border">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Layers className="h-4 w-4 text-primary" />
                        <Select value={dailyFilters.ensino} onValueChange={(v) => handleDailyFilterChange('ensino', v)} disabled={isLoadingStudentsOptions}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Ensino" /></SelectTrigger>
                            <SelectContent><SelectItem value="all">Todos</SelectItem>{uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <Select value={dailyFilters.serie} onValueChange={(v) => handleDailyFilterChange('serie', v)} disabled={isLoadingStudentsOptions}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                            <SelectContent><SelectItem value="all">Todas</SelectItem>{uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Users className="h-4 w-4 text-primary" />
                        <Select value={dailyFilters.classe} onValueChange={(v) => handleDailyFilterChange('classe', v)} disabled={isLoadingStudentsOptions}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                            <SelectContent><SelectItem value="all">Todas</SelectItem>{uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>TURMA {o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Clock className="h-4 w-4 text-primary" />
                        <Select value={dailyFilters.turno} onValueChange={(v) => handleDailyFilterChange('turno', v)} disabled={isLoadingStudentsOptions}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                            <SelectContent><SelectItem value="all">Todos</SelectItem>{uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <CalendarIcon className="h-4 w-4 text-primary" />
                        <Popover><PopoverTrigger asChild><Button variant="ghost" className="h-7 p-0 focus:ring-0 text-[11px] font-black uppercase">{dailyDate ? format(dailyDate, "dd/MM/yyyy") : "Data"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={dailyDate} onSelect={setDailyDate} initialFocus disabled={(date) => date > new Date()} /></PopoverContent></Popover>
                    </div>
                    <Button onClick={generateDailyReport} disabled={isLoadingDaily} size="sm" className="h-9 px-6 font-bold uppercase text-[10px] ml-auto shadow-lg shadow-primary/10">
                        {isLoadingDaily ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin"/> : <Search className="mr-2 h-3.5 w-3.5"/>}
                        Consultar
                    </Button>
                </div>
                
                {dailyReportData.length > 0 && (
                    <div className="pt-4 space-y-4 animate-in fade-in slide-in-from-top-2">
                        <div className="flex justify-between items-center">
                            <Badge variant="outline" className="font-bold border-red-200 text-red-600 bg-red-50">{dailyReportData.length} Ausências Registadas</Badge>
                            <Button onClick={() => exportToPDF(
                                dailyReportData, 
                                `Faltas em ${format(dailyDate!, 'dd/MM/yyyy')}`, 
                                [['Aluno', 'Turma', 'Turno', 'Status']], 
                                dailyReportData.map(r => [r.studentName, `${r.serie} ${r.classe}`, r.turno, r.status])
                            )} variant="outline" size="sm" className="h-8 text-[10px] font-black uppercase"><Download className="mr-2 h-3.5 w-3.5"/>Exportar PDF</Button>
                        </div>
                        <div className="overflow-x-auto border rounded-md">
                            <Table>
                                <TableHeader className="bg-muted/50">
                                    <TableRow>
                                        <TableHead className="font-bold uppercase text-[10px]">Aluno</TableHead>
                                        <TableHead className="font-bold uppercase text-[10px] text-center">Turma</TableHead>
                                        <TableHead className="font-bold uppercase text-[10px] text-center">Turno</TableHead>
                                        <TableHead className="font-bold uppercase text-[10px] text-right">Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {dailyReportData.map(r => (
                                        <TableRow key={r.id} className="hover:bg-muted/30">
                                            <TableCell className="font-bold text-sm">{r.studentName}</TableCell>
                                            <TableCell className="text-center text-xs text-muted-foreground">{r.serie} {r.classe}</TableCell>
                                            <TableCell className="text-center text-xs text-muted-foreground uppercase">{r.turno}</TableCell>
                                            <TableCell className="text-right">
                                                <Badge variant={r.status === 'Ausente' ? 'destructive' : 'secondary'} className="text-[9px] uppercase font-bold">{r.status}</Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );

    const renderMonthlyReport = () => (
         <Card className="border-primary/10">
            <CardHeader className="bg-muted/10 border-b">
                <CardTitle className="text-lg text-primary">Consolidado Mensal</CardTitle>
                <CardDescription>Gere o mapa mensal de frequência para uma turma inteira.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
                <MonthlyAttendanceReport />
            </CardContent>
        </Card>
    );

    const renderIndividualReport = () => (
        <Card className="border-primary/10">
            <CardHeader className="bg-muted/10 border-b">
                <CardTitle className="text-lg">Prontuário Individual do Aluno</CardTitle>
                <CardDescription>Histórico detalhado de faltas de um estudante em um intervalo.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
                <div className="flex flex-wrap items-center gap-4 bg-muted/20 p-4 rounded-xl border">
                    <div className="relative flex-1 min-w-[280px]">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Pesquisar aluno por nome..." value={individualSearch} onChange={e => {setIndividualSearch(e.target.value); setSelectedStudent(null);}} className="pl-9 h-11 bg-background" />
                        {individualSearch && searchedStudents.length > 0 && !selectedStudent && (
                            <Card className="absolute z-20 w-full mt-1 shadow-2xl border-primary/20 bg-background">
                                <CardContent className="p-1">
                                    {searchedStudents.map(s => (
                                        <div key={s.id} onClick={() => { setSelectedStudent(s); setIndividualSearch(s.nome); setSearchedStudents([]); }} className="p-3 hover:bg-primary/5 rounded-md cursor-pointer text-sm font-bold uppercase border-b last:border-0">{s.nome} <span className="text-[10px] text-muted-foreground ml-2">({s.serie} {s.classe})</span></div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm min-w-[240px]">
                        <CalendarIcon className="h-4 w-4 text-primary" />
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button id="date" variant="ghost" className="h-7 p-0 focus:ring-0 text-[11px] font-black uppercase flex-1 justify-start">
                                    {individualDateRange?.from ? (individualDateRange.to ? (<>{format(individualDateRange.from, "dd/MM/yy")} - {format(individualDateRange.to, "dd/MM/yy")}</>) : (format(individualDateRange.from, "dd/MM/yy"))) : ("Período...")}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="end"><Calendar initialFocus mode="range" defaultMonth={individualDateRange?.from} selected={individualDateRange} onSelect={setIndividualDateRange} numberOfMonths={2}/></PopoverContent>
                        </Popover>
                    </div>
                    <Button onClick={generateIndividualReport} disabled={isLoadingIndividual || !selectedStudent} className="h-11 px-8 shadow-lg shadow-primary/20 font-black uppercase text-xs">
                        {isLoadingIndividual ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Search className="mr-2 h-4 w-4"/>}
                        Gerar Extrato
                    </Button>
                </div>

                {individualReportData.length > 0 && (
                     <div className="pt-4 space-y-4 animate-in fade-in slide-in-from-top-2">
                        <div className="p-4 bg-primary/5 rounded-lg border border-primary/10 flex flex-col sm:flex-row justify-between items-center gap-4">
                            <div>
                                <h3 className="font-black text-primary uppercase text-sm">{selectedStudent.nome}</h3>
                                <p className="text-[10px] text-muted-foreground font-bold">{selectedStudent.serie} {selectedStudent.classe} • {selectedStudent.turno}</p>
                            </div>
                            <div className="flex items-center gap-6">
                                <div className="text-center">
                                    <p className="text-[9px] uppercase font-bold text-muted-foreground">Total Faltas</p>
                                    <p className="text-xl font-black text-red-600 leading-none">{individualReportData.length}</p>
                                </div>
                                <Button onClick={() => exportToPDF(
                                    individualReportData, 
                                    `Faltas - ${selectedStudent.nome}`, 
                                    [['Data', 'Motivo']], 
                                    individualReportData.map(r => [format(new Date(r.date + 'T12:00:00'), 'dd/MM/yyyy'), r.status]),
                                    `Turma: ${selectedStudent.serie} ${selectedStudent.classe} | Turno: ${selectedStudent.turno}`
                                )} variant="secondary" size="sm" className="h-8 text-[10px] font-black uppercase"><Download className="mr-2 h-3.5 w-3.5"/>PDF</Button>
                            </div>
                        </div>
                        <div className="border rounded-md">
                            <Table>
                                <TableHeader className="bg-muted/50">
                                    <TableRow>
                                        <TableHead className="font-bold uppercase text-[10px]">Data do Evento</TableHead>
                                        <TableHead className="font-bold uppercase text-[10px] text-right">Classificação</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>{individualReportData.map(r => <TableRow key={r.id} className="hover:bg-muted/30"><TableCell className="font-medium">{format(new Date(r.date + 'T12:00:00'), 'dd/MM/yyyy')}</TableCell><TableCell className="text-right"><Badge variant={r.status === 'Ausente' ? 'destructive' : 'secondary'} className="text-[9px] uppercase">{r.status}</Badge></TableCell></TableRow>)}</TableBody>
                            </Table>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );

    if (isLoadingStudentsOptions) {
        return (
            <div className="flex flex-col justify-center items-center h-64 space-y-4">
                <Loader2 className="h-12 w-12 animate-spin text-primary opacity-20" />
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground animate-pulse">A sincronizar dados de assiduidade...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <Tabs defaultValue="diario" className="w-full">
                <TabsList className="grid w-full grid-cols-3 max-w-2xl mx-auto mb-8 h-12 bg-muted/50 p-1">
                    <TabsTrigger value="diario" className="data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase text-[10px] tracking-widest gap-2">
                        <FileText className="w-4 h-4" /> Diário
                    </TabsTrigger>
                    <TabsTrigger value="mensal" className="data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase text-[10px] tracking-widest gap-2">
                        <CalendarIcon className="w-4 h-4" /> Mensal
                    </TabsTrigger>
                    <TabsTrigger value="individual" className="data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase text-[10px] tracking-widest gap-2">
                        <User className="w-4 h-4" /> Individual
                    </TabsTrigger>
                </TabsList>
                <TabsContent value="diario" className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                    {renderDailyReport()}
                </TabsContent>
                <TabsContent value="mensal" className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                    {renderMonthlyReport()}
                </TabsContent>
                <TabsContent value="individual" className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                    {renderIndividualReport()}
                </TabsContent>
            </Tabs>
        </div>
    );
}