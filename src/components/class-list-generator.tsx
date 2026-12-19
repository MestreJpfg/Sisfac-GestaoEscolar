
"use client";

import { useState, useMemo, useEffect } from 'react';
import jsPDF from "jspdf";
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import { ClipboardList, X, Loader2, Download, Filter, BookCheck, Columns, Grid3x3, Heading, Palette, TrendingUp, Award, LayoutGrid, CheckCircle2, Layers, BookOpen, Clock, Users } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useToast } from '@/hooks/use-toast';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import ReportCardGrid from './report-card-grid';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import { Label } from './ui/label';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { cn } from '@/lib/utils';


const hexToRgb = (hex: string): { r: number, g: number, b: number } | null => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
};

const getLightAlternateColor = (hex: string): [number, number, number] => {
    const rgb = hexToRgb(hex);
    if (!rgb) return [245, 245, 245];
    const r = Math.floor(rgb.r * 0.1 + 255 * 0.9);
    const g = Math.floor(rgb.g * 0.1 + 255 * 0.9);
    const b = Math.floor(rgb.b * 0.1 + 255 * 0.9);
    return [r, g, b];
};

const chunk = (arr: any[], size: number) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (v, i) =>
    arr.slice(i * size, i * size + size)
  );

/**
 * Desenha o rodapé oficial padrão em uma página do jsPDF.
 */
const drawOfficialFooter = (doc: jsPDF) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 10;
    const footerY = pageHeight - 15;

    // Barras Coloridas (Proporção 80% / 20%)
    doc.setFillColor(0, 133, 127); // #00857F (Teal)
    doc.rect(margin, footerY, (pageWidth - 2 * margin) * 0.8, 1.5, 'F');
    
    doc.setFillColor(243, 138, 0); // #F38A00 (Orange)
    doc.rect(margin + (pageWidth - 2 * margin) * 0.8, footerY, (pageWidth - 2 * margin) * 0.2, 1.5, 'F');

    // Textos do Rodapé
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('EDUCAÇÃO', margin, footerY + 5);
    
    // Divisor vertical
    doc.setDrawColor(200, 200, 200);
    doc.line(margin + 18, footerY + 3.5, margin + 18, footerY + 9);

    doc.setFontSize(6.5);
    doc.text('ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', margin + 22, footerY + 5);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.text('AV. RECREIO, 1540 - CEP 60831-600 - LAGOA REDONDA', margin + 22, footerY + 8);
    doc.text('INEP 23070188', margin + 22, footerY + 11);
};

