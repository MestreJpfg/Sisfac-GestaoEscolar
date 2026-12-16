
"use client";

import { useState, useMemo } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ScrollArea } from "./ui/scroll-area";
import StudentDeclaration from "./student-declaration";
import StudentTransferDeclaration from "./student-transfer-declaration";
import ParentAttendanceDeclaration from "./parent-attendance-declaration";
import StudentEditDialog from "./student-edit-dialog";
import StudentConclusionCertificate from "./student-conclusion-certificate";
import { 
  User, Calendar, Book, Clock, Users, Phone, Bus, 
  CreditCard, AlertTriangle, FileText, Hash, Loader2, 
  Share2, Pencil, Printer, MapPin, BookCheck, Award, 
  GraduationCap, UserMinus, UserCheck, AlertCircle, 
  Clock9, Info, ShieldAlert, Trash2, ChevronRight,
  MoreVertical
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useFirestore } from "@/firebase";
import { doc } from "firebase/firestore";
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import StudentReportCardDialog from "./student-report-card-dialog";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from "@/components/ui/dropdown-menu";
import ReportCardWithDeclaration from "./report-card-with-declaration";
import ReportCardDetailed from "./report-card-detailed";
import ReportCardGrid from "./report-card-grid";
import StudentTranscript from "./student-transcript";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const formatPhoneNumber = (phone: string): string => {
  const cleaned = ('' + phone).replace(/\D/g, '');
  if (cleaned.length === 11) {
    return `(${cleaned.substring(0, 2)}) ${cleaned.substring(2, 7)}-${cleaned.substring(7)}`;
  }
  if (cleaned.length === 10) {
    return `(${cleaned.substring(0, 2)}) ${cleaned.substring(2, 6)}-${cleaned.substring(6)}`;
  }
  return phone; 
};

type PdfType = 'declaration' | 'transfer' | 'parentAttendance' | 'declarationWithReport' | 'detailedReport' | 'compact' | 'grid' | 'transcript' | 'conclusion';

interface StudentDetailSheetProps {
  student: any | null;
  allStudents: any[];
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (updatedStudent: any) => void;
}

const DetailItem = ({ icon: Icon, label, value, badge }: { icon: React.ElementType, label: string, value: React.ReactNode, badge?: boolean }) => {
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) return null;
  
  let displayValue = value;

  if (label === "Telefones" && Array.isArray(value)) {
    displayValue = (
      <div className="flex flex-col space-y-1">
        {value.map((item, index) => <span key={index}>{formatPhoneNumber(item)}</span>)}
      </div>
    );
  } else if (typeof value === 'boolean') {
    displayValue = value ? <Badge variant="destructive">SIM</Badge> : <Badge variant="secondary">NÃO</Badge>;
  } else if (badge) {
    displayValue = <Badge variant="outline" className="font-bold">{value}</Badge>;
  }

  return (
    <div className="flex items-start space-x-4 py-2 group">
      <div className="bg-primary/5 p-2 rounded-md group-hover:bg-primary/10 transition-colors">
        <Icon className="w-4 h-4 text-primary flex-shrink-0" />
      </div>
      <div className="flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">{label}</p>
        <div className="text-sm text-foreground font-medium">
          {displayValue}
        </div>
      </div>
    </div>
  );
};

const calculateAverage = (boletimAno: any): number => {
    if (!boletimAno || !boletimAno.notas || typeof boletimAno.notas !== 'object') return 0;
    const disciplineKeys = Object.keys(boletimAno.notas);
    const allSubjectAverages: number[] = [];
    disciplineKeys.forEach(key => {
        const disciplina = boletimAno.notas[key];
        if (disciplina && typeof disciplina === 'object' && disciplina.mediaFinal !== null) {
            allSubjectAverages.push(disciplina.mediaFinal);
        }
    });
    return allSubjectAverages.length === 0 ? 0 : allSubjectAverages.reduce((a, b) => a + b, 0) / allSubjectAverages.length;
};

