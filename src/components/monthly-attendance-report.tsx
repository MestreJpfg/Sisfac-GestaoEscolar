'use client';

import { useState, useMemo, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Search, Download, Layers, BookOpen, Users, Clock, Calendar, Hash } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getYear, getMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { cn } from '@/lib/utils';

interface ReportFilters {
    ensino: string;
    serie: string;
    classe: string;
    turno: string;
}

interface MonthlyRecord {
    studentId: string;
    studentName: string;
    absences: { [day: number]: 'F' | 'J' }; // F for Ausente, J for Justificado
    total: number;
    serie: string;
    classe: string;
    turno: string;
}

const years = Array.from({ length: 5 }, (_, i) => getYear(new Date()) - i);
const months = Array.from({ length: 12 }, (_, i) => ({
  value: i,
  label: format(new Date(0, i), 'MMMM', { locale: ptBR }),
}));


export default function MonthlyAttendanceReport() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isLoadingOptions, setIsLoadingOptions] = useState(true);

    const [filters, setFilters] = useState<ReportFilters>({ ensino: '', serie: '', classe: '', turno: '' });
    const [selectedYear, setSelectedYear] = useState<number>(getYear(new Date()));
    const [selectedMonth, setSelectedMonth] = useState<number>(getMonth(new Date()));
    const [reportData, setReportData] = useState<MonthlyRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const normalize = (val: any) => String(val || '').trim().toUpperCase();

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
        const getUniqueValues = (key: string, data: any[]) => [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

        let filteredForOptions = allStudents;
        const ensinos = getUniqueValues('ensino', filteredForOptions);
        if (filters.ensino) filteredForOptions = filteredForOptions.filter(s => normalize(s.ensino) === normalize(filters.ensino));
        const series = getUniqueValues('serie', filteredForOptions);
        if (filters.serie) filteredForOptions = filteredForOptions.filter(s => normalize(s.serie) === normalize(filters.serie));
        const classes = getUniqueValues('classe', filteredForOptions);
        if (filters.classe) filteredForOptions = filteredForOptions.filter(s => normalize(s.classe) === normalize(filters.classe));
        
        let filteredForTurnos = allStudents;
        if (filters.ensino) filteredForTurnos = filteredForTurnos.filter(s => normalize(s.ensino) === normalize(filters.ensino));
        const turnos = getUniqueValues('turno', filteredForTurnos);
        
        return { ensinos, series, classes, turnos };
    }, [allStudents, filters]);

    const handleFilterChange = (name: keyof ReportFilters, value: string) => {
        const newValue = value === 'all' ? '' : value;
        setFilters(prev => {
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

    const daysInMonth = useMemo(() => {
        const date = new Date(selectedYear, selectedMonth);
        return eachDayOfInterval({ start: startOfMonth(date), end: endOfMonth(date) });
    }, [selectedYear, selectedMonth]);

    const generateReport = async () => {
        if (!firestore || !allStudents) {
            toast({ variant: 'destructive', title: 'Dados não carregados', description: 'Aguarde o carregamento dos dados dos alunos.' });
            return;
        }

        setIsLoading(true);
        setReportData([]);

        const studentsInClass = allStudents.filter(student => 
            (!filters.ensino || normalize(student.ensino) === normalize(filters.ensino)) &&
            (!filters.serie || normalize(student.serie) === normalize(filters.serie)) &&
            (!filters.classe || normalize(student.classe) === normalize(filters.classe)) &&
            (!filters.turno || normalize(student.turno) === normalize(filters.turno))
        ).sort((a, b) => a.nome.localeCompare(b.nome));

        if (studentsInClass.length === 0) {
            toast({ title: 'Nenhum aluno encontrado', description: 'Não há alunos que correspondam aos filtros selecionados.' });
            setIsLoading(false);
            return;
        }
        
        const studentIds = studentsInClass.map(s => s.id);
        const startDate = format(startOfMonth(new Date(selectedYear, selectedMonth)), 'yyyy-MM-dd');
        const endDate = format(endOfMonth(new Date(selectedYear, selectedMonth)), 'yyyy-MM-dd');
        const attendanceByStudent: { [studentId: string]: { [date: string]: 'F' | 'J' } } = {};

        const chunkSize = 30;
        for (let i = 0; i < studentIds.length; i += chunkSize) {
            const chunk = studentIds.slice(i, i + chunkSize);
            const q = query(
                collection(firestore, 'attendance'),
                where('studentId', 'in', chunk),
                where('date', '>=', startDate),
                where('date', '<=', endDate)
            );
            const snapshot = await getDocs(q);
            snapshot.docs.forEach(doc => {
                const record = doc.data();
                if (!attendanceByStudent[record.studentId]) {
                    attendanceByStudent[record.studentId] = {};
                }
                attendanceByStudent[record.studentId][record.date] = record.status === 'Ausente' ? 'F' : 'J';
            });
        }

        const newReportData = studentsInClass.map(student => {
            const studentAbsences = attendanceByStudent[student.id] || {};
            const absences: { [day: number]: 'F' | 'J' } = {};
            let total = 0;
            
            daysInMonth.forEach(day => {
                const formattedDate = format(day, 'yyyy-MM-dd');
                const status = studentAbsences[formattedDate];
                if (status) {
                    absences[day.getDate()] = status;
                    if (status === 'F') total++; 
                }
            });

            return {
                studentId: student.id,
                studentName: student.nome,
                absences,
                total,
                serie: student.serie || 'S/S',
                classe: student.classe || 'S/C',
                turno: student.turno || 'S/T'
            };
        });
        
        setReportData(newReportData);
        setIsLoading(false);
        if (newReportData.every(r => Object.keys(r.absences).length === 0)) {
            toast({ title: 'Nenhuma falta registada', description: 'Não há faltas para esta seleção no mês selecionado.' });
        }
    };
    
    const exportMonthlyPDF = () => {
        const doc = new jsPDF({ orientation: 'landscape' });
        
        const grouped = reportData.reduce((acc, record) => {
            const key = `${normalize(record.serie)}|${normalize(record.classe)}|${normalize(record.turno)}`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(record);
            return acc;
        }, {} as Record<string, MonthlyRecord[]>);

        const sortedKeys = Object.keys(grouped).sort();

        sortedKeys.forEach((key, index) => {
            if (index > 0) doc.addPage();
            
            const records = grouped[key];
            const [serie, classe, turno] = key.split('|');
            
            const title = `Relatório Mensal de Faltas - ${serie} ${classe}`;
            const subtitle = `${format(new Date(selectedYear, selectedMonth), 'MMMM yyyy', { locale: ptBR })} | Turno: ${turno}`;

            doc.setFontSize(16);
            doc.text(title, 14, 15);
            doc.setFontSize(10);
            doc.text(subtitle, 14, 21);

            const head: (string | { content: string, styles: any })[] = [{ content: 'Aluno', styles: { halign: 'left' } }];
            daysInMonth.forEach(day => {
                head.push({ content: format(day, 'd'), styles: { halign: 'center', cellWidth: 6 } });
            });
            head.push({ content: 'Total', styles: { halign: 'center' } });

            const body = records.map(record => {
                const row: (string | { content: string, styles: any })[] = [{ content: record.studentName, styles: { halign: 'left', cellWidth: 'auto' } }];
                daysInMonth.forEach(day => {
                    const status = record.absences[day.getDate()];
                    row.push({ content: status || '', styles: { halign: 'center', textColor: status === 'F' ? [255,0,0] : (status === 'J' ? [245, 160, 0] : [0,0,0]) } });
                });
                row.push({ content: record.total > 0 ? String(record.total) : '0', styles: { halign: 'center', fontStyle: 'bold' } });
                return row;
            });

            autoTable(doc, {
                head: [head],
                body: body,
                startY: 25,
                theme: 'grid',
                styles: { fontSize: 7, overflow: 'linebreak' },
                headStyles: { fillColor: [230, 230, 230], textColor: [40, 40, 40], fontSize: 8 },
                didParseCell: (data) => {
                    if (data.section === 'head' && data.column.index > 0 && data.column.index <= daysInMonth.length) {
                        const day = daysInMonth[data.column.index - 1];
                        if (day.getDay() === 0 || day.getDay() === 6) { 
                            data.cell.styles.fillColor = '#fdecec';
                        }
                    }
                }
            });
        });

        doc.save(`Relatorio_Mensal_${format(new Date(selectedYear, selectedMonth), 'MMMM_yyyy', { locale: ptBR })}.pdf`);
    };

    return (
        <div className="space-y-6">
             <div className="flex flex-wrap items-center gap-3 bg-muted/20 p-3 rounded-xl border">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <Layers className="h-4 w-4 text-primary" />
                    <Select value={filters.ensino || 'all'} onValueChange={(v) => handleFilterChange('ensino', v)} disabled={isLoadingOptions}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Ensino" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos Ensinos</SelectItem>
                            {uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <Select value={filters.serie || 'all'} onValueChange={(v) => handleFilterChange('serie', v)} disabled={isLoadingOptions}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todas Séries</SelectItem>
                            {uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <Users className="h-4 w-4 text-primary" />
                    <Select value={filters.classe || 'all'} onValueChange={(v) => handleFilterChange('classe', v)} disabled={isLoadingOptions}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todas Classes</SelectItem>
                            {uniqueFilterOptions.classes.map(o => <SelectItem key={o} value={o}>TURMA {o}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <Clock className="h-4 w-4 text-primary" />
                    <Select value={filters.turno || 'all'} onValueChange={(v) => handleFilterChange('turno', v)} disabled={isLoadingOptions}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos Turnos</SelectItem>
                            {uniqueFilterOptions.turnos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <Calendar className="h-4 w-4 text-primary" />
                    <Select value={String(selectedMonth)} onValueChange={(v) => setSelectedMonth(Number(v))}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue /></SelectTrigger>
                        <SelectContent>{months.map(m => <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <Hash className="h-4 w-4 text-primary" />
                    <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-16"><SelectValue /></SelectTrigger>
                        <SelectContent>{years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                    </Select>
                </div>

                <div className="ml-auto flex gap-2">
                    <Button onClick={generateReport} disabled={isLoading || isLoadingOptions} size="sm" className="h-9 px-6 font-bold uppercase text-[10px] shadow-lg shadow-primary/10">
                        {isLoading || isLoadingOptions ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin"/> : <Search className="mr-2 h-3.5 w-3.5"/>}
                        Gerar
                    </Button>
                    {reportData.length > 0 && (
                        <Button onClick={exportMonthlyPDF} variant="outline" size="sm" className="h-9 px-4 font-black uppercase text-[10px] gap-2 border-primary/20 hover:bg-primary/5">
                            <Download className="h-3.5 w-3.5"/>
                            PDF
                        </Button>
                    )}
                </div>
            </div>

            {reportData.length > 0 && (
                <div className="pt-4 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="overflow-x-auto border rounded-xl shadow-sm bg-background">
                        <Table className="min-w-full">
                            <TableHeader className="bg-muted/50">
                                <TableRow>
                                    <TableHead className="sticky left-0 bg-muted/80 backdrop-blur-md z-20 w-48 font-black uppercase text-[10px]">Aluno</TableHead>
                                    <TableHead className="text-center w-24 font-black uppercase text-[10px]">Turma</TableHead>
                                    {daysInMonth.map(day => {
                                        const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                                        return <TableHead key={day.toISOString()} className={cn("text-center font-black text-[10px] w-8 p-0", isWeekend && "bg-red-50 text-red-400")}>{format(day, 'd')}</TableHead>
                                    })}
                                    <TableHead className="text-center font-black uppercase text-[10px] sticky right-0 bg-muted/80 backdrop-blur-md z-20">Total</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {reportData.map(record => (
                                    <TableRow key={record.studentId} className="hover:bg-primary/5 transition-colors h-9">
                                        <TableCell className="font-bold text-xs sticky left-0 bg-background group-hover:bg-transparent z-10 w-48 truncate uppercase">
                                            {record.studentName}
                                        </TableCell>
                                        <TableCell className="text-center text-[9px] font-black text-muted-foreground uppercase">
                                            {record.serie} {record.classe}
                                        </TableCell>
                                        {daysInMonth.map(day => {
                                             const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                                             const status = record.absences[day.getDate()];
                                             return (
                                                <TableCell key={day.toISOString()} className={cn("text-center p-0", isWeekend && "bg-muted/30")}>
                                                    <span className={cn("text-[10px] font-black", status === 'F' && 'text-red-500', status === 'J' && 'text-yellow-600')}>
                                                      {status || ''}
                                                    </span>
                                                </TableCell>
                                             )
                                        })}
                                        <TableCell className="text-center font-black text-sm sticky right-0 bg-background group-hover:bg-transparent z-10">{record.total}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            )}
        </div>
    );
}