'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarIcon, Save, X, User, Briefcase, Landmark } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { format, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { ScrollArea } from './ui/scroll-area';

const servidorSchema = z.object({
  nomeCompleto: z.string().min(3, "O nome completo é obrigatório."),
  dataNascimento: z.date({ required_error: "A data de nascimento é obrigatória." }),
  cpf: z.string().min(11, "O CPF é obrigatório.").max(14),
  rg: z.string().optional(),
  endereco: z.string().optional(),
  telefone: z.string().optional(),
  email: z.string().email("Formato de e-mail inválido.").optional().or(z.literal('')),
  cargo: z.string().min(2, "O cargo é obrigatório."),
  departamento: z.string().optional(),
  dataAdmissao: z.date({ required_error: "A data de admissão é obrigatória." }),
  salario: z.coerce.number().optional(),
  banco: z.string().optional(),
  agencia: z.string().optional(),
  conta: z.string().optional(),
  status: z.string().min(1, "O status é obrigatório."),
});

type ServidorFormValues = z.infer<typeof servidorSchema>;

interface ServidorEditDialogProps {
  isOpen: boolean;
  onClose: () => void;
  servidor: any;
  onSave: (data: any) => void;
}

export default function ServidorEditDialog({ isOpen, onClose, servidor, onSave }: ServidorEditDialogProps) {
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<ServidorFormValues>({
    resolver: zodResolver(servidorSchema),
    defaultValues: {},
  });
  
  const formatCPF = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})/, '$1-$2')
      .substring(0, 14);
  };
  
  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length <= 10) {
        return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    }
    return cleaned.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3').substring(0, 15);
  };

  useEffect(() => {
    if (servidor && isOpen) {
        const parseDate = (dateString: any) => {
            if(!dateString) return new Date();
            const date = typeof dateString === 'string' ? parse(dateString, 'yyyy-MM-dd', new Date()) : new Date(dateString);
            return isNaN(date.getTime()) ? new Date() : date;
        }

        form.reset({
            nomeCompleto: servidor.nomeCompleto || '',
            dataNascimento: parseDate(servidor.dataNascimento),
            cpf: servidor.cpf ? formatCPF(servidor.cpf) : '',
            rg: servidor.rg || '',
            endereco: servidor.endereco || '',
            telefone: servidor.telefone ? formatPhone(servidor.telefone) : '',
            email: servidor.email || '',
            cargo: servidor.cargo || '',
            departamento: servidor.departamento || '',
            dataAdmissao: parseDate(servidor.dataAdmissao),
            salario: servidor.salario || undefined,
            banco: servidor.dadosBancarios?.banco || '',
            agencia: servidor.dadosBancarios?.agencia || '',
            conta: servidor.dadosBancarios?.conta || '',
            status: servidor.status || 'Ativo',
        });
    }
  }, [servidor, isOpen, form]);

  const onSubmit = async (data: ServidorFormValues) => {
    setIsSaving(true);
    try {
        const updatedData = {
            ...data,
            nomeCompleto: data.nomeCompleto.toUpperCase(),
            cargo: data.cargo.toUpperCase(),
            departamento: data.departamento?.toUpperCase() || null,
            endereco: data.endereco?.toUpperCase() || null,
            dataNascimento: format(data.dataNascimento, 'yyyy-MM-dd'),
            dataAdmissao: format(data.dataAdmissao, 'yyyy-MM-dd'),
            cpf: data.cpf.replace(/\D/g, ''),
            telefone: data.telefone?.replace(/\D/g, '') || null,
            salario: data.salario || null,
            dadosBancarios: {
                banco: data.banco?.toUpperCase() || null,
                agencia: data.agencia?.toUpperCase() || null,
                conta: data.conta?.toUpperCase() || null,
            }
        };

        // @ts-ignore
        delete updatedData.banco; delete updatedData.agencia; delete updatedData.conta;

        onSave(updatedData);
    } catch (error) {
      console.error("Erro ao atualizar servidor:", error);
    } finally {
        setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-2xl h-[85vh] flex flex-col p-0 overflow-hidden">
            <DialogHeader className="p-6 bg-muted/20 border-b">
                <DialogTitle className="flex items-center gap-2 uppercase text-primary">
                    <User className="h-5 w-5" />
                    Editar Ficha de Servidor
                </DialogTitle>
                <DialogDescription>Atualize os dados profissionais ou pessoais de {servidor.nomeCompleto}.</DialogDescription>
            </DialogHeader>
            <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
                <ScrollArea className="flex-1 px-6">
                    <Accordion type="multiple" defaultValue={['item-1', 'item-2']} className="w-full py-4">
                        <AccordionItem value="item-1" className="border-none">
                            <AccordionTrigger className="hover:no-underline font-bold text-xs uppercase tracking-widest text-primary">Dados Pessoais</AccordionTrigger>
                            <AccordionContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 border-l-2 border-primary/10 ml-2 pl-4">
                                <FormField control={form.control} name="nomeCompleto" render={({ field }) => ( <FormItem className="md:col-span-2"><FormLabel>Nome Completo</FormLabel><FormControl><Input {...field} className="uppercase font-semibold" /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="dataNascimento" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Data de Nascimento</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant="outline" className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}><CalendarIcon className="mr-2 h-4 w-4" />{field.value ? format(field.value, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}</Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} captionLayout="dropdown-buttons" fromYear={1950} toYear={new Date().getFullYear()} disabled={(date) => date > new Date()} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="cpf" render={({ field }) => (<FormItem><FormLabel>CPF</FormLabel><FormControl><Input {...field} onChange={(e) => field.onChange(formatCPF(e.target.value))} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="telefone" render={({ field }) => (<FormItem><FormLabel>Telefone</FormLabel><FormControl><Input {...field} onChange={(e) => field.onChange(formatPhone(e.target.value))} placeholder="(85) 90000-0000" value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>E-mail</FormLabel><FormControl><Input type="email" {...field} value={field.value ?? ''} className="lowercase" /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="endereco" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Endereço</FormLabel><FormControl><Input {...field} placeholder="Rua, Nº, Bairro, Cidade - UF" value={field.value ?? ''} className="uppercase" /></FormControl><FormMessage /></FormItem>)} />
                            </AccordionContent>
                        </AccordionItem>
                        <AccordionItem value="item-2" className="border-none mt-4">
                            <AccordionTrigger className="hover:no-underline font-bold text-xs uppercase tracking-widest text-primary">Contrato & Função</AccordionTrigger>
                            <AccordionContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 border-l-2 border-primary/10 ml-2 pl-4">
                                <FormField control={form.control} name="cargo" render={({ field }) => (<FormItem><FormLabel>Cargo / Função</FormLabel><FormControl><Input {...field} className="uppercase font-semibold" /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="departamento" render={({ field }) => (<FormItem><FormLabel>Departamento</FormLabel><FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="dataAdmissao" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Data de Admissão</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant="outline" className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}><CalendarIcon className="mr-2 h-4 w-4" />{field.value ? format(field.value, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}</Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} captionLayout="dropdown-buttons" fromYear={1980} toYear={new Date().getFullYear()} disabled={(date) => date > new Date()} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel>Situação</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="bg-background"><SelectValue placeholder="Selecione o status" /></SelectTrigger></FormControl><SelectContent><SelectItem value="Ativo">Ativo</SelectItem><SelectItem value="Inativo">Inativo</SelectItem><SelectItem value="Férias">Férias</SelectItem><SelectItem value="Licença">Licença</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="salario" render={({ field }) => (<FormItem><FormLabel>Salário Bruto</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                            </AccordionContent>
                        </AccordionItem>
                        <AccordionItem value="item-3" className="border-none mt-4">
                            <AccordionTrigger className="hover:no-underline font-bold text-xs uppercase tracking-widest text-primary">Dados Bancários</AccordionTrigger>
                            <AccordionContent className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4 border-l-2 border-primary/10 ml-2 pl-4">
                                <FormField control={form.control} name="banco" render={({ field }) => (<FormItem><FormLabel>Banco</FormLabel><FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="agencia" render={({ field }) => (<FormItem><FormLabel>Agência</FormLabel><FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="conta" render={({ field }) => (<FormItem><FormLabel>Conta</FormLabel><FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl><FormMessage /></FormItem>)} />
                            </AccordionContent>
                        </AccordionItem>
                    </Accordion>
                </ScrollArea>
                <DialogFooter className="p-6 bg-muted/20 border-t mt-auto">
                    <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
                        <X className="mr-2 h-4 w-4" /> Cancelar
                    </Button>
                    <Button type="submit" disabled={isSaving} className="px-6 shadow-lg shadow-primary/20">
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        {isSaving ? 'A Guardar...' : 'Guardar Alterações'}
                    </Button>
                </DialogFooter>
            </form>
            </Form>
        </DialogContent>
    </Dialog>
  );
}
