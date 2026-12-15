'use client';

import { Input } from "./ui/input";
import { cn } from "@/lib/utils";
import React, { useState, useCallback, useMemo } from "react";
import { municipios } from "@/lib/municipios";
import escolasData from "@/lib/escolas.json";
import { Card, CardContent } from "./ui/card";
import { calculateSubjectAverage, normalizeAcademicString } from "@/lib/academic-utils";
import { Button } from "./ui/button";
import { Wand2, Zap, TrendingUp, TrendingDown, Shuffle, CheckCircle2, ShieldCheck } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import OfficialFooter from "./official-footer";

interface TranscriptPDFTemplateProps {
    student: any | null;
    isEditing?: boolean;
    onStudentChange?: React.Dispatch<React.SetStateAction<any>>;
}

const DetailItem = ({ label, value, isEditing, field, onUpdate }: { label: string, value: any, isEditing?: boolean, field: string, onUpdate: (field: string, val: string) => void }) => {
    if (!isEditing && (value === null || value === undefined || value === '')) return null;
    return (
        <div className="flex flex-col">
            <span className="font-bold text-[8px] uppercase text-gray-500 leading-none mb-0.5">{label}</span>
            {isEditing ? (
                <Input
                    className={cn(
                        "h-6 text-[10px] p-1 border-dashed uppercase font-bold",
                        "bg-white text-black border-blue-300 focus:border-blue-500 focus:ring-0"
                    )}
                    value={value as string || ''}
                    onChange={(e) => onUpdate(field, e.target.value)}
                />
            ) : (
                <p className="text-[10px] leading-tight font-bold uppercase">{value || 'N/A'}</p>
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
    const disciplinasBase = [
        "Língua Portuguesa", "Matemática", "Ciências", "História", "Geografia", "Inglês", "Arte", "Educação Física", "Ensino Religioso"
    ];
    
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
        if (n.includes('arte') || n.includes('artes') || n.includes('literatura') || n.includes('leitura') || n.includes('visual') || n.includes('artistica')) return "Arte";
        return null;
    };

    const gradeData = useMemo(() => {
        const matrix: { [disciplina: string]: { [serie: string]: string } } = {};
        disciplinasBase.forEach(disc => {
            matrix[disc] = {};
            anosSeries.forEach(serie => matrix[disc][serie] = '');
        });

        if (!student) return matrix;

        anosSeries.forEach(serie => {
            const trajectoryRow = student.trajectoryData?.find((t: any) => t.anoSerie === serie);
            const yearKey = trajectoryRow?.anoCivil;
            
            if (yearKey && student.boletim?.[yearKey]?.notas) {
                const yearNotas = student.boletim[yearKey].notas;
                Object.keys(yearNotas).forEach(dbKey => {
                    const targetRow = getNormalizedRow(dbKey);
                    if (targetRow) {
                        const notas = yearNotas[dbKey];
                        const media = calculateSubjectAverage(notas);
                        if (media !== null && !isNaN(media)) {
                            matrix[targetRow][serie] = media.toFixed(1).replace('.', ',');
                        }
                    }
                });
            }
        });

        return matrix;
    }, [student, disciplinasBase, anosSeries]);

    return (
        <div className="space-y-2">
            {isEditing && (
                <div className="flex items-center gap-2 mb-2 p-2 bg-blue-50 border border-blue-200 rounded-lg shadow-sm">
                    <span className="text-[9px] font-black text-blue-800 uppercase flex items-center gap-1">
                        <Wand2 className="h-3 w-3 text-blue-600" /> IA Smart Fill:
                    </span>
                    <TooltipProvider>
                        <div className="flex gap-1">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="sm" variant="outline" className="h-7 text-[8px] font-bold uppercase px-2 bg-white border-orange-200 text-orange-700 hover:bg-orange-50" onClick={() => onSmartFill?.('weak')}>
                                        <TrendingDown className="h-3 w-3" /> Básico
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Notas 6,0-7,5 (Apenas campos vazios)</p></TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="sm" variant="outline" className="h-7 text-[8px] font-bold uppercase px-2 bg-white border-green-200 text-green-700 hover:bg-green-50" onClick={() => onSmartFill?.('average')}>
                                        <TrendingUp className="h-3 w-3" /> Superior
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Notas 8,0-10,0 (Apenas campos vazios)</p></TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="sm" variant="outline" className="h-7 text-[8px] font-bold uppercase px-2 bg-white border-purple-200 text-purple-700 hover:bg-purple-50" onClick={() => onSmartFill?.('random')}>
                                        <Shuffle className="h-3 w-3" /> Aleatório
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Notas 6,0-10,0 (Apenas campos vazios)</p></TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="sm" variant="outline" className="h-7 text-[8px] font-bold uppercase px-2 bg-blue-600 text-white hover:bg-blue-700 border-none" onClick={() => onSmartFill?.('smart')}>
                                        <Zap className="h-3 w-3" /> Smart
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Baseado no histórico do aluno</p></TooltipContent>
                            </Tooltip>
                        </div>
                    </TooltipProvider>
                    <div className="ml-auto flex items-center gap-1.5 text-[8px] font-black text-blue-600/60 uppercase">
                        <ShieldCheck className="h-3 w-3" /> Proteção Ativa
                    </div>
                </div>
            )}
            <table className="w-full text-[9px] border-collapse" style={{ border: '1px solid black' }}>
                <thead>
                    <tr className="bg-gray-100 h-6">
                        <th className="border border-black p-1 font-black w-[25%] align-middle text-left uppercase text-[8px]">Componente Curricular</th>
                        {anosSeries.map(serie => <th key={serie} className="border border-black p-0.5 font-black align-middle text-center text-[7px]">{serie}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {disciplinasBase.map(disciplina => (
                        <tr key={disciplina} className="h-6">
                            <td className="border border-black px-1.5 font-bold align-middle uppercase text-[7px] bg-gray-50/30">{disciplina}</td>
                            {anosSeries.map(serie => (
                                <td key={`${disciplina}-${serie}`} className="border border-black p-0 text-center align-middle">
                                    {isEditing ? (
                                        <Input
                                            className={cn(
                                                "h-full w-full text-[10px] p-0.5 text-center border-none rounded-none focus:ring-0 font-bold",
                                                "bg-white text-black"
                                            )}
                                            value={gradeData[disciplina]?.[serie] || ''}
                                            onChange={(e) => onGradeChange?.(serie, disciplina, e.target.value)}
                                        />
                                    ) : ( 
                                        <div className="p-0.5 text-center w-full font-bold text-[9px]">{gradeData[disciplina]?.[serie] || '-'}</div> 
                                    )}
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

const TrajectoryTable = React.memo(({ student, isEditing, onTrajectoryChange }: { student: any, isEditing?: boolean, onTrajectoryChange?: (index: number, field: string, value: string) => void }) => {
    const [activeAutocomplete, setActiveAutocomplete] = useState<{ index: number, field: string } | null>(null);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    
    const rows = student?.trajectoryData || [];

    const handleInputChange = (index: number, field: string, value: string) => {
        onTrajectoryChange?.(index, field, value);

        if (value.length > 1) {
            let filteredSuggestions: string[] = [];
            const searchLower = value.toLowerCase();
            if (field === 'municipioUF') {
                filteredSuggestions = municipios
                    .map(m => `${m.nome}/${m.uf}`)
                    .filter(m => m.toLowerCase().includes(searchLower))
                    .slice(0, 5);
            } else if (field === 'estabelecimento') {
                filteredSuggestions = escolasData.escolas
                    .map(e => e.nome)
                    .filter(s => s.toLowerCase().includes(searchLower))
                    .slice(0, 8);
            }
            setSuggestions(filteredSuggestions);
            setActiveAutocomplete({ index, field });
        } else {
            setSuggestions([]);
            setActiveAutocomplete(null);
        }
    };
    
    const handleSelectSuggestion = (index: number, field: string, value: string) => {
        onTrajectoryChange?.(index, field, value);
        setActiveAutocomplete(null);
    };

    return (
        <table className="w-full text-[9px] border-collapse" style={{ border: '1px solid black' }}>
            <thead>
                <tr className="bg-gray-100 h-6">
                    <th className="border border-black p-1 font-black align-middle text-center uppercase text-[8px]">Ano/Série</th>
                    <th className="border border-black p-1 font-black align-middle text-center uppercase text-[8px]">Ano Civil</th>
                    <th className="border border-black p-1 font-black align-middle text-left uppercase text-[8px]">Estabelecimento de Ensino</th>
                    <th className="border border-black p-1 font-black align-middle text-left uppercase text-[8px]">Município/UF</th>
                    <th className="border border-black p-1 font-black align-middle text-center uppercase text-[8px]">Resultado</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row: any, index: number) => (
                    <tr key={index} className="h-6">
                        {['anoSerie', 'anoCivil', 'estabelecimento', 'municipioUF', 'resultado'].map(field => (
                             <td key={field} className="border border-black p-0 text-center align-middle relative">
                                {isEditing ? (
                                    <>
                                        <Input
                                            className={cn(
                                                "h-full w-full text-[9px] p-0.5 border-none rounded-none focus:ring-0 uppercase font-bold", 
                                                "bg-white text-black",
                                                (field === 'estabelecimento' || field === 'municipioUF') ? 'text-left' : 'text-center'
                                            )}
                                            value={row[field as keyof typeof row] || ''}
                                            onChange={(e) => handleInputChange(index, field, e.target.value)}
                                            onFocus={() => {
                                                if(field === 'municipioUF' || field === 'estabelecimento') {
                                                    const currentVal = row[field as keyof typeof row] || '';
                                                    if(currentVal.length > 1) {
                                                        handleInputChange(index, field, currentVal);
                                                    } else {
                                                        setActiveAutocomplete({index, field});
                                                    }
                                                }
                                            }}
                                            onBlur={() => {
                                                setTimeout(() => setActiveAutocomplete(null), 200);
                                            }}
                                            disabled={field === 'anoSerie'}
                                        />
                                        {activeAutocomplete?.index === index && activeAutocomplete?.field === field && suggestions.length > 0 && (
                                            <Card className="absolute z-50 w-72 shadow-2xl mt-1 left-0 border-primary/20 bg-white">
                                                <CardContent className="p-1 max-h-48 overflow-y-auto">
                                                    {suggestions.map(suggestion => (
                                                        <div
                                                            key={suggestion}
                                                            className="p-2.5 text-[9px] font-black text-blue-900 uppercase hover:bg-primary/5 cursor-pointer text-left border-b last:border-0 truncate"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleSelectSuggestion(index, field, suggestion);
                                                            }}
                                                        >
                                                            {suggestion}
                                                        </div>
                                                    ))}
                                                </CardContent>
                                            </Card>
                                        )}
                                    </>
                                ) : ( 
                                    <div className={cn(
                                        "p-0.5 font-bold uppercase text-[8px] leading-tight",
                                        (field === 'estabelecimento' || field === 'municipioUF') ? 'text-left px-1.5' : 'text-center'
                                    )}>
                                        {row[field as keyof typeof row] || '-'}
                                    </div> 
                                )}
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

    const today = new Date();
    const formattedDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(today);
    
    const ninthGradeRow = student.trajectoryData?.find((row: any) => row.anoSerie === '9º ANO');
    const isNinthGradeApproved = ninthGradeRow?.resultado?.toLowerCase() === 'aprovado';

    const handleUpdateField = useCallback((field: string, val: string) => {
        let processedVal = val;
        if (field === 'data_nascimento') {
            processedVal = processedVal.replace(/\D/g, '')
                        .replace(/(\d{2})(\d)/, '$1/$2')
                        .replace(/(\d{2})\/(\d{2})(\d)/, '$1/$2/$3')
                        .slice(0, 10);
        }
        
        onStudentChange?.((prev: any) => {
            if (!prev) return prev;
            return { ...prev, [field]: processedVal };
        });
    }, [onStudentChange]);

    const handleTrajectoryChange = useCallback((index: number, field: string, value: string) => {
        onStudentChange?.((prev: any) => {
            if (!prev) return prev;
            const newTrajectory = [...(prev.trajectoryData || [])];
            newTrajectory[index] = { ...newTrajectory[index], [field]: value };

            // Propagação Inteligente / Limpeza em Cascata
            if (field === 'anoCivil') {
                if (value.length === 4 && !isNaN(parseInt(value))) {
                    const baseYear = parseInt(value);
                    const currentYear = new Date().getFullYear();
                    newTrajectory.forEach((row, idx) => {
                        const diff = idx - index;
                        const calculatedYear = baseYear + diff;
                        if (calculatedYear <= currentYear) {
                            row.anoCivil = String(calculatedYear);
                            if (!row.estabelecimento) row.estabelecimento = 'E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES';
                            if (!row.municipioUF) row.municipioUF = 'Fortaleza/CE';
                            if (!row.resultado) row.resultado = 'Aprovado';
                        } else {
                            row.anoCivil = '';
                            row.estabelecimento = '';
                            row.municipioUF = '';
                            row.resultado = '';
                        }
                    });
                } else if (value === '') {
                    // SE APAGAR O ANO, LIMPA TUDO SUBSEQUENTE (Conforme solicitado)
                    for (let i = index + 1; i < newTrajectory.length; i++) {
                        newTrajectory[i].anoCivil = '';
                        newTrajectory[i].estabelecimento = '';
                        newTrajectory[i].municipioUF = '';
                        newTrajectory[i].resultado = '';
                    }
                }
            }

            return { ...prev, trajectoryData: newTrajectory };
        });
    }, [onStudentChange]);
    
    const handleGradeChange = useCallback((serie: string, disciplina: string, value: string) => {
        onStudentChange?.((prev: any) => {
            if (!prev) return prev;
            const newBoletim = JSON.parse(JSON.stringify(prev.boletim || {}));
            
            const trajectoryRow = prev.trajectoryData?.find((row: any) => row.anoSerie === serie);
            const targetYear = trajectoryRow?.anoCivil || new Date().getFullYear().toString();

            if (!newBoletim[targetYear]) newBoletim[targetYear] = { info: { serie }, notas: {} };
            if (!newBoletim[targetYear].notas) newBoletim[targetYear].notas = {};
            if (!newBoletim[targetYear].info) newBoletim[targetYear].info = { serie };
            
            const normalizedDiscKey = normalizeAcademicString(disciplina);
            if (!newBoletim[targetYear].notas[normalizedDiscKey]) newBoletim[targetYear].notas[normalizedDiscKey] = {};
            
            const numericValue = parseFloat(value.replace(',', '.'));
            newBoletim[targetYear].notas[normalizedDiscKey].mediaFinal = isNaN(numericValue) ? null : numericValue;

            return { ...prev, boletim: newBoletim };
        });
    }, [onStudentChange]);

    const handleSmartFill = useCallback((profile: 'weak' | 'average' | 'random' | 'smart') => {
        onStudentChange?.((prev: any) => {
            if (!prev) return prev;
            const newBoletim = JSON.parse(JSON.stringify(prev.boletim || {}));
            const anosSeries = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];
            const disciplinasBase = ["Arte", "Ciências", "Educação Física", "Ensino Religioso", "Geografia", "História", "Inglês", "Língua Portuguesa", "Matemática"];

            const getRandomWithStep = (min: number, max: number, step: number = 0.5) => {
                const steps = Math.round((max - min) / step);
                const randomStep = Math.floor(Math.random() * (steps + 1));
                const value = min + (randomStep * step);
                return value.toFixed(1).replace('.', ',');
            };

            const getSubjectBaseline = (disc: string) => {
                const normKey = normalizeAcademicString(disc);
                const existingGrades: number[] = [];
                Object.values(newBoletim).forEach((year: any) => {
                    const val = year.notas?.[normKey]?.mediaFinal;
                    if (val !== undefined && val !== null) existingGrades.push(Number(val));
                });
                return existingGrades.length > 0 ? existingGrades.reduce((a,b) => a+b, 0) / existingGrades.length : 7.0;
            };

            anosSeries.forEach((serie, sIndex) => {
                const traj = prev.trajectoryData?.find((t: any) => t.anoSerie === serie);
                const year = traj?.anoCivil;
                if (!year) return;

                if (!newBoletim[year]) newBoletim[year] = { info: { serie }, notas: {} };
                if (!newBoletim[year].notas) newBoletim[year].notas = {};

                disciplinasBase.forEach(disc => {
                    const normKey = normalizeAcademicString(disc);
                    if (normKey === 'ingles' && sIndex < 5) return;
                    if (!newBoletim[year].notas[normKey]) newBoletim[year].notas[normKey] = {};
                    
                    // PROTEÇÃO CRÍTICA: Nunca substitui notas já preenchidas
                    const currentGrade = newBoletim[year].notas[normKey].mediaFinal;
                    const isAlreadyFilled = currentGrade !== undefined && 
                                           currentGrade !== null && 
                                           currentGrade !== '' && 
                                           !isNaN(Number(currentGrade));
                                           
                    if (isAlreadyFilled) return;

                    let finalVal = "0,0";
                    switch(profile) {
                        case 'weak': finalVal = getRandomWithStep(6.0, 7.5); break;
                        case 'average': finalVal = getRandomWithStep(8.0, 10.0); break;
                        case 'random': finalVal = getRandomWithStep(6.0, 10.0); break;
                        case 'smart': 
                            const base = getSubjectBaseline(disc);
                            const minSmart = Math.max(0, Math.round((base - 1.0) * 2) / 2);
                            const maxSmart = Math.min(10, Math.round((base + 1.0) * 2) / 2);
                            finalVal = getRandomWithStep(minSmart, maxSmart);
                            break;
                    }
                    newBoletim[year].notas[normKey].mediaFinal = parseFloat(finalVal.replace(',', '.'));
                });
            });

            return { ...prev, boletim: newBoletim };
        });
    }, [onStudentChange]);

    return (
        <div className="flex flex-col gap-6">
            <div id="transcript-page" className="bg-white text-black font-sans shadow-md" style={{ width: '210mm', height: '297mm', padding: '10mm 15mm', boxSizing: 'border-box' }}>
                <div className="flex flex-col h-full space-y-2">
                    <header className="flex flex-col items-center text-center text-[9px] font-bold mb-1">
                        <div className="flex items-center gap-4 mb-1">
                            <img src="/logoyuri.png" alt="Logo" width="45" height="45" crossOrigin="anonymous" />
                            <div className="h-8 border-l border-gray-400"></div>
                            <span className="text-lg font-semibold">EDUCAÇÃO</span>
                        </div>
                        <p className="text-[10px] font-black uppercase text-gray-900">ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES - EI / EF</p>
                        <p className="text-[7px] font-bold">Ato de Criação: Portaria Nº 105/2021 de 31/12/2021 | INEP: 23070188</p>
                        <p className="text-[7px] text-gray-500 uppercase">AVENIDA PROFESSOR JOSE ARTHUR DE CARVALHO, Nº 1540, LAGOA REDONDA - FORTALEZA/CE</p>
                    </header>

                    <div className="text-center bg-gray-100 py-1 border-y border-black">
                        <h1 className="text-[10px] font-black tracking-[0.05em] uppercase">HISTÓRICO ESCOLAR DO ENSINO FUNDAMENTAL (9 ANOS)</h1>
                    </div>

                    <section className="grid grid-cols-2 gap-x-6 gap-y-1.5 border-b border-black pb-2 pt-1">
                        <DetailItem label="Nome do Aluno(a)" value={student.nome} isEditing={isEditing} field="nome" onUpdate={handleUpdateField} />
                        <DetailItem label="Registro Acadêmico (RM)" value={student.rm} isEditing={isEditing} field="rm" onUpdate={handleUpdateField} />
                        <DetailItem label="Data de Nascimento" value={student.data_nascimento} isEditing={isEditing} field="data_nascimento" onUpdate={handleUpdateField} />
                        <DetailItem label="CPF Aluno" value={student.cpf_aluno} isEditing={isEditing} field="cpf_aluno" onUpdate={handleUpdateField} />
                        <DetailItem label="Filiação 1 (Mãe/Responsável)" value={student.filiacao_1} isEditing={isEditing} field="filiacao_1" onUpdate={handleUpdateField} />
                        <DetailItem label="Filiação 2" value={student.filiacao_2} isEditing={isEditing} field="filiacao_2" onUpdate={handleUpdateField} />
                    </section>
                    
                    <section className="space-y-1">
                        <h2 className="text-[8px] font-black uppercase flex items-center gap-1"><CheckCircle2 className="h-2.5 w-2.5 text-primary" /> Histórico de Unidades Escolares</h2>
                        <TrajectoryTable 
                            student={student} 
                            isEditing={isEditing} 
                            onTrajectoryChange={handleTrajectoryChange}
                        />
                    </section>
                    
                    <section className="space-y-1">
                        <h2 className="text-[8px] font-black uppercase flex items-center gap-1"><CheckCircle2 className="h-2.5 w-2.5 text-primary" /> Matriz Curricular e Rendimento Académico</h2>
                        <GradeMatrix 
                            student={student} 
                            isEditing={isEditing} 
                            onGradeChange={handleGradeChange} 
                            onSmartFill={handleSmartFill}
                        />
                    </section>

                    {isNinthGradeApproved && (
                        <div className="my-1 p-2 bg-gray-50 border border-dashed border-gray-300 text-center rounded-md">
                            <p className="text-[8px] font-black uppercase tracking-tight text-primary leading-tight">
                                Certificamos que o(a) aluno(a) acima qualificado(a) concluiu o Ensino Fundamental e está apto(a) a cursar o Ensino Médio.
                            </p>
                        </div>
                    )}

                    <footer className="flex flex-col items-center justify-center text-center pt-1 mt-auto text-[8px]">
                        <div className="text-center w-full mb-2 px-6">
                            <p className="text-[7px] leading-tight text-gray-500 italic"><span className="font-bold">Base Legal:</span> Curso de Ensino Fundamental de 9 (nove) anos, com base na Lei Federal 9.394/96. Escala de Avaliação: Notas de 0 a 10, com média para aprovação 6.0. No 1º e 2º ANO, utiliza-se Relatório Pedagógico de Avaliação Descritiva.</p>
                        </div>
                        <p className="text-[9px] font-bold mb-4">Fortaleza, {formattedDate}.</p>
                        <div className="flex justify-center w-full items-end mb-2">
                            <div className="w-full max-w-[180px] mx-auto text-center">
                                <div className="relative h-12 w-full mb-1">
                                    <img src="/assinatura.png" alt="Assinatura" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                                </div>
                                <div className="border-t border-black w-full pt-0.5">
                                    <p className="font-bold text-[8px]">DIRETOR(A) / SECRETÁRIO(A)</p>
                                </div>
                            </div>
                        </div>
                        <OfficialFooter />
                    </footer>
                </div>
            </div>

            {isNinthGradeApproved && (
                <div id="certificate-page-wrapper" className="relative mx-auto shadow-xl" style={{ width: '297mm', height: '210mm' }}>
                    <ConclusionCertificate student={student} date={formattedDate} />
                </div>
            )}
        </div>
    );
}

const ConclusionCertificate = ({ student, date }: { student: any, date: string }) => {
    const ninthGradeYear = student?.trajectoryData?.find((t: any) => t.anoSerie === '9º ANO')?.anoCivil || new Date().getFullYear();

    return (
        <div 
            className="bg-white text-black font-serif p-10 flex flex-col justify-between relative" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box' }}
        >
            <div className="absolute inset-0 border-[15px]" style={{ borderColor: '#00564d' }}>
                 <div className="absolute inset-3 border-4" style={{ borderColor: '#b2945b' }}></div>
            </div>

            <div className="relative z-10 flex flex-col h-full bg-white/40 p-10">
                <header className="flex justify-between items-center text-black mb-10">
                    <div className="w-20 h-20 relative">
                        <img src="/logoyuri.png" alt="Logo" width="80" height="80" style={{ objectFit: 'contain' }} crossOrigin="anonymous" />
                    </div>
                    <div className="text-center">
                        <h1 className="text-2xl font-black tracking-tight" style={{ color: '#00564d' }}>ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES</h1>
                        <p className="text-xs font-bold uppercase tracking-widest mt-1">Reconhecida pela Portaria Municipal Nº 105/2021 de 31/12/2021</p>
                    </div>
                    <div className="w-20 h-20 relative">
                        <img src="/selo.png" alt="Selo da Escola" width="80" height="80" style={{ objectFit: 'contain' }} crossOrigin="anonymous" />
                    </div>
                </header>
                <main className="text-center flex-grow flex flex-col justify-center items-center">
                    <h2 className="text-7xl font-black tracking-[0.2em] uppercase mb-10" style={{ color: '#b2945b' }}>Certificado</h2>
                    <p className="text-xl font-medium mb-6">Certificamos que o(a) graduado(a)</p>
                    <p className="text-5xl font-bold italic mb-10" style={{ fontFamily: 'Brush Script MT, cursive' }}>
                        {student?.nome || '__________________________________________'}
                    </p>
                    <p className="text-lg max-w-3xl mx-auto leading-relaxed text-gray-700">
                        concluiu com aproveitamento o <strong className="font-black text-black">ENSINO FUNDAMENTAL</strong>,
                        em plena conformidade com a legislação educacional vigente, nesta instituição de ensino no ano letivo de <span className="font-bold underline">{ninthGradeYear}</span>.
                    </p>
                </main>
                <footer className="flex justify-around items-end text-center text-xs mt-12 pb-6">
                    <div className="w-1/3">
                        <div className="border-t border-dashed border-gray-400 mx-auto w-4/5 pt-2">
                            <p className="font-bold text-sm text-gray-800">{date}</p>
                            <p className="font-black uppercase tracking-tighter text-[9px] mt-1" style={{ color: '#00564d' }}>Data de Emissão</p>
                        </div>
                    </div>
                    <div className="w-1/3">
                        <div className="relative h-20 w-full mx-auto mb-1">
                            <img src="/assinatura.png" alt="Assinatura" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                        </div>
                        <div className="border-t border-gray-800 mx-auto w-4/5 pt-2">
                            <p className="font-black uppercase tracking-tighter text-[9px]" style={{ color: '#00564d' }}>Direção Escolar</p>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
};
