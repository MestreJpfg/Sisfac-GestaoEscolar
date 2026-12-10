
'use client';

import Image from "next/image";
import { Input } from "./ui/input";
import { cn } from "@/lib/utils";
import React, { useState, useCallback, useMemo } from "react";
import { municipios } from "@/lib/municipios";
import escolasData from "@/lib/escolas.json";
import { Card, CardContent } from "./ui/card";
import { calculateSubjectAverage, normalizeAcademicString } from "@/lib/academic-utils";
import { Button } from "./ui/button";
import { Wand2, Zap, TrendingUp, TrendingDown, Shuffle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";

interface TranscriptPDFTemplateProps {
    student: any | null;
    isEditing?: boolean;
    onStudentChange?: React.Dispatch<React.SetStateAction<any>>;
    extraSchools?: string[];
}

const DetailItem = ({ label, value, isEditing, field, onUpdate }: { label: string, value: any, isEditing?: boolean, field: string, onUpdate: (field: string, val: string) => void }) => {
    if (!isEditing && (value === null || value === undefined || value === '')) return null;
    return (
        <div>
            <span className="font-bold text-[9px] uppercase">{label}:</span>
            {isEditing ? (
                <Input
                    className={cn(
                        "h-6 text-[10px] p-1 border-dashed bg-white text-black border-blue-300"
                    )}
                    value={value as string || ''}
                    onChange={(e) => onUpdate(field, e.target.value)}
                />
            ) : (
                <p className="text-[10px] leading-tight">{value}</p>
            )}
        </div>
    );
};

const normalizeForMatch = (str: string): string => {
  if (typeof str !== 'string') return '';
  return str.trim().toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, '');
};

