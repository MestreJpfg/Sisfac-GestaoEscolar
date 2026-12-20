
"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent } from "./ui/card";
import { BookUser, ArrowUpDown, BookCheck, Loader2, SearchX } from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

export interface SortConfig {
  key: string;
  direction: 'ascending' | 'descending';
}

interface StudentTableProps {
  students: any[];
  onRowClick: (student: any) => void;
  onReportCardClick: (student: any) => void;
  onSort: (key: string) => void;
  sortConfig: SortConfig;
  isLoading: boolean;
  isSearchActive: boolean;
}

export default function StudentTable({ students, onRowClick, onReportCardClick, onSort, sortConfig, isLoading, isSearchActive }: StudentTableProps) {
  
  const SortableHeader = ({ sortKey, children, className }: { sortKey: string, children: React.ReactNode, className?: string }) => {
    const isSorted = sortConfig.key === sortKey;
    
    return (
        <TableHead className={cn("text-left", className)}>
            <Button 
                variant="ghost" 
                onClick={() => onSort(sortKey)} 
                className={cn(
                    "px-2 py-1 h-auto -ml-2 font-bold uppercase text-[10px] tracking-wider",
                    isSorted && "text-primary"
                )}
            >
                {children}
                <ArrowUpDown 
                    className={cn(
                        "ml-2 h-3 w-3 opacity-30 transition-all",
                        isSorted && "opacity-100 rotate-180"
                    )} 
                />
            </Button>
        </TableHead>
    );
  }

  if (isLoading) {
    return (
     <Card className="border-dashed">
       <CardContent className="p-12 text-center flex flex-col items-center justify-center">
           <div className="relative">
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary opacity-20" />
                <div className="absolute inset-0 flex items-center justify-center">
                    <BookUser className="h-5 w-5 text-primary" />
                </div>
           </div>
           <h3 className="mt-4 text-lg font-bold tracking-tight">A sincronizar base de dados...</h3>
           <p className="text-sm text-muted-foreground max-w-xs mx-auto">Isto poderá demorar alguns segundos dependendo da sua ligação.</p>
       </CardContent>
     </Card>
   );
 }

  if (students.length === 0) {
    return (
      <Card className="border-dashed bg-muted/5">
        <CardContent className="p-12 text-center flex flex-col items-center justify-center">
            {isSearchActive ? (
                <div className="bg-muted p-4 rounded-full mb-4">
                    <SearchX className="h-10 w-10 text-muted-foreground opacity-50" />
                </div>
            ) : (
                <div className="bg-primary/5 p-4 rounded-full mb-4">
                    <BookUser className="h-10 w-10 text-primary opacity-50" />
                </div>
            )}
            <h3 className="mt-2 text-xl font-bold tracking-tight">
              {isSearchActive ? "Sem resultados encontrados" : "Pronto para pesquisar"}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto">
                {isSearchActive 
                    ? "Tente ajustar os filtros ou verificar a ortografia do nome do aluno." 
                    : "Utilize a barra de pesquisa acima ou aplique filtros de turma para listar os alunos ativos."}
            </p>
        </CardContent>
      </Card>
    );
  }

  return (
      <Card className="border-primary/10 shadow-md overflow-hidden">
        <CardContent className="p-0">
            <div className="overflow-x-auto">
            <Table>
                <TableHeader className="bg-muted/50">
                <TableRow>
                    <SortableHeader sortKey="nome">Nome do Aluno</SortableHeader>
                    <SortableHeader sortKey="serie" className="hidden sm:table-cell text-center">Série</SortableHeader>
                    <SortableHeader sortKey="classe" className="hidden md:table-cell text-center">Classe</SortableHeader>
                    <SortableHeader sortKey="turno" className="hidden lg:table-cell text-center">Turno</SortableHeader>
                    <TableHead className="text-center font-bold uppercase text-[10px] tracking-wider py-4">Boletim</TableHead>
                    <SortableHeader sortKey="rm" className="hidden lg:table-cell text-center">RM</SortableHeader>
                    <SortableHeader sortKey="nee" className="text-center">NEE</SortableHeader>
                </TableRow>
                </TableHeader>
                <TableBody>
                {students.map((student) => {
                    const hasBoletim = student.boletim && Object.keys(student.boletim).length > 0;
                    return (
                    <TableRow key={student.id} onClick={() => onRowClick(student)} className="group cursor-pointer hover:bg-primary/5 transition-colors border-primary/5">
                        <TableCell className="font-bold text-left whitespace-nowrap py-4">
                            <div className="flex flex-col max-w-[200px] sm:max-w-none overflow-hidden">
                                <span className="group-hover:text-primary transition-colors truncate">{student.nome || <span className="text-muted-foreground italic font-normal">Sem nome</span>}</span>
                                <span className="text-[10px] text-muted-foreground font-normal sm:hidden uppercase truncate">{student.serie} • {student.classe}</span>
                            </div>
                        </TableCell>
                        <TableCell className="text-center whitespace-nowrap hidden sm:table-cell font-medium text-muted-foreground">{student.serie}</TableCell>
                        <TableCell className="text-center whitespace-nowrap hidden md:table-cell font-medium text-muted-foreground">{student.classe}</TableCell>
                        <TableCell className="text-center whitespace-nowrap hidden lg:table-cell font-medium text-muted-foreground">{student.turno}</TableCell>
                        <TableCell className="text-center">
                            <Button 
                                variant="ghost" 
                                size="icon"
                                disabled={!hasBoletim}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onReportCardClick(student);
                                }}
                                className={cn("h-8 w-8 transition-transform group-hover:scale-110", hasBoletim ? "text-primary hover:bg-primary/10" : "text-muted-foreground/30")}
                                >
                                <BookCheck className="h-5 w-5" />
                            </Button>
                        </TableCell>
                        <TableCell className="text-center whitespace-nowrap hidden lg:table-cell font-mono text-[11px] text-muted-foreground">{student.rm}</TableCell>
                        <TableCell className="text-center whitespace-nowrap">
                        {student.nee ? (
                            <Badge variant="destructive" className="bg-red-500/10 text-red-600 border-red-200 text-[10px] h-5 hover:bg-red-500/20">AEE</Badge>
                        ) : (
                            <Badge variant="secondary" className="opacity-30 text-[10px] h-5">NÃO</Badge>
                        )}
                        </TableCell>
                    </TableRow>
                    );
                })}
                </TableBody>
            </Table>
            </div>
        </CardContent>
      </Card>
  );
}
