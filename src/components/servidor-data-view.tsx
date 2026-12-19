'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, deleteDoc, getDocs } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { Input } from './ui/input';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { X, Search, Loader2, Filter, ChevronDown, Briefcase, Activity } from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';
import ServidorTable from './servidor-table';
import type { SortConfig } from './servidor-table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import ServidorEditDialog from './servidor-edit-dialog';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';

export default function ServidorDataView() {
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [editingServidor, setEditingServidor] = useState<any | null>(null);
  const [deletingServidor, setDeletingServidor] = useState<any | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdvancedSearchOpen, setIsAdvancedSearchOpen] = useState(false);
  const [filters, setFilters] = useState({
    status: 'all',
    cargo: 'all'
  });
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'nomeCompleto', direction: 'ascending' });
  const debouncedSearch = useDebounce(searchTerm, 400);

  const [allServidores, setAllServidores] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
        if (!firestore) return;
        setIsLoading(true);
        try {
            const servidoresQuery = query(collection(firestore, 'servidores'));
            const querySnapshot = await getDocs(servidoresQuery);
            const servidoresData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setAllServidores(servidoresData);
        } catch (error) {
            console.error("Error fetching servidores data:", error);
            toast({
                variant: "destructive",
                title: "Erro ao Carregar Dados",
                description: "Não foi possível carregar os servidores do banco de dados.",
            });
        } finally {
            setIsLoading(false);
        }
    };
    fetchData();
  }, [firestore, toast]);

  const uniqueCargos = useMemo(() => {
    if (!allServidores) return [];
    return [...new Set(allServidores.map(s => s.cargo).filter(Boolean))].sort();
  }, [allServidores]);

  const filteredAndSortedServidores = useMemo(() => {
    if (!allServidores) return [];

    let processedServidores = [...allServidores];
    const searchLower = debouncedSearch.toLowerCase().trim();
    
    // Filtro por termo de busca
    if (searchLower.length > 0) {
      processedServidores = processedServidores.filter(servidor => 
        (servidor.nomeCompleto?.toLowerCase().includes(searchLower) || servidor.cpf?.includes(searchLower))
      );
    }

    // Filtros avançados
    if (filters.status !== 'all') {
        processedServidores = processedServidores.filter(s => s.status === filters.status);
    }
    if (filters.cargo !== 'all') {
        processedServidores = processedServidores.filter(s => s.cargo === filters.cargo);
    }
    
    // Ordenação
    processedServidores.sort((a, b) => {
        const aValue = a[sortConfig.key] || '';
        const bValue = b[sortConfig.key] || '';

        if (aValue < bValue) return sortConfig.direction === 'ascending' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'ascending' ? 1 : -1;
        return 0;
    });

    return processedServidores;
  }, [allServidores, debouncedSearch, sortConfig, filters]);


  const clearSearch = () => {
    setSearchTerm('');
    setFilters({ status: 'all', cargo: 'all' });
  };

  const handleSort = (key: string) => {
    setSortConfig(prevConfig => ({
        key,
        direction: prevConfig.key === key && prevConfig.direction === 'ascending' ? 'descending' : 'ascending'
    }));
  };
  
  const handleEdit = (servidor: any) => {
    setEditingServidor(servidor);
  };

  const handleDeleteRequest = (servidor: any) => {
    setDeletingServidor(servidor);
  };

  const confirmDelete = async () => {
    if (!firestore || !deletingServidor) return;
    
    try {
        await deleteDoc(doc(firestore, 'servidores', deletingServidor.id));
        toast({ title: "Registo Removido" });
        setAllServidores(prev => prev.filter(s => s.id !== deletingServidor.id));
    } catch (error) {
         toast({ variant: 'destructive', title: 'Erro ao remover servidor.' });
    } finally {
        setDeletingServidor(null);
    }
  }

  const handleSaveChanges = (updatedData: any) => {
    if (!firestore || !editingServidor?.id) return;

    const docRef = doc(firestore, 'servidores', editingServidor.id);
    const finalData = { ...updatedData, id: editingServidor.id };

    setDocumentNonBlocking(docRef, finalData, { merge: true });

    toast({ title: "Registo Atualizado" });
    setAllServidores(prev => prev.map(s => s.id === editingServidor.id ? finalData : s));
    setEditingServidor(null);
  };

  return (
    <div className="space-y-6">
       <Card className="border-primary/10 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="p-4 bg-muted/30 border-b flex flex-col sm:flex-row gap-4 items-center">
            <div className="relative flex-grow group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                    placeholder="Buscar servidor por nome ou CPF..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 h-11 bg-background"
                />
            </div>
            <Collapsible open={isAdvancedSearchOpen} onOpenChange={setIsAdvancedSearchOpen}>
                <CollapsibleTrigger asChild>
                    <Button variant="outline" className={cn("h-11 px-4 gap-2", isAdvancedSearchOpen && "bg-muted")}>
                        <Filter className="w-4 h-4" />
                        <span className="font-bold uppercase text-[10px] tracking-widest">Filtros</span>
                        <ChevronDown className={cn("h-4 w-4 transition-transform", isAdvancedSearchOpen && "rotate-180")} />
                    </Button>
                </CollapsibleTrigger>
            </Collapsible>
          </div>

          <Collapsible open={isAdvancedSearchOpen}>
            <CollapsibleContent className="animate-in fade-in duration-200">
                <div className="p-4 flex flex-wrap items-center gap-3 bg-muted/10 border-b">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Briefcase className="h-4 w-4 text-primary" />
                        <Select value={filters.cargo} onValueChange={v => setFilters({...filters, cargo: v})}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-48"><SelectValue placeholder="Cargo / Função" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todos os Cargos</SelectItem>
                                {uniqueCargos.map(cargo => <SelectItem key={cargo} value={cargo}>{cargo}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                        <Activity className="h-4 w-4 text-primary" />
                        <Select value={filters.status} onValueChange={v => setFilters({...filters, status: v})}>
                            <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-32"><SelectValue placeholder="Situação" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todas as Situações</SelectItem>
                                <SelectItem value="Ativo">Ativo</SelectItem>
                                <SelectItem value="Inativo">Inativo</SelectItem>
                                <SelectItem value="Férias">Férias</SelectItem>
                                <SelectItem value="Licença">Licença</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {(searchTerm || filters.status !== 'all' || filters.cargo !== 'all') && (
                        <Button variant="ghost" size="sm" onClick={clearSearch} className="text-destructive h-8 px-3 ml-auto text-[10px] font-black uppercase tracking-widest hover:bg-destructive/5">
                            <X className="w-3.5 h-3.5 mr-1.5" />
                            Limpar
                        </Button>
                    )}
                </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>
      
      <div className="flex justify-between items-center px-1">
         <div className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">
            {isLoading ? 'A sincronizar...' : `Equipa: ${filteredAndSortedServidores.length} Colaboradores`}
         </div>
      </div>

        {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 rounded-lg border-2 border-dashed border-border bg-card/50">
                <Loader2 className="h-10 w-10 animate-spin text-primary opacity-20" />
                <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">A carregar registos de RH...</p>
            </div>
        ) : (
            <ServidorTable 
                servidores={filteredAndSortedServidores}
                onEdit={handleEdit} 
                onDelete={handleDeleteRequest}
                onSort={handleSort}
                sortConfig={sortConfig}
            />
        )}

      {editingServidor && (
        <ServidorEditDialog
          isOpen={!!editingServidor}
          onClose={() => setEditingServidor(null)}
          servidor={editingServidor}
          onSave={handleSaveChanges}
        />
      )}

      {deletingServidor && (
        <AlertDialog open={!!deletingServidor} onOpenChange={() => setDeletingServidor(null)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Eliminar Registo Permanente?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta ação não pode ser desfeita. Irá apagar todos os dados profissionais e pessoais de
                        <strong className="text-foreground uppercase"> {deletingServidor.nomeCompleto}</strong>.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">Confirmar Eliminação</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}