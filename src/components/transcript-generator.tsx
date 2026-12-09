'use server';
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
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, FileText, Trash2, FileUp, RefreshCcw } from 'lucide-react';
import TranscriptPDFTemplate from './transcript-pdf-template';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from './ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import TranscriptPdfImporter from './transcript-pdf-importer';

export default function TranscriptGenerator() {
    const firestore = useFirestore();
    const { toast } = useToast();

    // Estado para Históricos Salvos em Tempo Real
    const transcriptsQuery = useMemo(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'transcripts'));
    }, [firestore]);

    const { data: allTranscripts, isLoading: isLoadingTranscripts } = useCollection(transcriptsQuery);

    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingTranscript, setDeletingTranscript] = useState<any | null>(null);

    // Diálogo para Novo Histórico
    const [isNewTranscriptDialogOpen, setIsNewTranscriptDialogOpen] = useState(false);
    const [isPdfImportDialogOpen, setIsPdfImportDialogOpen] = useState(false);
    const [studentSearchTerm, setStudentSearchTerm] = useState('');
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isSearchingStudents, setIsSearchingStudents] = useState(false);

    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const debouncedStudentSearch = useDebounce(studentSearchTerm, 300);

    // Função para buscar as notas mais recentes do boletim oficial do aluno
    const refreshGradesFromBulletin = async (studentData: any) => {
        if (!studentData?.rm || !firestore) return studentData;
        
        try {
            const studentRef = doc(firestore, 'alunos', studentData.rm);
            const studentSnap = await getDoc(studentRef);
            
            if (studentSnap.exists()) {
                const latestStudent = studentSnap.data();
                if (latestDataHasNewGrades(studentData.boletim, latestStudent.boletim)) {
                    toast({
                        title: "Sincronização de Notas",
                        description: "O histórico foi atualizado com as médias mais recentes do boletim ativo."
                    });
                    return {
                        ...studentData,
                        boletim: {
                            ...(studentData.boletim || {}),
                            ...(latestStudent.boletim || {})
                        }
                    };
                }
            }
        } catch (error) {
            console.error("Erro ao sincronizar notas:", error);
        }
        return studentData;
    };

    const latestDataHasNewGrades = (currentBoletim: any, latestBoletim: any) => {
        if (!latestBoletim) return false;
        if (!currentBoletim) return true;
        // Simples verificação de chaves de ano para decidir se houve mudança
        return JSON.stringify(Object.keys(currentBoletim)) !== JSON.stringify(Object.keys(latestBoletim));
    };

    // Pesquisa de Históricos Salvos
    useEffect(() => {
        if (!allTranscripts || debouncedSearchTerm.length < 3) {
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
                const { getDocs } = await import('firebase/firestore');
                const q = query(collection(firestore, 'alunos'));
                const snapshot = await getDocs(q);
                setAllStudents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (err) {
                console.error("Error loading students:", err);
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

    const handleSelectSavedTranscript = async (transcript: any) => {
        // Antes de selecionar, tenta buscar notas atualizadas
        const refreshedTranscript = await refreshGradesFromBulletin(transcript);
        setSelectedStudent(refreshedTranscript);
        setSearchTerm(refreshedTranscript.nome || '');
        setSearchResults([]);
        setIsEditing(false);
    };

    const initializeTranscriptData = (student: any) => {
        const anosSeriesTemplate = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];
        const currentYear = new Date().getFullYear();
        
        let currentSerieIndex = -1;
        if (student.serie) {
            const normalizedSerie = student.serie.toUpperCase().trim();
            currentSerieIndex = anosSeriesTemplate.findIndex(s => normalizedSerie.includes(s) || s.includes(normalizedSerie));
        }

        // Calcular cronograma completo de anos civis baseado na série atual
        let trajectoryData = anosSeriesTemplate.map((serie, index) => {
            let yearValue = '';
            if (currentSerieIndex !== -1) {
                const diff = index - currentSerieIndex;
                yearValue = String(currentYear + diff);
            }

            return {
                anoSerie: serie,
                anoCivil: yearValue,
                estabelecimento: 'E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES',
                municipioUF: 'Fortaleza/CE',
                resultado: 'Aprovado'
            };
        });

        // Tentar preencher dados de estabelecimento se existirem no boletim
        if (student.boletim) {
            Object.keys(student.boletim).forEach(yearStr => {
                const yearData = student.boletim[yearStr];
                if (yearData?.info?.serie) {
                    const serieUpper = yearData.info.serie.toUpperCase();
                    const rowIndex = anosSeriesTemplate.findIndex(s => serieUpper.includes(s));
                    if (rowIndex !== -1) {
                         trajectoryData[rowIndex].anoCivil = String(yearStr);
                         if (yearData.info.estabelecimento) trajectoryData[rowIndex].estabelecimento = yearData.info.estabelecimento;
                         if (yearData.info.municipioUF) trajectoryData[rowIndex].municipioUF = yearData.info.municipioUF;
                         if (yearData.info.resultado) trajectoryData[rowIndex].resultado = yearData.info.resultado;
                    }
                }
            });
        }
        
        return {
            ...student,
            id: String(student.rm || `ID_${Date.now()}`),
            rm: String(student.rm || ''),
            trajectoryData,
            updatedAt: new Date().toISOString()
        };
    };

    const handleImportStudent = (student: any) => {
        const existing = allTranscripts?.find(t => t.rm === student.rm);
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
            const id = String(selectedStudent.rm || selectedStudent.id);
            const docRef = doc(firestore, 'transcripts', id);
            const saveData = {
                ...selectedStudent,
                id,
                updatedAt: new Date().toISOString()
            };
            
            setDocumentNonBlocking(docRef, saveData, { merge: true });
            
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

    const handleEnterEditMode = async () => {
        if (selectedStudent) {
            // Nova checagem de notas ao entrar no modo de edição
            const refreshed = await refreshGradesFromBulletin(selectedStudent);
            setSelectedStudent(refreshed);
        }
        setIsEditing(true);
    };

    const handleGeneratePDF = async () => {
        if (!selectedStudent) return;
        if (isEditing) {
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
                    <CardHeader>
                        <CardTitle className="text-base">Ações Rápidas</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        <Button className="w-full justify-start" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}>
                            <UserPlus className="mr-2 h-4 w-4" /> Importar Aluno Matriculado
                        </Button>
                        <Button className="w-full justify-start" variant="outline" onClick={() => setIsPdfImportDialogOpen(true)}>
                            <FileUp className="mr-2 h-4 w-4" /> Importar Históricos (PDF)
                        </Button>
                        <Button className="w-full justify-start" variant="outline" onClick={() => {
                            const rm = `AVULSO_${Date.now()}`;
                            setSelectedStudent({
                                id: rm,
                                rm: '', 
                                nome: '', 
                                data_nascimento: '', 
                                trajectoryData: Array.from({ length: 9 }, (_, i) => ({ 
                                    anoSerie: `${i + 1}º ANO`, 
                                    anoCivil: '', 
                                    estabelecimento: 'E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES', 
                                    municipioUF: 'Fortaleza/CE', 
                                    resultado: 'Aprovado' 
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
                                    <p className="text-xs text-muted-foreground">RM: {selectedStudent.rm || 'N/A'}</p>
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
                                        <Button variant="secondary" size="sm" onClick={handleEnterEditMode}>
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
                                    onStudentChange={setSelectedStudent}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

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
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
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
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isPdfImportDialogOpen} onOpenChange={setIsPdfImportDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Importar Históricos de PDF</DialogTitle>
                        <DialogDescription>Selecione um ou mais ficheiros PDF gerados anteriormente para recompor o banco de dados.</DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <TranscriptPdfImporter onComplete={() => {}} />
                    </div>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!deletingTranscript} onOpenChange={() => setDeletingTranscript(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Eliminar Histórico Salvo?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta ação irá remover o histórico de <strong>{deletingTranscript?.nome}</strong> do banco de dados. 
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
