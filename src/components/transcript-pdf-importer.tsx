'use client';

import { useState, useRef } from 'react';
import { Button } from './ui/button';
import { Loader2, Upload, FileText, CheckCircle2, AlertCircle, FileUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import * as pdfjs from 'pdfjs-dist';
import { parseTranscriptPdf, type ParsedTranscript } from '@/ai/flows/parse-transcript-flow';
import { normalizeAcademicString } from '@/lib/academic-utils';

// Configuração do worker do PDF.js
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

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
        const pdf = await pdfjs.getDocument(new Uint8Array(arrayBuffer)).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => ('str' in item) ? item.str : '').join(' ');
            fullText += pageText + '\n\n';
        }
        return fullText;
    };

    const processFile = async (index: number, file: File) => {
        if (!firestore) return;

        setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'parsing' } : item));

        try {
            const text = await extractTextFromPdf(file);
            const parsedData: ParsedTranscript = await parseTranscriptPdf({ text });

            setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'saving', studentName: parsedData.nome } : item));

            // Lógica de localização do aluno
            let rm = parsedData.rm ? String(parsedData.rm) : null;
            
            if (!rm) {
                // Tenta localizar por nome em 'alunos'
                const q = query(collection(firestore, 'alunos'), where('nome', '==', parsedData.nome.toUpperCase()));
                const snap = await getDocs(q);
                if (!snap.empty) {
                    rm = snap.docs[0].id;
                } else {
                    rm = `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                }
            }

            // Converter estrutura do Genkit para o modelo do banco
            const boletim: any = {};
            parsedData.grades.forEach(gradeRow => {
                const normalizedDisc = normalizeAcademicString(gradeRow.disciplina);
                
                Object.entries(gradeRow.notas).forEach(([serie, notaStr]) => {
                    if (!notaStr) return;
                    
                    const yearRow = parsedData.trajectoryData.find(t => t.anoSerie === serie);
                    const year = yearRow?.anoCivil || new Date().getFullYear().toString();

                    if (!boletim[year]) {
                        boletim[year] = { 
                            info: { serie, estabelecimento: yearRow?.estabelecimento, municipioUF: yearRow?.municipioUF, resultado: yearRow?.resultado }, 
                            notas: {} 
                        };
                    }
                    
                    const nota = parseFloat(notaStr.replace(',', '.'));
                    if (!isNaN(nota)) {
                        boletim[year].notas[normalizedDisc] = { mediaFinal: nota };
                    }
                });
            });

            const transcriptDoc: any = {
                ...parsedData,
                id: rm,
                rm: rm,
                boletim,
                updatedAt: new Date().toISOString()
            };
            
            // Remove o campo grades que não pertence ao banco
            delete transcriptDoc.grades;

            await setDoc(doc(firestore, 'transcripts', rm), transcriptDoc, { merge: true });

            setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'done' } : item));
        } catch (error: any) {
            console.error("Erro ao importar PDF:", error);
            setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'error', error: error.message } : item));
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        setIsImporting(true);
        const newQueue: ImportStatus[] = files.map(f => ({ fileName: f.name, status: 'waiting' }));
        setQueue(newQueue);

        for (let i = 0; i < files.length; i++) {
            await processFile(i, files[i]);
        }

        toast({ title: "Importação Finalizada", description: "O processamento dos PDFs foi concluído." });
        onComplete();
        
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-4">
                <Button onClick={() => fileInputRef.current?.click()} disabled={isImporting}>
                    {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                    Selecionar PDFs de Históricos
                </Button>
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept=".pdf"
                    multiple
                    onChange={handleFileChange}
                />
                {isImporting && (
                    <Button variant="ghost" size="sm" onClick={() => { setQueue([]); setIsImporting(false); }}>
                        Limpar Lista
                    </Button>
                )}
            </div>

            {queue.length > 0 && (
                <div className="border rounded-lg bg-muted/20 divide-y max-h-80 overflow-y-auto">
                    {queue.map((item, index) => (
                        <div key={index} className="p-3 flex items-center justify-between text-sm">
                            <div className="flex items-center gap-3 overflow-hidden">
                                <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                <div className="truncate">
                                    <p className="font-medium truncate">{item.fileName}</p>
                                    {item.studentName && <p className="text-[10px] text-primary font-bold">{item.studentName}</p>}
                                </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                                {item.status === 'waiting' && <span className="text-muted-foreground italic">Em espera...</span>}
                                {item.status === 'parsing' && <div className="flex items-center gap-2 text-primary animate-pulse"><Loader2 className="h-3 w-3 animate-spin"/> Lendo...</div>}
                                {item.status === 'saving' && <div className="flex items-center gap-2 text-orange-500 animate-pulse"><FileUp className="h-3 w-3"/> Gravando...</div>}
                                {item.status === 'done' && <CheckCircle2 className="h-5 w-5 text-green-600" />}
                                {item.status === 'error' && <AlertCircle className="h-5 w-5 text-destructive" />}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
