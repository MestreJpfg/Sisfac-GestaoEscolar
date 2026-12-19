'use client';

import { useState, useMemo } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query } from 'firebase/firestore';

import StudentTable from './student-table';
import { Filter, X, ChevronDown, Search, Info, Layers, BookOpen, Users, Clock, ShieldAlert } from 'lucide-react';
import StudentDetailSheet from './student-detail-sheet';
import { Input } from './ui/input';
import { Card, CardContent } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Button } from './ui/button';
import { useDebounce } from '@/hooks/use-debounce';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import type { SortConfig } from './student-table';
import { Switch } from './ui/switch';
import { Label } from './ui/label';
import StudentReportCardDialog from './student-report-card-dialog';
import { Badge } from './ui/badge';

export default function StudentDataView() {
  const firestore = useFirestore();
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [reportCardStudent, setReportCardStudent] = useState<any | null>(null);
  const [isAdvancedSearchOpen, setIsAdvancedSearchOpen] = useState(false);
  
  const [filters, setFilters] = useState({
    nome: '',
    ensino: '',
    serie: '',
    classe: '',
    turno: '',
    nee: false,
  });

  const debouncedNome = useDebounce(filters.nome, 300);
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'nome', direction: 'ascending' });

  const studentsQuery = useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'alunos'));
  }, [firestore]);

  const { data: allStudentsData, isLoading: isLoadingAllStudents } = useCollection(studentsQuery);

  const allStudents = useMemo(() => {
    return (allStudentsData || []).filter(s => s && (!s.status || s.status === 'ATIVO'));
  }, [allStudentsData]);

  const normalize = (val: any) => 
    String(val || '')
        .trim()
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

  const uniqueFilterOptions = useMemo(() => {
    if (!allStudents || allStudents.length === 0) {
        return { ensinos: [], series: [], classes: [], turnos: [] };
    }

    const getUniqueValues = (key: string, data: any[]) =>
      [...new Set(data.map(s => normalize(s[key])).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

    const ensinos = getUniqueValues('ensino', allStudents);
    
    let studentsForSeries = allStudents;
    if (filters.ensino) {
        studentsForSeries = studentsForSeries.filter(s => normalize(s.ensino) === normalize(filters.ensino));
    }
    const series = getUniqueValues('serie', studentsForSeries);
    
    let studentsForClasses = studentsForSeries;
    if (filters.serie) {
        studentsForClasses = studentsForClasses.filter(s => normalize(s.serie) === normalize(filters.serie));
    }
    const classes = getUniqueValues('classe', studentsForClasses);
    
    let studentsForTurnos = studentsForClasses;
    if (filters.classe) {
        studentsForTurnos = studentsForTurnos.filter(s => normalize(s.classe) === normalize(filters.classe));
    }
    const turnos = getUniqueValues('turno', studentsForTurnos);

    return { ensinos, series, classes, turnos };
  }, [allStudents, filters.ensino, filters.serie, filters.classe]);

  
  const isAnyFilterActive = useMemo(() => {
    return debouncedNome.trim().length >= 1 || filters.ensino || filters.serie || filters.classe || filters.turno || filters.nee;
  }, [debouncedNome, filters]);

  const filteredAndSortedStudents = useMemo(() => {
    if (!isAnyFilterActive) return [];
    
    const searchLower = normalize(debouncedNome);

    const filtered = allStudents.filter(student => {
        if (!student) return false;
        if (filters.ensino && normalize(student.ensino) !== normalize(filters.ensino)) return false;
        if (filters.serie && normalize(student.serie) !== normalize(filters.serie)) return false;
        if (filters.classe && normalize(student.classe) !== normalize(filters.classe)) return false;
        if (filters.turno && normalize(student.turno) !== normalize(filters.turno)) return false;
        if (filters.nee && !student.nee) return false;
        
        if (searchLower.length >= 2 && !normalize(student.nome).includes(searchLower)) return false;
        
        return true;
    });
    
    return [...filtered].sort((a, b) => {
      const aValue = normalize(a[sortConfig.key]);
      const bValue = normalize(b[sortConfig.key]);
      return sortConfig.direction === 'ascending' 
        ? aValue.localeCompare(bValue, 'pt-BR', { numeric: true }) 
        : bValue.localeCompare(aValue, 'pt-BR', { numeric: true });
    });

  }, [allStudents, isAnyFilterActive, debouncedNome, filters, sortConfig]);

  const handleSort = (key: string) => {
    setSortConfig(prevConfig => ({
        key,
        direction: prevConfig.key === key && prevConfig.direction === 'ascending' ? 'descending' : 'ascending'
    }));
  };

  const handleFilterChange = (name: string, value: string | boolean) => {
    setFilters(prev => {
        const newFilters = { ...prev, [name]: (typeof value === 'string' && value === 'all' ? '' : value) };
        if (name === 'ensino') {
            newFilters.serie = '';
            newFilters.classe = '';
            newFilters.turno = '';
        } else if (name === 'serie') {
            newFilters.classe = '';
            newFilters.turno = '';
        } else if (name === 'classe') {
            newFilters.turno = '';
        }
        return newFilters;
    });
};

  const clearFilters = () => {
    setFilters({
      nome: '',
      ensino: '',
      serie: '',
      classe: '',
      turno: '',
      nee: false,
    });
  };
  
  const handleStudentSelect = (student: any) => {
    setSelectedStudent(student);
  };

  const handleOpenReportCard = (student: any) => {
    setReportCardStudent(student);
  };
    
  return (
    <div className="space-y-6">
      <Card className="border-primary/10 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="p-4 bg-muted/30 border-b flex flex-col sm:flex-row gap-4 items-center">
            <div className="relative flex-1 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                    name="nome"
                    placeholder="Pesquisar por nome do aluno..."
                    value={filters.nome}
                    onChange={(e) => handleFilterChange('nome', e.target.value)}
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
                        <Select value={filters.ensino || 'all'} onValueChange={(value) => handleFilterChange('ensino', value)}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Ensino" /></SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todos os ensinos</SelectItem>
                            {uniqueFilterOptions.ensinos.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <Select value={filters.serie || 'all'} onValueChange={(value) => handleFilterChange('serie', value)} disabled={!filters.ensino}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Série" /></SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todas as séries</SelectItem>
                            {uniqueFilterOptions.series.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Users className="h-4 w-4 text-primary" />
                        <Select value={filters.classe || 'all'} onValueChange={(value) => handleFilterChange('classe', value)} disabled={!filters.serie}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-20"><SelectValue placeholder="Turma" /></SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todas as classes</SelectItem>
                            {uniqueFilterOptions.classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Clock className="h-4 w-4 text-primary" />
                        <Select value={filters.turno || 'all'} onValueChange={(value) => handleFilterChange('turno', value)} disabled={!filters.classe}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-28"><SelectValue placeholder="Turno" /></SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todos os turnos</SelectItem>
                            {uniqueFilterOptions.turnos.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center space-x-3 px-4 py-1.5 bg-background rounded-lg border shadow-sm">
                        <ShieldAlert className="h-4 w-4 text-primary" />
                        <span className="text-[11px] font-black uppercase">NEE</span>
                        <Switch 
                            id="nee-filter" 
                            checked={filters.nee}
                            onCheckedChange={(checked) => handleFilterChange('nee', checked)}
                            className="scale-75"
                        />
                    </div>
                    
                    {isAnyFilterActive && (
                        <Button variant="ghost" size="sm" onClick={clearFilters} className="text-destructive h-8 px-3 ml-auto text-[10px] font-black uppercase tracking-widest hover:bg-destructive/5">
                            <X className="w-3.5 h-3.5 mr-1.5" />
                            Limpar
                        </Button>
                    )}
                </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>
      
      <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Resultados</h2>
            {!isLoadingAllStudents && isAnyFilterActive && (
                <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-bold">
                    {filteredAndSortedStudents.length} Alunos
                </Badge>
            )}
          </div>
          <div className="text-[11px] text-muted-foreground italic">
            Total na base: {allStudents.length}
          </div>
      </div>

      {!isLoadingAllStudents && isAnyFilterActive && filters.nome.length > 0 && filters.nome.length < 2 && (
          <div className="flex items-center gap-3 p-4 bg-primary/5 border border-primary/20 rounded-lg text-sm text-primary animate-pulse">
              <Info className="h-4 w-4 shrink-0" />
              <p>O filtro por nome será aplicado assim que digitar o 2º caractere. Outros filtros já estão ativos.</p>
          </div>
      )}
      
      <StudentTable
          students={filteredAndSortedStudents}
          onRowClick={handleStudentSelect}
          onReportCardClick={handleOpenReportCard}
          onSort={handleSort}
          sortConfig={sortConfig}
          isLoading={isLoadingAllStudents}
          isSearchActive={isAnyFilterActive}
      />
      
      {selectedStudent && (
        <StudentDetailSheet
            student={selectedStudent}
            allStudents={allStudents}
            isOpen={!!selectedStudent}
            onClose={() => setSelectedStudent(null)}
            onUpdate={() => {}}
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