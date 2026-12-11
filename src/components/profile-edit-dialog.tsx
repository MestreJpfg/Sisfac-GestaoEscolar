
'use client';

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ScrollArea } from "./ui/scroll-area";
import { Checkbox } from "./ui/checkbox";

const permissionKeys = [
    'manage:students',
    'manage:attendance',
    'manage:grades',
    'manage:ranking',
    'manage:occurrences',
    'manage:transcript',
    'manage:announcements',
    'manage:cadastros',
    'manage:users',
    'manage:migration',
    'manage:database'
] as const;

const profileSchema = z.object({
  name: z.string().min(1, "O nome do perfil é obrigatório."),
  description: z.string().optional().nullable(),
  permissions: z.any(),
  color: z.string().optional().nullable(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface ProfileEditDialogProps {
  isOpen: boolean;
  onClose: () => void;
  profile: any | null;
  onSave: (data: ProfileFormValues, profileId?: string) => void;
}

const allPermissions = [
    { id: 'manage:students', label: 'Gestão de Alunos (Fichas, Documentos e Listas)' },
    { id: 'manage:attendance', label: 'Gestão de Frequência (Chamada e Relatórios)' },
    { id: 'manage:grades', label: 'Gestão de Notas (Lançamento e Boletins)' },
    { id: 'manage:ranking', label: 'Gestão de Ranking e Excelência Académica' },
    { id: 'manage:occurrences', label: 'Gestão de Ocorrências Disciplinares' },
    { id: 'manage:transcript', label: 'Gestão de Históricos Escolares' },
    { id: 'manage:announcements', label: 'Gestão de Comunicados' },
    { id: 'manage:cadastros', label: 'Gestão de Servidores (RH)' },
    { id: 'manage:users', label: 'Gestão de Utilizadores e Perfis' },
    { id: 'manage:migration', label: 'Gestão de Anos Letivos (Transição)' },
    { id: 'manage:database', label: 'Gestão de Sistema e Base de Dados' },
];


export default function ProfileEditDialog({ isOpen, onClose, profile, onSave }: ProfileEditDialogProps) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      description: '',
      permissions: {},
      color: '#808080',
    },
  });

  useEffect(() => {
    if (isOpen) {
      const basePermissions: Record<string, boolean> = {};
      permissionKeys.forEach(key => {
        basePermissions[key] = false;
      });

      if (profile && profile.id) {
        form.reset({
          name: profile.name || '',
          description: profile.description || '',
          permissions: { ...basePermissions, ...(profile.permissions || {}) },
          color: profile.color || '#808080',
        });
      } else {
        form.reset({
          name: '',
          description: '',
          permissions: basePermissions,
          color: '#808080',
        });
      }
    }
  }, [profile, isOpen, form]);

  const onSubmit = (data: ProfileFormValues) => {
    const cleanedPermissions: Record<string, boolean> = {};
    if (data.permissions) {
        Object.keys(data.permissions).forEach(key => {
            cleanedPermissions[key] = !!data.permissions[key];
        });
    }

    onSave({
        ...data,
        permissions: cleanedPermissions
    }, profile?.id);
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="uppercase font-black tracking-tight text-primary">{profile?.id ? 'Editar Perfil de Acesso' : 'Criar Novo Perfil'}</DialogTitle>
          <DialogDescription className="text-xs font-bold uppercase">
            Configure as permissões unificadas para este nível de utilizador.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
             <ScrollArea className="flex-1 pr-6 -mr-6">
               <div className="space-y-6 py-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Nome do Perfil</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Ex: Monitor(a)" className="h-11 font-bold bg-muted/10" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormField
                    control={form.control}
                    name="color"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Cor de Identificação</FormLabel>
                        <FormControl>
                            <div className="flex items-center gap-2">
                                <Input type="color" {...field} value={field.value ?? '#808080'} className="p-1 h-11 w-16 cursor-pointer border-none" />
                                <Input 
                                    value={field.value ?? ''} 
                                    onChange={field.onChange} 
                                    placeholder="#RRGGBB"
                                    className="flex-1 h-11 font-mono uppercase"
                                />
                            </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Descrição Curta</FormLabel>
                        <FormControl>
                          <Textarea {...field} value={field.value ?? ''} placeholder="Descreva a responsabilidade deste perfil..." className="min-h-[80px] bg-muted/10 resize-none" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                <FormItem>
                    <div className="mb-4">
                        <FormLabel className="text-xs font-black uppercase text-primary">Permissões de Módulo</FormLabel>
                        <p className="text-[10px] text-muted-foreground font-medium italic">
                        Selecione as áreas que este perfil poderá visualizar e gerir integralmente.
                        </p>
                    </div>
                    <div className="grid gap-2 p-4 border rounded-xl bg-muted/5">
                    {allPermissions.map((item) => (
                        <FormField
                            key={item.id}
                            control={form.control}
                            name={`permissions.${item.id}`}
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center space-x-3 space-y-0 p-3 rounded-lg hover:bg-muted/20 transition-colors border-b last:border-0 border-primary/5">
                                    <FormControl>
                                        <Checkbox
                                            checked={!!field.value}
                                            onCheckedChange={field.onChange}
                                        />
                                    </FormControl>
                                    <FormLabel className="font-bold text-xs uppercase cursor-pointer flex-1">
                                        {item.label}
                                    </FormLabel>
                                </FormItem>
                            )}
                        />
                    ))}
                    </div>
                    <FormMessage />
                </FormItem>
               </div>
             </ScrollArea>
             <DialogFooter className="pt-6 border-t mt-auto gap-2">
                <Button type="button" variant="outline" onClick={onClose} className="h-11 px-6 font-bold uppercase text-xs">Cancelar</Button>
                <Button type="submit" className="h-11 px-8 shadow-lg shadow-primary/20 font-bold uppercase text-xs">Salvar Definições</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
