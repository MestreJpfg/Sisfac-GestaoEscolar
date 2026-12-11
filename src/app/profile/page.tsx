'use client';

import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useUser, useAuth, useFirestore, useStorage, useDoc, useMemoFirebase } from '@/firebase';
import { updateProfile } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc } from 'firebase/firestore';
import AuthGuard from '@/components/auth-guard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Camera, ArrowLeft, Briefcase, Info, Phone, Mail, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarIcon } from 'lucide-react';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { format, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';


const profileSchema = z.object({
  name: z.string().min(2, 'O nome deve ter pelo menos 2 caracteres.'),
  dateOfBirth: z.date().optional().nullable(),
  phoneNumber: z.string().optional().nullable(),
  position: z.string().optional().nullable(),
  bio: z.string().max(200, 'A biografia não pode exceder 200 caracteres.').optional().nullable(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    const names = name.split(' ');
    if (names.length > 1) {
        return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
};

const formatPhoneNumber = (value: string) => {
    if (!value) return "";
    
    value = value.replace(/\D/g, '');
    value = value.substring(0, 11);
    let formattedValue = '';

    if (value.length > 0) formattedValue = `(${value.substring(0, 2)}`;
    if (value.length > 2) formattedValue = `(${value.substring(0, 2)}) ${value.substring(2, 7)}`;
    if (value.length > 7) formattedValue = `(${value.substring(0, 2)}) ${value.substring(2, 7)}-${value.substring(7)}`;

    if (value.length === 10) formattedValue = `(${value.substring(0, 2)}) ${value.substring(2, 6)}-${value.substring(6, 10)}`;
    if (value.length === 11) formattedValue = `(${value.substring(0, 2)}) ${value.substring(2, 7)}-${value.substring(7, 11)}`;

    return formattedValue;
};


export default function ProfilePage() {
    const { user } = useUser();
    const auth = useAuth();
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);
    
    const userDocRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'users', user.uid);
    }, [user, firestore]);

    const { data: userProfile, isLoading: isUserProfileLoading } = useDoc(userDocRef);

    const profileDocRef = useMemoFirebase(() => {
        if (!userProfile?.profileId || !firestore) return null;
        return doc(firestore, 'profiles', userProfile.profileId);
    }, [userProfile, firestore]);
    
    const { data: profileDetails } = useDoc(profileDocRef);

    const form = useForm<ProfileFormValues>({
        resolver: zodResolver(profileSchema),
        defaultValues: {
            name: '',
            dateOfBirth: null,
            phoneNumber: '',
            position: '',
            bio: '',
        }
    });

    const [photo, setPhoto] = useState<File | null>(null);
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (userProfile) {
            let birthDate = null;
            if (userProfile.dateOfBirth && typeof userProfile.dateOfBirth === 'string') {
                try {
                    birthDate = parse(userProfile.dateOfBirth, 'yyyy-MM-dd', new Date());
                    if (isNaN(birthDate.getTime())) birthDate = new Date(userProfile.dateOfBirth);
                } catch {
                     birthDate = null;
                }
            }

            form.reset({
                name: userProfile.name || user?.displayName || '',
                dateOfBirth: birthDate && !isNaN(birthDate.getTime()) ? birthDate : null,
                phoneNumber: userProfile.phoneNumber ? formatPhoneNumber(userProfile.phoneNumber) : '',
                position: userProfile.position || '',
                bio: userProfile.bio || '',
            });
        }
    }, [userProfile, user, form]);
    
    const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setPhoto(file);
            setPhotoPreview(URL.createObjectURL(file));
        }
    };
    
    const onSubmit = async (data: ProfileFormValues) => {
        if (!user || !firestore) return;

        setIsSaving(true);
        try {
            let newPhotoURL = user.photoURL;

            if (photo && storage) {
                const storageRef = ref(storage, `profile-pictures/${user.uid}`);
                const snapshot = await uploadBytes(storageRef, photo);
                newPhotoURL = await getDownloadURL(snapshot.ref);
            }

            if (auth?.currentUser) {
                await updateProfile(auth.currentUser, { 
                    displayName: data.name,
                    photoURL: newPhotoURL 
                });
            }

            const userDocToUpdate = doc(firestore, 'users', user.uid);
            
            const userData: any = {
                name: data.name,
                dateOfBirth: data.dateOfBirth ? format(data.dateOfBirth, 'yyyy-MM-dd') : null,
                phoneNumber: data.phoneNumber ? data.phoneNumber.replace(/\D/g, '') : null,
                position: data.position,
                bio: data.bio,
                profileCompleted: true,
            };

            if (newPhotoURL) userData.photoURL = newPhotoURL;
            
            await setDoc(userDocToUpdate, userData, { merge: true });

            toast({ title: 'Perfil Atualizado!' });
            router.push('/dashboard');

        } catch (error: any) {
            console.error(error);
            toast({ variant: 'destructive', title: 'Erro ao Atualizar' });
        } finally {
            setIsSaving(false);
        }
    };

    if (isUserProfileLoading || !user) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
        );
    }

    const currentAvatarSrc = photoPreview || userProfile?.photoURL || user.photoURL;
    const profileName = profileDetails?.name || userProfile?.profileId || 'Perfil não definido';

    return (
        <AuthGuard>
            <main className="flex min-h-screen flex-col items-center py-12 bg-muted/40 px-4">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full max-w-4xl space-y-8">
                        <div className="flex items-center justify-between">
                            <Button variant="ghost" type="button" onClick={() => router.push('/dashboard')} className="gap-2 text-muted-foreground hover:text-primary">
                                <ArrowLeft className="h-4 w-4" /> Voltar para a Dashboard
                            </Button>
                            <h1 className="text-sm font-black uppercase tracking-[0.2em] text-muted-foreground">Meu Perfil do Sistema</h1>
                        </div>

                        <Card className="overflow-hidden border-primary/10 shadow-lg">
                            <CardHeader className="p-8 bg-primary/5">
                                <div className="flex flex-col sm:flex-row items-center gap-8">
                                    <div className="relative">
                                        <Avatar className="h-32 w-32 border-4 border-background shadow-xl scale-110">
                                            <AvatarImage src={currentAvatarSrc || undefined} className="object-cover" />
                                            <AvatarFallback className="text-5xl font-black bg-primary/10 text-primary">
                                                {getInitials(form.getValues('name'))}
                                            </AvatarFallback>
                                        </Avatar>
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="icon"
                                            className="absolute -bottom-2 -right-2 rounded-full h-10 w-10 shadow-lg border-2 border-background"
                                            onClick={() => fileInputRef.current?.click()}
                                        >
                                            <Camera className="h-5 w-5" />
                                        </Button>
                                        <input 
                                            type="file" 
                                            ref={fileInputRef}
                                            onChange={handlePhotoChange}
                                            className="hidden"
                                            accept="image/png, image/jpeg"
                                        />
                                    </div>
                                    <div className='text-center sm:text-left space-y-1.5'>
                                        <CardTitle className="text-4xl font-black uppercase tracking-tight">{form.getValues('name') || 'Utilizador'}</CardTitle>
                                        <div className="flex items-center gap-3 justify-center sm:justify-start">
                                            <Badge className="bg-primary/20 text-primary hover:bg-primary/20 border-none font-black text-[10px] uppercase tracking-widest">{profileName}</Badge>
                                            <div className="flex items-center gap-1.5 text-muted-foreground text-sm font-medium italic">
                                                <Mail className="h-3.5 w-3.5" /> {user.email}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>
                        </Card>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            <div className="lg:col-span-2 space-y-8">
                                <Card className="border-primary/5 shadow-sm">
                                    <CardHeader className="pb-4 border-b">
                                        <CardTitle className="flex items-center gap-2 text-lg uppercase font-black tracking-tight text-primary">
                                            <Info className="h-5 w-5" /> Informações Básicas
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-6 pt-6">
                                        <FormField
                                            control={form.control}
                                            name="name"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Nome Completo</FormLabel>
                                                    <FormControl><Input {...field} className="h-11 font-bold bg-muted/20" /></FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="dateOfBirth"
                                            render={({ field }) => (
                                                <FormItem className="flex flex-col">
                                                    <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Data de Nascimento</FormLabel>
                                                    <Popover>
                                                        <PopoverTrigger asChild>
                                                            <FormControl>
                                                                <Button
                                                                    variant={"outline"}
                                                                    className={cn("w-full pl-3 text-left h-11 bg-muted/20 font-medium", !field.value && "text-muted-foreground")}
                                                                >
                                                                    {field.value ? format(field.value, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                                                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                                </Button>
                                                            </FormControl>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-auto p-0" align="start">
                                                            <CalendarComponent
                                                                mode="single"
                                                                captionLayout="dropdown-buttons"
                                                                fromYear={1930}
                                                                toYear={new Date().getFullYear()}
                                                                selected={field.value ?? undefined}
                                                                onSelect={field.onChange}
                                                                disabled={(date) => date > new Date()}
                                                                initialFocus
                                                            />
                                                        </PopoverContent>
                                                    </Popover>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </CardContent>
                                </Card>

                                <Card className="border-primary/5 shadow-sm">
                                    <CardHeader className="pb-4 border-b">
                                        <CardTitle className="flex items-center gap-2 text-lg uppercase font-black tracking-tight text-primary">
                                            <Briefcase className="h-5 w-5" /> Atuação Profissional
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-6 pt-6">
                                         <FormField
                                            control={form.control}
                                            name="position"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Cargo / Função na Escola</FormLabel>
                                                    <FormControl><Input {...field} value={field.value ?? ''} placeholder="Ex: Professor de História" className="h-11 font-bold bg-muted/20" /></FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="bio"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Breve Biografia</FormLabel>
                                                    <FormControl><Textarea {...field} value={field.value ?? ''} placeholder="Conte-nos um pouco sobre a sua trajetória pedagógica..." className="min-h-[120px] bg-muted/20 resize-none leading-relaxed" /></FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </CardContent>
                                </Card>
                            </div>
                            
                            <div className="lg:col-span-1">
                               <Card className="border-primary/5 shadow-sm sticky top-24">
                                    <CardHeader className="pb-4 border-b">
                                        <CardTitle className="flex items-center gap-2 text-lg uppercase font-black tracking-tight text-primary">
                                            <Phone className="h-5 w-5" /> Contacto
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-6 pt-6">
                                        <FormField
                                            control={form.control}
                                            name="phoneNumber"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Nº de Telemóvel / WhatsApp</FormLabel>
                                                    <FormControl>
                                                        <Input
                                                            {...field}
                                                            onChange={(e) => field.onChange(formatPhoneNumber(e.target.value))}
                                                            value={field.value ?? ''}
                                                            placeholder="(XX) XXXXX-XXXX"
                                                            className="h-11 font-bold bg-muted/20"
                                                        />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                         <div className="pt-4 space-y-4">
                                            <Button type="submit" disabled={isSaving} className="w-full h-12 shadow-lg shadow-primary/20 font-black uppercase text-xs tracking-widest">
                                                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                                Salvar Alterações
                                            </Button>
                                            {!userProfile?.profileCompleted && (
                                                <p className="text-[10px] text-center text-destructive font-black uppercase animate-pulse">
                                                    Complete o perfil para aceder ao sistema
                                                </p>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </div>
                    </form>
                </Form>
            </main>
        </AuthGuard>
    );
}
