'use client';

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { MultiSelect } from "./multi-select";
import { Label } from "./ui/label";
import { Megaphone, Users, Loader2 } from "lucide-react";

const announcementSchema = z.object({
  title: z.string().min(1, "O título é obrigatório."),
  content: z.string().min(1, "O conteúdo é obrigatório."),
  targetAudience: z.array(z.string()).min(1, "Selecione pelo menos um destinatário."),
});

type AnnouncementFormValues = z.infer<typeof announcementSchema>;

interface AnnouncementEditDialogProps {
  isOpen: boolean;
  onClose: () => void;
  announcement: any | null;
  onSave: (data: AnnouncementFormValues, announcementId?: string) => void;
  profiles: any[];
}

export default function AnnouncementEditDialog({ isOpen, onClose, announcement, onSave, profiles }: AnnouncementEditDialogProps) {

  const form = useForm<AnnouncementFormValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: {
      title: '',
      content: '',
      targetAudience: [],
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (announcement && announcement.id) {
        form.reset({
          title: announcement.title || '',
          content: announcement.content || '',
          targetAudience: announcement.targetAudience || [],
        });
      } else {
        form.reset({
            title: '',
            content: '',
            targetAudience: [],
        });
      }
    }
  }, [announcement, isOpen, form]);

  const audienceOptions = useMemo(() => [
    { value: 'all', label: 'Todos os Utilizadores' },
    ...(profiles?.map(p => ({ value: p.id, label: `Perfil: ${p.name}` })) || [])
  ], [profiles]);

  const onSubmit = (data: AnnouncementFormValues) => {
    onSave(data, announcement?.id);
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 uppercase text-primary">
            <Megaphone className="h-5 w-5" />
            {announcement?.id ? 'Editar Comunicado' : 'Criar Novo Aviso'}
          </DialogTitle>
          <DialogDescription>
            Publique informações importantes para os perfis selecionados.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 py-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Título do Aviso</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Ex: Reunião Pedagógica Extraordinária" className="h-11 bg-muted/10 font-bold" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Mensagem Detalhada</FormLabel>
                  <FormControl>
                    <Textarea 
                        {...field} 
                        placeholder="Escreva aqui o conteúdo do comunicado..." 
                        className="min-h-[140px] bg-muted/10 resize-none"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

             <FormField
                control={form.control}
                name="targetAudience"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground ml-1 flex items-center gap-1.5">
                            <Users className="h-3 w-3" /> Quem deve ler este aviso?
                        </FormLabel>
                        <MultiSelect
                            options={audienceOptions}
                            selected={field.value}
                            onChange={field.onChange}
                            placeholder="Selecione os perfis..."
                            isLoading={!profiles}
                        />
                        <FormMessage />
                    </FormItem>
                )}
             />

            <DialogFooter className="pt-4 gap-2 border-t">
              <Button type="button" variant="outline" onClick={onClose} className="h-11 px-6 font-bold uppercase text-xs">Cancelar</Button>
              <Button type="submit" className="h-11 px-8 shadow-lg shadow-primary/20 font-bold uppercase text-xs">
                 Publicar Agora
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