const GradeMatrix = React.memo(({ student, isEditing, onGradeChange, onSmartFill }: { 
    student: any, 
    isEditing?: boolean, 
    onGradeChange?: (serie: string, disc: string, value: string) => void,
    onSmartFill?: (profile: 'weak' | 'average' | 'random' | 'smart') => void
}) => {
    const disciplinasBase = ["Arte", "Ciências", "Educação Física", "Ensino Religioso", "Geografia", "História", "Inglês", "Língua Portuguesa", "Matemática"];
    const anosSeries = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];

    const getNormalizedRow = (dbKey: string): string | null => {
        const n = normalizeForMatch(dbKey);
        if (n.includes('portuguesa') || n === 'portugues' || n === 'port' || n === 'lp') return "Língua Portuguesa";
        if (n === 'matematica' || n === 'mat') return "Matemática";
        if (n === 'ciencias' || n === 'cien' || n === 'cn' || n === 'ci') return "Ciências";
        if (n === 'geografia' || n === 'geo') return "Geografia";
        if (n === 'historia' || n === 'his') return "História";
        if (n === 'ingles' || n === 'ing' || n.includes('inglesa')) return "Inglês";
        if (n.includes('fisica') || n === 'edf' || n === 'edfis') return "Educação Física";
        if (n.includes('religioso') || n === 'rel' || n === 'er' || n === 'ensrel') return "Ensino Religioso";
        if (n.includes('arte') || n.includes('artes') || n.includes('literatura')) return "Arte";
        return null;
    };

    const gradeData = useMemo(() => {
        const matrix: { [disciplina: string]: { [serie: string]: string } } = {};
        disciplinasBase.forEach(disc => { matrix[disc] = {}; anosSeries.forEach(serie => matrix[disc][serie] = ''); });
        if (!student) return matrix;
        anosSeries.forEach(serie => {
            const traj = student.trajectoryData?.find((t: any) => t.anoSerie === serie);
            const yearKey = traj?.anoCivil;
            if (yearKey && student.boletim?.[yearKey]?.notas) {
                const yearNotas = student.boletim[yearKey].notas;
                Object.keys(yearNotas).forEach(dbKey => {
                    const targetRow = getNormalizedRow(dbKey);
                    if (targetRow) {
                        const media = calculateSubjectAverage(yearNotas[dbKey]);
                        if (media !== null && !isNaN(media)) matrix[targetRow][serie] = media.toFixed(1).replace('.', ',');
                    }
                });
            }
        });
        return matrix;
    }, [student, disciplinasBase, anosSeries]);

    return (
        <div className="space-y-2">
            {isEditing && (
                <div className="flex items-center gap-2 mb-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
                    <span className="text-[10px] font-bold text-blue-700 uppercase">Preenchimento Inteligente:</span>
                    <Button size="sm" variant="outline" className="h-7 text-[9px] bg-white" onClick={() => onSmartFill?.('weak')}>Básico</Button>
                    <Button size="sm" variant="outline" className="h-7 text-[9px] bg-white" onClick={() => onSmartFill?.('average')}>Superior</Button>
                    <Button size="sm" variant="outline" className="h-7 text-[9px] bg-white" onClick={() => onSmartFill?.('random')}>Variado</Button>
                </div>
            )}
            <table className="w-full text-[9px] border-collapse border border-black">
                <thead>
                    <tr className="bg-gray-200">
                        <th className="border border-black p-1">Componente Curricular</th>
                        {anosSeries.map(serie => <th key={serie} className="border border-black p-1">{serie}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {disciplinasBase.map(disciplina => (
                        <tr key={disciplina}>
                            <td className="border border-black p-1 font-medium">{disciplina}</td>
                            {anosSeries.map(serie => (
                                <td key={`${disciplina}-${serie}`} className="border border-black p-0 text-center h-7">
                                    {isEditing ? (
                                        <Input className="h-full w-full text-[10px] text-center border-none p-0 bg-transparent" value={gradeData[disciplina]?.[serie] || ''} onChange={(e) => onGradeChange?.(serie, disciplina, e.target.value)} />
                                    ) : ( <span>{gradeData[disciplina]?.[serie] || '-'}</span> )}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
});
GradeMatrix.displayName = 'GradeMatrix';

const TrajectoryTable = React.memo(({ student, isEditing, onTrajectoryChange, extraSchools = [] }: { 
    student: any, 
    isEditing?: boolean, 
    onTrajectoryChange?: (index: number, field: string, value: string) => void,
    extraSchools?: string[]
}) => {
    const rows = student?.trajectoryData || [];
    return (
        <table className="w-full text-[9px] border-collapse border border-black">
            <thead>
                <tr className="bg-gray-200">
                    <th className="border border-black p-1">Ano/Série</th>
                    <th className="border border-black p-1">Ano Civil</th>
                    <th className="border border-black p-1">Estabelecimento</th>
                    <th className="border border-black p-1">Município/UF</th>
                    <th className="border border-black p-1">Resultado</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row: any, index: number) => (
                    <tr key={index}>
                        {['anoSerie', 'anoCivil', 'estabelecimento', 'municipioUF', 'resultado'].map(field => (
                             <td key={field} className="border border-black p-0 h-7 text-center">
                                {isEditing ? (
                                    <Input className="h-full w-full text-[10px] text-center border-none p-0" value={row[field] || ''} onChange={(e) => onTrajectoryChange?.(index, field, e.target.value)} disabled={field === 'anoSerie'} />
                                ) : ( <span>{row[field]}</span> )}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
});
TrajectoryTable.displayName = 'TrajectoryTable';

export default function TranscriptPDFTemplate({ student, isEditing = false, onStudentChange }: TranscriptPDFTemplateProps) {
    if (!student) return null;

    const formattedDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date());
    
    const handleUpdateField = useCallback((field: string, val: string) => {
        onStudentChange?.((prev: any) => ({ ...prev, [field]: val }));
    }, [onStudentChange]);

    const handleTrajectoryChange = useCallback((index: number, field: string, value: string) => {
        onStudentChange?.((prev: any) => {
            const newTrajectory = [...(prev.trajectoryData || [])];
            newTrajectory[index] = { ...newTrajectory[index], [field]: value };
            return { ...prev, trajectoryData: newTrajectory };
        });
    }, [onStudentChange]);
    
    const handleGradeChange = useCallback((serie: string, disciplina: string, value: string) => {
        onStudentChange?.((prev: any) => {
            const newBoletim = JSON.parse(JSON.stringify(prev.boletim || {}));
            const traj = prev.trajectoryData?.find((row: any) => row.anoSerie === serie);
            const targetYear = traj?.anoCivil || new Date().getFullYear().toString();
            if (!newBoletim[targetYear]) newBoletim[targetYear] = { info: { serie }, notas: {} };
            const normKey = normalizeAcademicString(disciplina);
            const numVal = parseFloat(value.replace(',', '.'));
            newBoletim[targetYear].notas[normKey] = { mediaFinal: isNaN(numVal) ? null : numVal };
            return { ...prev, boletim: newBoletim };
        });
    }, [onStudentChange]);

    const handleSmartFill = useCallback((profile: 'weak' | 'average' | 'random' | 'smart') => {
        onStudentChange?.((prev: any) => {
            const newBoletim = JSON.parse(JSON.stringify(prev.boletim || {}));
            const series = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];
            const discs = ["Arte", "Ciências", "Educação Física", "Ensino Religioso", "Geografia", "História", "Inglês", "Língua Portuguesa", "Matemática"];
            series.forEach(serie => {
                const year = prev.trajectoryData?.find((t: any) => t.anoSerie === serie)?.anoCivil;
                if (!year) return;
                if (!newBoletim[year]) newBoletim[year] = { info: { serie }, notas: {} };
                discs.forEach(disc => {
                    const key = normalizeAcademicString(disc);
                    if (newBoletim[year].notas[key]?.mediaFinal === undefined) {
                        let v = profile === 'weak' ? 6.5 : (profile === 'average' ? 8.5 : 7.5);
                        newBoletim[year].notas[key] = { mediaFinal: v };
                    }
                });
            });
            return { ...prev, boletim: newBoletim };
        });
    }, [onStudentChange]);

    return (
        <div id="transcript-page" className="bg-white text-black p-6 font-sans border shadow-sm" style={{ width: '210mm', minHeight: '297mm' }}>
            <header className="flex flex-col items-center text-center text-[10px] font-bold border-b pb-2 mb-4">
                <Image src="/logoyuri.png" alt="Logo" width={50} height={50} />
                <p className="mt-2">ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES</p>
                <p className="font-normal">Histórico Escolar de Ensino Fundamental</p>
            </header>
            <section className="grid grid-cols-2 gap-4 border p-4 mb-4 rounded-md">
                <DetailItem label="Nome" value={student.nome} isEditing={isEditing} field="nome" onUpdate={handleUpdateField} />
                <DetailItem label="RM" value={student.rm} isEditing={isEditing} field="rm" onUpdate={handleUpdateField} />
                <DetailItem label="Nascimento" value={student.data_nascimento} isEditing={isEditing} field="data_nascimento" onUpdate={handleUpdateField} />
                <DetailItem label="Mãe" value={student.filiacao_1} isEditing={isEditing} field="filiacao_1" onUpdate={handleUpdateField} />
            </section>
            <TrajectoryTable student={student} isEditing={isEditing} onTrajectoryChange={handleTrajectoryChange} />
            <div className="my-6">
                <GradeMatrix student={student} isEditing={isEditing} onGradeChange={handleGradeChange} onSmartFill={handleSmartFill} />
            </div>
            <footer className="mt-auto pt-10 text-center text-xs">
                <p>Fortaleza, {formattedDate}</p>
                <div className="mt-10 border-t border-black w-64 mx-auto pt-2">DIREÇÃO ESCOLAR</div>
            </footer>
        </div>
    );
}
