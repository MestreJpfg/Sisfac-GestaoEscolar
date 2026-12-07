
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, getDocs, query, doc, deleteDoc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useDebounce } from '@/hooks/use-debounce';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, FileText, Trash2 } from 'lucide-react';
import TranscriptPDFTemplate from './transcript-pdf-template';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Badge } from './ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

export default function TranscriptGenerator() {
    const firestore = useFirestore();
    const { toast } = useToast();

    const [allTranscripts, setAllTranscripts] = useState<any[]>([]);
    const [isLoadingTranscripts, setIsLoadingTranscripts] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingTranscript, setDeletingTranscript] = useState<any | null>(null);

    // Diálogo para Novo Histórico (Pesquisa de Aluno Matriculado)
    const [isNewTranscriptDialogOpen, setIsNewTranscriptDialogOpen] = useState(false);
    const [studentSearchTerm, setStudentSearchTerm] = useState('');
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isSearchingStudents, setIsSearchingStudents] = useState(false);

    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const debouncedStudentSearch = useDebounce(studentSearchTerm, 300);

    // Carregar Históricos Salvos
    useEffect(() => {
        const fetchTranscripts = async () => {
            if (!firestore) return;
            setIsLoadingTranscripts(true);
            try {
                const q = query(collection(firestore, 'transcripts'));
                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setAllTranscripts(data);
            } catch (error) {
                console.error("Error fetching saved transcripts:", error);
                toast({ variant: 'destructive', title: 'Erro ao carregar históricos salvos' });
            } finally {
                setIsLoadingTranscripts(false);
            }
        };
        fetchTranscripts();
    }, [firestore, toast]);

    // Pesquisa de Históricos Salvos
    useEffect(() => {
        if (debouncedSearchTerm.length < 3) {
            setSearchResults([]);
            return;
        }
        const lower = debouncedSearchTerm.toLowerCase();
        setSearchResults(allTranscripts.filter(t => t.nome?.toLowerCase().includes(lower)).slice(0, 5));
    }, [debouncedSearchTerm, allTranscripts]);

    // Carregar Alunos para o Diálogo de Importação
    useEffect(() => {
        if (!isNewTranscriptDialogOpen || !firestore) return;
        
        const fetchStudents = async () => {
            setIsSearchingStudents(true);
            try {
                const q = query(collection(firestore, 'alunos'));
                const snapshot = await getDocs(q);
                setAllStudents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } finally {
                setIsSearchingStudents(false);
            }
        };
        fetchStudents();
    }, [isNewTranscriptDialogOpen, firestore]);

    const studentResults = useMemo(() => {
        if (debouncedStudentSearch.length < 3) return [];
        const lower = debouncedStudentSearch.toLowerCase();
        return allStudents.filter(s => s.nome?.toLowerCase().includes(lower)).slice(0, 5);
    }, [debouncedStudentSearch, allStudents]);

    const handleSelectSavedTranscript = (transcript: any) => {
        setSelectedStudent(transcript);
        setSearchTerm(transcript.nome);
        setSearchResults([]);
        setIsEditing(false);
    };

    const initializeTranscriptData = (student: any) => {
        const anosSeriesTemplate = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];
        let trajectoryData = anosSeriesTemplate.map(serie => ({
            anoSerie: serie,
            anoCivil: '',
            estabelecimento: '',
            municipioUF: '',
            resultado: ''
        }));

        if (student.boletim) {
            Object.keys(student.boletim).forEach(yearStr => {
                const yearData = student.boletim[yearStr];
                if (yearData?.info?.serie) {
                    const rowIndex = anosSeriesTemplate.indexOf(yearData.info.serie);
                    if (rowIndex !== -1) {
                         trajectoryData[rowIndex].anoCivil = yearData.anoCivil || String(yearStr);
                         trajectoryData[rowIndex].estabelecimento = yearData.info.estabelecimento || 'E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES';
                         trajectoryData[rowIndex].municipioUF = yearData.info.municipioUF || 'Fortaleza/CE';
                         trajectoryData[rowIndex].resultado = yearData.info.resultado || 'Aprovado';
                    }
                }
            });
        }
        
        return {
            ...student,
            id: String(student.rm),
            trajectoryData,
            updatedAt: new Date().toISOString()
        };
    };

    const handleImportStudent = (student: any) => {
        // Verifica se já existe um histórico salvo para este aluno
        const existing = allTranscripts.find(t => t.rm === student.rm);
        if (existing) {
            toast({ title: "Histórico já existe", description: "Este aluno já possui um histórico salvo. A abrir o registo existente." });
            handleSelectSavedTranscript(existing);
        } else {
            const transcript = initializeTranscriptData(student);
            setSelectedStudent(transcript);
            setIsEditing(true);
        }
        setIsNewTranscriptDialogOpen(false);
        setStudentSearchTerm('');
    };

    const handleSaveTranscript = async () => {
        if (!firestore || !selectedStudent) return;
        setIsSaving(true);
        try {
            const id = String(selectedStudent.rm);
            const docRef = doc(firestore, 'transcripts', id);
            const saveData = {
                ...selectedStudent,
                id,
                updatedAt: new Date().toISOString()
            };
            
            setDocumentNonBlocking(docRef, saveData, { merge: true });
            
            setAllTranscripts(prev => {
                const filtered = prev.filter(t => t.id !== id);
                return [saveData, ...filtered].sort((a,b) => a.nome.localeCompare(b.nome));
            });

            toast({ title: "Histórico Guardado", description: "O documento foi salvo no banco de dados." });
            setIsEditing(false);
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao salvar histórico" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteTranscript = async () => {
        if (!firestore || !deletingTranscript) return;
        try {
            await deleteDoc(doc(firestore, 'transcripts', deletingTranscript.id));
            setAllTranscripts(prev => prev.filter(t => t.id !== deletingTranscript.id));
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
        if (!selectedStudent) return;
        const wasEditing = isEditing;
        if (wasEditing) {
            toast({ title: "Modo de Edição Ativo", description: "Guarde as alterações antes de gerar o PDF." });
            return;
        }
        setIsGenerating(true);
        const transcriptElement = document.getElementById('transcript-page');
        const certificateElement = document.getElementById('certificate-page-wrapper');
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
            if (certificateElement) {
                const certificateCanvas = await html2canvas(certificateElement, { scale: 2, useCORS: true });
                const certificateImgData = certificateCanvas.toDataURL('image/jpeg', 0.98);
                pdf.addPage([297, 210], 'l');
                pdf.addImage(certificateImgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
            }
            pdf.save(`Historico_${selectedStudent.nome.replace(/\s+/g, '_')}.pdf`);
        } catch (error) {
            console.error("Error generating PDF:", error);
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
                        <CardDescription>
                            Consulte, edite ou emita a 2ª via de históricos preparados anteriormente.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                                placeholder="Nome do aluno (mínimo 3 letras)..."
                                className="pl-10"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                disabled={isLoadingTranscripts}
                            />
                            {isLoadingTranscripts && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin" />}
                            {searchResults.length > 0 && (
                                <Card className="absolute z-50 w-full mt-1 shadow-xl">
                                    <CardContent className="p-2 max-h-60 overflow-y-auto">
                                        {searchResults.map(s => (
                                            <div key={s.id} className="flex justify-between items-center p-2 hover:bg-accent rounded-md cursor-pointer group">
                                                <div className="flex-1" onMouseDown={() => handleSelectSavedTranscript(s)}>
                                                    <p className="font-bold text-sm">{s.nome}</p>
                                                    <p className="text-[10px] text-muted-foreground">Última atualização: {new Date(s.updatedAt).toLocaleDateString()}</p>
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
                    <CardHeader>
                        <CardTitle className="text-base">Acções Rápidas</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        <Button className="w-full justify-start" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}>
                            <UserPlus className="mr-2 h-4 w-4" /> Importar Aluno Matriculado
                        </Button>
                        <Button className="w-full justify-start" variant="outline" onClick={() => {
                            const rm = `AVULSO_${Date.now()}`;
                            setSelectedStudent({
                                id: rm,
                                rm: rm, 
                                nome: '', 
                                data_nascimento: '', 
                                trajectoryData: Array.from({ length: 9 }, (_, i) => ({ 
                                    anoSerie: `${i + 1}º ANO`, 
                                    anoCivil: '', 
                                    estabelecimento: '', 
                                    municipioUF: '', 
                                    resultado: '' 
                                })), 
                                boletim: {}
                            });
                            setIsEditing(true);
                        }}>
                            <FileText className="mr-2 h-4 w-4" /> Criar Histórico Avulso
                        </Button>
                    </CardContent>
                </Card>
            </div>

            {selectedStudent && (
                 <Card className="animate-in fade-in slide-in-from-bottom-2">
                    <CardHeader className="border-b bg-muted/30">
                        <div className="flex justify-between items-center flex-wrap gap-4">
                            <div className="flex items-center gap-3">
                                <Badge className="h-6">{(selectedStudent.id || '').startsWith('AVULSO') ? 'AVULSO' : 'SALVO'}</Badge>
                                <div>
                                    <CardTitle className="text-lg">{selectedStudent.nome || "Novo Documento"}</CardTitle>
                                    <p className="text-xs text-muted-foreground">RM: {selectedStudent.rm}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {isEditing ? (
                                    <>
                                        <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                                            <X className="mr-2 h-4 w-4" /> Parar Edição
                                        </Button>
                                        <Button size="sm" onClick={handleSaveTranscript} disabled={isSaving}>
                                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                            Guardar Histórico
                                        </Button>
                                    </>
                                ) : (
                                     <>
                                        <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
                                            <Edit className="mr-2 h-4 w-4" /> Editar Dados
                                        </Button>
                                        <Button size="sm" onClick={handleGeneratePDF} disabled={isGenerating}>
                                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4"/>}
                                            Gerar PDF
                                        </Button>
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
                                    onStudentChange={onStudentChange || setSelectedStudent}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Diálogo de Importação de Aluno */}
            <Dialog open={isNewTranscriptDialogOpen} onOpenChange={setIsNewTranscriptDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Novo Histórico de Aluno</DialogTitle>
                        <DialogDescription>Selecione um aluno matriculado para importar os seus dados básicos e notas.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                                placeholder="Pesquisar na base de alunos..." 
                                className="pl-9"
                                value={studentSearchTerm}
                                onChange={(e) => setStudentSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            {studentResults.map(s => (
                                <div 
                                    key={s.id} 
                                    className="flex justify-between items-center p-3 border rounded-md hover:bg-accent cursor-pointer transition-colors"
                                    onClick={() => handleImportStudent(s)}
                                >
                                    <div>
                                        <p className="font-bold text-sm">{s.nome}</p>
                                        <p className="text-[10px] text-muted-foreground">{s.serie} {s.classe} • RM: {s.rm}</p>
                                    </div>
                                    <UserPlus className="h-4 w-4 text-primary" />
                                </div>
                            ))}
                            {studentSearchTerm.length >= 3 && studentResults.length === 0 && (
                                <p className="text-center text-xs text-muted-foreground py-4">Nenhum aluno encontrado.</p>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Confirmação de Exclusão */}
            <AlertDialog open={!!deletingTranscript} onOpenChange={() => setDeletingTranscript(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Eliminar Histórico Salvo?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acção irá remover o histórico de <strong>{deletingTranscript?.nome}</strong> do banco de dados. 
                            Os dados originais do aluno na base de matrículas não serão afectados.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteTranscript} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function onStudentChange(arg0: any): void {
    throw new Error('Function not implemented.');
}
