'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, doc, getDocs, deleteDoc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import UserTable from './user-table';
import UserEditDialog from './user-edit-dialog';
import { useToast } from '@/hooks/use-toast';
import { Input } from './ui/input';
import { Card, CardContent } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Button } from './ui/button';
import { X, Search, Loader2, Trash2, UserCog, Activity } from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';
import type { SortConfig } from './user-table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';

export default function UserManager() {
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [deletingUser, setDeletingUser] = useState<any | null>(null);
  const [filters, setFilters] = useState({
    search: '',
    profileId: '',
    status: 'all'
  });
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'name', direction: 'ascending' });
  const debouncedSearch = useDebounce(filters.search, 400);

  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [allProfiles, setAllProfiles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
        if (!firestore) return;
        setIsLoading(true);
        try {
            const usersQuery = query(collection(firestore, 'users'));
            const profilesQuery = query(collection(firestore, 'profiles'));

            const [usersSnapshot, profilesSnapshot] = await Promise.all([
                getDocs(usersQuery),
                getDocs(profilesQuery)
            ]);

            setAllUsers(usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setAllProfiles(profilesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        } catch (error) {
            console.error("Error fetching user data:", error);
            toast({ variant: "destructive", title: "Erro de Conexão" });
        } finally {
            setIsLoading(false);
        }
    };
    fetchData();
  }, [firestore, toast]);


  const filteredAndSortedUsers = useMemo(() => {
    if (!allUsers) return [];

    let processedUsers = [...allUsers];
    const searchLower = debouncedSearch.toLowerCase().trim();

    if (filters.profileId && filters.profileId !== 'all') {
      processedUsers = processedUsers.filter(user => user.profileId === filters.profileId);
    }

    if (filters.status === 'pending') {
        processedUsers = processedUsers.filter(user => user.profileCompleted === false);
    } else if (filters.status === 'completed') {
        processedUsers = processedUsers.filter(user => user.profileCompleted === true);
    }
    
    if (searchLower.length > 0) {
      processedUsers = processedUsers.filter(user => 
        (user.name?.toLowerCase().includes(searchLower) || user.email?.toLowerCase().includes(searchLower))
      );
    }
    
    processedUsers.sort((a, b) => {
        const aValue = a[sortConfig.key] || '';
        const bValue = b[sortConfig.key] || '';

        if (aValue < bValue) return sortConfig.direction === 'ascending' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'ascending' ? 1 : -1;
        return 0;
    });

    return processedUsers;
  }, [allUsers, debouncedSearch, filters, sortConfig]);


  const handleFilterChange = (name: string, value: string) => {
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const clearFilters = () => {
    setFilters({ search: '', profileId: '', status: 'all' });
  };

  const handleSort = (key: string) => {
    setSortConfig(prevConfig => ({
        key,
        direction: prevConfig.key === key && prevConfig.direction === 'ascending' ? 'descending' : 'ascending'
    }));
  };
  
  const handleEditUser = (user: any) => {
    setEditingUser(user);
  };

  const handleDeleteRequest = (user: any) => {
    setDeletingUser(user);
  };

  const confirmDelete = async () => {
    if (!firestore || !deletingUser) return;
    try {
        await deleteDoc(doc(firestore, 'users', deletingUser.uid));
        toast({ title: "Utilizador Eliminado" });
        setAllUsers(prev => prev.filter(u => u.uid !== deletingUser.uid));
    } catch (error) {
        toast({ variant: 'destructive', title: 'Erro ao eliminar.' });
    } finally {
        setDeletingUser(null);
    }
  };

  const handleSaveChanges = async (updatedData: any) => {
    if (!firestore || !editingUser?.uid) return;
    const docRef = doc(firestore, 'users', editingUser.uid);
    setDocumentNonBlocking(docRef, updatedData, { merge: true });
    toast({ title: "Utilizador Atualizado" });
    setAllUsers(prevUsers => prevUsers.map(u => u.uid === editingUser.uid ? { ...u, ...updatedData } : u));
    setEditingUser(null);
  };

  const pendingCount = allUsers.filter(u => u.profileCompleted === false).length;

  return (
    <div className="space-y-4">
       <Card className={cn("border-primary/10 shadow-none bg-muted/5")}>
        <CardContent className="p-0">
            <div className="p-4 bg-muted/30 border-b flex flex-col lg:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <Input
                        placeholder="Filtrar utilizador por nome ou email..."
                        value={filters.search}
                        onChange={(e) => handleFilterChange('search', e.target.value)}
                        className="pl-9 h-11 bg-background"
                    />
                </div>
            </div>
            
            <div className="p-3 flex flex-wrap items-center gap-3 bg-muted/10 border-b">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <UserCog className="h-4 w-4 text-primary" />
                    <Select value={filters.profileId || 'all'} onValueChange={(v) => handleFilterChange('profileId', v)}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-40"><SelectValue placeholder="Perfil" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos os Perfis</SelectItem>
                            {allProfiles?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-lg border shadow-sm">
                    <Activity className="h-4 w-4 text-primary" />
                    <Select value={filters.status} onValueChange={(v) => handleFilterChange('status', v)}>
                        <SelectTrigger className="h-7 border-none p-0 focus:ring-0 text-[11px] font-black uppercase w-36"><SelectValue placeholder="Estado" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Qualquer Estado</SelectItem>
                            <SelectItem value="completed">Perfil Completo</SelectItem>
                            <SelectItem value="pending">Perfil Pendente</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                {(filters.profileId || filters.search || filters.status !== 'all') && (
                    <Button variant="ghost" size="icon" onClick={clearFilters} className="h-9 w-9 text-destructive ml-auto">
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </CardContent>
      </Card>
      
        <div className="flex items-center justify-between px-1">
           <div className="flex items-center gap-4">
                <h3 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Utilizadores Registados</h3>
                {pendingCount > 0 && (
                    <Badge variant="destructive" className="animate-pulse font-black text-[9px] uppercase px-2 h-5">
                        {pendingCount} Aguardando Perfil
                    </Badge>
                )}
           </div>
           {!isLoading && (
               <p className="text-[10px] font-bold text-muted-foreground uppercase">Total: {filteredAndSortedUsers.length}</p>
           )}
        </div>

        {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 border-2 border-dashed rounded-lg bg-card/50">
                <Loader2 className="h-8 w-8 animate-spin text-primary opacity-20" />
            </div>
        ) : (
             <UserTable 
                users={filteredAndSortedUsers}
                profiles={allProfiles || []}
                onEdit={handleEditUser} 
                onDelete={handleDeleteRequest}
                onSort={handleSort}
                sortConfig={sortConfig}
            />
        )}

      {editingUser && (
        <UserEditDialog
          isOpen={!!editingUser}
          onClose={() => setEditingUser(null)}
          user={editingUser}
          profiles={allProfiles}
          onSave={handleSaveChanges}
        />
      )}

      {deletingUser && (
        <AlertDialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                        <Trash2 className="h-5 w-5" /> Eliminar Utilizador?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta ação irá revogar permanentemente o acesso de <strong className="text-foreground uppercase">{deletingUser.name}</strong> ao sistema.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90 font-bold uppercase text-xs">Sim, Eliminar</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}