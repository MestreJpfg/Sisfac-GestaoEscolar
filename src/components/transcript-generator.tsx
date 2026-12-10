
'use client';

import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, doc, deleteDoc, getDocs } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useDebounce } from '@/hooks/use-debounce';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, Trash2, FileUp } from 'lucide-react';
import TranscriptPDFTemplate from './transcript-pdf-template';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from './ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import TranscriptPdfImporter from './transcript-pdf-importer';

const EMPTY_ARRAY: any[] = [];

export default function TranscriptGenerator() {
    const firestore = useFirestore();
    const { toast } = useToast();

    // Consulta estável para evitar loops
    const transcriptsQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'transcripts'));
    }, [firestore]);

    const { data: allTranscripts, isLoading: isLoadingTranscripts } = useCollection(transcriptsQuery);

    const [searchTerm, setSearchTerm] = useState('');
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingTranscript, setDeletingTranscript] = useState<any | null>(null);

    const [isNewTranscriptDialogOpen, setIsNewTranscriptDialogOpen] = useState(false);
    const [isPdfImportDialogOpen, setIsPdfImportDialogOpen] = useState(false);
    const [studentSearchTerm, setStudentSearchTerm] = useState('');
    const [allStudents, setAllStudents] = useState<any[]>(EMPTY_ARRAY);
    const [isSearchingStudents, setIsSearchingStudents] = useState(false);
    
    const fetchAttemptedRef = useRef(false);
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const debouncedStudentSearch = useDebounce(studentSearchTerm, 300);

    // Filtragem síncrona derivada via useMemo
    const searchResults = useMemo(() => {
        const term = debouncedSearchTerm.trim().toLowerCase();
        if (term.length < 3 || !allTranscripts) return EMPTY_ARRAY;
        return allTranscripts.filter(t => 
            (t.nome?.toLowerCase().includes(term) || t.rm?.toLowerCase().includes(term))
        ).slice(0, 5);
    }, [debouncedSearchTerm, allTranscripts]);

    const studentResults = useMemo(() => {
        const term = debouncedStudentSearch.trim().toLowerCase();
        if (term.length < 3 || !allStudents.length) return EMPTY_ARRAY;
        return allStudents.filter(s => s.nome?.toLowerCase().includes(term)).slice(0, 5);
    }, [debouncedStudentSearch, allStudents]);

    useEffect(() => {
        if (!isNewTranscriptDialogOpen || !firestore || fetchAttemptedRef.current) return;
        
        const fetchStudents = async () => {
            fetchAttemptedRef.current = true;
            setIsSearchingStudents(true);
            try {
                const snapshot = await getDocs(collection(firestore, 'alunos'));
                setAllStudents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (err) {
                fetchAttemptedRef.current = false;
            } finally {
                setIsSearchingStudents(false);
            }
        };
        fetchStudents();
    }, [isNewTranscriptDialogOpen, firestore]);

    const handleSelectSavedTranscript = (transcript: any) => {
        setSelectedStudent(transcript);
        setSearchTerm(transcript.nome || '');
        setIsEditing(false);
    };

    const handleSaveTranscript = async () => {
        if (!firestore || !selectedStudent) return;
        setIsSaving(true);
        try {
            const id = String(selectedStudent.rm || selectedStudent.id);
            const docRef = doc(firestore, 'transcripts', id);
            const saveData = { ...selectedStudent, id, updatedAt: new Date().toISOString() };
            setDocumentNonBlocking(docRef, saveData, { merge: true });
            toast({ title: "Histórico Guardado" });
            setIsEditing(false);
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao salvar" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteTranscript = async () => {
        if (!firestore || !deletingTranscript) return;
        try {
            await deleteDoc(doc(firestore, 'transcripts', deletingTranscript.id));
            if (selectedStudent?.id === deletingTranscript.id) {
                setSelectedStudent(null);
                setSearchTerm('');
            }
            toast({ title: "Histórico Eliminado" });
        } catch (err) {
            toast({ variant: 'destructive', title: "Erro ao eliminar" });
        } finally {
            setDeletingTranscript(null);
        }
    };

    const handleGeneratePDF = async () => {
        if (!selectedStudent || isEditing) return;
        setIsGenerating(true);
        const transcriptElement = document.getElementById('transcript-page');
        if (!transcriptElement) {
            setIsGenerating(false);
            return;
        }
        try {
            const transcriptCanvas = await html2canvas(transcriptElement, { scale: 2, useCORS: true });
            const transcriptImgData = transcriptCanvas.toDataURL('image/jpeg', 0.98);
            const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const transcriptImgProps = pdf.getImageProperties(transcriptImgData);
            const transcriptImgHeight = (transcriptImgProps.height * pdfWidth) / transcriptImgProps.width;
            pdf.addImage(transcriptImgData, 'JPEG', 0, 0, pdfWidth, transcriptImgHeight);
            pdf.save(`Historico_${selectedStudent.nome.replace(/\s+/g, '_')}.pdf`);
        } catch (error) {
            toast({ variant: "destructive", title: "Erro ao Gerar PDF" });
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="md:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <History className="h-5 w-5 text-primary" />
                            Pesquisar Históricos Guardados
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                                placeholder="Nome do aluno ou RM..."
                                className="pl-10"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            {isLoadingTranscripts && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin text-primary" />}
                            
                            {searchResults.length > 0 && (
                                <Card className="absolute z-50 w-full mt-1 shadow-xl">
                                    <CardContent className="p-2 max-h-60 overflow-y-auto">
                                        {searchResults.map(s => (
                                            <div key={s.id} className="flex justify-between items-center p-3 hover:bg-accent rounded-md cursor-pointer group" onMouseDown={() => handleSelectSavedTranscript(s)}>
                                                <div className="flex-1">
                                                    <p className="font-bold text-sm">{s.nome}</p>
                                                    <p className="text-[10px] text-muted-foreground">RM: {s.rm} • {s.updatedAt ? `Última edição: ${new Date(s.updatedAt).toLocaleDateString()}` : 'Sem data'}</p>
                                                </div>
                                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100" onMouseDown={(e) => { e.stopPropagation(); setDeletingTranscript(s); }}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}
                                    </CardContent>
                                </Card>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-primary/5 border-primary/20">
                    <CardHeader><CardTitle className="text-base">Acções</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        <Button className="w-full justify-start" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}><UserPlus className="mr-2 h-4 w-4" /> Criar Manualmente</Button>
                        <Button className="w-full justify-start" variant="outline" onClick={() => setIsPdfImportDialogOpen(true)}><FileUp className="mr-2 h-4 w-4" /> Importar de PDF (IA)</Button>
                    </CardContent>
                </Card>
            </div>

            {selectedStudent ? (
                 <Card className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <CardHeader className="border-b bg-muted/30">
                        <div className="flex justify-between items-center flex-wrap gap-4">
                            <div className="flex items-center gap-3">
                                <Badge className="h-6 bg-primary">HISTÓRICO</Badge>
                                <CardTitle className="text-lg">{selectedStudent.nome}</CardTitle>
                            </div>
                            <div className="flex items-center gap-2">
                                {isEditing ? (
                                    <Button size="sm" onClick={handleSaveTranscript} disabled={isSaving}>
                                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Gravar Alterações
                                    </Button>
                                ) : (
                                     <>
                                        <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}><Edit className="mr-2 h-4 w-4" /> Editar</Button>
                                        <Button size="sm" onClick={handleGeneratePDF} disabled={isGenerating}>
                                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4"/>} Gerar PDF
                                        </Button>
                                     </>
                                )}
                                <Button variant="ghost" size="icon" onClick={() => { setSelectedStudent(null); setSearchTerm(''); }}><X className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0 overflow-auto flex justify-center bg-gray-100 py-8 min-h-[600px]">
                        <TranscriptPDFTemplate student={selectedStudent} isEditing={isEditing} onStudentChange={setSelectedStudent} />
                    </CardContent>
                </Card>
            ) : (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground border-2 border-dashed rounded-lg bg-card/30">
                    <Search className="h-16 w-16 mb-4 opacity-10" />
                    <h3 className="text-lg font-semibold">Inicie um Histórico</h3>
                    <p className="text-sm">Pesquise um histórico guardado ou crie um novo para começar.</p>
                </div>
            )}

            <Dialog open={isNewTranscriptDialogOpen} onOpenChange={setIsNewTranscriptDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader><DialogTitle>Criar Novo Histórico</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <Input placeholder="Pesquisar aluno ativo..." value={studentSearchTerm} onChange={(e) => setStudentSearchTerm(e.target.value)} />
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                            {isSearchingStudents ? (
                                <div className="flex justify-center p-4"><Loader2 className="animate-spin text-primary" /></div>
                            ) : studentResults.map(s => (
                                <div key={s.id} className="flex justify-between items-center p-3 border rounded-md hover:bg-accent cursor-pointer" onClick={() => { setSelectedStudent(s); setIsNewTranscriptDialogOpen(false); setSearchTerm(s.nome); }}>
                                    <div>
                                        <p className="font-bold text-sm">{s.nome}</p>
                                        <p className="text-xs text-muted-foreground">RM: {s.rm} • {s.serie} {s.classe}</p>
                                    </div>
                                    <UserPlus className="h-4 w-4 text-primary" />
                                </div>
                            ))}
                            {studentSearchTerm.length >= 3 && studentResults.length === 0 && !isSearchingStudents && (
                                <p className="text-center text-sm text-muted-foreground py-4">Nenhum aluno encontrado.</p>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isPdfImportDialogOpen} onOpenChange={setIsPdfImportDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <TranscriptPdfImporter onComplete={() => setIsPdfImportDialogOpen(false)} />
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!deletingTranscript} onOpenChange={setDeletingTranscript(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Eliminar Histórico?</AlertDialogTitle>
                        <AlertDialogDescription>Esta ação apagará permanentemente o histórico de <strong>{deletingTranscript?.nome}</strong>. Não é possível reverter.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteTranscript} className="bg-destructive hover:bg-destructive/90">Confirmar Exclusão</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
