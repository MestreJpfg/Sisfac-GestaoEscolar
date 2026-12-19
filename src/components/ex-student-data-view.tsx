'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, getDocs, query, doc, deleteDoc } from 'firebase/firestore';
import StudentTable from './student-table';
import { Filter, X, ChevronDown, Loader2, Search, Layers, BookOpen, Activity } from 'lucide-react';
import StudentDetailSheet from './student-detail-sheet';
import { Input } from './ui/input';
import { Card, CardContent } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Button } from './ui/button';
import { useDebounce } from '@/hooks/use-debounce';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import type { SortConfig } from './student-table';
import StudentReportCardDialog from './student-report-card-dialog';
import { useToast } from '@/hooks/use-toast';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';

export default function ExStudentDataView() {
  const { toast } = useToast();
  const firestore = useFirestore();
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [reportCardStudent, setReportCardStudent] = useState<any | null>(null);
  const [isAdvancedSearchOpen, setIsAdvancedSearchOpen] = useState(false);
  
  const [filters, setFilters] = useState({
    nome: '',
    ensino: '',
    serie: '',
    status: '', // Formado, Transferido, etc.
  });

  const debouncedNome = useDebounce(filters.nome, 300);
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'nome', direction: 'ascending' });

  const [allExStudents, setAllExStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchExStudents = async () => {
      if (!firestore) return;
      setIsLoading(true);
      try {
        const q = query(collection(firestore, 'exalunos'));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setAllExStudents(data);
      } catch (error) {
        console.error("Error fetching ex-students:", error);
        toast({ variant: "destructive", title: "Erro ao carregar ex-alunos" });
      } finally {
        setIsLoading(false);
      }
    };
    fetchExStudents();
  }, [firestore, toast]);

  const uniqueFilterOptions = useMemo(() => {
    if (!allExStudents) return { ensinos: [], series: [], statuses: [] };
    const getUnique = (key: string) => [...new Set(allExStudents.map(s => s[key]).filter(Boolean))].sort();
    return {
      ensinos: getUnique('ensino'),
      series: getUnique('serie'),
      statuses: getUnique('status'),
    };
  }, [allExStudents]);

  const filteredStudents = useMemo(() => {
    const searchLower = debouncedNome.trim().toLowerCase();
    return allExStudents.filter(s => {
      if (filters.ensino && s.ensino !== filters.ensino) return false;
      if (filters.serie && s.serie !== filters.serie) return false;
      if (filters.status && s.status !== filters.status) return false;
      if (searchLower.length >= 3 && !s.nome?.toLowerCase().includes(searchLower)) return false;
      return true;
    }).sort((a, b) => {
      const aVal = a[sortConfig.key] || '';
      const bValue = b[sortConfig.key] || '';
      return sortConfig.direction === 'ascending' 
        ? String(aVal).localeCompare(String(bValue)) 
        : String(bValue).localeCompare(String(aVal));
    });
  }, [allExStudents, debouncedNome, filters, sortConfig]);

  const handleReactivate = async (student: any) => {
    if (!firestore) return;
    try {
      const studentId = String(student.id);
      const exRef = doc(firestore, 'exalunos', studentId);
      const activeRef = doc(firestore, 'alunos', studentId);
      
      const { status, ...cleanData } = student;
      
      setDocumentNonBlocking(activeRef, { ...cleanData, status: 'ATIVO', updatedAt: new Date().toISOString() });
      deleteDocumentNonBlocking(exRef);
      
      setAllExStudents(prev => prev.filter(s => s.id !== studentId));
      toast({ title: "Aluno Reativado", description: `${student.nome} voltou para a lista de alunos ativos.` });
      setSelectedStudent(null);
    } catch (e) {
      toast({ variant: 'destructive', title: "Erro ao reativar" });
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/10 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="p-4 bg-muted/30 border-b flex flex-col sm:flex-row gap-4 items-center">
            <div className="relative flex-1 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                    placeholder="Pesquisar ex-aluno por nome..."
                    value={filters.nome}
                    onChange={(e) => setFilters({...filters, nome: e.target.value})}
                    className="pl-10 h-11 bg-background"
                />
            </div>
            
            <Collapsible open={isAdvancedSearchOpen} onOpenChange={setIsAdvancedSearchOpen}>
                <CollapsibleTrigger asChild>
                    <Button variant="outline" className={cn("h-11 px-4 gap-2", isAdvancedSearchOpen && "bg-muted")}>
                        <Filter className="w-4 h-4" />
                        <span className="font-bold uppercase text-[10px] tracking-widest">Filtros</span>
                        <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isAdvancedSearchOpen && "rotate-180")} />
                    </Button>
                </CollapsibleTrigger>
            </Collapsible>
          </div>

          <Collapsible open={isAdvancedSearchOpen}>
            <CollapsibleContent className="animate-in fade-in duration-200">
                <div className="p-4 flex flex-wrap items-center gap-3 bg-muted/10 border-b">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Layers className="h-4 w-4 text-primary" />
                        <Select value={filters.ensino} onValueChange={v => setFilters({...filters, ensino: v === 'all' ? '' : v})}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Ensino" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todos</SelectItem>
                                {uniqueFilterOptions.ensinos.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <Select value={filters.serie} onValueChange={v => setFilters({...filters, serie: v === 'all' ? '' : v})}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todas</SelectItem>
                                {uniqueFilterOptions.series.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Activity className="h-4 w-4 text-primary" />
                        <Select value={filters.status} onValueChange={v => setFilters({...filters, status: v === 'all' ? '' : v})}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-36"><SelectValue placeholder="Situação" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todos os Status</SelectItem>
                                {uniqueFilterOptions.statuses.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    
                    {(filters.ensino || filters.serie || filters.status) && (
                        <Button variant="ghost" size="sm" onClick={() => setFilters({ nome: '', ensino: '', serie: '', status: '' })} className="text-destructive h-8 px-3 ml-auto text-[10px] font-black uppercase tracking-widest hover:bg-destructive/5">
                            <X className="w-3.5 h-3.5 mr-1.5" />
                            Limpar
                        </Button>
                    )}
                </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="animate-spin h-10 w-10 text-primary opacity-20" />
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-4">A sincronizar ex-alunos...</p>
        </div>
      ) : (
        <StudentTable
          students={filteredStudents}
          onRowClick={setSelectedStudent}
          onReportCardClick={setReportCardStudent}
          onSort={setSortConfig as any}
          sortConfig={sortConfig}
          isLoading={false}
          isSearchActive={true}
        />
      )}

      {selectedStudent && (
        <StudentDetailSheet
          student={selectedStudent}
          allStudents={[]}
          isOpen={!!selectedStudent}
          onClose={() => setSelectedStudent(null)}
          onUpdate={(updated) => {
            if (updated === null) {
              setAllExStudents(prev => prev.filter(s => s.id !== selectedStudent.id));
            } else {
              setAllExStudents(prev => prev.map(s => s.id === updated.id ? updated : s));
            }
          }}
        />
      )}

      {reportCardStudent && (
        <StudentReportCardDialog
          isOpen={!!reportCardStudent}
          onClose={() => setReportCardStudent(null)}
          boletim={reportCardStudent.boletim || {}}
          student={reportCardStudent}
        />
      )}
    </div>
  );
}