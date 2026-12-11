'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from './ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { User, Calendar as CalendarIcon, Clock, Users, ShieldAlert, Loader2, X, Search, Info } from 'lucide-react';
import { format } from 'date-fns';
import { Badge } from './ui/badge';
import { Card, CardContent } from './ui/card';
import { Label } from "./ui/label";

const occurrenceSchema = z.object({
  studentId: z.string().min(1, "Selecione um aluno."),
  studentName: z.string(),
  studentClass: z.string(),
  type: z.string().min(1, "Selecione o tipo de ocorrência."),
  date: z.string().min(1, "A data é obrigatória."),
  time: z.string().min(1, "A hora é obrigatória."),
  description: z.string().min(10, "Descreva detalhadamente o ocorrido (mínimo 10 caracteres)."),
  reportedBy: z.string().min(1, "Identifique quem está relatando."),
  involvedStudents: z.array(z.string()).default([]),
  penalty: z.string().min(1, "Selecione a penalidade aplicada ou prevista."),
  status: z.string().min(1, "Selecione o status atual."),
});

type OccurrenceFormValues = z.infer<typeof occurrenceSchema>;

interface OccurrenceFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => void;
  occurrence: any | null;
  students: any[];
  isSaving?: boolean;
}

export default function OccurrenceFormDialog({ isOpen, onClose, onSave, occurrence, students, isSaving = false }: OccurrenceFormDialogProps) {
    const { toast } = useToast();
    const [searchStudent, setSearchStudent] = useState('');
    const [searchInvolved, setSearchInvolved] = useState('');
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);

    const form = useForm<OccurrenceFormValues>({
        resolver: zodResolver(occurrenceSchema),
        defaultValues: {
            studentId: '',
            studentName: '',
            studentClass: '',
            type: '',
            date: format(new Date(), 'yyyy-MM-dd'),
            time: format(new Date(), 'HH:mm'),
            description: '',
            reportedBy: '',
            involvedStudents: [],
            penalty: 'Nenhuma',
            status: 'Ativa',
        }
    });

    useEffect(() => {
        if (isOpen) {
            if (occurrence) {
                const dateObj = new Date(occurrence.date);
                form.reset({
                    ...occurrence,
                    date: format(dateObj, 'yyyy-MM-dd'),
                    time: format(dateObj, 'HH:mm'),
                    involvedStudents: Array.isArray(occurrence.involvedStudents) ? occurrence.involvedStudents : [],
                });
                setSelectedStudent({ id: occurrence.studentId, nome: occurrence.studentName, serie: '', classe: '' });
            } else {
                form.reset({
                    studentId: '',
                    studentName: '',
                    studentClass: '',
                    type: '',
                    date: format(new Date(), 'yyyy-MM-dd'),
                    time: format(new Date(), 'HH:mm'),
                    description: '',
                    reportedBy: '',
                    involvedStudents: [],
                    penalty: 'Nenhuma',
                    status: 'Ativa',
                });
                setSelectedStudent(null);
            }
        }
    }, [occurrence, isOpen, form]);

    const studentSuggestions = useMemo(() => {
        if (searchStudent.length < 3) return [];
        const lower = searchStudent.toLowerCase();
        return students.filter(s => s.nome?.toLowerCase().includes(lower)).slice(0, 5);
    }, [students, searchStudent]);

    const involvedSuggestions = useMemo(() => {
        if (searchInvolved.length < 3) return [];
        const lower = searchInvolved.toLowerCase();
        const currentInvolved = form.getValues('involvedStudents') || [];
        return students.filter(s => 
            s.id !== selectedStudent?.id &&
            s.nome?.toLowerCase().includes(lower) &&
            !currentInvolved.some(name => name.includes(s.nome))
        ).slice(0, 5);
    }, [students, searchInvolved, selectedStudent, form]);

    const handleSelectStudent = (student: any) => {
        setSelectedStudent(student);
        form.setValue('studentId', student.id, { shouldValidate: true });
        form.setValue('studentName', student.nome);
        form.setValue('studentClass', `${student.serie || ''} ${student.classe || ''} (${student.turno || ''})`.toUpperCase().trim());
        setSearchStudent('');
    };

    const handleAddInvolved = (student: any) => {
        const current = form.getValues('involvedStudents') || [];
        const studentInfo = `${student.nome} (${student.serie || ''} ${student.classe || ''})`.toUpperCase();
        if (!current.includes(studentInfo)) {
            form.setValue('involvedStudents', [...current, studentInfo]);
        }
        setSearchInvolved('');
    };

    const handleRemoveInvolved = (studentInfo: string) => {
        const current = form.getValues('involvedStudents') || [];
        form.setValue('involvedStudents', current.filter(s => s !== studentInfo));
    };

    const onSubmit = (values: OccurrenceFormValues) => {
        const fullDate = new Date(`${values.date}T${values.time}`).toISOString();
        const finalData = {
            ...values,
            date: fullDate,
            id: occurrence?.id
        };
        // @ts-ignore
        delete finalData.time;
        onSave(finalData);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-2xl h-[90vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="p-6 bg-muted/30 border-b">
                    <DialogTitle className="flex items-center gap-2 uppercase text-primary">
                        <ShieldAlert className="h-5 w-5" />
                        {occurrence ? 'Editar Ficha Disciplinar' : 'Novo Registo Disciplinar'}
                    </DialogTitle>
                    <DialogDescription>Preencha os detalhes do incidente para arquivamento e possível convocação de pais.</DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
                        <ScrollArea className="flex-1 px-6">
                            <div className="space-y-6 py-6">
                                {/* Busca de Aluno Principal */}
                                <div className="space-y-3 p-4 rounded-xl border-2 border-dashed bg-primary/5">
                                    <Label className="font-bold text-xs uppercase tracking-widest text-primary flex items-center gap-2">
                                        <User className="h-4 w-4" /> Aluno Principal
                                    </Label>
                                    {!selectedStudent ? (
                                        <div className="relative group">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                                            <Input 
                                                placeholder="Digite o nome para pesquisar (mínimo 3 letras)..." 
                                                value={searchStudent}
                                                onChange={(e) => setSearchStudent(e.target.value)}
                                                className="pl-10 bg-background"
                                            />
                                            {studentSuggestions.length > 0 && (
                                                <Card className="absolute z-50 w-full mt-1 shadow-2xl border-primary/20">
                                                    <CardContent className="p-1">
                                                        {studentSuggestions.map(s => (
                                                            <div 
                                                                key={s.id} 
                                                                className="p-3 hover:bg-primary/5 cursor-pointer border-b last:border-0 rounded-md transition-colors"
                                                                onMouseDown={() => handleSelectStudent(s)}
                                                            >
                                                                <p className="font-bold text-sm uppercase">{s.nome}</p>
                                                                <p className="text-[10px] text-muted-foreground uppercase font-semibold">{s.serie} {s.classe} • {s.turno}</p>
                                                            </div>
                                                        ))}
                                                    </CardContent>
                                                </Card>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between p-3 bg-background border rounded-lg shadow-sm">
                                            <div className="flex items-center gap-3">
                                                <div className="bg-primary/10 p-2 rounded-full"><User className="h-4 w-4 text-primary" /></div>
                                                <div>
                                                    <p className="font-black text-sm uppercase">{selectedStudent.nome}</p>
                                                    <p className="text-[10px] font-bold text-muted-foreground uppercase">{form.getValues('studentClass')}</p>
                                                </div>
                                            </div>
                                            {!occurrence && (
                                                <Button variant="ghost" size="sm" onClick={() => { setSelectedStudent(null); form.setValue('studentId', ''); }} className="text-[10px] font-bold uppercase h-7">
                                                    Alterar Aluno
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                    <FormField control={form.control} name="studentId" render={({ field }) => (<FormItem className="hidden"><FormControl><Input {...field} type="hidden" /></FormControl></FormItem>)} />
                                    <FormMessage />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <FormField control={form.control} name="type" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Classificação do Evento</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl><SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    <SelectItem value="Indisciplina">Indisciplina em Sala</SelectItem>
                                                    <SelectItem value="Atraso">Atraso Recorrente</SelectItem>
                                                    <SelectItem value="Briga">Conflito Físico / Briga</SelectItem>
                                                    <SelectItem value="Ofensa">Ofensa Verbal / Bullying</SelectItem>
                                                    <SelectItem value="Falta">Falta Grave</SelectItem>
                                                    <SelectItem value="Uso de Celular">Uso Indevido de Tecnologia</SelectItem>
                                                    <SelectItem value="Patrimonial">Dano ao Património</SelectItem>
                                                    <SelectItem value="Outros">Outros Incidentes</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name="reportedBy" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Responsável pelo Relato</FormLabel>
                                            <FormControl><Input {...field} placeholder="Ex: Prof. Silva" className="bg-background h-10" /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <FormField control={form.control} name="date" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Data da Ocorrência</FormLabel>
                                            <FormControl><Input type="date" {...field} className="bg-background h-10" /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name="time" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Horário Aproximado</FormLabel>
                                            <FormControl><Input type="time" {...field} className="bg-background h-10" /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                </div>

                                <FormField control={form.control} name="description" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Relato Detalhado dos Factos</FormLabel>
                                        <FormControl>
                                            <Textarea 
                                                {...field} 
                                                placeholder="Descreva objetivamente o que aconteceu, as testemunhas e as primeiras providências tomadas..." 
                                                className="min-h-[140px] bg-background text-sm leading-relaxed"
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />

                                {/* Outros Alunos Envolvidos */}
                                <div className="space-y-4 p-4 rounded-xl border bg-muted/20">
                                    <Label className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-2">
                                        <Users className="h-4 w-4" /> Coparticipantes ou Envolvidos (Opcional)
                                    </Label>
                                    <div className="relative group">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                                        <Input 
                                            placeholder="Pesquisar outros alunos envolvidos..." 
                                            value={searchInvolved}
                                            onChange={(e) => setSearchInvolved(e.target.value)}
                                            className="pl-10 bg-background h-10"
                                        />
                                        {involvedSuggestions.length > 0 && (
                                            <Card className="absolute z-50 w-full mt-1 shadow-2xl border-primary/20">
                                                <CardContent className="p-1">
                                                    {involvedSuggestions.map(s => (
                                                        <div 
                                                            key={s.id} 
                                                            className="p-3 hover:bg-primary/5 cursor-pointer border-b last:border-0 rounded-md transition-colors"
                                                            onMouseDown={() => handleAddInvolved(s)}
                                                        >
                                                            <p className="font-bold text-sm uppercase">{s.nome}</p>
                                                            <p className="text-[10px] text-muted-foreground uppercase">{s.serie} {s.classe}</p>
                                                        </div>
                                                    ))}
                                                </CardContent>
                                            </Card>
                                        )}
                                    </div>
                                    
                                    <div className="flex flex-wrap gap-2">
                                        {form.watch('involvedStudents')?.map((studentInfo, index) => (
                                            <Badge key={index} variant="secondary" className="pl-3 pr-1 py-1.5 flex items-center gap-2 border-primary/20 bg-background group">
                                                <span className="text-[10px] font-bold uppercase">{studentInfo}</span>
                                                <Button 
                                                    type="button" 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-5 w-5 rounded-full hover:bg-destructive hover:text-white" 
                                                    onClick={() => handleRemoveInvolved(studentInfo)}
                                                >
                                                    <X className="h-3 w-3" />
                                                </Button>
                                            </Badge>
                                        ))}
                                        {(!form.watch('involvedStudents') || form.watch('involvedStudents').length === 0) && (
                                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground italic pl-1">
                                                <Info className="h-3 w-3" />
                                                Nenhum outro aluno selecionado para este caso.
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <FormField control={form.control} name="penalty" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Providência / Penalidade</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl><SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    <SelectItem value="Nenhuma">Apenas Registo em Prontuário</SelectItem>
                                                    <SelectItem value="Advertência Verbal">Advertência Verbal</SelectItem>
                                                    <SelectItem value="Advertência Escrita">Advertência Escrita</SelectItem>
                                                    <SelectItem value="Convocação de Responsáveis">Convocação de Pais / Responsáveis</SelectItem>
                                                    <SelectItem value="Encaminhamento Conselho">Conselho Tutelar / Órgãos Externos</SelectItem>
                                                    <SelectItem value="Suspensão">Suspensão de Atividades</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name="status" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-bold uppercase text-muted-foreground">Situação Atual do Caso</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl><SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Selecione..." /></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    <SelectItem value="Ativa">Pendente (Ativa)</SelectItem>
                                                    <SelectItem value="Em Análise">Em Análise / Coordenação</SelectItem>
                                                    <SelectItem value="Resolvida">Resolvida</SelectItem>
                                                    <SelectItem value="Arquivada">Arquivada (Sem Ação)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                </div>
                            </div>
                        </ScrollArea>

                        <DialogFooter className="p-6 bg-muted/20 border-t mt-auto">
                            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>Cancelar</Button>
                            <Button type="submit" disabled={isSaving} className="px-8 shadow-lg shadow-primary/20">
                                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : (occurrence ? 'Guardar Alterações' : 'Finalizar Registo')}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}