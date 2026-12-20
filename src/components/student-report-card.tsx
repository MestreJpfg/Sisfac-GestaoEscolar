"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Input } from "./ui/input";
import { calculateSubjectAverage, isMetadataKey } from "@/lib/academic-utils";

interface Boletim {
  [disciplina: string]: {
    etapa1?: number | null;
    etapa2?: number | null;
    etapa3?: number | null;
    etapa4?: number | null;
    mediaFinal?: number | null;
  } | null;
}

interface StudentReportCardProps {
  boletim: Boletim;
  ensino?: string;
  isPrintMode?: boolean;
  compact?: boolean;
  isEditing?: boolean;
  onGradeChange?: (disciplina: string, etapa: string, value: string) => void;
  showRecoveryStatus?: boolean;
}

const formatGrade = (grade: number | null | undefined, isEditing = false) => {
    if (grade === null || grade === undefined) return isEditing ? '' : "-";
    return grade.toFixed(1).replace('.', ',');
};

const getGradeColor = (grade: number | null | undefined, isPrintMode?: boolean) => {
    if (isPrintMode) return "text-black";
    if (grade === null || grade === undefined) return "text-muted-foreground";
    if (grade < 6.0) return "text-destructive font-bold";
    return "text-primary font-semibold";
};

export default function StudentReportCard({ 
    boletim, 
    ensino,
    isPrintMode = false, 
    compact = false, 
    isEditing = false, 
    onGradeChange = () => {}, 
    showRecoveryStatus = false 
}: StudentReportCardProps) {
  
  if (!boletim || Object.keys(boletim).length === 0) {
    return (
        <div className="text-center py-10 border-2 border-dashed rounded-lg bg-muted/5">
            <p className="text-sm text-muted-foreground italic">Nenhuma nota registada para este ciclo.</p>
        </div>
    );
  }

  // Filtragem rigorosa baseada na whitelist de 9 disciplinas
  const processedBoletim = Object.entries(boletim)
    .filter(([disciplina, notas]) => {
      // Ignora metadados como "NOME DA ORIGEM"
      if (isMetadataKey(disciplina, ensino)) return false;
      return notas && typeof notas === 'object';
    })
    .map(([disciplina, notas]) => {
      const mediaCalculada = calculateSubjectAverage(notas);

      const cleanedDisciplina = disciplina
          .replace(/_/g, ' ')
          .replace(/-/g, '/');
      
      const formattedDisciplina = cleanedDisciplina.charAt(0).toUpperCase() + cleanedDisciplina.slice(1);

      return {
        originalDisciplina: disciplina,
        disciplina: formattedDisciplina,
        etapa1: notas?.etapa1,
        etapa2: notas?.etapa2,
        etapa3: notas?.etapa3,
        etapa4: notas?.etapa4,
        mediaFinal: mediaCalculada,
      };
  }).sort((a, b) => a.disciplina.localeCompare(b.disciplina));

  const tableClasses = compact 
    ? "text-[9px]"
    : isPrintMode 
    ? "text-xs" 
    : "";
  
  const cellPadding = compact ? "p-1" : isPrintMode ? "p-1.5" : "p-3";
  const headCellPadding = compact ? "px-1 py-1" : isPrintMode ? "px-2 py-1.5" : "h-12 px-4";

  return (
    <div className={cn("border rounded-md overflow-hidden", isPrintMode ? "border-black" : "border-border")}>
        <Table className={cn(tableClasses, !isPrintMode && "min-w-[600px]")}>
            <TableHeader className={isPrintMode ? "bg-gray-100" : "bg-muted/50"}>
                <TableRow>
                <TableHead className={cn("font-bold text-left", isPrintMode ? "text-black" : "text-foreground", headCellPadding)}>Disciplina</TableHead>
                <TableHead className={cn("text-center font-bold", isPrintMode ? "text-black" : "text-foreground", headCellPadding)}>1º Bim</TableHead>
                <TableHead className={cn("text-center font-bold", isPrintMode ? "text-black" : "text-foreground", headCellPadding)}>2º Bim</TableHead>
                <TableHead className={cn("text-center font-bold", isPrintMode ? "text-black" : "text-foreground", headCellPadding)}>3º Bim</TableHead>
                <TableHead className={cn("text-center font-bold", isPrintMode ? "text-black" : "text-foreground", headCellPadding)}>4º Bim</TableHead>
                <TableHead className={cn("text-center font-black", isPrintMode ? "text-black" : "text-primary", headCellPadding)}>Média</TableHead>
                {showRecoveryStatus && <TableHead className={cn("text-center font-bold", isPrintMode ? "text-black" : "text-foreground", headCellPadding)}>Situação</TableHead>}
                </TableRow>
            </TableHeader>
            <TableBody>
                {processedBoletim.map(({ originalDisciplina, disciplina, etapa1, etapa2, etapa3, etapa4, mediaFinal }) => {
                    const isRecovery = mediaFinal !== null && mediaFinal < 6.0;
                    return (
                    <TableRow key={disciplina} className={isPrintMode ? "border-b border-gray-300" : ""}>
                        <TableCell className={cn("font-bold text-left uppercase text-[10px] tracking-tight", cellPadding)}>{disciplina}</TableCell>
                        
                        {[
                            { value: etapa1, key: 'etapa1' },
                            { value: etapa2, key: 'etapa2' },
                            { value: etapa3, key: 'etapa3' },
                            { value: etapa4, key: 'etapa4' },
                        ].map(etapa => (
                            <TableCell key={etapa.key} className={cn("text-center", cellPadding)}>
                            {isEditing ? (
                                <Input
                                    type="text"
                                    value={formatGrade(etapa.value, true)}
                                    onChange={(e) => onGradeChange(originalDisciplina, etapa.key, e.target.value)}
                                    className="w-14 h-8 text-center mx-auto font-bold"
                                />
                            ) : (
                                <span className={getGradeColor(etapa.value, isPrintMode)}>
                                    {formatGrade(etapa.value)}
                                </span>
                            )}
                            </TableCell>
                        ))}
                        
                        <TableCell className={cn("text-center font-black border-l", getGradeColor(mediaFinal, isPrintMode), cellPadding)}>
                            {formatGrade(mediaFinal)}
                        </TableCell>
                        
                        {showRecoveryStatus && (
                            <TableCell className={cn("text-center font-bold uppercase text-[9px]", cellPadding)}>
                                {mediaFinal === null ? '-' : isRecovery ? (
                                    <span className="text-destructive">RECUPERAÇÃO</span>
                                ) : (
                                    <span className="text-green-600">APROVADO</span>
                                )}
                            </TableCell>
                        )}
                    </TableRow>
                    )
                })}
            </TableBody>
        </Table>
    </div>
  );
}