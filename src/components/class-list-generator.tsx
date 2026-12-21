"use client";

import { useState, useMemo, useEffect } from 'react';
import { ClipboardList, X, Loader2, Download, Filter, BookCheck, Grid3x3, Palette, TrendingUp, Award, LayoutGrid, Layers, BookOpen, Clock, Users, Columns } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useToast } from '@/hooks/use-toast';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import ReportCardGrid from './report-card-grid';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import { Label } from './ui/label';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { normalizeAcademicString } from '@/lib/academic-utils';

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

const drawOfficialFooter = (doc: any) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 10;
    const footerY = pageHeight - 15;

    doc.setFillColor(0, 133, 127);
    doc.rect(margin, footerY, (pageWidth - 2 * margin) * 0.8, 1.5, 'F');
    doc.setFillColor(243, 138, 0);
    doc.rect(margin + (pageWidth - 2 * margin) * 0.8, footerY, (pageWidth - 2 * margin) * 0.2, 1.5, 'F');
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('EDUCAÇÃO', margin, footerY + 5);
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
            newFilters.serie = ''; newFilters.classe = ''; newFilters.turno = '';
        } else if (name === 'serie') {
            newFilters.classe = ''; newFilters.turno = '';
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
    if(studentsData.length > 0) setActiveAccordion(""); 
    else toast({ variant: "destructive", title: "Nenhum Aluno Encontrado" });
    setIsGenerating(false);
  };
  
  const handleDownload = async () => {
    if (students.length === 0) return;
    setIsDownloading(true);
    try {
        const { default: jsPDF } = await import('jspdf');
        const { default: autoTable } = await import('jspdf-autotable');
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
            if (!isFirstClass) doc.addPage();
            isFirstClass = false;
            const tableData = classStudents.map((student, index) => [index + 1, student.nome, student.data_nascimento || '', '']);
            const studentSample = classStudents[0] || {};
            const dynamicTitle = `Lista ${studentSample.serie} ${studentSample.classe} ${studentSample.turno}${studentSample.ensino ? ` - ${studentSample.ensino}` : ''}`;
            const finalTitle = customTitle.trim() ? `${customTitle.trim()} - ${dynamicTitle}` : dynamicTitle;
            autoTable(doc, {
                head: [['Nº', 'Nome do Aluno', 'Data de Nasc.', 'Observações']],
                body: tableData,
                didDrawPage: () => {
                    doc.setFontSize(10); doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
                    doc.text(finalTitle, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
                    drawOfficialFooter(doc);
                },
                styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.5 },
                headStyles: { fillColor: headerColor, textColor: [40, 40, 40], fontStyle: 'bold' },
                alternateRowStyles: { fillColor: useAlternateRowColors ? getLightAlternateColor(headerColor) : false },
                margin: { top: 20, right: 10, bottom: 20, left: 10 },
            });
        }
        doc.save(`Listas_Turmas_${filters.serie || 'Geral'}.pdf`);
    } catch (error) {
        toast({ variant: "destructive", title: "Erro ao Gerar PDF" });
    } finally {
        setIsDownloading(false);
    }
  };

  const calculateAverage = (boletimAno: any): number => {
    if (!boletimAno || !boletimAno.notas) return 0;
    const allSubjectAverages: number[] = [];
    Object.values(boletimAno.notas).forEach((disciplina: any) => {
        if (disciplina?.mediaFinal !== null && disciplina?.mediaFinal !== undefined) allSubjectAverages.push(disciplina.mediaFinal);
    });
    return allSubjectAverages.length === 0 ? 0 : allSubjectAverages.reduce((s, g) => s + g, 0) / allSubjectAverages.length;
  };

  const handleDownloadWithAverages = async () => {
    if (students.length === 0) return;
    setIsDownloadingAverages(true);
    try {
        const { default: jsPDF } = await import('jspdf');
        const { default: autoTable } = await import('jspdf-autotable');
        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        const groupedStudents = students.reduce((acc, student) => {
            const key = oneClassPerPage ? `${normalize(student.ensino)}|${normalize(student.serie)}|${normalize(student.classe)}|${normalize(student.turno)}` : 'geral';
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
            const rankedList = groupList.map(s => ({ ...s, average: calculateAverage(s.boletim?.[selectedYear]) })).sort((a, b) => b.average - a.average);
            const tableData = rankedList.map((s, i) => [`${i + 1}º`, s.name, s.average > 0 ? s.average.toFixed(2).replace('.', ',') : '-']);
            const studentSample = groupList[0] || {};
            const title = groupKey === 'geral' ? `Ranking Geral de Médias (${selectedYear})` : `Ranking de Médias (${selectedYear}) ${studentSample.serie} ${studentSample.classe} - ${studentSample.turno}`;
            autoTable(doc, {
                head: [['Pos.', 'Nome do Aluno', 'Média Final']],
                body: tableData,
                didDrawPage: () => {
                    doc.setFontSize(10); doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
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
    container.style.position = 'absolute'; container.style.left = '-9999px'; container.style.top = '0';
    document.body.appendChild(container);
    try {
        const { default: jsPDF } = await import('jspdf');
        const { default: html2canvas } = await import('html2canvas');
        const studentChunks = chunk(students, 4);
        const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
        for (let i = 0; i < studentChunks.length; i++) {
            const chunkData = studentChunks[i];
            const elementToRender = document.createElement('div');
            container.appendChild(elementToRender);
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(elementToRender));
            const studentsWithBoletim = chunkData.map(student => ({ ...student, boletim: student.boletim?.[selectedYear]?.notas || {} }));
            await new Promise<void>(resolve => { reactRoot.render(<ReportCardGrid students={studentsWithBoletim} />); setTimeout(resolve, 800); });
            const canvas = await html2canvas(elementToRender, { scale: 2, useCORS: true });
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            if (i > 0) pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
            reactRoot.unmount(); container.removeChild(elementToRender);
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
        const { default: jsPDF } = await import('jspdf');
        const { default: autoTable } = await import('jspdf-autotable');
        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        const numCols = parseInt(customColumnCount, 10);
        const head = [['Nº', 'Nome do Aluno', ...customHeaders]];
        const groupedStudents = students.reduce((acc, student) => {
            const key = `${normalize(student.ensino)}|${normalize(student.serie)}|${normalize(student.classe)}|${normalize(student.turno)}`;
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
            const title = customTitle.trim() || `Lista de Frequência ${sSample.serie} ${sSample.classe} - ${sSample.turno}`;
            autoTable(doc, {
                head: head, body: body, theme: 'grid',
                didDrawPage: () => {
                    doc.setFontSize(10); doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    doc.setFontSize(9); doc.text(title, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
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
        const { default: jsPDF } = await import('jspdf');
        const { default: autoTable } = await import('jspdf-autotable');
        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        const subjects = ['ART', 'CIE', 'ED.F', 'HIS', 'GEO', 'ING', 'MAT', 'PORT', 'REL'];
        const head = [['Nº', 'Nome do Aluno', ...subjects]];
        const groupedStudents = students.reduce((acc, student) => {
            const key = `${normalize(student.ensino)}|${normalize(student.serie)}|${normalize(student.classe)}|${normalize(student.turno)}`;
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
            const title = `Grelha de Avaliação ${sSample.serie} ${sSample.classe} - ${sSample.turno}`;
            autoTable(doc, {
                head: head, body: body, theme: 'grid',
                didDrawPage: () => {
                    doc.setFontSize(10); doc.setFont('helvetica', 'bold');
                    doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 10, { align: 'center' });
                    doc.setFontSize(9); doc.text(title, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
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

  return (
    <Card className="w-full border-primary/10 shadow-sm">
        <CardHeader className="bg-muted/10 border-b">
            <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-2 rounded-lg">
                    <ClipboardList className="h-5 w-5 text-primary" />
                </div>
                <div>
                    <CardTitle className="text-lg">Gerador de Listas e Mapas</CardTitle>
                    <CardDescription>Filtre os alunos para gerar documentos em massa.</CardDescription>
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
                                <Select value={filters.ensino} onValueChange={(v) => handleFilterChange('ensino', v)}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Ensino" /></SelectTrigger>
                                    <SelectContent><SelectItem value="all">Todos</SelectItem>{uniqueOptions.ensinos.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                                <BookOpen className="h-4 w-4 text-primary" />
                                <Select value={filters.serie} onValueChange={(v) => handleFilterChange('serie', v)} disabled={!filters.ensino}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                                    <SelectContent><SelectItem value="all">Todas</SelectItem>{uniqueOptions.series.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                                <Users className="h-4 w-4 text-primary" />
                                <Select value={filters.classe} onValueChange={(v) => handleFilterChange('classe', v)} disabled={!filters.serie}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                                    <SelectContent><SelectItem value="all">Todas</SelectItem>{uniqueOptions.classes.map(c => <SelectItem key={c} value={c}>TURMA {c}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                                <Clock className="h-4 w-4 text-primary" />
                                <Select value={filters.turno} onValueChange={(v) => handleFilterChange('turno', v)} disabled={!filters.classe}>
                                    <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                                    <SelectContent><SelectItem value="all">Todos</SelectItem>{uniqueOptions.turnos.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="ml-auto flex items-center gap-2">
                                <Button onClick={handleGenerateList} disabled={isGenerating || isLoadingAllStudents} className="h-9 px-6 font-bold uppercase text-[10px] shadow-lg">
                                    {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <LayoutGrid className="h-3.5 w-3.5 mr-2" />} Carregar
                                </Button>
                                {(filters.ensino || filters.serie) && <Button variant="ghost" size="icon" onClick={() => { setFilters({ ensino: '', serie: '', classe: '', turno: '' }); setStudents([]); }} className="h-9 w-9 text-destructive"><X className="h-4 w-4" /></Button>}
                            </div>
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
            
            <div className="mt-4 border rounded-lg min-h-[300px] flex flex-col bg-muted/5">
                {isGenerating ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4">
                       <Loader2 className="h-10 w-10 animate-spin text-primary" />
                       <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Sincronizando dados...</p>
                    </div>
                ) : students.length > 0 ? (
                     <div className='flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300'>
                        <div className="p-6 bg-primary/5 border-b flex flex-col sm:flex-row justify-between items-center gap-4">
                            <div>
                                <h3 className="font-black text-sm uppercase tracking-tight">Resultado da Filtragem</h3>
                                <p className="text-xs text-muted-foreground">{students.length} alunos prontos</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Label htmlFor="custom-title" className="hidden lg:block text-[10px] font-bold uppercase">Título:</Label>
                                <Input id="custom-title" placeholder="Título do documento..." value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} className="h-9 w-64 bg-background" />
                            </div>
                        </div>
                        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
                             <div className="lg:col-span-1 space-y-4">
                                <Card className="border-primary/5 shadow-none bg-background">
                                    <CardHeader className="p-4 border-b">
                                        <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2"><Palette className="h-3.5 w-3.5" /> Estilo</CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-4 space-y-4">
                                        <div className="flex items-center justify-between"><Label className="text-[10px] font-bold uppercase">Cor Destaque</Label><Input type="color" value={headerColor} onChange={(e) => setHeaderColor(e.target.value)} className="w-10 h-8 p-1 cursor-pointer border-none" /></div>
                                        <div className="flex items-center justify-between"><Label className="text-[10px] font-bold uppercase">Zebrado</Label><Switch checked={useAlternateRowColors} onCheckedChange={setUseAlternateRowColors} /></div>
                                    </CardContent>
                                </Card>
                                <Accordion type="single" collapsible className="w-full">
                                    <AccordionItem value="custom-list" className="border-none">
                                        <AccordionTrigger className="p-4 bg-background rounded-lg border hover:no-underline font-black text-[10px] uppercase tracking-widest">
                                            <div className="flex items-center gap-2"><Columns className="h-4 w-4" /><span>Colunas Personalizadas</span></div>
                                        </AccordionTrigger>
                                        <AccordionContent className="pt-4 space-y-4 px-1">
                                            <Select value={customColumnCount} onValueChange={setCustomColumnCount}>
                                                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                                                <SelectContent>{Array.from({ length: 15 }, (_, i) => i + 1).map(num => <SelectItem key={num} value={String(num)}>{num} Colunas</SelectItem>)}</SelectContent>
                                            </Select>
                                            <Button onClick={handleDownloadCustomColumns} disabled={isDownloadingCustom} className="w-full h-9 text-[10px] font-bold uppercase" variant="secondary">
                                                {isDownloadingCustom ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Download className="mr-2 h-3 w-3" />} Gerar Personalizado
                                            </Button>
                                        </AccordionContent>
                                    </AccordionItem>
                                </Accordion>
                             </div>
                             <div className="lg:col-span-2 space-y-4">
                                <div className="border rounded-xl bg-background overflow-hidden max-h-64"><Table><TableHeader className="bg-muted/50"><TableRow><TableHead className="w-12 text-center text-[9px]">Nº</TableHead><TableHead className="text-[9px]">Nome</TableHead><TableHead className="text-[9px]">Série</TableHead></TableRow></TableHeader><TableBody>{students.slice(0, 30).map((s, i) => <TableRow key={s.id} className="h-8"><TableCell className="text-center text-[10px]">{i + 1}</TableCell><TableCell className="font-bold text-xs uppercase">{s.nome}</TableCell><TableCell className="text-[10px] uppercase">{s.serie} {s.classe}</TableCell></TableRow>)}</TableBody></Table></div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <Card className="border-primary/10 shadow-lg"><CardHeader className="p-4 border-b bg-primary/5"><CardTitle className="text-xs font-black uppercase flex items-center gap-2"><Download className="h-3.5 w-3.5" /> Downloads</CardTitle></CardHeader><CardContent className="p-4 space-y-2"><Button onClick={handleDownload} disabled={isDownloading} variant="default" className="w-full h-10 font-bold uppercase text-[10px] justify-start shadow-md">{isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardList className="mr-2 h-4 w-4" />} Lista Simples</Button><Button onClick={handleDownloadSubjectGrid} disabled={isDownloadingSubjects} className="w-full h-10 font-bold uppercase text-[10px] justify-start" variant="outline">{isDownloadingSubjects ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Grid3x3 className="mr-2 h-4 w-4" />} Grelha Disciplinas</Button></CardContent></Card>
                                    <Card className="border-primary/10 shadow-lg"><CardHeader className="p-4 border-b bg-orange-500/5"><CardTitle className="text-xs font-black uppercase flex items-center gap-2 text-orange-600"><Award className="h-3.5 w-3.5" /> Académico</CardTitle></CardHeader><CardContent className="p-4 space-y-2"><div className="flex gap-2"><Select value={selectedYear} onValueChange={setSelectedYear}><SelectTrigger className="h-10"><SelectValue /></SelectTrigger><SelectContent>{availableYears.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select><Button onClick={handleDownloadWithAverages} disabled={isDownloadingAverages} variant="secondary" className="flex-1 h-10 font-bold uppercase text-[10px]">{isDownloadingAverages ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <TrendingUp className="mr-2 h-4 w-4" />} Médias</Button></div><Button onClick={handleDownloadGrid} disabled={isDownloadingGrid} variant="outline" className="w-full h-10 font-bold uppercase text-[10px] justify-start text-orange-600 border-orange-200">{isDownloadingGrid ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BookCheck className="mr-2 h-4 w-4" />} Boletins Coletivos</Button></CardContent></Card>
                                </div>
                             </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-12 space-y-4"><LayoutGrid className="h-16 w-16 text-primary/10" /><h3 className="text-lg font-bold uppercase tracking-widest text-muted-foreground">Pronto para Gerar</h3><p className="text-sm text-muted-foreground/60 max-w-sm">Selecione uma turma para começar a exportar documentos.</p></div>
                )}
            </div>
        </CardContent>
    </Card>
  );
}
