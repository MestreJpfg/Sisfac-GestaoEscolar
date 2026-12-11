'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useFirestore, useUser } from '@/firebase';
import { collection, doc, query, getDocs, deleteDoc, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Plus, Megaphone, Trash2, Edit, Search, Loader2, Calendar, User, Users } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import AnnouncementEditDialog from '@/components/announcement-edit-dialog';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Separator } from '@/components/ui/separator';

export default function AnnouncementsPage() {
    const router = useRouter();
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();
    
    const [editingAnnouncement, setEditingAnnouncement] = useState<any | null>(null);
    const [deletingAnnouncement, setDeletingAnnouncement] = useState<any | null>(null);
    const [isNew, setIsNew] = useState(false);

    const [announcements, setAnnouncements] = useState<any[]>([]);
    const [profiles, setProfiles] = useState<any[]>([]);
    const [isLoadingData, setIsLoadingData] = useState(true);

    useEffect(() => {
        if (!firestore) return;

        const fetchData = async () => {
            setIsLoadingData(true);
            try {
                const announcementsQuery = query(collection(firestore, 'announcements'), orderBy('createdAt', 'desc'));
                const profilesQuery = query(collection(firestore, 'profiles'), orderBy('name', 'asc'));

                const [announcementsSnapshot, profilesSnapshot] = await Promise.all([
                    getDocs(announcementsQuery),
                    getDocs(profilesQuery)
                ]);

                setAnnouncements(announcementsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
                setProfiles(profilesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));

            } catch (error) {
                console.error("Error fetching data:", error);
                toast({
                    variant: 'destructive',
                    title: 'Erro de Conexão',
                    description: 'Não foi possível carregar os comunicados.',
                });
            } finally {
                setIsLoadingData(false);
            }
        };

        fetchData();
    }, [firestore, toast]);

    const profileMap = useMemo(() => new Map(profiles?.map(p => [p.id, p.name])), [profiles]);

    const handleNewAnnouncement = () => {
        setEditingAnnouncement({});
        setIsNew(true);
    };

    const handleEditAnnouncement = (announcement: any) => {
        setEditingAnnouncement(announcement);
        setIsNew(false);
    };

    const handleSaveAnnouncement = (data: any, announcementId?: string) => {
        if (!firestore || !user) return;

        const id = announcementId || doc(collection(firestore, 'announcements')).id;
        const docRef = doc(firestore, 'announcements', id);
        
        const announcementData = {
            ...data,
            id: id,
            authorId: user.uid,
            authorName: user.displayName,
            createdAt: announcementId && editingAnnouncement.createdAt ? editingAnnouncement.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        setDocumentNonBlocking(docRef, announcementData, { merge: true });
        
        if (isNew) {
            setAnnouncements(prev => [announcementData, ...prev]);
        } else {
            setAnnouncements(prev => prev.map(ann => ann.id === id ? announcementData : ann));
        }

        toast({
            title: isNew ? "Comunicado Criado" : "Comunicado Atualizado",
            description: `O aviso "${data.title}" está agora visível para o público selecionado.`,
        });
        
        setEditingAnnouncement(null);
        setIsNew(false);
    };

    const confirmDelete = async () => {
        if (!firestore || !deletingAnnouncement) return;
        try {
            await deleteDoc(doc(firestore, 'announcements', deletingAnnouncement.id));
            setAnnouncements(prev => prev.filter(ann => ann.id !== deletingAnnouncement.id));
            toast({ title: "Comunicado removido com sucesso." });
        } catch (error) {
            toast({ variant: 'destructive', title: 'Erro ao eliminar comunicado.' });
        } finally {
            setDeletingAnnouncement(null);
        }
    };
    
    const getAudienceLabels = (targetAudience: string[]) => {
        if (!targetAudience) return [];
        if (targetAudience.includes('all')) return ['Todos os Utilizadores'];
        return targetAudience.map(id => profileMap.get(id) || id);
    };

    return (
        <AuthGuard>
            <div className="flex min-h-screen flex-col bg-background">
                <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                    <div className="container flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" onClick={() => router.push('/dashboard')}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div className="flex items-center gap-2">
                                <div className="bg-primary/10 p-1.5 rounded-md">
                                    <Megaphone className="h-5 w-5 text-primary" />
                                </div>
                                <h1 className="text-lg font-bold tracking-tight hidden sm:block">Quadro de Avisos</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-3">
                            <Button onClick={handleNewAnnouncement} className="shadow-lg shadow-primary/20">
                                <Plus className="mr-2 h-4 w-4" /> Novo Aviso
                            </Button>
                            <nav className="flex items-center space-x-1">
                                <ThemeToggle />
                                <UserNav />
                            </nav>
                        </div>
                    </div>
                </header>

                <main className="flex-1 py-10">
                    <div className="container max-w-4xl px-4">
                        {isLoadingData ? (
                             <div className="flex flex-col h-64 items-center justify-center space-y-4">
                                <Loader2 className="h-10 w-10 animate-spin text-primary opacity-20" />
                                <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest">A sincronizar mural...</p>
                            </div>
                        ) : announcements.length > 0 ? (
                           <div className="space-y-6">
                             {announcements.map((ann) => (
                                <Card key={ann.id} className="group border-primary/10 hover:border-primary/30 transition-all shadow-sm">
                                    <CardHeader className="pb-3">
                                        <div className="flex justify-between items-start">
                                            <div className="space-y-1">
                                                <CardTitle className="text-xl font-bold uppercase tracking-tight group-hover:text-primary transition-colors">{ann.title}</CardTitle>
                                                <div className="flex items-center gap-4 text-[10px] font-bold text-muted-foreground uppercase">
                                                    <span className="flex items-center gap-1.5">
                                                        <User className="h-3 w-3" /> {ann.authorName || 'Coordenação'}
                                                    </span>
                                                    <span className="flex items-center gap-1.5">
                                                        <Calendar className="h-3 w-3" /> {ann.createdAt ? format(new Date(ann.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : '---'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <Button variant="ghost" size="icon" className="h-8 w-8 text-primary" onClick={() => handleEditAnnouncement(ann)}>
                                                    <Edit className="h-4 w-4"/>
                                                </Button>
                                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeletingAnnouncement(ann)}>
                                                    <Trash2 className="h-4 w-4"/>
                                                </Button>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="pb-4">
                                        <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/80">{ann.content}</p>
                                    </CardContent>
                                    <Separator className="opacity-50" />
                                    <CardFooter className="py-3 bg-muted/20">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-[9px] font-black uppercase text-muted-foreground flex items-center gap-1">
                                                <Users className="h-3 w-3" /> Destinatários:
                                            </span>
                                            {getAudienceLabels(ann.targetAudience).map(label => (
                                                <Badge key={label} variant="outline" className="text-[9px] font-bold uppercase border-primary/20 bg-background">{label}</Badge>
                                            ))}
                                        </div>
                                    </CardFooter>
                                </Card>
                            ))}
                           </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-2xl bg-muted/5">
                                <div className="bg-primary/5 p-6 rounded-full mb-6">
                                    <Megaphone className="h-16 w-16 text-primary/20" />
                                </div>
                                <h3 className="text-xl font-bold uppercase tracking-tight">O Mural está Limpo</h3>
                                <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto italic">
                                    Ainda não existem comunicados ativos. Utilize o botão acima para partilhar informações com a equipa.
                                </p>
                            </div>
                        )}
                    </div>
                </main>
                <AppFooter />
            </div>

            {editingAnnouncement && (
                <AnnouncementEditDialog
                    isOpen={!!editingAnnouncement}
                    onClose={() => setEditingAnnouncement(null)}
                    announcement={isNew ? null : editingAnnouncement}
                    onSave={handleSaveAnnouncement}
                    profiles={profiles}
                />
            )}

            <AlertDialog open={!!deletingAnnouncement} onOpenChange={() => setDeletingAnnouncement(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Trash2 className="h-5 w-5 text-destructive" />
                            Eliminar Comunicado?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Deseja remover permanentemente o comunicado intitulado <strong className="text-foreground uppercase">"{deletingAnnouncement?.title}"</strong>? Esta ação não pode ser revertida.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90 font-bold uppercase text-xs">Sim, Eliminar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </AuthGuard>
    );
}
