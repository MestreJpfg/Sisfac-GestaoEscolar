'use client';

import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { cn } from "@/lib/utils";
import React, { useState, useCallback, useMemo } from "react";
import { municipios } from "@/lib/municipios";
import escolasData from "@/lib/escolas.json";
import { Card, CardContent } from "./ui/card";
import { calculateSubjectAverage, normalizeAcademicString } from "@/lib/academic-utils";
import { Button } from "./ui/button";
import { Wand2, Zap, TrendingUp, TrendingDown, Shuffle, CheckCircle2, ShieldCheck, RotateCcw } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import OfficialFooter from "./official-footer";

interface TranscriptPDFTemplateProps {
    student: any | null;
    isEditing?: boolean;
    onStudentChange?: React.Dispatch<React.SetStateAction<any>>;
    onIaAction?: () => void;
    onUndoIA?: () => void;
    canUndo?: boolean;
}

// Mapeamento universal para identificar disciplinas em diferentes formatos de texto
const mapDbKeyToDiscipline = (dbKey: string): string | null => {
    if (!dbKey) return null;
    const n = dbKey.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, '');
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

const GradeMatrix = React.memo(({ student, isEditing, onGradeChange, onSmartFill, onUndoIA, canUndo }: { 
    student: any, 
    isEditing?: boolean, 
    onGradeChange?: (serie: string, disc: string, value: string) => void,
    onSmartFill?: (profile: 'weak' | 'average' | 'random' | 'smart') => void,
    onUndoIA?: () => void,
    canUndo?: boolean
}) => {
    const disciplinasBase = [
        "Língua Portuguesa", "Matemática", "Ciências", "História", "Geografia", "Inglês", "Arte", "Educação Física", "Ensino Religioso"
    ];
    const anosSeries = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];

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
                    const targetRow = mapDbKeyToDiscipline(dbKey);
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
    }, [student]);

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
                                <TooltipContent><p>Baseado no perfil do aluno (Campos vazios)</p></TooltipContent>
                            </Tooltip>
                            
                            {canUndo && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button size="sm" variant="ghost" className="h-7 text-[8px] font-bold uppercase px-2 text-blue-600 hover:bg-blue-100" onClick={onUndoIA}>
                                            <RotateCcw className="h-3 w-3 mr-1" /> Desfazer IA
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent><p>Reverter última sugestão da IA</p></TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    </TooltipProvider>
                    <div className="ml-auto flex items-center gap-1.5 text-[8px] font-black text-blue-600/60 uppercase">
                        <ShieldCheck className="h-3 w-3" /> Proteção Ativa de Dados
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
        if (value.length > 0) {
            let filteredSuggestions: string[] = [];
            const searchLower = value.toLowerCase();
            if (field === 'municipioUF') {
                filteredSuggestions = municipios.map(m => `${m.nome}/${m.uf}`).filter(m => m.toLowerCase().includes(searchLower)).slice(0, 5);
            } else if (field === 'estabelecimento') {
                filteredSuggestions = escolasData.escolas.map(e => e.nome).filter(s => s.toLowerCase().includes(searchLower)).slice(0, 8);
            } else if (field === 'resultado') {
                filteredSuggestions = ["APROVADO", "REPROVADO", "CURSANDO", "TRANSFERIDO"].filter(s => s.toLowerCase().includes(searchLower));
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
                                                if(field === 'municipioUF' || field === 'estabelecimento' || field === 'resultado') {
                                                    const currentVal = row[field as keyof typeof row] || '';
                                                    handleInputChange(index, field, currentVal);
                                                }
                                            }}
                                            onBlur={() => setTimeout(() => setActiveAutocomplete(null), 200)}
                                            disabled={field === 'anoSerie'}
                                        />
                                        {activeAutocomplete?.index === index && activeAutocomplete?.field === field && suggestions.length > 0 && (
                                            <Card className="absolute z-50 w-72 shadow-2xl mt-1 left-0 border-primary/20 bg-white">
                                                <CardContent className="p-1 max-h-48 overflow-y-auto">
                                                    {suggestions.map(suggestion => (
                                                        <div key={suggestion} className="p-2.5 text-[9px] font-black text-blue-900 uppercase hover:bg-primary/5 cursor-pointer text-left border-b last:border-0 truncate" onMouseDown={(e) => { e.preventDefault(); handleSelectSuggestion(index, field, suggestion); }}>{suggestion}</div>
                                                    ))}
                                                </CardContent>
                                            </Card>
                                        )}
                                    </>
                                ) : ( 
                                    <div className={cn("p-0.5 font-bold uppercase text-[8px] leading-tight", (field === 'estabelecimento' || field === 'municipioUF') ? 'text-left px-1.5' : 'text-center')}>{row[field as keyof typeof row] || '-'}</div> 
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

export default function TranscriptPDFTemplate({ student, isEditing = false, onStudentChange, onIaAction, onUndoIA, canUndo }: TranscriptPDFTemplateProps) {
    if (!student) return null;

    const today = new Date();
    const formattedDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(today);
    
    const handleUpdateField = useCallback((field: string, val: string) => {
        let processedVal = val;
        if (field === 'data_nascimento') {
            processedVal = processedVal.replace(/\D/g, '').replace(/(\d{2})(\d)/, '$1/$2').replace(/(\d{2})\/(\d{2})(\d)/, '$1/$2/$3').slice(0, 10);
        }
        onStudentChange?.((prev: any) => ({ ...prev, [field]: processedVal }));
    }, [onStudentChange]);

    const handleTrajectoryChange = useCallback((index: number, field: string, value: string) => {
        onStudentChange?.((prev: any) => {
            const newTrajectory = [...(prev.trajectoryData || [])];
            newTrajectory[index] = { ...newTrajectory[index], [field]: value };
            
            if (field === 'anoCivil') {
                if (value === '') {
                    newTrajectory[index].estabelecimento = '';
                    newTrajectory[index].municipioUF = '';
                    newTrajectory[index].resultado = '';
                } else if (value.length === 4) {
                    const yearNum = parseInt(value);
                    if (!isNaN(yearNum)) {
                        for (let i = 0; i < newTrajectory.length; i++) {
                            // Propagação APENAS retroativa
                            if (i <= index) {
                                const diff = i - index;
                                const calculatedYear = yearNum + diff;
                                newTrajectory[i].anoCivil = String(calculatedYear);
                                if (!newTrajectory[i].estabelecimento) newTrajectory[i].estabelecimento = 'E.M. PROFESSORA FERNANDA MARIA DE ALENCAR COLARES';
                                if (!newTrajectory[i].municipioUF) newTrajectory[i].municipioUF = 'Fortaleza/CE';
                                if (!newTrajectory[i].resultado) newTrajectory[i].resultado = 'APROVADO';
                            }
                        }
                    }
                }
            }
            return { ...prev, trajectoryData: newTrajectory };
        });
    }, [onStudentChange]);
    
    const handleGradeChange = useCallback((serie: string, disciplina: string, value: string) => {
        onStudentChange?.((prev: any) => {
            const newBoletim = JSON.parse(JSON.stringify(prev.boletim || {}));
            const traj = prev.trajectoryData?.find((row: any) => row.anoSerie === serie);
            const year = traj?.anoCivil || new Date().getFullYear().toString();
            if (!newBoletim[year]) newBoletim[year] = { info: { serie }, notas: {} };
            
            const yearNotas = newBoletim[year].notas;
            const existingKey = Object.keys(yearNotas).find(k => mapDbKeyToDiscipline(k) === disciplina) || normalizeAcademicString(disciplina);
            
            if (!yearNotas[existingKey]) yearNotas[existingKey] = {};
            const num = parseFloat(value.replace(',', '.'));
            yearNotas[existingKey].mediaFinal = isNaN(num) ? null : num;
            
            return { ...prev, boletim: newBoletim };
        });
    }, [onStudentChange]);

    const handleSmartFill = useCallback((profile: 'weak' | 'average' | 'random' | 'smart') => {
        onIaAction?.(); 
        onStudentChange?.((prev: any) => {
            const newBoletim = JSON.parse(JSON.stringify(prev.boletim || {}));
            const anosSeries = ["1º ANO", "2º ANO", "3º ANO", "4º ANO", "5º ANO", "6º ANO", "7º ANO", "8º ANO", "9º ANO"];
            const disciplinasBase = ["Língua Portuguesa", "Matemática", "Ciências", "História", "Geografia", "Inglês", "Arte", "Educação Física", "Ensino Religioso"];

            let totalSum = 0;
            let totalCount = 0;
            Object.values(newBoletim).forEach((yearData: any) => {
                if (yearData?.notas) {
                    Object.values(yearData.notas).forEach((n: any) => {
                        if (n?.mediaFinal !== undefined && n?.mediaFinal !== null) {
                            totalSum += n.mediaFinal;
                            totalCount++;
                        }
                    });
                }
            });
            const studentBaseAvg = totalCount > 0 ? totalSum / totalCount : 7.5;

            const getRandomWithStep = (min: number, max: number, step: number = 0.5) => {
                const steps = Math.round((max - min) / step);
                const val = min + (Math.floor(Math.random() * (steps + 1)) * step);
                return Math.min(10, Math.max(0, val)).toFixed(1).replace('.', ',');
            };

            anosSeries.forEach((serie, sIndex) => {
                const year = prev.trajectoryData?.find((t: any) => t.anoSerie === serie)?.anoCivil;
                if (!year) return;
                if (!newBoletim[year]) newBoletim[year] = { info: { serie }, notas: {} };
                
                disciplinasBase.forEach(disciplina => {
                    const normKey = normalizeAcademicString(disciplina);
                    if (normKey === 'ingles' && sIndex < 5) return;

                    const yearNotas = newBoletim[year].notas;
                    const existingKey = Object.keys(yearNotas).find(k => mapDbKeyToDiscipline(k) === disciplina);
                    
                    if (existingKey) {
                        const currentVal = yearNotas[existingKey].mediaFinal;
                        if (currentVal !== undefined && currentVal !== null && String(currentVal).trim() !== '') {
                            return;
                        }
                    }

                    const targetKey = existingKey || normKey;
                    if (!yearNotas[targetKey]) yearNotas[targetKey] = {};

                    let finalVal = "0,0";
                    switch(profile) {
                        case 'weak': finalVal = getRandomWithStep(6.0, 7.5); break;
                        case 'average': finalVal = getRandomWithStep(8.0, 10.0); break;
                        case 'random': finalVal = getRandomWithStep(6.0, 10.0); break;
                        case 'smart': 
                            finalVal = getRandomWithStep(studentBaseAvg - 0.7, studentBaseAvg + 0.7, 0.1); 
                            break;
                    }
                    yearNotas[targetKey].mediaFinal = parseFloat(finalVal.replace(',', '.'));
                });
            });
            return { ...prev, boletim: newBoletim };
        });
    }, [onStudentChange, onIaAction]);

    const isNinthGradeApproved = useMemo(() => {
        // Correção: Verificação insensível a maiúsculas para suportar dados salvos com capitalização diferente
        return student.trajectoryData?.some((t: any) => 
            t.anoSerie === '9º ANO' && 
            t.resultado?.toString().toUpperCase() === 'APROVADO'
        );
    }, [student.trajectoryData]);

    const conclusionYear = useMemo(() => {
        const ninthYear = student.trajectoryData?.find((t: any) => t.anoSerie === '9º ANO');
        return ninthYear?.anoCivil || '____';
    }, [student.trajectoryData]);

    return (
        <div id="transcript-page" className="bg-white text-black font-sans shadow-md" style={{ width: '210mm', height: '297mm', padding: '10mm 15mm', boxSizing: 'border-box' }}>
            <div className="flex flex-col h-full space-y-2">
                <header className="flex flex-col items-center text-center text-[9px] font-bold mb-1">
                    <div className="flex items-center gap-4 mb-1">
                        <img src="/logoyuri.png" alt="Logo" width="45" height="45" crossOrigin="anonymous" />
                        <div className="h-8 border-l border-gray-400"></div>
                        <span className="text-lg font-semibold">EDUCAÇÃO</span>
                    </div>
                    <p className="text-[10px] font-black uppercase text-gray-900">ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES</p>
                    <p className="text-[7px]">Portaria Nº 105/2021 | INEP: 23070188 | FORTALEZA-CE</p>
                </header>
                <div className="text-center bg-gray-100 py-1 border-y border-black">
                    <h1 className="text-[10px] font-black uppercase">HISTÓRICO ESCOLAR DO ENSINO FUNDAMENTAL (9 ANOS)</h1>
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
                    <h2 className="text-[8px] font-black uppercase flex items-center gap-1"><CheckCircle2 className="h-2.5 w-2.5 text-primary" /> Trajetória Escolar</h2>
                    <TrajectoryTable student={student} isEditing={isEditing} onTrajectoryChange={handleTrajectoryChange} />
                </section>
                <section className="space-y-1">
                    <h2 className="text-[8px] font-black uppercase flex items-center gap-1"><CheckCircle2 className="h-2.5 w-2.5 text-primary" /> Rendimento Académico</h2>
                    <GradeMatrix 
                        student={student} 
                        isEditing={isEditing} 
                        onGradeChange={handleGradeChange} 
                        onSmartFill={handleSmartFill} 
                        onUndoIA={onUndoIA}
                        canUndo={canUndo}
                    />
                </section>

                <section className="mt-2 space-y-2 border-t border-black pt-2">
                    <div className="text-[8px] leading-tight">
                        <p className="font-black uppercase mb-1">Observações:</p>
                        <p className="text-gray-700 italic">
                            O rendimento escolar e a frequência foram apurados conforme o regimento escolar interno e a legislação vigente (LDB 9.394/96). 
                            Este documento oficial exprime o histórico fidedigno do discente nesta instituição. Nos 1º e 2º anos o rendimento é apurado através de Relatórios Escolares; nas demais séries vigora o sistema de notas por média.
                        </p>
                        {student.manualObservations && (
                            <p className="font-black uppercase mt-1">
                                {student.manualObservations.toUpperCase()}
                            </p>
                        )}
                        {isEditing && (
                            <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
                                <span className="text-[7px] font-black uppercase text-blue-600 block mb-1">Acrescentar Observação Manual:</span>
                                <Textarea 
                                    className="min-h-[40px] text-[9px] p-1 uppercase font-bold bg-white" 
                                    value={student.manualObservations || ''} 
                                    onChange={(e) => handleUpdateField('manualObservations', e.target.value)}
                                    placeholder="Digite aqui observações adicionais para o histórico..."
                                />
                            </div>
                        )}
                    </div>
                    {isNinthGradeApproved && (
                        <div className="bg-gray-50 p-2 border border-black rounded-sm animate-in fade-in zoom-in-95">
                            <p className="text-[8px] font-black uppercase mb-1 text-center">Certificação de Conclusão de Estudos</p>
                            <p className="text-[9px] text-justify leading-snug">
                                Certificamos que o(a) aluno(a) acima nominado(a) 
                                <strong className="uppercase"> concluiu o Ensino Fundamental </strong> 
                                no ano civil de <strong> {conclusionYear} </strong>, conforme a legislação de ensino em vigor, estando 
                                <span className="font-black uppercase"> apto(a) a prosseguir seus estudos no Ensino Médio</span>.
                            </p>
                        </div>
                    )}
                </section>

                <footer className="flex flex-col items-center justify-center text-center pt-1 mt-auto text-[8px]">
                    <p className="text-[9px] font-bold mb-4">Fortaleza, {formattedDate}.</p>
                    <div className="w-full flex justify-around items-end gap-12 px-12">
                        {/* Direção */}
                        <div className="flex flex-col items-center text-center w-full max-w-[180px]">
                            <div className="h-12 w-full relative mb-1 flex items-end justify-center">
                                <img src="/assinatura.png" alt="Assinatura Direção" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                            </div>
                            <div className="w-full border-t border-black pt-0.5">
                                <p className="font-bold text-[8px] uppercase">Diretor(a)</p>
                            </div>
                        </div>
                        {/* Secretário */}
                        <div className="flex flex-col items-center text-center w-full max-w-[180px]">
                            <div className="h-12 w-full relative mb-1 flex items-end justify-center">
                                <img src="/JpCarimbo.png" alt="Assinatura Secretário" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                            </div>
                            <div className="w-full border-t border-black pt-0.5">
                                <p className="font-bold text-[8px] uppercase">Secretário(a) Escolar</p>
                            </div>
                        </div>
                    </div>
                    <div className="w-full mt-4">
                        <OfficialFooter />
                    </div>
                </footer>
            </div>
        </div>
    );
}
