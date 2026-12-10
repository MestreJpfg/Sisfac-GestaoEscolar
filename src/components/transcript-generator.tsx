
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
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, FileText, Trash2, FileUp, FilePlus } from 'lucide-react';
import TranscriptPDFTemplate from './transcript-pdf-template';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from './ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import TranscriptPdfImporter from './transcript-pdf-importer';

const EMPTY_ARRAY: any[] = [];

export default function TranscriptGenerator() {
    const firestore = useFirestore();
    const { toast } = useToast();

    // Estado para Históricos Salvos em Tempo Real
    const transcriptsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'transcripts'));
    }, [firestore]);

    const { data: allTranscripts, isLoading: isLoadingTranscripts } = useCollection(transcriptsQuery);

    // Extrair escolas únicas de todos os históricos para sugestões dinâmicas
    const dynamicSchools = useMemo(() => {
        if (!allTranscripts) return EMPTY_ARRAY;
        const names = new Set<string>();
        allTranscripts.forEach(t => {
            if (t.trajectoryData && Array.isArray(t.trajectoryData)) {
                t.trajectoryData.forEach((row: any) => {
                    if (row.estabelecimento) {
                        names.add(row.estabelecimento.trim());
                    }
                });
            }
        });
        return Array.from(names).sort();
    }, [allTranscripts]);

    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>(EMPTY_ARRAY);
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingTranscript, setDeletingTranscript] = useState<any | null>(null);

    // Diálogos
    const [isNewTranscriptDialogOpen, setIsNewTranscriptDialogOpen] = useState(false);
    const [isPdfImportDialogOpen, setIsPdfImportDialogOpen] = useState(false);
    const [studentSearchTerm, setStudentSearchTerm] = useState('');
    const [allStudents, setAllStudents] = useState<any[]>(EMPTY_ARRAY);
    const [isSearchingStudents, setIsSearchingStudents] = useState(false);

    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const debouncedStudentSearch = useDebounce(studentSearchTerm, 300);

    // Pesquisa de Históricos Salvos
    useEffect(() => {
        if (!allTranscripts || debouncedSearchTerm.length < 3) {
            if (searchResults.length > 0) setSearchResults(EMPTY_ARRAY);
            return;
        }
        const lower = debouncedSearchTerm.toLowerCase();
        const filtered = allTranscripts.filter(t => t.nome?.toLowerCase().includes(lower)).slice(0, 5);
        
        // Só atualiza se o resultado for diferente para evitar loops (compara apenas IDs)
        const currentIds = searchResults.map(r => r.id).join(',');
        const filteredIds = filtered.map(r => r.id).join(',');
        
        if (currentIds !== filteredIds) {
            setSearchResults(filtered);
        }
    }, [debouncedSearchTerm, allTranscripts]); // Removido searchResults das dependências

    // Carregar Alunos para o Diálogo de Importação
    useEffect(() => {
        if (!isNewTranscriptDialogOpen || !firestore) return;
        
        const fetchStudents = async () => {
            setIsSearchingStudents(true);
            try {
                const { getDocs } = await import('firebase/firestore');
                const q = query(collection(firestore, 'alunos'));
                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
                setAllStudents(data);
            } catch (err) {
                console.error("Error loading students:", err);
            } finally {
                setIsSearchingStudents(false);
            }
        };
        fetchStudents();
    }, [isNewTranscriptDialogOpen, firestore]);

    const studentResults = useMemo(() => {
        if (debouncedStudentSearch.length < 3) return EMPTY_ARRAY;
        const lower = debouncedStudentSearch.toLowerCase();
        return allStudents.filter(s => s.nome?.toLowerCase().includes(lower)).slice(0, 5);
    }, [debouncedStudentSearch, allStudents]);

    const handleSelectSavedTranscript = async (transcript: any) => {
        setSelectedStudent(transcript);
        setSearchTerm(transcript.nome || '');
        setSearchResults(EMPTY_ARRAY);
        setIsEditing(false);
    };

    const handleSaveTranscript = async () => {
        if (!firestore || !selectedStudent) return;
        setIsSaving(true);
        try {
            const id = String(selectedStudent.rm || selectedStudent.id);
            const docRef = doc(firestore, 'transcripts', id);
            const saveData = {
                ...selectedStudent,
                id,
                updatedAt: new Date().toISOString()
            };
            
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
        } catch (error) {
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
            
            const certificateElement = document.getElementById('certificate-page-wrapper');
            if (certificateElement) {
                const certificateCanvas = await html2canvas(certificateElement, { scale: 2, useCORS: true });
                const certificateImgData = certificateCanvas.toDataURL('image/jpeg', 0.98);
                pdf.addPage([297, 210], 'l');
                pdf.addImage(certificateImgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
            }
            
            pdf.save(`Historico_${selectedStudent.nome.replace(/\s+/g, '_')}.pdf`);
        } catch (error) {
            console.error("Erro ao Gerar PDF:", error);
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
                            Pesquisar Históricos Salvos
                        </CardTitle>
                        <CardDescription>Consulte ou edite históricos já preparados.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                                placeholder="Nome do aluno..."
                                className="pl-10"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            {isLoadingTranscripts && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin" />}
                            {searchResults.length > 0 && (
                                <Card className="absolute z-50 w-full mt-1 shadow-xl">
                                    <CardContent className="p-2 max-h-60 overflow-y-auto">
                                        {searchResults.map(s => (
                                            <div key={s.id} className="flex justify-between items-center p-2 hover:bg-accent rounded-md cursor-pointer group">
                                                <div className="flex-1" onMouseDown={() => handleSelectSavedTranscript(s)}>
                                                    <p className="font-bold text-sm">{s.nome}</p>
                                                    <p className="text-[10px] text-muted-foreground">Atualizado em: {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : 'N/A'}</p>
                                                </div>
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                                    onMouseDown={(e) => { e.stopPropagation(); setDeletingTranscript(s); }}
                                                >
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
                    <CardHeader><CardTitle className="text-base">Ações Rápidas</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        <Button className="w-full justify-start" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}><UserPlus className="mr-2 h-4 w-4" /> Importar Aluno</Button>
                        <Button className="w-full justify-start" variant="outline" onClick={() => setIsPdfImportDialogOpen(true)}><FileUp className="mr-2 h-4 w-4" /> Importar PDFs</Button>
                    </CardContent>
                </Card>
            </div>

            {selectedStudent && (
                 <Card className="animate-in fade-in slide-in-from-bottom-2">
                    <CardHeader className="border-b bg-muted/30">
                        <div className="flex justify-between items-center flex-wrap gap-4">
                            <div className="flex items-center gap-3">
                                <Badge className="h-6">HISTÓRICO</Badge>
                                <div><CardTitle className="text-lg">{selectedStudent.nome || 'Histórico Sem Nome'}</CardTitle><p className="text-xs text-muted-foreground">RM: {selectedStudent.rm || 'N/A'}</p></div>
                            </div>
                            <div className="flex items-center gap-2">
                                {isEditing ? (
                                    <>
                                        <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}><X className="mr-2 h-4 w-4" /> Cancelar</Button>
                                        <Button size="sm" onClick={handleSaveTranscript} disabled={isSaving}>{isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Guardar</Button>
                                    </>
                                ) : (
                                     <>
                                        <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}><Edit className="mr-2 h-4 w-4" /> Editar</Button>
                                        <Button size="sm" onClick={handleGeneratePDF} disabled={isGenerating}>{isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4"/>} PDF</Button>
                                     </>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="p-6 bg-gray-200 overflow-auto flex justify-center">
                            <div className="shadow-2xl">
                                <TranscriptPDFTemplate 
                                    student={selectedStudent} 
                                    isEditing={isEditing} 
                                    onStudentChange={setSelectedStudent} 
                                    extraSchools={dynamicSchools}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Dialog open={isNewTranscriptDialogOpen} onOpenChange={setIsNewTranscriptDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader><DialogTitle>Importar Aluno</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <Input placeholder="Pesquisar aluno..." className="pl-9" value={studentSearchTerm} onChange={(e) => setStudentSearchTerm(e.target.value)} />
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                            {studentResults.map(s => (
                                <div key={s.id} className="flex justify-between items-center p-3 border rounded-md hover:bg-accent cursor-pointer" onClick={() => { setSelectedStudent(s); setIsNewTranscriptDialogOpen(false); }}>
                                    <div><p className="font-bold text-sm">{s.nome}</p><p className="text-[10px] text-muted-foreground">{s.serie} {s.classe}</p></div>
                                    <UserPlus className="h-4 w-4 text-primary" />
                                </div>
                            ))}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isPdfImportDialogOpen} onOpenChange={setIsPdfImportDialogOpen}>
                <DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Importar PDFs</DialogTitle></DialogHeader>
                    <div className="py-4"><TranscriptPdfImporter onComplete={() => {}} /></div>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!deletingTranscript} onOpenChange={setDeletingTranscript(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Eliminar Histórico?</AlertDialogTitle><AlertDialogDescription>Esta ação removerá o histórico de <strong>{deletingTranscript?.nome}</strong> do banco de dados.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={handleDeleteTranscript} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
