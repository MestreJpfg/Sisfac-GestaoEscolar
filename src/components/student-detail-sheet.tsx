'use client';

import { useState, useMemo } from "react";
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
import StudentEditDialog from "./student-edit-dialog";
import { 
  User, Calendar, Book, Clock, Users, Phone, Bus, 
  CreditCard, FileText, Hash, Loader2, 
  Share2, Pencil, Printer, MapPin, BookCheck, Award, 
  GraduationCap, UserMinus, UserCheck, Clock9, Info, ShieldAlert, Trash2, MoreVertical, Download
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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { calculateAnnualAverage } from "@/lib/academic-utils";

type PdfType = 'declaration' | 'transfer' | 'parentAttendance' | 'declarationWithReport' | 'detailedReport' | 'compact' | 'grid' | 'transcript' | 'conclusion';

interface StudentDetailSheetProps {
  student: any | null;
  allStudents: any[];
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (updatedStudent: any) => void;
}

const DetailItem = ({ icon: Icon, label, value, badge }: { icon: React.ElementType, label: string, value: React.ReactNode, badge?: boolean }) => {
  if (!value || (Array.isArray(value) && value.length === 0)) return null;
  return (
    <div className="flex items-start space-x-4 py-2 group">
      <div className="bg-primary/5 p-2 rounded-md group-hover:bg-primary/10 transition-colors"><Icon className="w-4 h-4 text-primary flex-shrink-0" /></div>
      <div className="flex-1"><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">{label}</p>
        <div className="text-sm text-foreground font-medium">{badge ? <Badge variant="outline">{value}</Badge> : value}</div>
      </div>
    </div>
  );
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
    if (!student || !allStudents.length) return null;
    const classmates = allStudents
      .filter(s => s.serie === student.serie && s.classe === student.classe && s.turno === student.turno)
      .map(s => ({ id: s.id, average: calculateAnnualAverage(s.boletim?.[currentYear], s.ensino) }))
      .filter(s => s.average > 0).sort((a, b) => b.average - a.average);
    const rank = classmates.findIndex(s => s.id === student.id) + 1;
    return rank > 0 ? { rank, total: classmates.length } : null;
  }, [student, allStudents, currentYear]);

  if (!student) return null;
  const isActive = !student.status || student.status === 'ATIVO';

  const generatePdfBlob = async (type: PdfType): Promise<Blob | null> => {
    const container = document.createElement('div');
    container.style.position = 'absolute'; container.style.left = '-9999px'; container.style.top = '0';
    document.body.appendChild(container);
    try {
        const { default: jsPDF } = await import('jspdf');
        const { default: html2canvas } = await import('html2canvas');
        let componentToRender;
        let pdfOptions: any = { orientation: 'p', unit: 'mm', format: 'a4' };
        const currentBoletim = student.boletim?.[currentYear]?.notas || {};
        
        switch (type) {
            case 'declaration': const { default: Dec } = await import('./student-declaration'); componentToRender = <Dec student={student} />; break;
            case 'transfer': const { default: Trans } = await import('./student-transfer-declaration'); componentToRender = <Trans student={student} />; break;
            case 'parentAttendance': const { default: PA } = await import('./parent-attendance-declaration'); componentToRender = <PA student={student} />; break;
            case 'declarationWithReport': const { default: DR } = await import('./report-card-with-declaration'); componentToRender = <DR student={student} boletim={currentBoletim} />; break;
            case 'detailedReport': const { default: Det } = await import('./report-card-detailed'); componentToRender = <Det student={student} boletim={currentBoletim} ranking={classRanking} />; break;
            case 'transcript': const { default: ST } = await import('./student-transcript'); componentToRender = <ST student={student} />; break;
            case 'conclusion': const { default: SC } = await import('./student-conclusion-certificate'); componentToRender = <SC student={student} />; pdfOptions.orientation = 'l'; break;
            default: return null;
        }
        const reactRoot = await import('react-dom/client').then(m => m.createRoot(container));
        await new Promise<void>(resolve => { reactRoot.render(componentToRender); setTimeout(resolve, 800); });
        const canvas = await html2canvas(container, { scale: 2, useCORS: true });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const pdf = new jsPDF(pdfOptions);
        pdf.addImage(imgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
        reactRoot.unmount();
        return pdf.output('blob');
    } catch (error) { return null; } finally { document.body.removeChild(container); }
  };

  const handleGeneratePdf = async (type: PdfType) => {
    setIsProcessing(type);
    const blob = await generatePdfBlob(type);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `${type}_${student.nome}.pdf`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    }
    setIsProcessing(null);
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={onClose}>
        <SheetContent className="w-full sm:max-w-md flex flex-col p-0 overflow-hidden">
          <SheetHeader className="p-6 bg-muted/20 border-b"><div className="flex justify-between items-start"><div className="space-y-1"><SheetTitle className="text-xl font-bold text-primary flex items-center gap-2"><User className="h-6 w-6" /> {student.nome}</SheetTitle><SheetDescription className="text-xs uppercase">RM: {student.rm} • {student.serie} {student.classe}</SheetDescription></div><Badge variant={isActive ? "default" : "destructive"}>{student.status || 'ATIVO'}</Badge></div></SheetHeader>
          <ScrollArea className="flex-1 px-6"><Accordion type="multiple" defaultValue={["personal", "academic"]} className="w-full py-4"><AccordionItem value="personal" className="border-none"><AccordionTrigger className="text-sm font-bold uppercase py-3"><div className="flex items-center gap-2"><Info className="h-4 w-4 text-primary" /> Identificação</div></AccordionTrigger><AccordionContent className="pl-6 border-l-2 border-primary/10 ml-2"><DetailItem icon={Calendar} label="Nascimento" value={student.data_nascimento} /><DetailItem icon={Phone} label="Telefones" value={Array.isArray(student.telefones) ? student.telefones.join(', ') : student.telefones} /><DetailItem icon={Hash} label="RM" value={student.rm} /></AccordionContent></AccordionItem>
          <AccordionItem value="academic" className="border-none"><AccordionTrigger className="text-sm font-bold uppercase py-3"><div className="flex items-center gap-2"><Book className="h-4 w-4 text-primary" /> Vida Académica</div></AccordionTrigger><AccordionContent className="pl-6 border-l-2 border-primary/10 ml-2"><DetailItem icon={Award} label="Ranking" value={classRanking ? `${classRanking.rank}º de ${classRanking.total}` : 'N/A'} badge /><div className="pt-4 grid grid-cols-2 gap-2"><Button onClick={() => setIsReportCardOpen(true)} variant="outline" size="sm" className="text-[10px] uppercase font-bold"><BookCheck className="mr-2 h-4 w-4" /> Boletim</Button><Button onClick={() => setIsTranscriptOpen(true)} variant="outline" size="sm" className="text-[10px] uppercase font-bold"><GraduationCap className="mr-2 h-4 w-4" /> Histórico</Button></div></AccordionContent></AccordionItem></Accordion></ScrollArea>
          <SheetFooter className="p-6 bg-muted/20 border-t flex flex-row items-center justify-center gap-4"><TooltipProvider>
            <Button variant="outline" size="icon" onClick={() => setIsEditDialogOpen(true)} className="rounded-full h-10 w-10"><Pencil className="h-4 w-4 text-primary" /></Button>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="rounded-full h-10 w-10">{isProcessing ? <Loader2 className="animate-spin" /> : <Printer className="h-4 w-4 text-primary" />}</Button></DropdownMenuTrigger><DropdownMenuContent className="w-64"><DropdownMenuItem onClick={() => handleGeneratePdf('conclusion')}>Certificado Conclusão</DropdownMenuItem><DropdownMenuItem onClick={() => handleGeneratePdf('transcript')}>Histórico Escolar</DropdownMenuItem><DropdownMenuItem onClick={() => handleGeneratePdf('declaration')}>Matrícula</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
            <Button variant="outline" size="icon" onClick={async () => { setIsSharing('declaration'); const b = await generatePdfBlob('declaration'); if(b && navigator.share) await navigator.share({ files: [new File([b], 'doc.pdf', {type:'application/pdf'})] }); setIsSharing(null); }} className="rounded-full h-10 w-10">{isSharing ? <Loader2 className="animate-spin" /> : <Share2 className="h-4 w-4 text-primary" />}</Button>
          </TooltipProvider></SheetFooter>
        </SheetContent>
      </Sheet>
      <StudentReportCardDialog isOpen={isReportCardOpen} onClose={() => setIsReportCardOpen(false)} boletim={student.boletim?.[currentYear]?.notas || {}} student={student} />
      <StudentReportCardDialog isOpen={isTranscriptOpen} onClose={() => setIsTranscriptOpen(false)} boletim={student.boletim || {}} student={student} />
      <StudentEditDialog isOpen={isEditDialogOpen} onClose={() => setIsEditDialogOpen(false)} student={student} onSave={async (d) => { if(!firestore)return; setDocumentNonBlocking(doc(firestore, isActive ? 'alunos' : 'exalunos', String(d.rm)), d, {merge:true}); onUpdate(d); setIsEditDialogOpen(false); }} />
    </>
  );
}
