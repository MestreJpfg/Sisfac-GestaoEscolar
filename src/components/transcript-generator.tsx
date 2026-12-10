
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, doc, deleteDoc, getDoc, getDocs } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useDebounce } from '@/hooks/use-debounce';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { UserPlus, Search, Loader2, Edit, Download, X, Save, History, Trash2, FileUp, FilePlus } from 'lucide-react';
import TranscriptPDFTemplate from './transcript-pdf-template';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from './ui/badge';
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
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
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

    // Filtragem síncrona de históricos salvos
    const searchResults = useMemo(() => {
        if (!allTranscripts || debouncedSearchTerm.length < 3) return [];
        const lower = debouncedSearchTerm.toLowerCase();
        return allTranscripts.filter(t => t.nome?.toLowerCase().includes(lower)).slice(0, 5);
    }, [debouncedSearchTerm, allTranscripts]);

    // Filtragem síncrona de alunos para importação
    const studentResults = useMemo(() => {
        if (debouncedStudentSearch.length < 3) return [];
        const lower = debouncedStudentSearch.toLowerCase();
        return allStudents.filter(s => s.nome?.toLowerCase().includes(lower)).slice(0, 5);
    }, [debouncedStudentSearch, allStudents]);

    useEffect(() => {
        if (!isNewTranscriptDialogOpen || !firestore || allStudents.length > 0) return;
        const fetchStudents = async () => {
            setIsSearchingStudents(true);
            try {
                const snapshot = await getDocs(collection(firestore, 'alunos'));
                setAllStudents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (err) {
                console.error("Error loading students:", err);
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

    const handleCreateBlankTranscript = () => {
        const blankStudent = {
            id: `AVULSO_${Date.now()}`,
            nome: '',
            rm: '',
            trajectoryData: ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"].map(serie => ({
                anoSerie: serie, anoCivil: '', estabelecimento: '', municipioUF: '', resultado: ''
            })),
            boletim: {},
            updatedAt: new Date().toISOString()
        };
        setSelectedStudent(blankStudent);
        setIsEditing(true);
    };

    const handleImportStudent = (student: any) => {
        const transcript = {
            ...student,
            id: String(student.rm || `ID_${Date.now()}`),
            trajectoryData: ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"].map(serie => ({
                anoSerie: serie, anoCivil: '', estabelecimento: '', municipioUF: '', resultado: ''
            })),
            updatedAt: new Date().toISOString()
        };
        setSelectedStudent(transcript);
        setIsEditing(true);
        setIsNewTranscriptDialogOpen(false);
    };

    const handleSaveTranscript = async () => {
        if (!firestore || !selectedStudent) return;
        setIsSaving(true);
        try {
            const id = String(selectedStudent.rm || selectedStudent.id);
            const docRef = doc(firestore, 'transcripts', id);
            await setDocumentNonBlocking(docRef, { ...selectedStudent, updatedAt: new Date().toISOString() }, { merge: true });
            toast({ title: "Histórico Guardado" });
            setIsEditing(false);
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao salvar" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="md:col-span-2">
                    <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> Pesquisar Históricos</CardTitle></CardHeader>
                    <CardContent>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input placeholder="Nome do aluno..." className="pl-10" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                            {searchResults.length > 0 && (
                                <Card className="absolute z-50 w-full mt-1 shadow-xl">
                                    <CardContent className="p-2">{searchResults.map(s => (
                                        <div key={s.id} className="p-2 hover:bg-accent rounded-md cursor-pointer flex justify-between" onClick={() => handleSelectSavedTranscript(s)}>
                                            <span>{s.nome}</span>
                                            <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={(e) => { e.stopPropagation(); setDeletingTranscript(s); }}><Trash2 className="h-3 w-3" /></Button>
                                        </div>
                                    ))}</CardContent>
                                </Card>
                            )}
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-primary/5 border-primary/20">
                    <CardHeader><CardTitle className="text-sm">Ações</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        <Button className="w-full h-8 text-xs" variant="outline" onClick={handleCreateBlankTranscript}><FilePlus className="mr-2 h-3 w-3" /> Novo</Button>
                        <Button className="w-full h-8 text-xs" variant="outline" onClick={() => setIsNewTranscriptDialogOpen(true)}><UserPlus className="mr-2 h-3 w-3" /> Importar</Button>
                        <Button className="w-full h-8 text-xs" variant="outline" onClick={() => setIsPdfImportDialogOpen(true)}><FileUp className="mr-2 h-3 w-3" /> PDF IA</Button>
                    </CardContent>
                </Card>
            </div>

            {selectedStudent && (
                <Card>
                    <CardHeader className="border-b">
                        <div className="flex justify-between items-center">
                            <CardTitle className="text-lg">{selectedStudent.nome || 'Rascunho'}</CardTitle>
                            <div className="flex gap-2">
                                {isEditing ? (
                                    <Button size="sm" onClick={handleSaveTranscript} disabled={isSaving}><Save className="mr-2 h-4 w-4" /> Guardar</Button>
                                ) : (
                                    <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}><Edit className="mr-2 h-4 w-4" /> Editar</Button>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-6 bg-gray-100 flex justify-center overflow-auto">
                        <TranscriptPDFTemplate student={selectedStudent} isEditing={isEditing} onStudentChange={setSelectedStudent} />
                    </CardContent>
                </Card>
            )}

            <Dialog open={isNewTranscriptDialogOpen} onOpenChange={setIsNewTranscriptDialogOpen}>
                <DialogContent><DialogHeader><DialogTitle>Selecionar Aluno</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <Input placeholder="Buscar..." value={studentSearchTerm} onChange={(e) => setStudentSearchTerm(e.target.value)} />
                        {isSearchingStudents && <Loader2 className="animate-spin mx-auto" />}
                        {studentResults.map(s => <div key={s.id} className="p-2 border rounded hover:bg-accent cursor-pointer" onClick={() => handleImportStudent(s)}>{s.nome}</div>)}
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isPdfImportDialogOpen} onOpenChange={setIsPdfImportDialogOpen}>
                <DialogContent className="max-w-xl"><DialogHeader><DialogTitle>Importar via IA</DialogTitle></DialogHeader>
                    <TranscriptPdfImporter onComplete={() => setIsPdfImportDialogOpen(false)} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