export default function StudentDetailSheet({ student, allStudents, isOpen, onClose, onUpdate }: StudentDetailSheetProps) {
  const [isProcessing, setIsProcessing] = useState<PdfType | null>(null);
  const [isSharing, setIsSharing] = useState<PdfType | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isReportCardOpen, setIsReportCardOpen] = useState(false);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [isTransferAlertOpen, setIsTransferAlertOpen] = useState(false);
  const [isReactivateAlertOpen, setIsReactivateAlertOpen] = useState(false);
  const [isPermanentDeleteAlertOpen, setIsPermanentDeleteAlertOpen] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  
  const { toast } = useToast();
  const firestore = useFirestore();

  const currentYear = useMemo(() => new Date().getFullYear().toString(), []);

  const classRanking = useMemo(() => {
    if (!student || !allStudents || allStudents.length === 0) return null;
    const classmates = allStudents
      .filter(s => s.serie === student.serie && s.classe === student.classe && s.turno === student.turno)
      .map(s => ({ id: s.id, average: calculateAverage(s.boletim?.[currentYear]) }))
      .filter(s => s.average > 0)
      .sort((a, b) => b.average - a.average);
    const rank = classmates.findIndex(s => s.id === student.id) + 1;
    return rank > 0 ? { rank, total: classmates.length } : null;
  }, [student, allStudents, currentYear]);

  if (!student) return null;

  const isActive = !student.status || student.status === 'ATIVO';
  const hasAnyBoletim = student.boletim && Object.keys(student.boletim).length > 0;
  const currentYearData = student.boletim?.[currentYear]?.notas || null;

  const handleUpdateStudent = async (updatedData: any) => {
    if (!firestore || !student?.rm) return;
    const collectionName = isActive ? 'alunos' : 'exalunos';
    const docRef = doc(firestore, collectionName, String(updatedData.rm));
    setDocumentNonBlocking(docRef, updatedData, { merge: true });
    toast({ title: "Dados Atualizados" });
    onUpdate(updatedData);
    setIsEditDialogOpen(false);
  };

  const handleManualTransfer = async () => {
    if (!firestore || !student) return;
    setIsActionLoading(true);
    try {
        const studentId = String(student.id);
        const activeRef = doc(firestore, 'alunos', studentId);
        const exRef = doc(firestore, 'exalunos', studentId);
        setDocumentNonBlocking(exRef, { ...student, status: 'TRANSFERIDO', updatedAt: new Date().toISOString() });
        deleteDocumentNonBlocking(activeRef);
        toast({ title: "Aluno Transferido" });
        onClose();
    } catch (e) {
        toast({ variant: 'destructive', title: "Erro na transferência" });
    } finally {
        setIsActionLoading(false);
        setIsTransferAlertOpen(false);
    }
  };

  const handleReactivate = async () => {
    if (!firestore || !student) return;
    setIsActionLoading(true);
    try {
        const studentId = String(student.id);
        const exRef = doc(firestore, 'exalunos', studentId);
        const activeRef = doc(firestore, 'alunos', studentId);
        const { status, ...cleanData } = student;
        setDocumentNonBlocking(activeRef, { ...cleanData, status: 'ATIVO', updatedAt: new Date().toISOString() });
        deleteDocumentNonBlocking(exRef);
        toast({ title: "Aluno Reativado", description: "O aluno agora consta na lista de matriculados ativos." });
        onClose();
    } catch (e) {
        toast({ variant: 'destructive', title: "Erro ao reativar" });
    } finally {
        setIsActionLoading(false);
        setIsReactivateAlertOpen(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!firestore || !student) return;
    setIsActionLoading(true);
    try {
        const studentId = String(student.id);
        const exRef = doc(firestore, 'exalunos', studentId);
        deleteDocumentNonBlocking(exRef);
        toast({ title: "Aluno Excluído", description: "O registro foi removido permanentemente." });
        onUpdate(null);
        onClose();
    } catch (e) {
        toast({ variant: 'destructive', title: "Erro ao excluir" });
    } finally {
        setIsActionLoading(false);
        setIsPermanentDeleteAlertOpen(false);
    }
  };

  /**
   * Gera uma versão do PDF com texto real e pesquisável usando jsPDF nativo.
   * Ideal para declarações de texto simples.
   */
  const generateSearchablePdf = async (type: PdfType): Promise<Blob | null> => {
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);
    const today = new Date();
    const currentYear = today.getFullYear().toString();
    const formattedDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(today);
    const formattedTime = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(today);

    // Função auxiliar para desenhar o cabeçalho oficial
    const drawHeader = async () => {
        try {
            doc.addImage('/logoyuri.png', 'PNG', margin, 15, 18, 18);
        } catch (e) {}
        
        doc.setDrawColor(200, 200, 200);
        doc.line(margin + 25, 16, margin + 25, 32);
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text('EDUCAÇÃO', margin + 30, 22);
        
        doc.setFontSize(8);
        doc.text('ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', margin, 38);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text('COORDENADORIA DO DISTRITO DE EDUCAÇÃO 6', margin, 42);
        doc.text('AVENIDA PROFESSOR JOSÉ ARTHUR DE CARVALHO, Nº 1540, LAGOA REDONDA | INEP: 23070188', margin, 45);
    };

    // Função auxiliar para desenhar o rodapé oficial
    const drawFooter = async () => {
        const pageHeight = doc.internal.pageSize.getHeight();
        const footerY = pageHeight - 20;

        // Barras coloridas
        doc.setFillColor(0, 133, 127);
        doc.rect(margin, footerY, contentWidth * 0.8, 1, 'F');
        doc.setFillColor(243, 138, 0);
        doc.rect(margin + (contentWidth * 0.8), footerY, contentWidth * 0.2, 1, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.text('EDUCAÇÃO', margin, footerY + 5);
        doc.text('E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', margin + 25, footerY + 5);
        doc.setFont('helvetica', 'normal');
        doc.text('INEP 23070188 | FORTALEZA-CE', margin + 25, footerY + 8);

        // Assinatura (Simulada ou via imagem se disponível)
        try {
            doc.addImage('/assinatura.png', 'PNG', (pageWidth/2) - 30, footerY - 25, 60, 15);
        } catch (e) {}
        doc.line((pageWidth/2) - 35, footerY - 10, (pageWidth/2) + 35, footerY - 10);
        doc.setFontSize(8);
        doc.text('DIREÇÃO GERAL', pageWidth/2, footerY - 6, { align: 'center' });
    };

    await drawHeader();

    let title = "";
    let body = "";

    if (type === 'declaration') {
        title = "DECLARAÇÃO DE MATRÍCULA";
        body = `Declaramos, para os devidos fins, que ${student.nome || 'N/A'}, filho(a) de ${student.filiacao_1 || 'N/A'} e ${student.filiacao_2 || 'N/A'}, com data de nascimento em ${student.data_nascimento || 'N/A'}, está regularmente matriculado(a) nesta instituição de ensino no ano letivo de ${currentYear}.

O(A) aluno(a) está cursando a ${student.serie || 'N/A'} do ${student.ensino || 'N/A'}, na classe ${student.classe || 'N/A'}, no turno da ${student.turno || 'N/A'}, e possui o Registro do Aluno (RM) nº ${student.rm || 'N/A'} e ID Censo nº ${student.id_censo || 'N/A'}.

${student.nee ? `Consta em nossos registros que o(a) aluno(a) possui a seguinte necessidade educacional especial: ${student.nee}.` : ''}

A presente declaração é a expressão da verdade e tem validade de 30 dias a partir da data de emissão.

Observações: Frequência Bimestral em 100%.`;
    } else if (type === 'transfer') {
        title = "DECLARAÇÃO DE TRANSFERÊNCIA";
        body = `Declaramos, para os devidos fins, que o(a) aluno(a) ${student.nome || 'N/A'}, nascido(a) em ${student.data_nascimento || 'N/A'}, filho(a) de ${student.filiacao_1 || 'N/A'} e ${student.filiacao_2 || 'N/A'}, esteve regularmente matriculado(a) nesta instituição de ensino no ano letivo de ${currentYear}, cursando o(a) ${student.serie || 'N/A'} do ${student.ensino || 'N/A'}, na classe ${student.classe || 'N/A'}, no turno da ${student.turno || 'N/A'}.

Informamos que foi solicitada a TRANSFERÊNCIA do(a) referido(a) aluno(a) para outra unidade escolar na data de hoje, estando o seu histórico escolar em fase de preparação.`;
    } else if (type === 'parentAttendance') {
        title = "DECLARAÇÃO DE COMPARECIMENTO";
        body = `Declaramos, para os devidos fins de comprovação junto ao trabalho, que o(a) Sr(a). ${student.filiacao_1 || '________________________________'}, portador(a) do CPF nº ${student.cpffiliacao1 || '________________'}, compareceu a esta Instituição de Ensino na data de hoje, ${formattedDate}, às ${formattedTime}, para tratar de assuntos de interesse de seu(sua) filho(a) e nosso(a) aluno(a) ${student.nome}, devidamente matriculado(a) nesta unidade escolar.

A presente declaração é a expressão da verdade e visa justificar a ausência temporária do(a) referido(a) responsável em suas atividades laborais.`;
    }

    // Título
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(title, pageWidth / 2, 70, { align: 'center' });

    // Texto Central
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    const splitBody = doc.splitTextToSize(body, contentWidth);
    doc.text(splitBody, margin, 90, { align: 'justify', lineHeightFactor: 1.5 });

    // Data final
    doc.text(`Fortaleza, ${formattedDate}.`, pageWidth / 2, 180, { align: 'center' });

    await drawFooter();
    
    return doc.output('blob');
  };
  
  const generatePdfBlob = async (type: PdfType): Promise<Blob | null> => {
    // Declarações agora usam o modo pesquisável (nativo jsPDF)
    if (['declaration', 'transfer', 'parentAttendance'].includes(type)) {
        return generateSearchablePdf(type);
    }

    // Outros documentos gráficos continuam usando html2canvas para fidelidade de layout
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    let componentToRender;
    let pdfOptions: any = { orientation: 'p', unit: 'mm', format: 'a4' };
    const currentBoletim = student.boletim?.[currentYear]?.notas || {};
    
    switch (type) {
        case 'declarationWithReport': componentToRender = <ReportCardWithDeclaration student={student} boletim={currentBoletim} />; break;
        case 'detailedReport': componentToRender = <ReportCardDetailed student={student} boletim={currentBoletim} ranking={classRanking} />; break;
        case 'compact': componentToRender = <ReportCardGrid students={[student]} />; pdfOptions.orientation = 'l'; break;
        case 'grid': componentToRender = <ReportCardGrid students={[student, student, student, student]} />; pdfOptions.orientation = 'l'; break;
        case 'transcript': componentToRender = <StudentTranscript student={student} />; break;
        case 'conclusion': componentToRender = <StudentConclusionCertificate student={student} />; pdfOptions.orientation = 'l'; break;
        default: return null;
    }
    
    const elementToRender = document.createElement('div');
    container.appendChild(elementToRender);
    document.body.appendChild(container);
    const reactRoot = await import('react-dom/client').then(m => m.createRoot(elementToRender));
    await new Promise<void>(resolve => { reactRoot.render(componentToRender); setTimeout(resolve, 800); });

    try {
        const canvas = await html2canvas(elementToRender, { scale: 2, useCORS: true });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const pdf = new jsPDF(pdfOptions);
        pdf.addImage(imgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
        return pdf.output('blob');
    } catch (error) {
        return null;
    } finally {
        reactRoot.unmount();
        document.body.removeChild(container);
    }
  };

  const handleGeneratePdf = async (type: PdfType) => {
    setIsProcessing(type);
    const blob = await generatePdfBlob(type);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Doc_${type}_${student.nome.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    setIsProcessing(null);
  };
  
  const handleShare = async (type: PdfType) => {
    setIsSharing(type);
    const blob = await generatePdfBlob(type);
    if (blob) {
        const file = new File([blob], `Documento_${student.nome}.pdf`, { type: 'application/pdf' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: `Documento - ${student.nome}` });
        } else {
            handleGeneratePdf(type);
        }
    }
    setIsSharing(null);
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={onClose}>
        <SheetContent className="w-full sm:max-w-md flex flex-col p-0 overflow-hidden">
          <SheetHeader className="p-6 bg-muted/20 border-b relative">
            <div className="flex justify-between items-start">
                <div className="space-y-1">
                    <SheetTitle className="text-xl font-bold text-primary flex items-center gap-2">
                        <User className="h-6 w-6" />
                        {student.nome || "Detalhes"}
                    </SheetTitle>
                    <SheetDescription className="text-xs font-medium uppercase tracking-wider">
                        RM: {student.rm} • {student.serie} {student.classe}
                    </SheetDescription>
                </div>
                <Badge variant={isActive ? "default" : "destructive"} className="uppercase text-[10px]">
                    {student.status || 'ATIVO'}
                </Badge>
            </div>
          </SheetHeader>
          
          <ScrollArea className="flex-1 px-6">
            <Accordion type="multiple" defaultValue={["personal", "academic"]} className="w-full py-4">
              <AccordionItem value="personal" className="border-none">
                <AccordionTrigger className="text-sm font-bold uppercase tracking-widest hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 text-primary" />
                    Identificação
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-1 pl-6 border-l-2 border-primary/10 ml-2">
                  <DetailItem icon={Calendar} label="Data de Nascimento" value={student.data_nascimento} />
                  <DetailItem icon={Phone} label="Telefones" value={student.telefones} />
                  <DetailItem icon={FileText} label="RG" value={student.rg} />
                  <DetailItem icon={FileText} label="CPF Aluno" value={student.cpf_aluno} />
                  <DetailItem icon={Hash} label="NIS" value={student.nis} />
                  <DetailItem icon={Hash} label="ID Censo" value={student.id_censo} />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="academic" className="border-none">
                <AccordionTrigger className="text-sm font-bold uppercase tracking-widest hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <Book className="h-4 w-4 text-primary" />
                    Vida Académica
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-1 pl-6 border-l-2 border-primary/10 ml-2">
                  <DetailItem icon={Award} label="Classificação na Turma" value={classRanking ? `${classRanking.rank}º de ${classRanking.total}` : 'N/A'} badge />
                  <DetailItem icon={Book} label="Série" value={student.serie} />
                  <DetailItem icon={Users} label="Classe / Turma" value={student.classe} />
                  <DetailItem icon={Clock} label="Turno" value={student.turno} />
                  
                  {hasAnyBoletim && (
                    <div className="pt-4 grid grid-cols-2 gap-2">
                        <Button onClick={() => setIsReportCardOpen(true)} variant="outline" className="h-9 text-[10px] font-bold uppercase tracking-tighter">
                            <BookCheck className="mr-2 h-4 w-4 text-primary" /> Boletim {currentYear}
                        </Button>
                        <Button onClick={() => setIsTranscriptOpen(true)} variant="outline" className="h-9 text-[10px] font-bold uppercase tracking-tighter">
                            <GraduationCap className="mr-2 h-4 w-4 text-primary" /> Histórico Completo
                        </Button>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="address" className="border-none">
                <AccordionTrigger className="text-sm font-bold uppercase tracking-widest hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    Localização
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pl-6 border-l-2 border-primary/10 ml-2">
                  <DetailItem icon={MapPin} label="Endereço Completo" value={student.endereco} />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="family" className="border-none">
                <AccordionTrigger className="text-sm font-bold uppercase tracking-widest hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    Família
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-1 pl-6 border-l-2 border-primary/10 ml-2">
                  <DetailItem icon={User} label="Filiação 1 (Responsável)" value={student.filiacao_1} />
                  <DetailItem icon={FileText} label="CPF Filiação 1" value={student.cpffiliacao1} />
                  <DetailItem icon={Users} label="Filiação 2" value={student.filiacao_2} />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="others" className="border-none">
                <AccordionTrigger className="text-sm font-bold uppercase tracking-widest hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-primary" />
                    Necessidades e Benefícios
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-1 pl-6 border-l-2 border-primary/10 ml-2">
                  <DetailItem icon={ShieldAlert} label="Necessidade Especial (NEE)" value={student.nee} />
                  <DetailItem icon={Bus} label="Transporte Escolar" value={student.transporte_escolar} />
                  <DetailItem icon={CreditCard} label="Carteira de Estudante" value={student.carteira_estudante} />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </ScrollArea>
          
          <SheetFooter className="p-6 bg-muted/20 border-t flex flex-row items-center justify-center gap-4">
              <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="outline" size="icon" onClick={() => setIsEditDialogOpen(true)} className="rounded-full h-10 w-10">
                        <Pencil className="h-4 w-4 text-primary" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent><p>Editar Ficha</p></TooltipContent>
                  </Tooltip>

                  <DropdownMenu>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="icon" className="rounded-full h-10 w-10">
                                    {isProcessing ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Printer className="h-4 w-4 text-primary" />}
                                </Button>
                            </DropdownMenuTrigger>
                        </TooltipTrigger>
                        <TooltipContent><p>Documentação Oficial</p></TooltipContent>
                    </Tooltip>
                    <DropdownMenuContent align="center" className="w-64">
                        <DropdownMenuLabel className="text-[10px] uppercase text-muted-foreground">Emissão de Documentos</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => handleGeneratePdf('conclusion')} className="text-primary font-bold">
                            <GraduationCap className="mr-2 h-4 w-4" /> Certificado de Conclusão
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleGeneratePdf('transcript')} disabled={!hasAnyBoletim}>
                            <FileText className="mr-2 h-4 w-4" /> Histórico Escolar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleGeneratePdf('declaration')}>
                            <FileText className="mr-2 h-4 w-4" /> Declaração de Matrícula (PDF Pesquisável)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleGeneratePdf('transfer')}>
                            <FileText className="mr-2 h-4 w-4" /> Declaração de Transferência (PDF Pesquisável)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleGeneratePdf('parentAttendance')}>
                            <Clock9 className="mr-2 h-4 w-4" /> Declaração de Pais (PDF Pesquisável)
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleGeneratePdf('detailedReport')} disabled={!currentYearData}>
                            <BookCheck className="mr-2 h-4 w-4" /> Boletim Detalhado ({currentYear})
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="icon" className="rounded-full h-10 w-10">
                                    {isSharing ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Share2 className="h-4 w-4 text-primary" />}
                                </Button>
                            </DropdownMenuTrigger>
                        </TooltipTrigger>
                        <TooltipContent><p>Enviar via WhatsApp</p></TooltipContent>
                    </Tooltip>
                    <DropdownMenuContent align="center" className="w-56">
                        <DropdownMenuItem onClick={() => handleShare('conclusion')}>Certificado de Conclusão</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleShare('transcript')} disabled={!hasAnyBoletim}>Histórico Escolar</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleShare('detailedReport')} disabled={!currentYearData}>Boletim Escolar</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleShare('parentAttendance')}>Declaração de Pais</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="rounded-full h-10 w-10 text-muted-foreground">
                                    <MoreVertical className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                        </TooltipTrigger>
                        <TooltipContent><p>Mais Ações</p></TooltipContent>
                    </Tooltip>
                    <DropdownMenuContent align="end" className="w-48">
                        {isActive ? (
                             <DropdownMenuItem onClick={() => setIsTransferAlertOpen(true)} className="text-destructive">
                                <UserMinus className="mr-2 h-4 w-4" /> Transferir Aluno
                            </DropdownMenuItem>
                        ) : (
                            <>
                                <DropdownMenuItem onClick={() => setIsReactivateAlertOpen(true)} className="text-green-600">
                                    <UserCheck className="mr-2 h-4 w-4" /> Reativar Matrícula
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setIsPermanentDeleteAlertOpen(true)} className="text-destructive">
                                    <Trash2 className="mr-2 h-4 w-4" /> Excluir Permanente
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
              </TooltipProvider>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      
      <AlertDialog open={isTransferAlertOpen} onOpenChange={setIsTransferAlertOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                    <UserMinus className="h-5 w-5 text-destructive" />
                    Confirmar Transferência?
                </AlertDialogTitle>
                <AlertDialogDescription>Deseja mover <strong>{student.nome}</strong> para a base de ex-alunos? Ele deixará de aparecer nas listas ativas.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isActionLoading}>Voltar</AlertDialogCancel>
                <AlertDialogAction onClick={handleManualTransfer} className="bg-destructive" disabled={isActionLoading}>Sim, Transferir</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isReactivateAlertOpen} onOpenChange={setIsReactivateAlertOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-green-600" />
                    Reativar Aluno?
                </AlertDialogTitle>
                <AlertDialogDescription>Retornar <strong>{student.nome}</strong> para a lista de matriculados ativos?</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isActionLoading}>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleReactivate} className="bg-green-600" disabled={isActionLoading}>Reativar Agora</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isPermanentDeleteAlertOpen} onOpenChange={setIsPermanentDeleteAlertOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle className="text-destructive flex items-center gap-2">
                    <Trash2 className="h-5 w-5" />
                    Atenção: Exclusão Irreversível
                </AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação apagará <strong className="text-foreground">{student.nome}</strong> de forma permanente. Todos os dados serão perdidos.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isActionLoading}>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handlePermanentDelete} className="bg-destructive hover:bg-destructive/90" disabled={isActionLoading}>
                    {isActionLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Confirmar Exclusão"}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <StudentReportCardDialog isOpen={isReportCardOpen} onClose={() => setIsReportCardOpen(false)} boletim={student.boletim?.[currentYear]?.notas || {}} student={student} />
      <StudentReportCardDialog isOpen={isTranscriptOpen} onClose={() => setIsTranscriptOpen(false)} boletim={student.boletim || {}} student={student} />
      <StudentEditDialog isOpen={isEditDialogOpen} onClose={() => setIsEditDialogOpen(false)} student={student} onSave={handleUpdateStudent} />
    </>
  );
}
