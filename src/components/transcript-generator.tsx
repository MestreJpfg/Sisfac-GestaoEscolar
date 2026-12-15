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
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, FileText, Trash2, FileUp, FilePlus, RefreshCcw, Clock, RotateCcw } from 'lucide-react';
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
    const [originalTranscript, setOriginalTranscript] = useState<any | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingTranscript, setDeletingTranscript] = useState<any | null>(null);

    // Diálogos
    const [isNewTranscriptDialogOpen, setIsNewTranscriptDialogOpen] = useState(false);
    const [isPdfImportDialogOpen, setIsPdfImportDialogOpen] = useState(false);
    const [studentSearchTerm, setStudentSearchTerm] = useState('');
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isSearchingStudents, setIsSearchingStudents] = useState(false);

    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const debouncedStudentSearch = useDebounce(studentSearchTerm, 300);

    // Função para buscar as notas mais recentes do boletim oficial do aluno
    const refreshGradesFromBulletin = async (studentData: any) => {
        if (!studentData?.rm || !firestore || studentData.id?.startsWith('AVULSO_')) return studentData;
        
        try {
            const studentRef = doc(firestore, 'alunos', studentData.rm);
            const studentSnap = await getDoc(studentRef);
            
            if (studentSnap.exists()) {
                const latestStudent = studentSnap.data();
                // Merge inteligente: mantém a trajetória manual mas atualiza as notas se houver novas
                return {
                    ...studentData,
                    boletim: {
                        ...(studentData.boletim || {}),
                        ...(latestStudent.boletim || {})
                    }
                };
            }
        } catch (error) {
            console.error("Erro ao sincronizar notas:", error);
        }
        return studentData;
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
        const refreshedTranscript = await refreshGradesFromBulletin(transcript);
        setSelectedStudent(refreshedTranscript);
        setSearchTerm(refreshedTranscript.nome || '');
        setSearchResults([]);
        setIsEditing(false);
    };

    const initializeTrajectoryData = (student: any) => {
        const anosSeriesTemplate = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];
        const currentYear = new Date().getFullYear();
        
        let currentSerieIndex = -1;
        if (student.serie) {
            const normalizedSerie = student.serie.toUpperCase().trim();
            currentSerieIndex = anosSeriesTemplate.findIndex(s => normalizedSerie.includes(s) || s.includes(normalizedSerie));
        }

        let trajectoryData = anosSeriesTemplate.map((serie, index) => {
            let yearValue = '';
            if (currentSerieIndex !== -1) {
                const diff = index - currentSerieIndex;
                const calculatedYear = currentYear + diff;
                if (calculatedYear <= currentYear) {
                    yearValue = String(calculatedYear);
                }
            }

            return {
                anoSerie: serie,
                anoCivil: yearValue,
                estabelecimento: yearValue ? 'E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES' : '',
                municipioUF: yearValue ? 'Fortaleza/CE' : '',
                resultado: yearValue ? 'Aprovado' : ''
            };
        });

        if (student.boletim) {
            Object.keys(student.boletim).forEach(yearStr => {
                const yearData = student.boletim[yearStr];
                if (yearData?.info?.serie) {
                    const serieUpper = yearData.info.serie.toUpperCase();
                    const rowIndex = anosSeriesTemplate.findIndex(s => serieUpper.includes(s));
                    if (rowIndex !== -1) {
                         const yearInt = parseInt(yearStr);
                         if (yearInt <= currentYear) {
                            trajectoryData[rowIndex].anoCivil = String(yearStr);
                         }
                    }
                }
            });
        }
        
        return trajectoryData;
    };

    const handleCreateBlankTranscript = () => {
        const blankStudent = {
            id: `AVULSO_${Date.now()}`,
            nome: '',
            rm: '',
            data_nascimento: '',
            filiacao_1: '',
            filiacao_2: '',
            cpf_aluno: '',
            trajectoryData: [
                "1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"
            ].map(serie => ({
                anoSerie: serie,
                anoCivil: '',
                estabelecimento: '',
                municipioUF: '',
                resultado: ''
            })),
            boletim: {},
            updatedAt: new Date().toISOString()
        };
        setSelectedStudent(blankStudent);
        setOriginalTranscript(JSON.parse(JSON.stringify(blankStudent)));
        setIsEditing(true);
    };

    const handleImportStudent = (student: any) => {
        const existing = allTranscripts?.find(t => t.rm === student.rm);
        if (existing) {
            toast({ title: "Histórico já existe", description: "A carregar registo existente." });
            handleSelectSavedTranscript(existing);
        } else {
            const trajectory = initializeTrajectoryData(student);
            const transcript = {
                ...student,
                id: String(student.rm || `ID_${Date.now()}`),
                rm: String(student.rm || ''),
                trajectoryData: trajectory,
                updatedAt: new Date().toISOString()
            };
            setSelectedStudent(transcript);
            setOriginalTranscript(JSON.parse(JSON.stringify(transcript)));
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
            setOriginalTranscript(null);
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

    const handleEnterEditMode = async () => {
        if (selectedStudent) {
            const refreshed = await refreshGradesFromBulletin(selectedStudent);
            setSelectedStudent(refreshed);
            setOriginalTranscript(JSON.parse(JSON.stringify(refreshed)));
        }
        setIsEditing(true);
    };

    const handleResetTranscript = () => {
        if (originalTranscript) {
            setSelectedStudent(JSON.parse(JSON.stringify(originalTranscript)));
            toast({ title: "Histórico Restaurado", description: "Voltamos ao estado inicial desta edição." });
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
            const transcriptCanvas = await html2canvas(transcriptElement, { 
                scale: 2, 
                useCORS: true,
                logging: false,
                windowWidth: 794,
                windowHeight: 1123
            });
            
            const transcriptImgData = transcriptCanvas.toDataURL('image/jpeg', 0.98);
            const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            
            const transcriptImgProps = pdf.getImageProperties(transcriptImgData);
            const imgWidth = transcriptImgProps.width;
            const imgHeight = transcriptImgProps.height;
            
            const widthRatio = pdfWidth / imgWidth;
            const heightRatio = pdfHeight / imgHeight;
            const ratio = Math.min(widthRatio, heightRatio);
            
            const finalWidth = imgWidth * ratio;
            const finalHeight = imgHeight * ratio;
            
            const marginX = (pdfWidth - finalWidth) / 2;
            const marginY = (pdfHeight - finalHeight) / 2;

            pdf.addImage(transcriptImgData, 'JPEG', marginX, marginY, finalWidth, finalHeight);
            
            const certificateElement = document.getElementById('certificate-page-wrapper');
            if (certificateElement) {
                const certificateCanvas = await html2canvas(certificateElement, { scale: 2, useCORS: true });
                const certificateImgData = certificateCanvas.toDataURL('image/jpeg', 0.98);
                pdf.addPage([297, 210], 'l');
                pdf.addImage(certificateImgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
            }
            
            pdf.save(`Historico_${selectedStudent.nome.replace(/\s+/g, '_')}.pdf`);
            toast({ title: "PDF Gerado com sucesso!" });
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
                <Card className="md:col-span-2 shadow-sm">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2">
                            <History className="h-5 w-5 text-primary" />
                            Pesquisar Históricos Salvos
                        </CardTitle>
                        <CardDescription>Consulte ou edite históricos já preparados em sessões anteriores.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                                placeholder="Digite o nome do aluno para buscar histórico salvo..."
                                className="pl-10 h-11"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            {isLoadingTranscripts && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin text-primary" />}
                            {searchResults.length > 0 && (
                                <Card className="absolute z-50 w-full mt-1 shadow-2xl border-primary/20">
                                    <CardContent className="p-2 max-h-72 overflow-y-auto">
                                        {searchResults.map(s => (
                                            <div key={s.id} className="flex justify-between items-center p-3 hover:bg-primary/5 rounded-md cursor-pointer group border-b last:border-0">
                                                <div className="flex-1" onMouseDown={() => handleSelectSavedTranscript(s)}>
                                                    <p className="font-bold text-sm uppercase">{s.nome}</p>
                                                    <p className="text-[10px] text-muted-foreground flex items-center gap-2">
                                                        <Clock className="h-3 w-3" />
                                                        Atualizado em: {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : 'N/A'}
                                                    </p>
                                                </div>
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-9 w-9 text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-opacity"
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

                <Card className="bg-primary/5 border-primary/20 shadow-sm">
                    <CardHeader className="pb-3"><CardTitle className="text-base">Ações de Criação</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        <Button className="w-full justify-start h-11" variant="outline" onClick={handleCreateBlankTranscript}><FilePlus className="mr-2 h-4 w-4" /> Criar do Zero (Avulso)</Button>
                        <Button className="w-full justify-start h-11" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}><UserPlus className="mr-2 h-4 w-4" /> Importar de Aluno Ativo</Button>
                        <Button className="w-full justify-start h-11" variant="outline" onClick={() => setIsPdfImportDialogOpen(true)}><FileUp className="mr-2 h-4 w-4" /> Processar PDFs (IA)</Button>
                    </CardContent>
                </Card>
            </div>

            {selectedStudent && (
                 <Card className="animate-in fade-in slide-in-from-bottom-4 duration-500 shadow-xl overflow-hidden border-primary/10">
                    <CardHeader className="border-b bg-muted/30 p-6">
                        <div className="flex justify-between items-center flex-wrap gap-4">
                            <div className="flex items-center gap-4">
                                <div className="bg-primary/10 p-3 rounded-xl">
                                    <FileText className="h-6 w-6 text-primary" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedStudent.nome || 'Documento em Branco'}</CardTitle>
                                        <Badge variant={selectedStudent.id?.startsWith('AVULSO_') ? 'secondary' : 'default'} className="h-5 text-[9px] uppercase font-bold">
                                            {selectedStudent.id?.startsWith('AVULSO_') ? 'Avulso' : 'Sincronizado'}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground font-mono">RM: {selectedStudent.rm || 'N/A'} • ID: {selectedStudent.id}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                {isEditing ? (
                                    <>
                                        <Button variant="outline" onClick={handleResetTranscript} className="h-10 px-6 border-orange-200 text-orange-700 hover:bg-orange-50">
                                            <RotateCcw className="mr-2 h-4 w-4" /> Restaurar Original
                                        </Button>
                                        <Button variant="outline" onClick={() => { setIsEditing(false); setOriginalTranscript(null); }} className="h-10 px-6">
                                            <X className="mr-2 h-4 w-4" /> Cancelar
                                        </Button>
                                        <Button size="lg" onClick={handleSaveTranscript} disabled={isSaving} className="h-10 px-8 shadow-lg shadow-primary/20">
                                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                            Guardar Histórico
                                        </Button>
                                    </>
                                ) : (
                                     <>
                                        <Button variant="secondary" onClick={handleEnterEditMode} className="h-10 px-6">
                                            <Edit className="mr-2 h-4 w-4" /> Editar Dados
                                        </Button>
                                        <Button size="lg" onClick={handleGeneratePDF} disabled={isGenerating} className="h-10 px-8 shadow-lg shadow-primary/20">
                                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4"/>} 
                                            Gerar PDF Oficial
                                        </Button>
                                     </>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="p-10 bg-gray-100/50 dark:bg-gray-900/50 overflow-auto flex justify-center min-h-[600px]">
                            <div className="shadow-2xl scale-90 sm:scale-100 origin-top">
                                <TranscriptPDFTemplate student={selectedStudent} isEditing={isEditing} onStudentChange={setSelectedStudent} />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Dialog open={isNewTranscriptDialogOpen} onOpenChange={setIsNewTranscriptDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Importar Aluno da Base</DialogTitle>
                        <DialogDescription>O histórico será inicializado com os dados cadastrais e notas atuais.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Pesquisar por nome ou RM..." className="pl-9" value={studentSearchTerm} onChange={(e) => setStudentSearchTerm(e.target.value)} />
                        </div>
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                            {studentResults.map(s => (
                                <div key={s.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-primary/5 cursor-pointer transition-colors group" onClick={() => handleImportStudent(s)}>
                                    <div>
                                        <p className="font-bold text-sm uppercase group-hover:text-primary">{s.nome}</p>
                                        <p className="text-[10px] text-muted-foreground font-semibold">{s.serie} {s.classe} • {s.turno}</p>
                                    </div>
                                    <UserPlus className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                                </div>
                            ))}
                            {studentSearchTerm.length >= 3 && studentResults.length === 0 && !isSearchingStudents && (
                                <p className="text-center py-4 text-xs text-muted-foreground">Nenhum aluno ativo encontrado.</p>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isPdfImportDialogOpen} onOpenChange={setIsPdfImportDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Importação de Históricos Antigos (IA)</DialogTitle>
                        <DialogDescription>A nossa IA irá ler os PDFs antigos e preencher os campos automaticamente para si.</DialogDescription>
                    </DialogHeader>
                    <div className="py-4"><TranscriptPdfImporter onComplete={() => setIsPdfImportDialogOpen(false)} /></div>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!deletingTranscript} onOpenChange={setDeletingTranscript}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Eliminar Histórico Salvo?</AlertDialogTitle>
                        <AlertDialogDescription>Esta ação removerá permanentemente o rascunho do histórico de <strong>{deletingTranscript?.nome}</strong>. Esta ação não afeta o boletim oficial do aluno.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteTranscript} className="bg-destructive hover:bg-destructive/90 font-bold uppercase text-xs">Confirmar Eliminação</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}