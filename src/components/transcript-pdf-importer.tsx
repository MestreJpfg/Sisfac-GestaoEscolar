'use client';

import { useState, useRef } from 'react';
import { Button } from './ui/button';
import { Loader2, Upload, FileText, CheckCircle2, AlertCircle, FileUp, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import * as pdfjs from 'pdfjs-dist';
import { parseTranscriptPdf, type ParsedTranscript } from '@/ai/flows/parse-transcript-flow';
import { normalizeAcademicString } from '@/lib/academic-utils';
import { Badge } from './ui/badge';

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
            // Chamada ao Genkit Flow
            const parsedData: ParsedTranscript = await parseTranscriptPdf({ text });

            setQueue(prev => prev.map((item, i) => i === index ? { ...item, status: 'saving', studentName: parsedData.nome } : item));

            // Lógica de localização do aluno para evitar duplicados
            let rm = parsedData.rm ? String(parsedData.rm) : null;
            
            if (!rm) {
                // Tenta localizar por nome exato na base de ativos para reaproveitar RM
                const q = query(collection(firestore, 'alunos'), where('nome', '==', parsedData.nome.toUpperCase()));
                const snap = await getDocs(q);
                if (!snap.empty) {
                    rm = snap.docs[0].id;
                } else {
                    rm = `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                }
            }

            // Converter estrutura do AI Flow para o modelo do banco de dados (boletim por anos)
            const boletim: any = {};
            parsedData.grades.forEach(gradeRow => {
                const normalizedDisc = normalizeAcademicString(gradeRow.disciplina);
                
                Object.entries(gradeRow.notas).forEach(([serie, notaStr]) => {
                    if (!notaStr) return;
                    
                    const yearRow = parsedData.trajectoryData.find(t => t.anoSerie === serie);
                    const year = yearRow?.anoCivil || new Date().getFullYear().toString();

                    if (!boletim[year]) {
                        boletim[year] = { 
                            info: { 
                                serie, 
                                estabelecimento: yearRow?.estabelecimento, 
                                municipioUF: yearRow?.municipioUF, 
                                resultado: yearRow?.resultado 
                            }, 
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
            
            // Limpa dados temporários do parser que não vão para o BD
            // @ts-ignore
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

        toast({ title: "Importação Finalizada", description: "A IA processou todos os históricos com sucesso." });
        onComplete();
        
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl bg-primary/5 hover:bg-primary/10 transition-colors group">
                <FileUp className="h-12 w-12 text-primary/40 group-hover:text-primary mb-4 transition-colors" />
                <div className="text-center mb-6">
                    <p className="font-bold text-sm uppercase tracking-wider">Arraste os Históricos (PDF)</p>
                    <p className="text-xs text-muted-foreground">O sistema irá ler as tabelas de notas e trajetórias automaticamente.</p>
                </div>
                <Button onClick={() => fileInputRef.current?.click()} disabled={isImporting} size="lg" className="shadow-lg shadow-primary/20">
                    {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                    Selecionar Ficheiros
                </Button>
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept=".pdf"
                    multiple
                    onChange={handleFileChange}
                />
            </div>

            {queue.length > 0 && (
                <div className="border rounded-xl bg-card shadow-sm divide-y overflow-hidden">
                    <div className="bg-muted/50 p-3 flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Fila de Processamento</span>
                        {isImporting && <Sparkles className="h-3.5 w-3.5 text-primary animate-pulse" />}
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                        {queue.map((item, index) => (
                            <div key={index} className="p-4 flex items-center justify-between text-sm hover:bg-muted/30 transition-colors">
                                <div className="flex items-center gap-4 overflow-hidden">
                                    <div className={cn(
                                        "p-2 rounded-lg",
                                        item.status === 'done' ? "bg-green-100 text-green-600" : 
                                        item.status === 'error' ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600"
                                    )}>
                                        <FileText className="h-5 w-5" />
                                    </div>
                                    <div className="truncate">
                                        <p className="font-bold truncate text-xs uppercase">{item.fileName}</p>
                                        {item.studentName && <p className="text-[10px] text-primary font-black uppercase mt-0.5">{item.studentName}</p>}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                                    {item.status === 'waiting' && <Badge variant="secondary" className="text-[9px] uppercase">Em espera</Badge>}
                                    {item.status === 'parsing' && <div className="flex items-center gap-2 text-primary font-bold text-[10px] uppercase animate-pulse"><Loader2 className="h-3 w-3 animate-spin"/> Lendo...</div>}
                                    {item.status === 'saving' && <div className="flex items-center gap-2 text-orange-600 font-bold text-[10px] uppercase animate-pulse"><FileUp className="h-3 w-3"/> Gravando...</div>}
                                    {item.status === 'done' && <Badge className="bg-green-600 text-white text-[9px] uppercase border-none">Concluído</Badge>}
                                    {item.status === 'error' && <Badge variant="destructive" className="text-[9px] uppercase">Erro</Badge>}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
