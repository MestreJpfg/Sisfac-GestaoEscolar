
'use client';

import { useState, useMemo } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query } from 'firebase/firestore';

import StudentTable from './student-table';
import { Filter, X, ChevronDown, Search, Info } from 'lucide-react';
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
    return (allStudentsData || []).filter(s => !s.status || s.status === 'ATIVO');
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
      [...new Set(data.map(s => String(s[key] || '').trim().toUpperCase()).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));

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

  const isSearchValid = useMemo(() => {
      // Se não houver nome, os outros filtros podem ser usados.
      // Se houver nome, precisa de pelo menos 3 chars para uma busca de qualidade.
      if (debouncedNome.trim().length > 0 && debouncedNome.trim().length < 3) return false;
      return true;
  }, [debouncedNome]);

  
  const filteredAndSortedStudents = useMemo(() => {
    if (!isAnyFilterActive || !isSearchValid) return [];
    
    const searchLower = normalize(debouncedNome);

    const filtered = allStudents.filter(student => {
        if (filters.ensino && normalize(student.ensino) !== normalize(filters.ensino)) return false;
        if (filters.serie && normalize(student.serie) !== normalize(filters.serie)) return false;
        if (filters.classe && normalize(student.classe) !== normalize(filters.classe)) return false;
        if (filters.turno && normalize(student.turno) !== normalize(filters.turno)) return false;
        if (filters.nee && !student.nee) return false;
        if (searchLower.length >= 3 && !normalize(student.nome).includes(searchLower)) return false;
        return true;
    });
    
    return [...filtered].sort((a, b) => {
      const aValue = a[sortConfig.key] || '';
      const bValue = b[sortConfig.key] || '';
      if (aValue < bValue) return sortConfig.direction === 'ascending' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'ascending' ? 1 : -1;
      return 0;
    });

  }, [allStudents, isAnyFilterActive, isSearchValid, debouncedNome, filters, sortConfig]);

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
                        <span>Filtros</span>
                        <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isAdvancedSearchOpen && "rotate-180")} />
                    </Button>
                </CollapsibleTrigger>
            </Collapsible>
          </div>

          <Collapsible open={isAdvancedSearchOpen}>
            <CollapsibleContent className="animate-in fade-in duration-200">
                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 bg-muted/10 border-b">
                    <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ensino</Label>
                        <Select value={filters.ensino || 'all'} onValueChange={(value) => handleFilterChange('ensino', value)}>
                            <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Todos" />
                            </SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todos os ensinos</SelectItem>
                            {uniqueFilterOptions.ensinos.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Série</Label>
                        <Select value={filters.serie || 'all'} onValueChange={(value) => handleFilterChange('serie', value)} disabled={!filters.ensino}>
                            <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Todas" />
                            </SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todas as séries</SelectItem>
                            {uniqueFilterOptions.series.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Classe</Label>
                        <Select value={filters.classe || 'all'} onValueChange={(value) => handleFilterChange('classe', value)} disabled={!filters.serie}>
                            <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Todas" />
                            </SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todas as classes</SelectItem>
                            {uniqueFilterOptions.classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Turno</Label>
                        <Select value={filters.turno || 'all'} onValueChange={(value) => handleFilterChange('turno', value)} disabled={!filters.classe}>
                            <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Todos" />
                            </SelectTrigger>
                            <SelectContent>
                            <SelectItem value="all">Todos os turnos</SelectItem>
                            {uniqueFilterOptions.turnos.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="lg:col-span-4 flex items-center justify-between pt-2">
                        <div className="flex items-center space-x-3 bg-background px-4 py-2 rounded-full border">
                            <Switch 
                                id="nee-filter" 
                                checked={filters.nee}
                                onCheckedChange={(checked) => handleFilterChange('nee', checked)}
                            />
                            <Label htmlFor="nee-filter" className="text-sm font-medium cursor-pointer">
                                Apenas alunos com NEE
                            </Label>
                        </div>
                        
                        {isAnyFilterActive && (
                            <Button variant="ghost" size="sm" onClick={clearFilters} className="text-destructive hover:text-destructive hover:bg-destructive/5 rounded-full">
                                <X className="w-4 h-4 mr-2" />
                                Limpar Todos
                            </Button>
                        )}
                    </div>
                </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>
      
      <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Resultados</h2>
            {!isLoadingAllStudents && isAnyFilterActive && isSearchValid && (
                <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-bold">
                    {filteredAndSortedStudents.length} Alunos
                </Badge>
            )}
          </div>
          <div className="text-[11px] text-muted-foreground italic">
            Total na base: {allStudents.length}
          </div>
      </div>

      {!isSearchValid && filters.nome.length > 0 && (
          <div className="flex items-center gap-3 p-4 bg-primary/5 border border-primary/20 rounded-lg text-sm text-primary animate-pulse">
              <Info className="h-4 w-4 shrink-0" />
              <p>Continue a digitar... A pesquisa por nome requer pelo menos <strong>3 caracteres</strong> para obter resultados.</p>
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
