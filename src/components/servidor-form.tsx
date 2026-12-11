'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useFirestore } from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarIcon, Save, Loader2, User, Briefcase, Landmark } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useState } from 'react';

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

export default function ServidorForm() {
  const { toast } = useToast();
  const firestore = useFirestore();
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<ServidorFormValues>({
    resolver: zodResolver(servidorSchema),
    defaultValues: {
      nomeCompleto: '',
      cpf: '',
      rg: '',
      endereco: '',
      telefone: '',
      email: '',
      cargo: '',
      departamento: '',
      salario: undefined,
      banco: '',
      agencia: '',
      conta: '',
      status: 'Ativo',
    },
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


  const onSubmit = async (data: ServidorFormValues) => {
    if (!firestore) return;
    
    setIsSaving(true);
    
    try {
      const servidorCollectionRef = collection(firestore, 'servidores');
      const id = doc(servidorCollectionRef).id;

      const servidorData = {
        ...data,
        id,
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

      // @ts-ignore - Limpeza de campos auxiliares do formulário que não vão para o banco de forma plana
      delete servidorData.banco; delete servidorData.agencia; delete servidorData.conta;
      
      const docRef = doc(servidorCollectionRef, id);
      setDocumentNonBlocking(docRef, servidorData);

      toast({
        title: "Servidor Cadastrado!",
        description: `${data.nomeCompleto.toUpperCase()} foi adicionado(a) com sucesso.`,
      });

      form.reset();

    } catch (error) {
      console.error("Erro ao cadastrar servidor:", error);
      toast({ variant: 'destructive', title: 'Erro ao cadastrar servidor.' });
    } finally {
        setIsSaving(false);
    }
  };

  return (
    <Card className="border-primary/10 shadow-sm">
      <CardHeader className="bg-muted/30 border-b">
        <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Novo Cadastro de Servidor
        </CardTitle>
        <CardDescription>Insira as informações pessoais, profissionais e bancárias do funcionário.</CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Accordion type="multiple" defaultValue={['item-1', 'item-2']} className="w-full">
              
              <AccordionItem value="item-1" className="border-none">
                <AccordionTrigger className="hover:no-underline py-2 font-bold uppercase text-xs tracking-widest text-primary">
                    <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        1. Informações Pessoais
                    </div>
                </AccordionTrigger>
                <AccordionContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 border-l-2 border-primary/10 ml-2 pl-4">
                   <FormField
                    control={form.control}
                    name="nomeCompleto"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Nome Completo</FormLabel>
                        <FormControl><Input {...field} className="uppercase font-semibold" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="dataNascimento"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Data de Nascimento</FormLabel>
                        <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                    <Button variant="outline" className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                                        {field.value ? format(field.value, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                    </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} captionLayout="dropdown-buttons" fromYear={1950} toYear={new Date().getFullYear()} disabled={(date) => date > new Date()} initialFocus />
                            </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="cpf"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>CPF</FormLabel>
                        <FormControl><Input {...field} onChange={(e) => field.onChange(formatCPF(e.target.value))} placeholder="000.000.000-00" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormField control={form.control} name="rg" render={({ field }) => (
                      <FormItem>
                        <FormLabel>RG</FormLabel>
                        <FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormField control={form.control} name="telefone" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telefone / WhatsApp</FormLabel>
                        <FormControl><Input {...field} onChange={(e) => field.onChange(formatPhone(e.target.value))} placeholder="(85) 90000-0000" value={field.value ?? ''} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField control={form.control} name="endereco" render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Morada Completa</FormLabel>
                        <FormControl><Input {...field} placeholder="Rua, Nº, Bairro, Cidade - UF" value={field.value ?? ''} className="uppercase" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField control={form.control} name="email" render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>E-mail Institucional</FormLabel>
                        <FormControl><Input type="email" {...field} value={field.value ?? ''} className="lowercase" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </AccordionContent>
              </AccordionItem>
              
              <AccordionItem value="item-2" className="border-none mt-4">
                <AccordionTrigger className="hover:no-underline py-2 font-bold uppercase text-xs tracking-widest text-primary">
                    <div className="flex items-center gap-2">
                        <Briefcase className="h-4 w-4" />
                        2. Vínculo Profissional
                    </div>
                </AccordionTrigger>
                <AccordionContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 border-l-2 border-primary/10 ml-2 pl-4">
                  <FormField control={form.control} name="cargo" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cargo / Função</FormLabel>
                        <FormControl><Input {...field} className="uppercase font-semibold" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField control={form.control} name="departamento" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Departamento</FormLabel>
                        <FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="dataAdmissao"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Data de Admissão</FormLabel>
                         <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                    <Button variant="outline" className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                                        {field.value ? format(field.value, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                    </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} captionLayout="dropdown-buttons" fromYear={1980} toYear={new Date().getFullYear()} disabled={(date) => date > new Date()} initialFocus />
                            </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Situação Atual</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl><SelectTrigger className="bg-background"><SelectValue placeholder="Selecione o status" /></SelectTrigger></FormControl>
                          <SelectContent>
                              <SelectItem value="Ativo">Ativo</SelectItem>
                              <SelectItem value="Inativo">Inativo</SelectItem>
                              <SelectItem value="Férias">Férias</SelectItem>
                              <SelectItem value="Licença">Licença</SelectItem>
                          </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                    )}
                  />
                  <FormField control={form.control} name="salario" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Vencimento Bruto (R$)</FormLabel>
                        <FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-3" className="border-none mt-4">
                <AccordionTrigger className="hover:no-underline py-2 font-bold uppercase text-xs tracking-widest text-primary">
                    <div className="flex items-center gap-2">
                        <Landmark className="h-4 w-4" />
                        3. Dados Bancários
                    </div>
                </AccordionTrigger>
                <AccordionContent className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4 border-l-2 border-primary/10 ml-2 pl-4">
                    <FormField control={form.control} name="banco" render={({ field }) => (
                        <FormItem> <FormLabel>Banco</FormLabel> <FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl> <FormMessage /> </FormItem>
                    )} />
                    <FormField control={form.control} name="agencia" render={({ field }) => (
                        <FormItem> <FormLabel>Agência</FormLabel> <FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl> <FormMessage /> </FormItem>
                    )} />
                    <FormField control={form.control} name="conta" render={({ field }) => (
                        <FormItem> <FormLabel>Nº da Conta</FormLabel> <FormControl><Input {...field} value={field.value ?? ''} className="uppercase" /></FormControl> <FormMessage /> </FormItem>
                    )} />
                </AccordionContent>
              </AccordionItem>

            </Accordion>
            <div className="flex justify-end pt-6 border-t">
              <Button type="submit" disabled={isSaving} size="lg" className="px-8 shadow-lg shadow-primary/20">
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {isSaving ? 'A Guardar...' : 'Finalizar Cadastro'}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
