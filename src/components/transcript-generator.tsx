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
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, FileText, Trash2, FileUp, FilePlus, Clock, RotateCcw, GraduationCap } from 'lucide-react';
import TranscriptPDFTemplate from './transcript-pdf-template';
import StudentConclusionCertificate from './student-conclusion-certificate';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from './ui/badge';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from '@/components/ui/alert-dialog';
import TranscriptPdfImporter from './transcript-pdf-importer';
import { normalizeAcademicString } from '@/lib/academic-utils';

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
    const [iaSnapshot, setIaSnapshot] = useState<any | null>(null); 
    const [isGenerating, setIsGenerating] = useState<string | null>(null);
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

    const refreshGradesFromBulletin = async (studentData: any) => {
        if (!studentData?.rm || !firestore || studentData.id?.startsWith('AVULSO_')) return studentData;
        try {
            const studentRef = doc(firestore, 'alunos', studentData.rm);
            const studentSnap = await getDoc(studentRef);
            if (studentSnap.exists()) {
                const latestStudent = studentSnap.data();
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

    useEffect(() => {
        if (!allTranscripts || debouncedSearchTerm.length < 3) {
            setSearchResults([]);
            return;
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
        setIaSnapshot(null);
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
            manualObservations: '',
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
        setIsEditing(true);
        setIaSnapshot(null);
    };

    const handleImportStudent = (student: any) => {
        const existing = allTranscripts?.find(t => t.rm === student.rm);
        if (existing) {
            handleSelectSavedTranscript(existing);
        } else {
            const currentYearNum = new Date().getFullYear();
            const anosSeriesTemplate = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];
            
            const currentSerieNorm = (student.serie || '').trim().toUpperCase();
            const serieIndex = anosSeriesTemplate.findIndex(s => currentSerieNorm.includes(s));

            const trajectory = anosSeriesTemplate.map((serie, index) => {
                let anoCivil = '';
                // Preenchimento APENAS retroativo para evitar anos futuros inexistentes
                if (serieIndex !== -1 && index <= serieIndex) {
                    const diff = index - serieIndex;
                    anoCivil = String(currentYearNum + diff);
                }

                return {
                    anoSerie: serie,
                    anoCivil: anoCivil,
                    estabelecimento: anoCivil ? 'E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES' : '',
                    municipioUF: anoCivil ? 'Fortaleza/CE' : '',
                    resultado: anoCivil ? 'APROVADO' : ''
                };
            });

            const transcript = {
                ...student,
                id: String(student.rm || `ID_${Date.now()}`),
                rm: String(student.rm || ''),
                manualObservations: '',
                trajectoryData: trajectory,
                updatedAt: new Date().toISOString()
            };
            setSelectedStudent(transcript);
            setIsEditing(true);
            setIaSnapshot(null);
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
            toast({ title: "Histórico Guardado" });
            setIsEditing(false);
            setIaSnapshot(null);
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
                setIaSnapshot(null);
            }
            toast({ title: "Histórico Eliminado" });
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao eliminar" });
        } finally {
            setDeletingTranscript(null);
        }
    };

    const handleUndoIA = () => {
        if (iaSnapshot) {
            setSelectedStudent(JSON.parse(JSON.stringify(iaSnapshot)));
            setIaSnapshot(null);
            toast({ title: "Ação de IA Desfeita" });
        }
    };

    const handleGeneratePDF = async (type: 'transcript' | 'conclusion') => {
        if (!selectedStudent || isEditing) return;
        setIsGenerating(type);
        
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '0';
        document.body.appendChild(container);
        
        const elementToRender = document.createElement('div');
        container.appendChild(elementToRender);

        try {
            const reactRoot = await import('react-dom/client').then(m => m.createRoot(elementToRender));
            
            const component = type === 'transcript' 
                ? <TranscriptPDFTemplate student={selectedStudent} />
                : <StudentConclusionCertificate student={selectedStudent} />;

            await new Promise<void>(resolve => {
                reactRoot.render(component);
                setTimeout(resolve, 1000); // Aguarda renderização completa (fontes, imagens)
            });

            // Para documentos com texto pesquisável, usamos html2canvas e jspdf de forma otimizada
            // O jsPDF agora suporta .html() mas html2canvas + addImage ainda é mais estável para layouts complexos
            // No entanto, para ser pesquisável, o ideal é usar jsPDF puro ou jspdf.html().
            // Como temos modelos gráficos complexos, manteremos html2canvas com maior densidade de DPI.
            const canvas = await html2canvas(elementToRender, { 
                scale: 3, // Aumenta a escala para melhorar a clareza e permitir algum reconhecimento de texto posterior
                useCORS: true,
                logging: false
            });
            
            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            const pdf = new jsPDF({ orientation: type === 'conclusion' ? 'l' : 'p', unit: 'mm', format: 'a4' });
            pdf.addImage(imgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
            pdf.save(`${type === 'transcript' ? 'Historico' : 'Certificado'}_${selectedStudent.nome.replace(/\s+/g, '_')}.pdf`);
            
            reactRoot.unmount();
            toast({ title: "PDF Gerado com sucesso!" });
        } catch (error) {
            toast({ variant: "destructive", title: "Erro ao Gerar PDF" });
        } finally {
            document.body.removeChild(container);
            setIsGenerating(null);
        }
    };

    const handleIaActionTriggered = () => {
        setIaSnapshot(JSON.parse(JSON.stringify(selectedStudent)));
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
                        <CardDescription>Consulte ou edite históricos já preparados anteriormente.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                                placeholder="Nome do aluno..."
                                className="pl-10 h-11"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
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
                                                <Button variant="ghost" size="icon" onMouseDown={(e) => { e.stopPropagation(); setDeletingTranscript(s); }}>
                                                    <Trash2 className="h-4 w-4 text-destructive" />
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
                        <Button className="w-full justify-start h-11" variant="outline" onClick={handleCreateBlankTranscript}><FilePlus className="mr-2 h-4 w-4" /> Criar Avulso</Button>
                        <Button className="w-full justify-start h-11" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}><UserPlus className="mr-2 h-4 w-4" /> Importar Ativo</Button>
                        <Button className="w-full justify-start h-11" variant="outline" onClick={() => setIsPdfImportDialogOpen(true)}><FileUp className="mr-2 h-4 w-4" /> Processar PDFs (IA)</Button>
                    </CardContent>
                </Card>
            </div>

            {selectedStudent && (
                 <Card className="animate-in fade-in slide-in-from-bottom-4 duration-500 shadow-xl overflow-hidden border-primary/10">
                    <CardHeader className="border-b bg-muted/30 p-6">
                        <div className="flex justify-between items-center flex-wrap gap-4">
                            <div className="flex items-center gap-4">
                                <div className="bg-primary/10 p-3 rounded-xl"><FileText className="h-6 w-6 text-primary" /></div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedStudent.nome || 'Novo Documento'}</CardTitle>
                                        <Badge variant={selectedStudent.id?.startsWith('AVULSO_') ? 'secondary' : 'default'} className="h-5 text-[9px] uppercase font-bold">
                                            {selectedStudent.id?.startsWith('AVULSO_') ? 'Avulso' : 'Sincronizado'}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground font-mono">RM: {selectedStudent.rm || 'N/A'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                {isEditing ? (
                                    <>
                                        <Button variant="outline" onClick={() => { setIsEditing(false); setIaSnapshot(null); }} className="h-10 px-6">
                                            <X className="mr-2 h-4 w-4" /> Cancelar
                                        </Button>
                                        <Button size="lg" onClick={handleSaveTranscript} disabled={isSaving} className="h-10 px-8 shadow-lg shadow-primary/20">
                                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                            Guardar Histórico
                                        </Button>
                                    </>
                                ) : (
                                     <>
                                        <Button variant="secondary" onClick={() => setIsEditing(true)} className="h-10 px-6">
                                            <Edit className="mr-2 h-4 w-4" /> Editar Dados
                                        </Button>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button size="lg" className="h-10 px-8 shadow-lg shadow-primary/20">
                                                    {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4"/>} 
                                                    Gerar Documentos
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="w-56">
                                                <DropdownMenuItem onClick={() => handleGeneratePDF('transcript')}>
                                                    <FileText className="mr-2 h-4 w-4" /> Histórico Escolar
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleGeneratePDF('conclusion')}>
                                                    <GraduationCap className="mr-2 h-4 w-4" /> Certificado de Conclusão
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                     </>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="p-10 bg-gray-100/50 dark:bg-gray-900/50 overflow-auto flex justify-center">
                            <div className="shadow-2xl scale-90 sm:scale-100 origin-top bg-white">
                                <TranscriptPDFTemplate 
                                    student={selectedStudent} 
                                    isEditing={isEditing} 
                                    onStudentChange={setSelectedStudent} 
                                    onIaAction={handleIaActionTriggered}
                                    onUndoIA={handleUndoIA}
                                    canUndo={!!iaSnapshot}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Dialog open={isNewTranscriptDialogOpen} onOpenChange={setIsNewTranscriptDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Importar Aluno da Base</DialogTitle>
                        <DialogDescription>O histórico será inicializado com os dados cadastrais atuais.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Pesquisar por nome ou RM..." className="pl-9" value={studentSearchTerm} onChange={(e) => setStudentSearchTerm(e.target.value)} />
                        </div>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                            {studentResults.map(s => (
                                <div key={s.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-primary/5 cursor-pointer transition-colors group" onClick={() => handleImportStudent(s)}>
                                    <div>
                                        <p className="font-bold text-sm uppercase group-hover:text-primary">{s.nome}</p>
                                        <p className="text-[10px] text-muted-foreground font-semibold">{s.serie} {s.classe}</p>
                                    </div>
                                    <UserPlus className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                                </div>
                            ))}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isPdfImportDialogOpen} onOpenChange={setIsPdfImportDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Importação de Históricos Antigos (IA)</DialogTitle>
                        <DialogDescription>A nossa IA irá ler os PDFs antigos e preencher os campos automaticamente.</DialogDescription>
                    </DialogHeader>
                    <div className="py-4"><TranscriptPdfImporter onComplete={() => setIsPdfImportDialogOpen(false)} /></div>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!deletingTranscript} onOpenChange={setDeletingTranscript}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Eliminar Histórico Salvo?</AlertDialogTitle>
                        <AlertDialogDescription>Esta ação removerá o rascunho do histórico de <strong>{deletingTranscript?.nome}</strong> permanentemente.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteTranscript} className="bg-destructive hover:bg-destructive/90 font-bold uppercase text-xs">Sim, Eliminar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