export default function ClassListGenerator() {
  const { toast } = useToast();
  const firestore = useFirestore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloadingGrid, setIsDownloadingGrid] = useState(false);
  const [isDownloadingCustom, setIsDownloadingCustom] = useState(false);
  const [isDownloadingSubjects, setIsDownloadingSubjects] = useState(false);
  const [isDownloadingAverages, setIsDownloadingAverages] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [activeAccordion, setActiveAccordion] = useState<string>("item-1");
  const [customColumnCount, setCustomColumnCount] = useState<string>('5');
  const [customTitle, setCustomTitle] = useState('');
  const [customHeaders, setCustomHeaders] = useState<string[]>([]);
  
  const studentsQuery = useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, "alunos"));
  }, [firestore]);

  const { data: allStudentsData, isLoading: isLoadingAllStudents } = useCollection(studentsQuery);
  
  const allStudents = useMemo(() => {
    return (allStudentsData || []).filter(s => !s.status || s.status === 'ATIVO');
  }, [allStudentsData]);

  const [headerColor, setHeaderColor] = useState('#e6e6e6');
  const [useAlternateRowColors, setUseAlternateRowColors] = useState(true);
  const [oneClassPerPage, setOneClassPerPage] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());

  const [filters, setFilters] = useState({
    ensino: '',
    serie: '',
    classe: '',
    turno: '',
  });

  const normalize = (val: any) => 
    String(val || '')
        .trim()
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    allStudents.forEach(s => {
      if (s.boletim) {
        Object.keys(s.boletim).forEach(year => years.add(year));
      }
    });
    return Array.from(years).sort((a,b) => parseInt(b) - parseInt(a));
  }, [allStudents]);

  useEffect(() => {
    const count = parseInt(customColumnCount, 10);
    if (isNaN(count)) return;
    setCustomHeaders(prev => {
        const newHeaders = new Array(count).fill('');
        for(let i=0; i < Math.min(prev.length, count); i++) {
            newHeaders[i] = prev[i];
        }
        return newHeaders;
    });
  }, [customColumnCount]);

  const uniqueOptions = useMemo(() => {
      const getUniqueValues = (key: string, data: any[]) =>
        [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

      const ensinos = getUniqueValues('ensino', allStudents);
      
      let filtered = allStudents;
      if (filters.ensino) filtered = filtered.filter(s => normalize(s.ensino) === normalize(filters.ensino));
      const series = getUniqueValues('serie', filtered);
      
      if (filters.serie) filtered = filtered.filter(s => normalize(s.serie) === normalize(filters.serie));
      const classes = getUniqueValues('classe', filtered);
      
      if (filters.classe) filtered = filtered.filter(s => normalize(s.classe) === normalize(filters.classe));
      const turnos = getUniqueValues('turno', filtered);

      return { ensinos, series, classes, turnos };
  }, [allStudents, filters]);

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

  const handleGenerateList = async () => {
    setIsGenerating(true);
    setStudents([]);
    
    await new Promise(resolve => setTimeout(resolve, 300));

    let studentsData = allStudents.filter(student => {
        if (filters.ensino && normalize(student.ensino) !== normalize(filters.ensino)) return false;
        if (filters.serie && normalize(student.serie) !== normalize(filters.serie)) return false;
        if (filters.classe && normalize(student.classe) !== normalize(filters.classe)) return false;
        if (filters.turno && normalize(student.turno) !== normalize(filters.turno)) return false;
        return true;
    });

    studentsData.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
    setStudents(studentsData);

    if(studentsData.length > 0) {
      setActiveAccordion(""); 
    } else {
      toast({
        variant: "destructive",
        title: "Nenhum Aluno Encontrado",
        description: "Não foram encontrados alunos com os filtros selecionados.",
      });
    }

    setIsGenerating(false);
  };
  
  const handleDownload = async () => {
    if (students.length === 0) return;
    setIsDownloading(true);

    try {
        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        
        const groupedStudents = students.reduce((acc, student) => {
            const key = `${normalize(student.ensino || 'S/E')}|${normalize(student.serie || 'S/S')}|${normalize(student.classe || 'S/C')}|${normalize(student.turno || 'S/T')}`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(student);
            return acc;
        }, {} as { [key: string]: any[] });

        let isFirstClass = true;

        for (const groupKey in groupedStudents) {
            const classStudents = groupedStudents[groupKey];
            if (classStudents.length === 0) continue;

            if (!isFirstClass) {
                doc.addPage();
            }
            isFirstClass = false;
            
            const tableData = classStudents.map((student, index) => [
                index + 1,
                student.nome,
                student.data_nascimento || '',
                ''
            ]);
            
            const studentSample = classStudents[0] || {};
            const titleParts = [
                studentSample.serie,
                studentSample.classe,
                studentSample.turno
            ].filter(Boolean).join(' ');

            const dynamicTitle = `Lista ${titleParts}${studentSample.ensino ? ` - ${studentSample.ensino}` : ''}`;
            const finalTitle = customTitle.trim() ? `${customTitle.trim()} - ${dynamicTitle}` : dynamicTitle;
            
            autoTable(doc, {
                head: [['Nº', 'Nome do Aluno', 'Data de Nasc.', 'Observações']],
                body: tableData,
                didDrawPage: (data) => {
                    // Header
                    doc.setFontSize(10);
                    doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    
                    doc.setFontSize(9);
                    doc.setFont('helvetica', 'normal');
                    doc.text(finalTitle, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });

                    // Footer Padronizado
                    drawOfficialFooter(doc);
                },
                styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.5 },
                headStyles: { fillColor: headerColor, textColor: [40, 40, 40], fontStyle: 'bold' },
                alternateRowStyles: { fillColor: useAlternateRowColors ? getLightAlternateColor(headerColor) : false },
                margin: { top: 20, right: 10, bottom: 20, left: 10 },
            });
        }

        const fileName = `Listas_Turmas_${filters.serie || 'Geral'}.pdf`.replace(/ /g, '_');
        doc.save(fileName);

    } catch (error) {
        console.error("Error generating PDF:", error);
        toast({ variant: "destructive", title: "Erro ao Gerar PDF" });
    } finally {
        setIsDownloading(false);
    }
  };

  const calculateAverage = (boletimAno: any): number => {
    if (!boletimAno || !boletimAno.notas || typeof boletimAno.notas !== 'object') return 0;
    const disciplineKeys = Object.keys(boletimAno.notas);
    const allSubjectAverages: number[] = [];
    disciplineKeys.forEach(key => {
        const disciplina = boletimAno.notas[key];
        if (disciplina?.mediaFinal !== null && disciplina?.mediaFinal !== undefined) {
            allSubjectAverages.push(disciplina.mediaFinal);
        }
    });
    return allSubjectAverages.length === 0 ? 0 : allSubjectAverages.reduce((s, g) => s + g, 0) / allSubjectAverages.length;
  };

  const handleDownloadWithAverages = async () => {
    if (students.length === 0) return;
    setIsDownloadingAverages(true);

    try {
        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        const groupedStudents = students.reduce((acc, student) => {
            const key = oneClassPerPage 
                ? `${normalize(student.ensino || 'S/E')}|${normalize(student.serie || 'S/S')}|${normalize(student.classe || 'S/C')}|${normalize(student.turno || 'S/T')}`
                : 'geral';
            if (!acc[key]) acc[key] = [];
            acc[key].push(student);
            return acc;
        }, {} as { [key: string]: any[] });

        let isFirstGroup = true;
        for (const groupKey in groupedStudents) {
            const groupList = groupedStudents[groupKey];
            if (groupList.length === 0) continue;
            if (!isFirstGroup) doc.addPage();
            isFirstGroup = false;

            const rankedList = groupList.map(s => ({
                ...s,
                average: calculateAverage(s.boletim?.[selectedYear])
            })).sort((a, b) => b.average - a.average);

            const tableData = rankedList.map((s, i) => [
                `${i + 1}º`,
                s.name,
                s.average > 0 ? s.average.toFixed(2).replace('.', ',') : '-'
            ]);

            const studentSample = groupList[0] || {};
            const classInfo = [studentSample.serie, studentSample.classe, studentSample.turno].filter(Boolean).join(' ');
            const title = groupKey === 'geral' 
                ? `Ranking Geral de Médias (${selectedYear})`
                : `Ranking de Médias (${selectedYear}) ${classInfo}${studentSample.ensino ? ` - ${studentSample.ensino}` : ''}`;

            autoTable(doc, {
                head: [['Pos.', 'Nome do Aluno', 'Média Final']],
                body: tableData,
                didDrawPage: () => {
                    doc.setFontSize(10);
                    doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    doc.setFontSize(9);
                    doc.setFont('helvetica', 'normal');
                    doc.text(title, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
                    
                    drawOfficialFooter(doc);
                },
                styles: { fontSize: 8, cellPadding: 1.5, halign: 'center' },
                headStyles: { fillColor: headerColor, textColor: [40, 40, 40], fontStyle: 'bold' },
                alternateRowStyles: { fillColor: useAlternateRowColors ? getLightAlternateColor(headerColor) : false },
                columnStyles: { 0: { cellWidth: 15 }, 1: { cellWidth: 'auto', halign: 'left' }, 2: { cellWidth: 25 } },
                margin: { top: 20, right: 10, bottom: 20, left: 10 },
            });
        }
        doc.save(`Ranking_Medias_${filters.serie || 'Geral'}.pdf`);
    } catch (error) {
        toast({ variant: "destructive", title: "Erro ao Gerar PDF" });
    } finally {
        setIsDownloadingAverages(false);
    }
  };

  const handleDownloadGrid = async () => {
    if (students.length === 0) return;
    setIsDownloadingGrid(true);
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    document.body.appendChild(container);
    try {
        const studentChunks = chunk(students, 4);
        const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
        for (let i = 0; i < studentChunks.length; i++) {
            const chunkData = studentChunks[i];
            const elementToRender = document.createElement('div');
            container.appendChild(elementToRender);
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(elementToRender));
            const studentsWithBoletim = chunkData.map(student => ({
                ...student,
                boletim: student.boletim?.[selectedYear]?.notas || {}
            }));
            await new Promise<void>(resolve => {
                reactRoot.render(<ReportCardGrid students={studentsWithBoletim} />);
                setTimeout(resolve, 800); // Maior tempo para garantir renderização de múltiplos cards
            });
            const canvas = await html2canvas(elementToRender, { scale: 2, useCORS: true });
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            if (i > 0) pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
            reactRoot.unmount();
            container.removeChild(elementToRender);
        }
        pdf.save(`Boletins_Grade_${filters.serie || 'Geral'}.pdf`);
    } catch (error) {
        toast({ variant: "destructive", title: "Erro ao Gerar PDF" });
    } finally {
        document.body.removeChild(container);
        setIsDownloadingGrid(false);
    }
  };

  const handleDownloadCustomColumns = async () => {
    if (students.length === 0) return;
    setIsDownloadingCustom(true);
    try {
        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        const numCols = parseInt(customColumnCount, 10);
        const head = [['Nº', 'Nome do Aluno', ...customHeaders]];
        const groupedStudents = students.reduce((acc, student) => {
            const key = `${normalize(student.ensino || 'S/E')}|${normalize(student.serie || 'S/S')}|${normalize(student.classe || 'S/C')}|${normalize(student.turno || 'S/T')}`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(student);
            return acc;
        }, {} as { [key: string]: any[] });
        let isFirstClass = true;
        for (const groupKey in groupedStudents) {
            const classStudents = groupedStudents[groupKey];
            if (classStudents.length === 0) continue;
            if (!isFirstClass) doc.addPage();
            isFirstClass = false;
            const body = classStudents.map((s, i) => [i + 1, s.nome, ...Array(numCols).fill('')]);
            const sSample = classStudents[0] || {};
            
            const classInfo = [sSample.serie, sSample.classe, sSample.turno].filter(Boolean).join(' ');
            const dynamicTitle = `Lista de Frequência ${classInfo}${sSample.ensino ? ` - ${sSample.ensino}` : ''}`;
            const title = customTitle.trim() || dynamicTitle;

            autoTable(doc, {
                head: head,
                body: body,
                theme: 'grid',
                didDrawPage: () => {
                    doc.setFontSize(10);
                    doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    doc.setFontSize(9);
                    doc.text(title, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
                    
                    drawOfficialFooter(doc);
                },
                styles: { fontSize: numCols > 12 ? 6 : 8, cellPadding: 1 },
                headStyles: { fillColor: headerColor, textColor: [40, 40, 40], fontStyle: 'bold', halign: 'center' },
                alternateRowStyles: { fillColor: useAlternateRowColors ? getLightAlternateColor(headerColor) : false },
                columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: numCols > 15 ? 40 : 'auto' } },
                margin: { top: 20, right: 10, bottom: 20, left: 10 },
            });
        }
        doc.save(`Lista_Personalizada_${filters.serie || 'Geral'}.pdf`);
    } catch (e) {
      toast({ variant: 'destructive', title: "Erro ao gerar PDF" });
    } finally {
      setIsDownloadingCustom(false);
    }
  };

  const handleDownloadSubjectGrid = async () => {
    if (students.length === 0) return;
    setIsDownloadingSubjects(true);
    try {
        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        const subjects = ['ART', 'CIE', 'ED.F', 'HIS', 'GEO', 'ING', 'MAT', 'PORT', 'REL'];
        const head = [['Nº', 'Nome do Aluno', ...subjects]];
        const groupedStudents = students.reduce((acc, student) => {
            const key = `${normalize(student.ensino || 'S/E')}|${normalize(student.serie || 'S/S')}|${normalize(student.classe || 'S/C')}|${normalize(student.turno || 'S/T')}`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(student);
            return acc;
        }, {} as { [key: string]: any[] });
        let isFirstClass = true;
        for (const groupKey in groupedStudents) {
            const classStudents = groupedStudents[groupKey];
            if (classStudents.length === 0) continue;
            if (!isFirstClass) doc.addPage();
            isFirstClass = false;
            const body = classStudents.map((s, i) => [i + 1, s.nome, ...Array(subjects.length).fill('')]);
            const sSample = classStudents[0] || {};
            
            const classInfo = [sSample.serie, sSample.classe, sSample.turno].filter(Boolean).join(' ');
            const title = `Grelha de Avaliação ${classInfo}${sSample.ensino ? ` - ${sSample.ensino}` : ''}`;

            autoTable(doc, {
                head: head,
                body: body,
                theme: 'grid',
                didDrawPage: () => {
                    doc.setFontSize(10);
                    doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    doc.setFontSize(9);
                    doc.text(title, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
                    
                    drawOfficialFooter(doc);
                },
                styles: { fontSize: 8, cellPadding: 1 },
                headStyles: { fillColor: headerColor, textColor: [40, 40, 40], fontStyle: 'bold', halign: 'center' },
                alternateRowStyles: { fillColor: useAlternateRowColors ? getLightAlternateColor(headerColor) : false },
                columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 'auto' } },
                margin: { top: 20, right: 10, bottom: 20, left: 10 },
            });
        }
        doc.save(`Grelha_Disciplinas_${filters.serie || 'Geral'}.pdf`);
    } catch (e) {
        toast({ variant: 'destructive', title: "Erro ao gerar PDF" });
    } finally {
      setIsDownloadingSubjects(false);
    }
  };

  const clearFiltersAndResults = () => {
    setFilters({ ensino: '', serie: '', classe: '', turno: '' });
    setStudents([]);
    setActiveAccordion("item-1"); 
  };

  return (
    <Card className="w-full border-primary/10 shadow-sm">
        <CardHeader className="bg-muted/10 border-b">
            <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-2 rounded-lg">
                    <ClipboardList className="h-5 w-5 text-primary" />
                </div>
                <div>
                    <CardTitle className="text-lg">Gerador de Listas e Mapas</CardTitle>
                    <CardDescription>
                        Filtre os alunos para gerar documentos de chamada, rankings ou boletins em massa.
                    </CardDescription>
                </div>
            </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
            <Accordion type="single" collapsible value={activeAccordion} onValueChange={setActiveAccordion} className="w-full">
                <AccordionItem value="item-1" className="border-none">
                    <AccordionTrigger className="hover:no-underline p-4 bg-muted/20 rounded-lg border font-bold uppercase text-[10px] tracking-widest text-primary">
                        <div className="flex items-center gap-2">
                            <Filter className="h-4 w-4" />
                            <span>1. Filtros de Seleção de Turma</span>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="pt-6">
                        <div className="flex flex-wrap items-center gap-3 bg-muted/20 p-3 rounded-xl border">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                                <Layers className="h-4 w-4 text-primary" />
                                <Select value={filters.ensino} onValueChange={(value) => handleFilterChange('ensino', value)} disabled={isLoadingAllStudents}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Ensino" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todos</SelectItem>
                                        {uniqueOptions.ensinos.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                                <BookOpen className="h-4 w-4 text-primary" />
                                <Select value={filters.serie} onValueChange={(value) => handleFilterChange('serie', value)} disabled={isLoadingAllStudents || !filters.ensino}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todas</SelectItem>
                                        {uniqueOptions.series.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                                <Users className="h-4 w-4 text-primary" />
                                <Select value={filters.classe} onValueChange={(value) => handleFilterChange('classe', value)} disabled={isLoadingAllStudents || !filters.serie}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todas</SelectItem>
                                        {uniqueOptions.classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                                <Clock className="h-4 w-4 text-primary" />
                                <Select value={filters.turno} onValueChange={(value) => handleFilterChange('turno', value)} disabled={isLoadingAllStudents || !filters.classe}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todos</SelectItem>
                                        {uniqueOptions.turnos.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            
                            <div className="ml-auto flex items-center gap-2">
                                <Button onClick={handleGenerateList} disabled={isGenerating || isLoadingAllStudents} className="h-9 px-6 font-bold uppercase text-[10px] shadow-lg shadow-primary/10">
                                    {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <LayoutGrid className="h-3.5 w-3.5 mr-2" />}
                                    Carregar
                                </Button>
                                {(filters.ensino || filters.serie || filters.turno || filters.classe) && (
                                    <Button variant="ghost" size="icon" onClick={clearFiltersAndResults} className="h-9 w-9 text-destructive">
                                        <X className="h-4 w-4" />
                                    </Button>
                                )}
                            </div>
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
            
            <div className="mt-4 border rounded-lg min-h-[300px] flex flex-col bg-muted/5">
                {isGenerating ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4">
                       <Loader2 className="h-10 w-10 animate-spin text-primary" />
                       <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">A sincronizar dados da turma...</p>
                    </div>
                ) : students.length > 0 ? (
                     <div className='flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300'>
                        <div className="p-6 bg-primary/5 border-b flex flex-col sm:flex-row justify-between items-center gap-4">
                            <div>
                                <h3 className="font-black text-sm uppercase tracking-tight">Resultado da Filtragem</h3>
                                <p className="text-xs text-muted-foreground">{students.length} alunos prontos para exportação</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Label htmlFor="custom-title" className="hidden lg:block text-[10px] font-bold uppercase">Título:</Label>
                                <Input 
                                    id="custom-title" 
                                    placeholder="Ex: Frequência de Prova..."
                                    value={customTitle}
                                    onChange={(e) => setCustomTitle(e.target.value)}
                                    className="h-9 w-64 bg-background"
                                />
                            </div>
                        </div>

                        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
                             <div className="lg:col-span-1 space-y-4">
                                <Card className="border-primary/5 shadow-none bg-background">
                                    <CardHeader className="p-4 border-b">
                                        <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                                            <Palette className="h-3.5 w-3.5" /> Estilo & Configurações
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-4 space-y-4">
                                        <div className="flex items-center justify-between gap-4">
                                            <Label htmlFor="header-color" className="text-[10px] font-bold uppercase">Cor Destaque</Label>
                                            <div className="flex items-center gap-2">
                                                <Input id="header-color" type="color" value={headerColor} onChange={(e) => setHeaderColor(e.target.value)} className="w-10 h-8 p-1 cursor-pointer border-none" />
                                                <span className="text-[10px] font-mono">{headerColor}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="alternate-rows" className="text-[10px] font-bold uppercase">Linhas Zebradas</Label>
                                            <Switch id="alternate-rows" checked={useAlternateRowColors} onCheckedChange={setUseAlternateRowColors} />
                                        </div>
                                         <div className="flex items-center justify-between">
                                            <Label htmlFor="one-class-per-page" className="text-[10px] font-bold uppercase">1 Turma p/ Página</Label>
                                            <Switch id="one-class-per-page" checked={oneClassPerPage} onCheckedChange={setOneClassPerPage} />
                                        </div>
                                    </CardContent>
                                </Card>

                                <Accordion type="single" collapsible className="w-full">
                                    <AccordionItem value="custom-list" className="border-none">
                                        <AccordionTrigger className="p-4 bg-background rounded-lg border hover:no-underline font-black text-[10px] uppercase tracking-widest">
                                            <div className="flex items-center gap-2">
                                                <Columns className="h-4 w-4" />
                                                <span>Colunas Personalizadas</span>
                                            </div>
                                        </AccordionTrigger>
                                        <AccordionContent className="pt-4 space-y-4 px-1">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold uppercase">Qtd. de Colunas Vazias</Label>
                                                <Select value={customColumnCount} onValueChange={setCustomColumnCount}>
                                                    <SelectTrigger className="h-9 bg-background"><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        {Array.from({ length: 15 }, (_, i) => i + 1).map(num => (
                                                            <SelectItem key={num} value={String(num)}>{num} Col.</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                             <div className="space-y-2">
                                                <Label className="text-[10px] font-bold uppercase">Cabeçalhos (Títulos)</Label>
                                                 <div className="grid grid-cols-1 gap-2 max-h-40 overflow-y-auto pr-1">
                                                    {customHeaders.map((header, index) => (
                                                        <Input 
                                                            key={index} 
                                                            placeholder={`Coluna ${index + 1}`}
                                                            value={header}
                                                            onChange={(e) => {
                                                                const newHeaders = [...customHeaders];
                                                                newHeaders[index] = e.target.value.toUpperCase();
                                                                setCustomHeaders(newHeaders);
                                                            }}
                                                            className="h-8 text-[10px] uppercase font-bold"
                                                        />
                                                    ))}
                                                </div>
                                             </div>
                                            <Button onClick={handleDownloadCustomColumns} disabled={isDownloadingCustom} className="w-full h-9 text-[10px] font-bold uppercase" variant="secondary">
                                                {isDownloadingCustom ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Download className="mr-2 h-3 w-3" />}
                                                Gerar PDF Personalizado
                                            </Button>
                                        </AccordionContent>
                                    </AccordionItem>
                                </Accordion>
                             </div>

                             <div className="lg:col-span-2 space-y-4">
                                <div className="border rounded-xl bg-background overflow-hidden">
                                    <Table>
                                        <TableHeader className="bg-muted/50">
                                            <TableRow>
                                                <TableHead className="w-12 text-center font-bold uppercase text-[9px]">Nº</TableHead>
                                                <TableHead className="font-bold uppercase text-[9px]">Nome do Aluno</TableHead>
                                                <TableHead className="font-bold uppercase text-[9px]">Série / Turma</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {students.slice(0, 30).map((student, index) => (
                                            <TableRow key={student.id} className="h-9">
                                                <TableCell className="text-center font-mono text-[10px] text-muted-foreground">{index + 1}</TableCell>
                                                <TableCell className="font-bold text-xs uppercase">{student.nome}</TableCell>
                                                <TableCell className="text-[10px] text-muted-foreground uppercase">{student.serie} {student.classe}</TableCell>
                                            </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                    {students.length > 30 && (
                                        <div className="p-3 bg-muted/20 text-center text-[10px] font-bold uppercase text-muted-foreground italic border-t">
                                            + {students.length - 30} alunos ocultos na pré-visualização (todos serão incluídos no PDF)
                                        </div>
                                    )}
                                </div>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <Card className="border-primary/10 shadow-lg">
                                        <CardHeader className="p-4 border-b bg-primary/5">
                                            <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                                                <Download className="h-3.5 w-3.5" /> Downloads Principais
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-4 space-y-2">
                                            <Button onClick={handleDownload} disabled={isDownloading} variant="default" className="w-full h-10 font-bold uppercase text-[10px] justify-start shadow-md shadow-primary/10">
                                                {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin mr-2" /> : <ClipboardList className="mr-2 h-4 w-4" />}
                                                Lista de Chamada Simples
                                            </Button>
                                            <Button onClick={handleDownloadSubjectGrid} disabled={isDownloadingSubjects} className="w-full h-10 font-bold uppercase text-[10px] justify-start" variant="outline">
                                                {isDownloadingSubjects ? <Loader2 className="mr-2 h-4 w-4 animate-spin mr-2" /> : <Grid3x3 className="mr-2 h-4 w-4" />}
                                                Grelha de Avaliação (Disciplinas)
                                            </Button>
                                        </CardContent>
                                    </Card>

                                    <Card className="border-primary/10 shadow-lg">
                                        <CardHeader className="p-4 border-b bg-orange-500/5">
                                            <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2 text-orange-600">
                                                <Award className="h-3.5 w-3.5" /> Desempenho e Notas
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-4 space-y-2">
                                            <div className="flex gap-2 mb-2">
                                              <Select value={selectedYear} onValueChange={setSelectedYear} disabled={isLoadingAllStudents || availableYears.length === 0}>
                                                  <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Ano" /></SelectTrigger>
                                                  <SelectContent>{availableYears.map(y => <SelectItem key={y} value={y}>Ciclo {y}</SelectItem>)}</SelectContent>
                                              </Select>
                                              <Button onClick={handleDownloadWithAverages} disabled={isDownloadingAverages || !selectedYear} variant="secondary" className="flex-1 h-10 font-bold uppercase text-[10px]">
                                                  {isDownloadingAverages ? <Loader2 className="mr-2 h-4 w-4 animate-spin mr-2" /> : <TrendingUp className="mr-2 h-4 w-4" />}
                                                  Lista c/ Médias
                                              </Button>
                                            </div>
                                            <Button onClick={handleDownloadGrid} disabled={isDownloadingGrid} variant="outline" className="w-full h-10 font-bold uppercase text-[10px] justify-start text-orange-600 border-orange-200 hover:bg-orange-50">
                                                {isDownloadingGrid ? <Loader2 className="mr-2 h-4 w-4 animate-spin mr-2" /> : <BookCheck className="mr-2 h-4 w-4" />}
                                                Boletins em Grade (Coletivo)
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </div>
                             </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-12 space-y-4">
                        <LayoutGrid className="h-16 w-16 text-primary/10" />
                        <h3 className="text-lg font-bold uppercase tracking-widest text-muted-foreground">Pronto para Gerar</h3>
                        <p className="text-sm text-muted-foreground/60 max-w-sm">Selecione uma turma nos filtros acima e clique em "Carregar Lista" para começar a personalizar os seus documentos.</p>
                    </div>
                )}
            </div>
        </CardContent>
    </Card>
  );
}
