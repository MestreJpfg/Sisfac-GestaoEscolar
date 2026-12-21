'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, doc, deleteDoc, getDoc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useDebounce } from '@/hooks/use-debounce';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, FileText, Trash2, FileUp, FilePlus, Clock, GraduationCap } from 'lucide-react';
import TranscriptPDFTemplate from './transcript-pdf-template';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from './ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import TranscriptPdfImporter from './transcript-pdf-importer';

export default function TranscriptGenerator() {
    const firestore = useFirestore();
    const { toast } = useToast();

    const transcriptsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'transcripts'));
    }, [firestore]);

    const { data: allTranscripts, isLoading: isLoadingTranscripts } = useCollection(transcriptsQuery);

    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [iaSnapshot, setIaSnapshot] = useState<any | null>(null); 
    const [isGenerating, setIsGenerating] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingTranscript, setDeletingTranscript] = useState<any | null>(null);

    const [isNewTranscriptDialogOpen, setIsNewTranscriptDialogOpen] = useState(false);
    const [isPdfImportDialogOpen, setIsPdfImportDialogOpen] = useState(false);
    const [studentSearchTerm, setStudentSearchTerm] = useState('');
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isSearchingStudents, setIsSearchingStudents] = useState(false);

    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const debouncedStudentSearch = useDebounce(studentSearchTerm, 300);

    useEffect(() => {
        if (!allTranscripts || debouncedSearchTerm.length < 3) {
            setSearchResults([]); return;
        }
        const lower = debouncedSearchTerm.toLowerCase();
        setSearchResults(allTranscripts.filter(t => t.nome?.toLowerCase().includes(lower)).slice(0, 5));
    }, [debouncedSearchTerm, allTranscripts]);

    useEffect(() => {
        if (!isNewTranscriptDialogOpen || !firestore) return;
        const fetchStudents = async () => {
            setIsSearchingStudents(true);
            try {
                const { getDocs } = await import('firebase/firestore');
                const q = query(collection(firestore, 'alunos'));
                const snapshot = await getDocs(q);
                setAllStudents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (err) { console.error(err); } finally { setIsSearchingStudents(false); }
        };
        fetchStudents();
    }, [isNewTranscriptDialogOpen, firestore]);

    const studentResults = useMemo(() => {
        if (debouncedStudentSearch.length < 3) return [];
        const lower = debouncedStudentSearch.toLowerCase();
        return allStudents.filter(s => s.nome?.toLowerCase().includes(lower)).slice(0, 5);
    }, [debouncedStudentSearch, allStudents]);

    const handleSelectSavedTranscript = async (transcript: any) => {
        setSelectedStudent(transcript); setSearchTerm(transcript.nome || '');
        setSearchResults([]); setIsEditing(false); setIaSnapshot(null);
    };

    const handleGeneratePDF = async (type: 'transcript' | 'conclusion') => {
        if (!selectedStudent || isEditing) return;
        setIsGenerating(type);
        const container = document.createElement('div');
        container.style.position = 'absolute'; container.style.left = '-9999px'; container.style.top = '0';
        document.body.appendChild(container);
        const elementToRender = document.createElement('div');
        container.appendChild(elementToRender);
        try {
            const { default: jsPDF } = await import('jspdf');
            const { default: html2canvas } = await import('html2canvas');
            const { default: TranscriptPDFTemplateComp } = await import('./transcript-pdf-template');
            const { default: StudentConclusionCertificate } = await import('./student-conclusion-certificate');
            
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(elementToRender));
            const component = type === 'transcript' ? <TranscriptPDFTemplateComp student={selectedStudent} /> : <StudentConclusionCertificate student={selectedStudent} />;
            await new Promise<void>(resolve => { reactRoot.render(component); setTimeout(resolve, 1000); });

            const canvas = await html2canvas(elementToRender, { scale: 3, useCORS: true, logging: false });
            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            const pdf = new jsPDF({ orientation: type === 'conclusion' ? 'l' : 'p', unit: 'mm', format: 'a4' });
            pdf.addImage(imgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
            pdf.save(`${type === 'transcript' ? 'Historico' : 'Certificado'}_${selectedStudent.nome.replace(/\s+/g, '_')}.pdf`);
            reactRoot.unmount();
            toast({ title: "PDF Gerado com sucesso!" });
        } catch (error) { toast({ variant: "destructive", title: "Erro ao Gerar PDF" });
        } finally { document.body.removeChild(container); setIsGenerating(null); }
    };

    const handleSaveTranscript = async () => {
        if (!firestore || !selectedStudent) return;
        setIsSaving(true);
        try {
            const id = String(selectedStudent.rm || selectedStudent.id);
            const docRef = doc(firestore, 'transcripts', id);
            setDocumentNonBlocking(docRef, { ...selectedStudent, id, updatedAt: new Date().toISOString() }, { merge: true });
            toast({ title: "Histórico Guardado" });
            setIsEditing(false); setIaSnapshot(null);
        } catch (error) { toast({ variant: 'destructive', title: "Erro ao salvar" });
        } finally { setIsSaving(false); }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="md:col-span-2 shadow-sm">
                    <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2"><History className="h-5 w-5 text-primary" /> Pesquisar Históricos</CardTitle></CardHeader>
                    <CardContent><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" /><Input placeholder="Nome do aluno..." className="pl-10 h-11" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                    {searchResults.length > 0 && (<Card className="absolute z-50 w-full mt-1 shadow-2xl border-primary/20"><CardContent className="p-2 max-h-72 overflow-y-auto">{searchResults.map(s => (
                        <div key={s.id} className="flex justify-between items-center p-3 hover:bg-primary/5 rounded-md cursor-pointer border-b last:border-0" onMouseDown={() => handleSelectSavedTranscript(s)}>
                            <div className="flex-1"><p className="font-bold text-sm uppercase">{s.nome}</p><p className="text-[10px] text-muted-foreground flex items-center gap-2"><Clock className="h-3 w-3" /> {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : 'N/A'}</p></div>
                            <Button variant="ghost" size="icon" onMouseDown={(e) => { e.stopPropagation(); setDeletingTranscript(s); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>))}</CardContent></Card>)}</div></CardContent>
                </Card>
                <Card className="bg-primary/5 border-primary/20 shadow-sm">
                    <CardHeader className="pb-3"><CardTitle className="text-base">Criação</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        <Button className="w-full justify-start h-11" variant="outline" onClick={() => setSelectedStudent({ id: `AVULSO_${Date.now()}`, nome: '', rm: '', trajectoryData: ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"].map(s => ({ anoSerie: s, anoCivil: '', estabelecimento: '', municipioUF: '', resultado: '' })), boletim: {}, updatedAt: new Date().toISOString() })}><FilePlus className="mr-2 h-4 w-4" /> Criar Avulso</Button>
                        <Button className="w-full justify-start h-11" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}><UserPlus className="mr-2 h-4 w-4" /> Importar Ativo</Button>
                        <Button className="w-full justify-start h-11" variant="outline" onClick={() => setIsPdfImportDialogOpen(true)}><FileUp className="mr-2 h-4 w-4" /> Processar PDFs (IA)</Button>
                    </CardContent>
                </Card>
            </div>
            {selectedStudent && (
                 <Card className="animate-in fade-in slide-in-from-bottom-4 duration-500 shadow-xl overflow-hidden border-primary/10">
                    <CardHeader className="border-b bg-muted/30 p-6"><div className="flex justify-between items-center flex-wrap gap-4"><div className="flex items-center gap-4"><div className="bg-primary/10 p-3 rounded-xl"><FileText className="h-6 w-6 text-primary" /></div><div><div className="flex items-center gap-2"><CardTitle className="text-xl font-black uppercase tracking-tight">{selectedStudent.nome || 'Novo Documento'}</CardTitle><Badge variant={selectedStudent.id?.startsWith('AVULSO_') ? 'secondary' : 'default'} className="h-5 text-[9px] uppercase font-bold">{selectedStudent.id?.startsWith('AVULSO_') ? 'Avulso' : 'Sincronizado'}</Badge></div><p className="text-xs text-muted-foreground font-mono">RM: {selectedStudent.rm || 'N/A'}</p></div></div><div className="flex items-center gap-3">
                        {isEditing ? (<><Button variant="outline" onClick={() => setIsEditing(false)}>Cancelar</Button><Button onClick={handleSaveTranscript} disabled={isSaving}>{isSaving ? <Loader2 className="animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Guardar</Button></>) : (<><Button variant="secondary" onClick={() => setIsEditing(true)}>Editar</Button><DropdownMenu><DropdownMenuTrigger asChild><Button size="lg">{isGenerating ? <Loader2 className="animate-spin" /> : <Download className="mr-2 h-4 w-4"/>} Gerar</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => handleGeneratePDF('transcript')}><FileText className="mr-2 h-4 w-4" /> Histórico Escolar</DropdownMenuItem><DropdownMenuItem onClick={() => handleGeneratePDF('conclusion')}><GraduationCap className="mr-2 h-4 w-4" /> Certificado Conclusão</DropdownMenuItem></DropdownMenuContent></DropdownMenu></>)}
                    </div></div></CardHeader>
                    <CardContent className="p-0"><div className="p-10 bg-gray-100/50 dark:bg-gray-900/50 overflow-auto flex justify-center"><div className="shadow-2xl scale-90 sm:scale-100 origin-top bg-white"><TranscriptPDFTemplate student={selectedStudent} isEditing={isEditing} onStudentChange={setSelectedStudent} onIaAction={() => setIaSnapshot(JSON.parse(JSON.stringify(selectedStudent)))} onUndoIA={() => { if(iaSnapshot){ setSelectedStudent(iaSnapshot); setIaSnapshot(null); } }} canUndo={!!iaSnapshot} /></div></div></CardContent>
                </Card>
            )}
            <Dialog open={isNewTranscriptDialogOpen} onOpenChange={setIsNewTranscriptDialogOpen}>
                <DialogContent><DialogHeader><DialogTitle>Importar Aluno</DialogTitle></DialogHeader><div className="space-y-4 py-4"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Pesquisar..." value={studentSearchTerm} onChange={(e) => setStudentSearchTerm(e.target.value)} /></div><div className="space-y-2 max-h-60 overflow-y-auto">{studentResults.map(s => (<div key={s.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-primary/5 cursor-pointer" onClick={() => { handleSelectSavedTranscript({ ...s, trajectoryData: ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"].map(ser => ({ anoSerie: ser, anoCivil: '', estabelecimento: '', municipioUF: '', resultado: '' })) }); setIsNewTranscriptDialogOpen(false); }}><p className="font-bold text-sm uppercase">{s.nome}</p><UserPlus className="h-4 w-4" /></div>))}</div></div></DialogContent>
            </Dialog>
            <Dialog open={isPdfImportDialogOpen} onOpenChange={setIsPdfImportDialogOpen}><DialogContent><DialogHeader><DialogTitle>Processar PDFs (IA)</DialogTitle></DialogHeader><TranscriptPdfImporter onComplete={() => setIsPdfImportDialogOpen(false)} /></DialogContent></Dialog>
            <AlertDialog open={!!deletingTranscript} onOpenChange={setDeletingTranscript}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Eliminar Histórico?</AlertDialogTitle></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={async () => { if(!firestore)return; await deleteDoc(doc(firestore, 'transcripts', deletingTranscript.id)); setDeletingTranscript(null); setSelectedStudent(null); setSearchTerm(''); }} className="bg-destructive">Sim, Eliminar</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
        </div>
    );
}
