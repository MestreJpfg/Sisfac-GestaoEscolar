'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, getDocs } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Award, Download, Trophy, Medal, Search, Filter, TrendingUp, FileStack, Printer, CheckCircle2, Star, Files, BookOpen, Users, Clock, Layers, X } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import { calculateAnnualAverage } from '@/lib/academic-utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Badge } from './ui/badge';
import MeritCertificate from './merit-certificate';

interface RankedStudent {
  id: string;
  name: string;
  turma: string;
  average: number;
  serie: string;
  classe: string;
  turno: string;
}

/**
 * Desenha o rodapé oficial padrão em uma página do jsPDF.
 */
const drawOfficialFooter = (doc: jsPDF) => {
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
};

const PodiumCard = ({ student, rank, onPrint }: { student: RankedStudent, rank: number, onPrint?: (s: RankedStudent) => void }) => {
    const config = {
        1: { color: 'text-yellow-500', bg: 'bg-yellow-500/5', border: 'border-yellow-500/20', label: '1º Lugar', icon: Trophy },
        2: { color: 'text-gray-400', bg: 'bg-gray-400/5', border: 'border-gray-400/20', label: '2º Lugar', icon: Medal },
        3: { color: 'text-orange-600', bg: 'bg-orange-600/5', border: 'border-orange-600/20', label: '3º Lugar', icon: Medal },
    }[rank as 1|2|3];

    if (!config) return null;
    const Icon = config.icon;

    return (
        <Card className={cn("relative overflow-hidden border-2 transition-all hover:shadow-lg", config.border, config.bg)}>
            <div className="p-4 flex flex-col items-center text-center space-y-2">
                <div className={cn("p-3 rounded-full bg-background shadow-sm border", config.border)}>
                    <Icon className={cn("h-8 w-8", config.color)} />
                </div>
                <div className="space-y-1">
                    <p className={cn("text-[10px] font-black uppercase tracking-widest", config.color)}>{config.label}</p>
                    <h3 className="font-bold text-sm uppercase leading-tight line-clamp-1">{student.name}</h3>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">{student.turma}</p>
                </div>
                <div className="pt-2 flex flex-col items-center gap-2">
                    <Badge variant="outline" className={cn("text-lg font-black border-none px-0", config.color)}>
                        {student.average.toFixed(2).replace('.', ',')}
                    </Badge>
                    <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-6 text-[8px] font-black uppercase tracking-tighter text-muted-foreground hover:text-primary"
                        onClick={() => onPrint?.(student)}
                    >
                        <Printer className="h-3 w-3 mr-1" /> Certificado
                    </Button>
                </div>
            </div>
        </Card>
    );
};

