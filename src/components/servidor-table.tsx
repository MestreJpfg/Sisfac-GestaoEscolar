'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "./ui/card";
import { Briefcase, Search, Edit, Trash2, ArrowUpDown, Phone } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { cn } from "@/lib/utils";

export interface SortConfig {
  key: string;
  direction: 'ascending' | 'descending';
}

interface ServidorTableProps {
  servidores: any[];
  onEdit: (servidor: any) => void;
  onDelete: (servidor: any) => void;
  onSort: (key: string) => void;
  sortConfig: SortConfig;
}

const formatCPF = (cpf: string) => {
    if (!cpf) return '---';
    const cleaned = cpf.replace(/\D/g, '');
    if (cleaned.length !== 11) return cpf;
    return cleaned.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
};

const formatPhone = (phone: string) => {
    if (!phone) return '---';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 11) return cleaned.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    if (cleaned.length === 10) return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    return phone;
};

export default function ServidorTable({ servidores, onEdit, onDelete, onSort, sortConfig }: ServidorTableProps) {
  
  const SortableHeader = ({ sortKey, children, className }: { sortKey: string, children: React.ReactNode, className?: string }) => {
    const isSorted = sortConfig.key === sortKey;
    
    return (
        <TableHead className={cn("px-4", className)}>
            <Button variant="ghost" onClick={() => onSort(sortKey)} className="px-2 py-1 h-auto -ml-2 font-bold uppercase text-[10px] tracking-wider text-muted-foreground/80 hover:text-primary">
                {children}
                <ArrowUpDown 
                    className={cn("ml-2 h-3 w-3 opacity-30", isSorted && "opacity-100 text-primary")} 
                />
            </Button>
        </TableHead>
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
        case 'Ativo': return <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 font-bold text-[9px] uppercase">Ativo</Badge>;
        case 'Férias': return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 font-bold text-[9px] uppercase">Férias</Badge>;
        case 'Licença': return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 font-bold text-[9px] uppercase">Licença</Badge>;
        case 'Inativo': return <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 font-bold text-[9px] uppercase">Inativo</Badge>;
        default: return <Badge variant="secondary" className="text-[9px] uppercase">{status}</Badge>;
    }
  };
  
  if (servidores.length === 0) {
    return (
      <Card className="border-dashed bg-muted/5">
        <CardContent className="p-12 text-center flex flex-col items-center justify-center">
          <Search className="mx-auto h-12 w-12 text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-bold text-foreground/70 tracking-tight">Sem Colaboradores Encontrados</h3>
          <p className="text-sm text-muted-foreground max-w-xs mx-auto">
            A busca ou filtros atuais não retornaram registos de servidores.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/10 shadow-md overflow-hidden">
      <CardContent className="p-0">
        <div className="overflow-x-auto relative">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <SortableHeader sortKey="nomeCompleto">Nome do Servidor</SortableHeader>
                <SortableHeader sortKey="cpf" className="hidden sm:table-cell text-center">CPF</SortableHeader>
                <SortableHeader sortKey="cargo" className="hidden md:table-cell">Cargo / Função</SortableHeader>
                <SortableHeader sortKey="status" className="text-center">Status</SortableHeader>
                <TableHead className="text-right pr-6 uppercase text-[10px] font-bold tracking-widest text-muted-foreground">Gestão</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {servidores.map((servidor) => (
                <TableRow key={servidor.id} className="group hover:bg-primary/5 transition-colors border-primary/5">
                    <TableCell className="py-4">
                        <div className="flex flex-col">
                            <span className="font-bold text-sm uppercase group-hover:text-primary transition-colors">{servidor.nomeCompleto}</span>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <Phone className="h-2.5 w-2.5" />
                                {formatPhone(servidor.telefone)}
                            </span>
                        </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-center font-mono text-[11px] text-muted-foreground">
                        {formatCPF(servidor.cpf)}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs font-semibold text-muted-foreground uppercase">
                        {servidor.cargo}
                    </TableCell>
                    <TableCell className="text-center">
                        {getStatusBadge(servidor.status)}
                    </TableCell>
                    <TableCell className="text-right pr-4">
                        <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => onEdit(servidor)} className="h-8 w-8 text-primary hover:bg-primary/10">
                                <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => onDelete(servidor)} className="h-8 w-8 text-destructive hover:bg-destructive/10">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>
                    </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
