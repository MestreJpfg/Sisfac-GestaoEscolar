'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarDays, Clock, User, ShieldAlert, FileText, Users, Printer, Loader2 } from 'lucide-react';
import { ScrollArea } from "./ui/scroll-area";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import OccurrenceParentCommunication from './occurrence-parent-communication';
import { cn } from '@/lib/utils';

interface OccurrenceDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  occurrence: any | null;
}

export default function OccurrenceDetailDialog({ isOpen, onClose, occurrence }: OccurrenceDetailDialogProps) {
    const [isGenerating, setIsGenerating] = useState(false);

    if (!occurrence) return null;

    const dateObj = new Date(occurrence.date);

    const handlePrintCommunication = async () => {
        setIsGenerating(true);
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '0';
        
        const elementToRender = document.createElement('div');
        container.appendChild(elementToRender);
        document.body.appendChild(container);

        try {
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(elementToRender));
            await new Promise<void>(resolve => {
                reactRoot.render(<OccurrenceParentCommunication occurrence={occurrence} />);
                setTimeout(resolve, 1000); 
            });

            // Configurações otimizadas para evitar cortes e garantir alinhamento
            const canvas = await html2canvas(elementToRender, { 
                scale: 2, 
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false,
                windowWidth: 794, // Largura padrão A4 (210mm) em pixels a 96dpi
                windowHeight: 1123 // Altura padrão A4 (297mm) em pixels a 96dpi
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.98);
            const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`Convocatoria_${occurrence.studentName.replace(/\s+/g, '_')}.pdf`);
            
            reactRoot.unmount();
        } catch (error) {
            console.error("Error generating PDF:", error);
        } finally {
            document.body.removeChild(container);
            setIsGenerating(false);
        }
    };
    
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-xl h-[80vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="p-6 bg-muted/30 border-b">
                    <div className="flex items-center gap-3 mb-3">
                        <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest bg-background border-primary/20 text-primary">
                            {occurrence.type}
                        </Badge>
                        <Badge variant="outline" className={cn(
                            "text-[10px] font-black uppercase tracking-widest bg-background",
                            occurrence.status === 'Resolvida' ? 'border-green-500 text-green-600' : 'border-destructive text-destructive'
                        )}>
                            {occurrence.status}
                        </Badge>
                    </div>
                    <DialogTitle className="text-2xl font-black uppercase text-foreground leading-tight">
                        {occurrence.studentName}
                    </DialogTitle>
                    <DialogDescription className="font-bold text-[10px] uppercase tracking-tighter text-muted-foreground">
                        Registo Disciplinar • RM: {occurrence.studentId} • {occurrence.studentClass}
                    </DialogDescription>
                </DialogHeader>

                <ScrollArea className="flex-1 px-6">
                    <div className="space-y-8 py-6">
                        <div className="grid grid-cols-2 gap-8 p-4 rounded-xl bg-muted/10 border">
                            <div className="space-y-1">
                                <p className="text-[9px] font-black text-muted-foreground uppercase flex items-center gap-1.5">
                                    <CalendarDays className="h-3 w-3 text-primary/60" /> Data do Incidente
                                </p>
                                <p className="text-sm font-black text-foreground">
                                    {format(dateObj, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                                </p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[9px] font-black text-muted-foreground uppercase flex items-center gap-1.5">
                                    <Clock className="h-3 w-3 text-primary/60" /> Horário Registo
                                </p>
                                <p className="text-sm font-black text-foreground">{format(dateObj, "HH:mm")}</p>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <p className="text-[9px] font-black text-primary uppercase flex items-center gap-1.5">
                                <FileText className="h-3.5 w-3.5" /> Relato Circunstanciado
                            </p>
                            <div className="p-5 bg-background rounded-xl border border-primary/10 shadow-inner italic text-sm leading-relaxed text-foreground/90">
                                "{occurrence.description}"
                            </div>
                        </div>

                        {occurrence.involvedStudents && occurrence.involvedStudents.length > 0 && (
                            <div className="space-y-3">
                                <p className="text-[9px] font-black text-muted-foreground uppercase flex items-center gap-1.5">
                                    <Users className="h-3.5 w-3.5" /> Outros Estudantes Envolvidos
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {Array.isArray(occurrence.involvedStudents) ? occurrence.involvedStudents.map((s: string) => (
                                        <Badge key={s} variant="secondary" className="text-[9px] font-bold uppercase tracking-tight">{s}</Badge>
                                    )) : <span className="text-sm font-medium">{occurrence.involvedStudents}</span>}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4 border-t border-dashed">
                            <div className="space-y-1.5">
                                <p className="text-[9px] font-black text-destructive uppercase flex items-center gap-1.5">
                                    <ShieldAlert className="h-3.5 w-3.5" /> Medida / Penalidade
                                </p>
                                <div className="p-3 rounded-lg bg-destructive/5 border border-destructive/10 text-sm font-black text-destructive uppercase">
                                    {occurrence.penalty}
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <p className="text-[9px] font-black text-muted-foreground uppercase flex items-center gap-1.5">
                                    <User className="h-3.5 w-3.5" /> Funcionario Relator
                                </p>
                                <p className="text-sm font-black uppercase text-foreground">{occurrence.reportedBy}</p>
                                <p className="text-[8px] text-muted-foreground">ID do Registo: {occurrence.id}</p>
                            </div>
                        </div>
                    </div>
                </ScrollArea>

                <DialogFooter className="p-6 bg-muted/20 border-t mt-auto flex flex-row items-center justify-between gap-3">
                    <div className="flex gap-2">
                        <Button onClick={handlePrintCommunication} variant="default" className="shadow-lg shadow-primary/20 h-10 px-6 font-bold uppercase text-[10px]" disabled={isGenerating}>
                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Printer className="mr-2 h-4 w-4" />}
                            Comunicado Oficial (PDF)
                        </Button>
                    </div>
                    <Button onClick={onClose} variant="secondary" className="h-10 px-6 font-bold uppercase text-[10px]">Fechar</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