const RankingTable = ({ title, students, isLoading, onExport, onPrintCert }: { title: string, students: RankedStudent[], isLoading: boolean, onExport: () => void, onPrintCert: (s: RankedStudent) => void }) => {
    const top3 = students.slice(0, 3);

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {students.length > 0 && !isLoading && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {top3[0] && <div className="sm:order-2"><PodiumCard student={top3[0]} rank={1} onPrint={onPrintCert} /></div>}
                    {top3[1] && <div className="sm:order-1"><PodiumCard student={top3[1]} rank={2} onPrint={onPrintCert} /></div>}
                    {top3[2] && <div className="sm:order-3"><PodiumCard student={top3[2]} rank={3} onPrint={onPrintCert} /></div>}
                </div>
            )}

            <Card className="border-primary/10 shadow-sm overflow-hidden">
                <CardHeader className="bg-muted/30 border-b flex flex-col sm:flex-row items-center justify-between space-y-4 sm:space-y-0">
                    <div className="space-y-1">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <TrendingUp className="h-5 w-5 text-primary" />
                            {title}
                        </CardTitle>
                        <CardDescription className="text-xs uppercase font-bold tracking-tight">
                            Ordenado por Rendimento Global
                        </CardDescription>
                    </div>
                    {!isLoading && students.length > 0 && (
                        <Button variant="outline" size="sm" onClick={onExport} className="h-9 px-4 font-bold uppercase text-[10px] tracking-widest shadow-sm">
                            <Download className="mr-2 h-4 w-4" />
                            Gerar Relatório PDF
                        </Button>
                    )}
                </CardHeader>
                <CardContent className="p-0">
                    {isLoading ? (
                        <div className="flex flex-col justify-center items-center h-64 space-y-4">
                            <Loader2 className="w-10 h-10 animate-spin text-primary opacity-20" />
                            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Processando médias...</p>
                        </div>
                    ) : students.length > 0 ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-muted/50">
                                    <TableRow>
                                        <TableHead className="w-20 text-center font-black uppercase text-[10px]">Posição</TableHead>
                                        <TableHead className="font-black uppercase text-[10px]">Aluno / Unidade</TableHead>
                                        <TableHead className="hidden sm:table-cell font-black uppercase text-[10px]">Turma / Turno</TableHead>
                                        <TableHead className="text-right pr-6 font-black uppercase text-[10px]">Média Geral</TableHead>
                                        <TableHead className="w-10"></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {students.map((student, index) => {
                                        const rank = index + 1;
                                        const isTop3 = rank <= 3;
                                        
                                        return (
                                            <TableRow key={student.id} className={cn("group transition-colors", isTop3 && "bg-primary/5")}>
                                                <TableCell className="text-center py-4">
                                                   <div className="flex items-center justify-center">
                                                      <span className={cn(
                                                          "h-8 w-8 rounded-full flex items-center justify-center text-xs font-black border-2",
                                                          rank === 1 ? "bg-yellow-500 border-yellow-600 text-white shadow-md shadow-yellow-500/20" :
                                                          rank === 2 ? "bg-gray-300 border-gray-400 text-gray-700" :
                                                          rank === 3 ? "bg-orange-400 border-orange-500 text-white" :
                                                          "bg-muted border-border text-muted-foreground"
                                                      )}>
                                                        {rank}º
                                                      </span>
                                                   </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-sm uppercase group-hover:text-primary transition-colors">{student.name}</span>
                                                        <span className="text-[9px] text-muted-foreground uppercase font-medium">INEP: 23070188</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="hidden sm:table-cell">
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-bold uppercase">{student.serie} {student.classe}</span>
                                                        <span className="text-[9px] text-muted-foreground uppercase">{student.turno}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-right pr-6">
                                                    <span className={cn(
                                                        "text-lg font-black font-mono",
                                                        student.average >= 9 ? "text-primary" : 
                                                        student.average >= 7 ? "text-foreground" : "text-orange-600"
                                                    )}>
                                                        {student.average.toFixed(2).replace('.', ',')}
                                                    </span>
                                                </TableCell>
                                                <TableCell>
                                                    <Button 
                                                        variant="ghost" 
                                                        size="icon" 
                                                        className="h-8 w-8 text-muted-foreground hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity"
                                                        onClick={() => onPrintCert(student)}
                                                    >
                                                        <Printer className="h-4 w-4" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="text-center py-20 flex flex-col items-center space-y-4">
                            <Search className="h-16 w-16 text-muted-foreground opacity-10" />
                            <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Nenhum dado acadêmico disponível para este filtro.</p>
                        </div>
                    )}
                    <div className="p-4 bg-muted/20 border-t flex justify-between items-center text-[9px] font-black uppercase text-muted-foreground tracking-widest">
                        <span>Total Analisado: {students.length} Estudantes</span>
                        <span className="italic">* Cálculo baseado na média simples de todos os componentes curriculares.</span>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default function StudentRankingView() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isGeneratingBatch, setIsGeneratingBatch] = useState<string | null>(null);
    const [batchProgress, setBatchProgress] = useState<{current: number, total: number} | null>(null);

    const [filtersFund1, setFiltersFund1] = useState({ serie: 'all', classe: 'all', turno: 'all' });
    const [filtersFund2, setFiltersFund2] = useState({ serie: 'all', classe: 'all', turno: 'all' });
    
    const currentYear = useMemo(() => new Date().getFullYear().toString(), []);
    
    const seriesFund1 = useMemo(() => ["3º ANO", "4º ANO", "5º ANO"], []);
    const seriesFund2 = useMemo(() => ["6º ANO", "7º ANO", "8º ANO", "9º ANO"], []);

    useEffect(() => {
        const fetchStudents = async () => {
            if (!firestore) return;
            setIsLoading(true);
            try {
                const q = query(collection(firestore, "alunos"));
                const querySnapshot = await getDocs(q);
                const studentsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setAllStudents(studentsData);
            } catch (error) {
                console.error("Error fetching students for ranking:", error);
                toast({ variant: "destructive", title: "Erro de Conexão" });
            } finally {
                setIsLoading(false);
            }
        };
        fetchStudents();
    }, [firestore, toast]);
    
    const { fundamental1, fundamental2 } = useMemo(() => {
        if (isLoading || allStudents.length === 0) {
            return { fundamental1: [], fundamental2: [] };
        }

        const fund1: RankedStudent[] = [];
        const fund2: RankedStudent[] = [];

        allStudents.forEach(student => {
            const studentSerie = student.serie?.toUpperCase();
            if (!studentSerie || student.status === 'TRANSFERIDO') return;

            const average = calculateAnnualAverage(student.boletim?.[currentYear], student.ensino);
            if (average > 0) {
                const rankedStudent: RankedStudent = {
                    id: student.id,
                    name: student.nome,
                    turma: `${student.serie || ''} ${student.classe || ''}`.trim(),
                    average: average,
                    serie: student.serie || '',
                    classe: student.classe || '',
                    turno: student.turno || '',
                };
                
                if (seriesFund1.includes(studentSerie)) {
                    fund1.push(rankedStudent);
                } else if (seriesFund2.includes(studentSerie)) {
                    fund2.push(rankedStudent);
                }
            }
        });

        fund1.sort((a, b) => b.average - a.average);
        fund2.sort((a, b) => b.average - a.average);

        return { fundamental1: fund1, fundamental2: fund2 };
    }, [allStudents, isLoading, seriesFund1, seriesFund2, currentYear]);
    
    const getUniqueValues = (key: string, data: any[]) =>
        [...new Set(data.map(s => s[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

    const filterOptionsFund1 = useMemo(() => {
        let students = fundamental1;
        if (filtersFund1.serie !== 'all') students = students.filter(s => s.serie === filtersFund1.serie);
        const classes = getUniqueValues('classe', students);
        const turnos = getUniqueValues('turno', students);
        const series = getUniqueValues('serie', fundamental1);
        return { series, classes, turnos };
    }, [fundamental1, filtersFund1]);

    const filterOptionsFund2 = useMemo(() => {
        let students = fundamental2;
        if (filtersFund2.serie !== 'all') students = students.filter(s => s.serie === filtersFund2.serie);
        const classes = getUniqueValues('classe', students);
        const turnos = getUniqueValues('turno', students);
        const series = getUniqueValues('serie', fundamental2);
        return { series, classes, turnos };
    }, [fundamental2, filtersFund2]);

    const handleExportPDF = (title: string, students: RankedStudent[], filterText: string) => {
        const doc = new jsPDF();
        const timestamp = format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR });

        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 12, { align: 'center' });
        
        doc.setFontSize(14);
        doc.text(title.toUpperCase(), doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });
        
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text(`CICLO LETIVO: ${currentYear} | FILTROS APLICADOS: ${filterText.toUpperCase()}`, 14, 28);
        doc.text(`GERADO EM: ${timestamp}`, doc.internal.pageSize.getWidth() - 14, 28, { align: 'right' });

        const body = students.map((s, i) => [
            `${i + 1}º`,
            s.name.toUpperCase(),
            `${s.serie} ${s.classe} (${s.turno})`.toUpperCase(),
            s.average.toFixed(2).replace('.', ',')
        ]);

        autoTable(doc, {
            startY: 32,
            head: [['POS.', 'NOME DO ALUNO', 'TURMA / TURNO', 'MÉDIA']],
            body: body,
            theme: 'grid',
            headStyles: { fillColor: [170, 100, 30], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8, halign: 'center' },
            styles: { fontSize: 8, cellPadding: 2 },
            columnStyles: {
                0: { halign: 'center', cellWidth: 15 },
                1: { halign: 'left' },
                2: { halign: 'left' },
                3: { halign: 'center', cellWidth: 20, fontStyle: 'bold' }
            },
            didDrawPage: () => drawOfficialFooter(doc)
        });

        doc.save(`Ranking_${title.replace(/\s+/g, '_')}_${currentYear}.pdf`);
    };

    const handlePrintSingleCert = async (student: RankedStudent) => {
        setIsGeneratingBatch(student.id);
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '0';
        document.body.appendChild(container);

        try {
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(container));
            await new Promise<void>(resolve => {
                reactRoot.render(<MeritCertificate student={student} year={currentYear} />);
                setTimeout(resolve, 1000);
            });

            const canvas = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
            const imgData = canvas.toDataURL('image/jpeg', 0.98);
            const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
            pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
            pdf.save(`Certificado_Merito_${student.name.replace(/\s+/g, '_')}.pdf`);
            reactRoot.unmount();
        } catch (error) {
            console.error(error);
        } finally {
            document.body.removeChild(container);
            setIsGeneratingBatch(null);
        }
    };

    const handleBatchMeritCertificates = async (category: 'fund1' | 'fund2') => {
        setIsGeneratingBatch('batch-merit');
        const baseStudents = category === 'fund1' ? fundamental1 : fundamental2;
        
        // Selecionar Top 3 de cada turma única
        const groupedByClass = baseStudents.reduce((acc, s) => {
            const key = `${s.serie}|${s.classe}|${s.turno}`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(s);
            return acc;
        }, {} as Record<string, RankedStudent[]>);

        const meritList: RankedStudent[] = [];
        Object.keys(groupedByClass).forEach(key => {
            meritList.push(...groupedByClass[key].slice(0, 3));
        });

        if (meritList.length === 0) {
            toast({ variant: 'destructive', title: "Nada a imprimir" });
            setIsGeneratingBatch(null);
            return;
        }

        setBatchProgress({ current: 0, total: meritList.length });
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '0';
        document.body.appendChild(container);

        try {
            const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(container));

            for (let i = 0; i < meritList.length; i++) {
                setBatchProgress({ current: i + 1, total: meritList.length });
                await new Promise<void>(resolve => {
                    reactRoot.render(<MeritCertificate student={meritList[i]} year={currentYear} />);
                    setTimeout(resolve, 1200);
                });

                const canvas = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
                const imgData = canvas.toDataURL('image/jpeg', 0.95);
                if (i > 0) pdf.addPage();
                pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
            }

            pdf.save(`Certificados_Merito_Top3_${category === 'fund1' ? 'Fund1' : 'Fund2'}_${currentYear}.pdf`);
            reactRoot.unmount();
        } catch (error) {
            console.error(error);
        } finally {
            document.body.removeChild(container);
            setIsGeneratingBatch(null);
            setBatchProgress(null);
        }
    };

    const handleBatchTop3PDF = async (category: 'fund1' | 'fund2') => {
        setIsGeneratingBatch('batch-honra');
        const baseStudents = category === 'fund1' ? fundamental1 : fundamental2;
        const doc = new jsPDF();
        
        // Agrupar por Turma/Turno
        const grouped = baseStudents.reduce((acc, s) => {
            const key = `${s.serie} ${s.classe} (${s.turno})`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(s);
            return acc;
        }, {} as Record<string, RankedStudent[]>);

        const groupKeys = Object.keys(grouped).sort();
        let isFirst = true;

        for (const key of groupKeys) {
            if (!isFirst) doc.addPage();
            isFirst = false;

            const top3 = grouped[key].slice(0, 3);
            
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', doc.internal.pageSize.getWidth() / 2, 12, { align: 'center' });
            
            doc.setFontSize(14);
            doc.text(`QUADRO DE HONRA - TOP 3 EXCELÊNCIA`, doc.internal.pageSize.getWidth() / 2, 22, { align: 'center' });
            
            doc.setFontSize(10);
            doc.text(`${key}`.toUpperCase(), doc.internal.pageSize.getWidth() / 2, 30, { align: 'center' });

            const body = top3.map((s, i) => [
                i === 0 ? 'TROFÉU OURO' : (i === 1 ? 'MEDALHA PRATA' : 'MEDALHA BRONZE'),
                `${i + 1}º`,
                s.name.toUpperCase(),
                s.average.toFixed(2).replace('.', ',')
            ]);

            autoTable(doc, {
                startY: 38,
                head: [['RECONHECIMENTO', 'POS.', 'ESTUDANTE', 'MÉDIA']],
                body: body,
                theme: 'grid',
                headStyles: { fillColor: [0, 133, 127], textColor: [255, 255, 255], halign: 'center' },
                styles: { fontSize: 9, cellPadding: 4 },
                columnStyles: {
                    0: { halign: 'center', fontStyle: 'bold' },
                    1: { halign: 'center' },
                    2: { halign: 'left' },
                    3: { halign: 'center', fontStyle: 'bold' }
                },
                didDrawPage: () => drawOfficialFooter(doc)
            });
        }

        doc.save(`Top3_Excelencia_${category === 'fund1' ? 'Fund1' : 'Fund2'}_${currentYear}.pdf`);
        setIsGeneratingBatch(null);
        toast({ title: "Documento Gerado", description: "O Top 3 de todas as turmas foi processado." });
    };

    const handleCompactTop3PDF = async (category: 'fund1' | 'fund2') => {
        setIsGeneratingBatch('batch-compact');
        const baseStudents = category === 'fund1' ? fundamental1 : fundamental2;
        const doc = new jsPDF();
        
        const grouped = baseStudents.reduce((acc, s) => {
            const key = `${s.serie} ${s.classe} (${s.turno})`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(s);
            return acc;
        }, {} as Record<string, RankedStudent[]>);

        const groupKeys = Object.keys(grouped).sort();
        let currentY = 15;
        const margin = 14;
        const pageHeight = doc.internal.pageSize.getHeight();

        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`QUADRO DE HONRA COLETIVO (${currentYear}) - TOP 3 POR TURMA`, doc.internal.pageSize.getWidth() / 2, currentY, { align: 'center' });
        currentY += 10;

        for (const key of groupKeys) {
            const top3 = grouped[key].slice(0, 3);
            if (top3.length === 0) continue;

            if (currentY + 50 > pageHeight - 20) {
                drawOfficialFooter(doc);
                doc.addPage();
                currentY = 20;
            }

            doc.setFontSize(8);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 133, 127);
            doc.text(key.toUpperCase(), margin, currentY);
            doc.setTextColor(0, 0, 0);
            currentY += 4;

            autoTable(doc, {
                startY: currentY,
                head: [['POS.', 'ESTUDANTE', 'MÉDIA']],
                body: top3.map((s, i) => [`${i + 1}º`, s.name.toUpperCase(), s.average.toFixed(2).replace('.', ',')]),
                theme: 'grid',
                headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontSize: 7, fontStyle: 'bold' },
                styles: { fontSize: 7, cellPadding: 2 },
                columnStyles: {
                    0: { halign: 'center', cellWidth: 15 },
                    1: { halign: 'left' },
                    2: { halign: 'center', cellWidth: 20, fontStyle: 'bold' }
                },
                margin: { left: margin, right: margin },
            });

            currentY = (doc as any).lastAutoTable.finalY + 8;
        }

        drawOfficialFooter(doc);
        doc.save(`Ranking_Compacto_${category === 'fund1' ? 'Fund1' : 'Fund2'}_${currentYear}.pdf`);
        setIsGeneratingBatch(null);
        toast({ title: "Impressão Compacta Gerada", description: "Otimização de páginas concluída." });
    };

    const getFilterText = (f: { serie: string, classe: string, turno: string }) => {
        const parts = [];
        if (f.serie !== 'all') parts.push(`Série: ${f.serie}`);
        if (f.classe !== 'all') parts.push(`Turma: ${f.classe}`);
        if (f.turno !== 'all') parts.push(`Turno: ${f.turno}`);
        return parts.length > 0 ? parts.join(' | ') : 'Geral';
    };

    const filteredFund1 = useMemo(() => 
        fundamental1.filter(s => 
            (filtersFund1.serie === 'all' || s.serie === filtersFund1.serie) && 
            (filtersFund1.classe === 'all' || s.classe === filtersFund1.classe) && 
            (filtersFund1.turno === 'all' || s.turno === filtersFund1.turno)
        ), [fundamental1, filtersFund1]);

    const filteredFund2 = useMemo(() => 
        fundamental2.filter(s => 
            (filtersFund2.serie === 'all' || s.serie === filtersFund2.serie) && 
            (filtersFund2.classe === 'all' || s.classe === filtersFund2.classe) && 
            (filtersFund2.turno === 'all' || s.turno === filtersFund2.turno)
        ), [fundamental2, filtersFund2]);

    const stats = useMemo(() => {
        const highPerformers = allStudents.filter(s => {
            const avg = calculateAnnualAverage(s.boletim?.[currentYear], s.ensino);
            return avg >= 9.0;
        }).length;

        return {
            highPerformers,
            evaluatedCount: allStudents.filter(s => Object.keys(s.boletim || {}).length > 0).length,
            totalStudents: allStudents.length
        };
    }, [allStudents, currentYear]);

    return (
        <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                <QuickStatCard icon={TrendingUp} label="Excelência (Média 9+)" value={stats.highPerformers} color="text-yellow-500" />
                <QuickStatCard icon={CheckCircle2} label="Alunos Avaliados" value={stats.evaluatedCount} color="text-primary" />
                <QuickStatCard icon={Award} label="Elite Académica" value={((stats.highPerformers / (stats.totalStudents || 1)) * 100).toFixed(1) + '%'} color="text-orange-500" />
            </div>

            <Card className="border-primary/20 bg-primary/5 shadow-sm mb-10">
                <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                        <Printer className="h-4 w-4 text-primary" /> Emissão de Certificados e Honrarias
                    </CardTitle>
                    <CardDescription className="text-[10px] uppercase font-bold">Impressão otimizada de reconhecimentos académicos</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex flex-wrap gap-6">
                        <div className="space-y-2">
                            <p className="text-[9px] font-black uppercase text-muted-foreground ml-1">Certificados de Mérito (Top 3 p/ Turma)</p>
                            <div className="flex gap-2">
                                <Button 
                                    variant="default" 
                                    size="sm" 
                                    className="h-9 text-[10px] font-black uppercase gap-2 shadow-lg shadow-primary/20"
                                    disabled={!!isGeneratingBatch || isLoading}
                                    onClick={() => handleBatchMeritCertificates('fund1')}
                                >
                                    <Award className="h-3.5 w-3.5" /> Mérito Fund. I
                                </Button>
                                <Button 
                                    variant="default" 
                                    size="sm" 
                                    className="h-9 text-[10px] font-black uppercase gap-2 shadow-lg shadow-primary/20"
                                    disabled={!!isGeneratingBatch || isLoading}
                                    onClick={() => handleBatchMeritCertificates('fund2')}
                                >
                                    <Award className="h-3.5 w-3.5" /> Mérito Fund. II
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-[9px] font-black uppercase text-muted-foreground ml-1">Quadros de Honra Individuais</p>
                            <div className="flex gap-2">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="h-9 text-[10px] font-black uppercase gap-2 border-primary/20 hover:bg-primary/10"
                                    disabled={!!isGeneratingBatch || isLoading}
                                    onClick={() => handleBatchTop3PDF('fund1')}
                                >
                                    <FileStack className="h-3.5 w-3.5" /> Honra Fund. I
                                </Button>
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="h-9 text-[10px] font-black uppercase gap-2 border-primary/20 hover:bg-primary/10"
                                    disabled={!!isGeneratingBatch || isLoading}
                                    onClick={() => handleBatchTop3PDF('fund2')}
                                >
                                    <FileStack className="h-3.5 w-3.5" /> Honra Fund. II
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-[9px] font-black uppercase text-primary ml-1">Impressão Compacta (Coletiva)</p>
                            <div className="flex gap-2">
                                <Button 
                                    variant="secondary" 
                                    size="sm" 
                                    className="h-9 text-[10px] font-black uppercase gap-2 shadow-sm"
                                    disabled={!!isGeneratingBatch || isLoading}
                                    onClick={() => handleCompactTop3PDF('fund1')}
                                >
                                    <Files className="h-3.5 w-3.5" /> Compacto Fund. I
                                </Button>
                                <Button 
                                    variant="secondary" 
                                    size="sm" 
                                    className="h-9 text-[10px] font-black uppercase gap-2 shadow-sm"
                                    disabled={!!isGeneratingBatch || isLoading}
                                    onClick={() => handleCompactTop3PDF('fund2')}
                                >
                                    <Files className="h-3.5 w-3.5" /> Compacto Fund. II
                                </Button>
                            </div>
                        </div>
                    </div>

                    {batchProgress && (
                        <div className="flex items-center gap-3 animate-pulse pt-2 border-t border-primary/10">
                            <span className="text-[10px] font-black text-primary uppercase">
                                Processando Certificados: {batchProgress.current} / {batchProgress.total}
                            </span>
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        </div>
                    )}
                </CardContent>
            </Card>

            <Tabs defaultValue="fund1" className="w-full">
                <TabsList className="grid w-full grid-cols-2 max-w-md mx-auto h-12 bg-muted/50 p-1 mb-8">
                    <TabsTrigger value="fund1" className="data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase text-[10px] tracking-widest">
                        Ensino Fundamental I
                    </TabsTrigger>
                    <TabsTrigger value="fund2" className="data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase text-[10px] tracking-widest">
                        Ensino Fundamental II
                    </TabsTrigger>
                </TabsList>
                
                <TabsContent value="fund1" className="space-y-6">
                    <div className="flex flex-wrap items-center gap-3 bg-muted/20 p-3 rounded-xl border mb-6">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                            <BookOpen className="h-4 w-4 text-primary" />
                            <Select value={filtersFund1.serie} onValueChange={v => setFiltersFund1({ serie: v, classe: 'all', turno: 'all' })}>
                                <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Série" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todas as Séries</SelectItem>
                                    {filterOptionsFund1.series.map(serie => <SelectItem key={serie} value={serie}>{serie}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                            <Users className="h-4 w-4 text-primary" />
                            <Select value={filtersFund1.classe} onValueChange={v => setFiltersFund1(f => ({...f, classe: v, turno: 'all'}))} disabled={filtersFund1.serie === 'all'}>
                                <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todas</SelectItem>
                                    {filterOptionsFund1.classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                            <Clock className="h-4 w-4 text-primary" />
                            <Select value={filtersFund1.turno} onValueChange={v => setFiltersFund1(f => ({...f, turno: v}))} disabled={filtersFund1.classe === 'all'}>
                                <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos os Turnos</SelectItem>
                                     {filterOptionsFund1.turnos.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        {(filtersFund1.serie !== 'all' || filtersFund1.classe !== 'all' || filtersFund1.turno !== 'all') && (
                            <Button variant="ghost" size="icon" onClick={() => setFiltersFund1({ serie: 'all', classe: 'all', turno: 'all' })} className="h-9 w-9 text-destructive ml-auto">
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                    
                    <RankingTable 
                        title="Ranking Fundamental I (3º ao 5º Ano)" 
                        students={filteredFund1} 
                        isLoading={isLoading} 
                        onExport={() => handleExportPDF("Ranking Fundamental I", filteredFund1, getFilterText(filtersFund1))}
                        onPrintCert={handlePrintSingleCert}
                    />
                </TabsContent>

                <TabsContent value="fund2" className="space-y-6">
                    <div className="flex flex-wrap items-center gap-3 bg-muted/20 p-3 rounded-xl border mb-6">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                            <BookOpen className="h-4 w-4 text-primary" />
                            <Select value={filtersFund2.serie} onValueChange={v => setFiltersFund2({ serie: v, classe: 'all', turno: 'all' })}>
                                <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Série" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todas as Séries</SelectItem>
                                    {filterOptionsFund2.series.map(serie => <SelectItem key={serie} value={serie}>{serie}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                         <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                            <Users className="h-4 w-4 text-primary" />
                            <Select value={filtersFund2.classe} onValueChange={v => setFiltersFund2(f => ({...f, classe: v, turno: 'all'}))} disabled={filtersFund2.serie === 'all'}>
                                <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todas</SelectItem>
                                    {filterOptionsFund2.classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                            <Clock className="h-4 w-4 text-primary" />
                            <Select value={filtersFund2.turno} onValueChange={v => setFiltersFund2(f => ({...f, turno: v}))} disabled={filtersFund2.classe === 'all'}>
                                <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos os Turnos</SelectItem>
                                     {filterOptionsFund2.turnos.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        {(filtersFund2.serie !== 'all' || filtersFund2.classe !== 'all' || filtersFund2.turno !== 'all') && (
                            <Button variant="ghost" size="icon" onClick={() => setFiltersFund2({ serie: 'all', classe: 'all', turno: 'all' })} className="h-9 w-9 text-destructive ml-auto">
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                    
                    <RankingTable 
                        title="Ranking Fundamental II (6º ao 9º Ano)" 
                        students={filteredFund2} 
                        isLoading={isLoading} 
                        onExport={() => handleExportPDF("Ranking Fundamental II", filteredFund2, getFilterText(filtersFund2))}
                        onPrintCert={handlePrintSingleCert}
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
}

function QuickStatCard({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number, color: string }) {
    return (
        <Card className="border-primary/5 bg-background shadow-sm overflow-hidden relative group hover:border-primary/20 transition-all">
            <CardContent className="p-4 flex items-center gap-4">
                <div className={cn("p-2.5 rounded-xl bg-muted/50 group-hover:scale-110 transition-transform", color)}>
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest">{label}</p>
                    <p className="text-xl font-black">{value}</p>
                </div>
            </CardContent>
        </Card>
    );
}
