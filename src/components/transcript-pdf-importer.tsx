'use client';

import { useState, useRef } from 'react';
import { Button } from './ui/button';
import { Loader2, Upload, FileText, FileUp, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import { normalizeAcademicString } from '@/lib/academic-utils';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';

interface TranscriptPdfImporterProps {
    onComplete: () => void;
}

interface ImportStatus {
    fileName: string;
    status: 'waiting' | 'parsing' | 'saving' | 'done' | 'error';
    error?: string;
    studentName?: string;
}

export default function TranscriptPdfImporter({ onComplete }: TranscriptPdfImporterProps) {
    const { toast } = useToast();
    const firestore = useFirestore();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isImporting, setIsImporting] = useState(false);
    const [queue, setQueue] = useState<ImportStatus[]>([]);

    const extractTextFromPdf = async (file: File): Promise<string> => {
        const arrayBuffer = await file.arrayBuffer();
        const pdfjs = await import('pdfjs-dist');
        // @ts-ignore
        pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
        const pdf = await pdfjs.getDocument(new Uint8Array(arrayBuffer)).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            fullText += textContent.items.map((item: any) => item.str || '').join(' ') + '\n\n';
        }
        return fullText;
    };

    const processFile = async (index: number, file: File) => {
        if (!firestore) return;
        setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'parsing' } : item));
        try {
            const text = await extractTextFromPdf(file);
            const { parseTranscriptPdf } = await import('@/ai/flows/parse-transcript-flow');
            const parsedData = await parseTranscriptPdf({ text });
            setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'saving', studentName: parsedData.nome } : item));

            let rm = parsedData.rm ? String(parsedData.rm) : null;
            if (!rm) {
                const q = query(collection(firestore, 'alunos'), where('nome', '==', parsedData.nome.toUpperCase()));
                const snap = await getDocs(q);
                rm = snap.empty ? `HIST_${Date.now()}_${Math.random().toString(36).substr(2,5)}` : snap.docs[0].id;
            }

            const boletim: any = {};
            parsedData.grades.forEach(gradeRow => {
                const normalizedDisc = normalizeAcademicString(gradeRow.disciplina);
                Object.entries(gradeRow.notas).forEach(([serie, notaStr]) => {
                    if (!notaStr) return;
                    const yearRow = parsedData.trajectoryData.find(t => t.anoSerie === serie);
                    const year = yearRow?.anoCivil || new Date().getFullYear().toString();
                    if (!boletim[year]) boletim[year] = { info: { serie }, notas: {} };
                    const nota = parseFloat(notaStr.replace(',', '.'));
                    if (!isNaN(nota)) boletim[year].notas[normalizedDisc] = { mediaFinal: nota };
                });
            });

            const transcriptDoc = { ...parsedData, id: rm, rm: rm, boletim, updatedAt: new Date().toISOString() };
            // @ts-ignore
            delete transcriptDoc.grades;
            await setDoc(doc(firestore, 'transcripts', rm), transcriptDoc, { merge: true });
            setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'done' } : item));
        } catch (error: any) {
            setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'error', error: error.message } : item));
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []); if (!files.length) return;
        setIsImporting(true); setQueue(files.map(f => ({ fileName: f.name, status: 'waiting' })));
        for (let i = 0; i < files.length; i++) await processFile(i, files[i]);
        toast({ title: "Importação Finalizada" }); onComplete();
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl bg-primary/5 hover:bg-primary/10 transition-colors group">
                <FileUp className="h-12 w-12 text-primary/40 group-hover:text-primary mb-4" />
                <div className="text-center mb-6"><p className="font-bold text-sm uppercase">Arraste os Históricos (PDF)</p></div>
                <Button onClick={() => fileInputRef.current?.click()} disabled={isImporting} size="lg">{isImporting ? <Loader2 className="animate-spin" /> : <Upload className="mr-2 h-4 w-4" />} Selecionar Ficheiros</Button>
                <input type="file" ref={fileInputRef} className="hidden" accept=".pdf" multiple onChange={handleFileChange} />
            </div>
            {queue.length > 0 && (
                <div className="border rounded-xl bg-card shadow-sm divide-y overflow-hidden max-h-80 overflow-y-auto">
                    {queue.map((item, index) => (
                        <div key={index} className="p-4 flex items-center justify-between text-sm hover:bg-muted/30">
                            <div className="flex items-center gap-4 overflow-hidden"><FileText className="h-5 w-5 text-blue-500" /><div className="truncate"><p className="font-bold truncate text-xs uppercase">{item.fileName}</p>{item.studentName && <p className="text-[10px] text-primary font-black uppercase">{item.studentName}</p>}</div></div>
                            <div className="flex items-center gap-3">{item.status === 'parsing' ? <div className="animate-pulse text-[10px] font-bold uppercase text-primary">Lendo...</div> : <Badge variant={item.status === 'done' ? 'default' : 'secondary'}>{item.status}</Badge>}</div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
