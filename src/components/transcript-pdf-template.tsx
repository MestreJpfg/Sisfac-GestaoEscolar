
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
                        "h-6 text-[10px] p-1 border-dashed",
                        "bg-white text-black border-blue-300 focus:border-blue-500 focus:ring-blue-500"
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
    const disciplinasBase = [
        "Arte", "Ciências", "Educação Física", "Ensino Religioso",
        "Geografia", "História", "Inglês", "Língua Portuguesa", "Matemática",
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
                <div className="flex items-center gap-2 mb-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
                    <span className="text-[10px] font-bold text-blue-700 uppercase flex items-center gap-1">
                        <Wand2 className="h-3 w-3" /> Preenchimento Inteligente (±0,5):
                    </span>
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="sm" variant="outline" className="h-7 text-[9px] gap-1 bg-white" onClick={() => onSmartFill?.('weak')}>
                                    <TrendingDown className="h-3 w-3 text-orange-500" /> Básico
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>Notas entre 6,0 e 7,5</p></TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="sm" variant="outline" className="h-7 text-[9px] gap-1 bg-white" onClick={() => onSmartFill?.('average')}>
                                    <TrendingUp className="h-3 w-3 text-green-600" /> Superior
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>Notas entre 8,0 e 10,0</p></TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="sm" variant="outline" className="h-7 text-[9px] gap-1 bg-white" onClick={() => onSmartFill?.('random')}>
                                    <Shuffle className="h-3 w-3 text-purple-600" /> Variado
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>Notas entre 6,0 e 10,0</p></TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="sm" variant="outline" className="h-7 text-[9px] gap-1 bg-white" onClick={() => onSmartFill?.('smart')}>
                                    <Zap className="h-3 w-3 text-amber-500" /> Sugestão
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>Baseado em notas já existentes</p></TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </div>
            )}
            <table className="w-full text-[9px] border-collapse" style={{ border: '1px solid black' }}>
                <thead>
                    <tr className="bg-gray-200">
                        <th className="border border-black p-1 font-bold w-[25%] align-middle text-center">Componente Curricular</th>
                        {anosSeries.map(serie => <th key={serie} className="border border-black p-1 font-bold align-middle text-center">{serie}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {disciplinasBase.map(disciplina => (
                        <tr key={disciplina}>
                            <td className="border border-black p-1 font-medium align-middle">{disciplina}</td>
                            {anosSeries.map(serie => (
                                <td key={`${disciplina}-${serie}`} className="border border-black p-0 text-center align-middle h-7">
                                    {isEditing ? (
                                        <Input
                                            className={cn(
                                                "h-full w-full text-[11px] p-1 text-center border-none rounded-none focus:ring-0",
                                                "bg-white text-black"
                                            )}
                                            value={gradeData[disciplina]?.[serie] || ''}
                                            onChange={(e) => onGradeChange?.(serie, disciplina, e.target.value)}
                                        />
                                    ) : ( 
                                        <div className="p-1 text-center w-full">{gradeData[disciplina]?.[serie] || '-'}</div> 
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

const TrajectoryTable = React.memo(({ student, isEditing, onTrajectoryChange, extraSchools = [] }: { 
    student: any, 
    isEditing?: boolean, 
    onTrajectoryChange?: (index: number, field: string, value: string) => void,
    extraSchools?: string[]
}) => {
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
                const staticNames = escolasData.escolas.map(e => e.nome);
                const combined = Array.from(new Set([...staticNames, ...extraSchools]));
                filteredSuggestions = combined
                    .filter(s => s.toLowerCase().includes(searchLower))
                    .slice(0, 10);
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
                <tr className="bg-gray-200">
                    <th className="border border-black p-1 font-bold align-middle text-center">Ano/Série</th>
                    <th className="border border-black p-1 font-bold align-middle text-center">Ano Civil</th>
                    <th className="border border-black p-1 font-bold align-middle text-center">Estabelecimento de Ensino</th>
                    <th className="border border-black p-1 font-bold align-middle text-center">Município/UF</th>
                    <th className="border border-black p-1 font-bold align-middle text-center">Resultado</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row: any, index: number) => (
                    <tr key={index}>
                        {['anoSerie', 'anoCivil', 'estabelecimento', 'municipioUF', 'resultado'].map(field => (
                             <td key={field} className="border border-black p-0 text-center align-middle relative h-7">
                                {isEditing ? (
                                    <>
                                        <Input
                                            className={cn("h-full w-full text-[11px] p-1 text-center border-none rounded-none focus:ring-0", "bg-white text-black")}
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
                                            <Card className="absolute z-50 w-64 shadow-xl mt-1 left-0 border-blue-400">
                                                <CardContent className="p-1 max-h-40 overflow-y-auto">
                                                    {suggestions.map(suggestion => (
                                                        <div
                                                            key={suggestion}
                                                            className="p-2 text-[10px] font-semibold hover:bg-blue-50 cursor-pointer text-left border-b last:border-0 truncate"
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
                                ) : ( <div className="p-1 text-center w-full">{row[field as keyof typeof row]}</div> )}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
});
TrajectoryTable.displayName = 'TrajectoryTable';

export default function TranscriptPDFTemplate({ student, isEditing = false, onStudentChange, extraSchools = [] }: TranscriptPDFTemplateProps) {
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

            if (field === 'anoCivil' && value.length === 4 && !isNaN(parseInt(value))) {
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
                    if (newBoletim[year].notas[normKey].mediaFinal === undefined || newBoletim[year].notas[normKey].mediaFinal === null) {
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
                    }
                });
            });

            return { ...prev, boletim: newBoletim };
        });
    }, [onStudentChange]);

    return (
        <div>
            <div id="transcript-page" className="bg-white text-black font-sans" style={{ width: '210mm', minHeight: '297mm' }}>
                <div className="flex flex-col h-full p-6 space-y-1">
                    <header className="flex flex-col items-center text-center text-[9px] font-bold mb-1">
                        <div className="flex items-center gap-4 mb-1"><Image src="/logoyuri.png" alt="Logo" width={50} height={50} crossOrigin="anonymous" /></div>
                        <p className="text-[10px] font-bold">ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES - EI / EF</p>
                        <p className="text-[8px] font-bold">Ato de Criação: Portaria Nº 105/2021 de 31/12/2021</p>
                        <p className="text-[8px]">AVENIDA PROFESSOR JOSE ARTHUR DE CARVALHO, Nº 1540, LAGOA REDONDA - CEP: 60831-600</p>
                        <p className="text-[8px]">Fortaleza - CE | Fone: (85) 3488-3209 | E-mail: efernandacollares@institutoassumcao.org.br</p>
                    </header>

                    <div className="text-center my-1"><h1 className="text-base font-bold tracking-wider uppercase">HISTÓRICO ESCOLAR DO ENSINO FUNDAMENTAL DE 9 (NOVE) ANOS</h1></div>

                    <section className="border-t border-b border-black py-1 grid grid-cols-2 gap-x-4 gap-y-0.5">
                        <DetailItem label="Nome do Aluno(a)" value={student.nome} isEditing={isEditing} field="nome" onUpdate={handleUpdateField} />
                        <DetailItem label="Registro Acadêmico (RM)" value={student.rm} isEditing={isEditing} field="rm" onUpdate={handleUpdateField} />
                        <DetailItem label="Data de Nascimento" value={student.data_nascimento} isEditing={isEditing} field="data_nascimento" onUpdate={handleUpdateField} />
                        <DetailItem label="CPF" value={student.cpf_aluno} isEditing={isEditing} field="cpf_aluno" onUpdate={handleUpdateField} />
                        <DetailItem label="Mãe" value={student.filiacao_1} isEditing={isEditing} field="filiacao_1" onUpdate={handleUpdateField} />
                        <DetailItem label="Pai" value={student.filiacao_2} isEditing={isEditing} field="filiacao_2" onUpdate={handleUpdateField} />
                    </section>
                    
                    <section className="my-1">
                        <h2 className="text-sm font-bold text-center mb-1">UNIDADE ESCOLAR</h2>
                        <TrajectoryTable 
                            student={student} 
                            isEditing={isEditing} 
                            onTrajectoryChange={handleTrajectoryChange}
                            extraSchools={extraSchools}
                        />
                    </section>
                    
                    <section className="my-1">
                        <h2 className="text-sm font-bold text-center mb-1">NOTAS E FREQUÊNCIA POR ANO/SÉRIE</h2>
                        <GradeMatrix 
                            student={student} 
                            isEditing={isEditing} 
                            onGradeChange={handleGradeChange} 
                            onSmartFill={handleSmartFill}
                        />
                    </section>

                    {isNinthGradeApproved && (
                        <section className="my-1 text-center text-[10px] font-semibold">
                            <p>Certificamos que o(a) aluno(a) acima qualificado(a) concluiu o Ensino Fundamental e está apto(a) a cursar o Ensino Médio.</p>
                        </section>
                    )}

                    <footer className="flex flex-col items-center justify-center text-center pt-1 mt-auto text-[9px]">
                        <div className="text-center w-full mb-1">
                            <p className="text-[8px] leading-tight"><span className="font-bold">Base Legal:</span> Curso de Ensino Fundamental de 9 (nove) anos, com base na Lei Federal 9.394/96. Escala de Avaliação: Notas de 0 a 10, com média para aprovação 6.0. Modelo de Avaliação para 1º e 2º ANO, uso de Relatório Pedagógico.</p>
                        </div>
                        <p className="text-[10px]">Fortaleza, {formattedDate}.</p>
                        <div className="flex justify-center w-full mt-2 items-end">
                            <div className="w-full max-w-[220px] mx-auto text-center">
                                <div className="relative h-16 w-full mb-1">
                                    <img src="/assinatura.png" alt="Assinatura" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                                </div>
                                <div className="border-t border-black w-full pt-1">
                                    <p className="font-bold text-xs">DIRETOR(A)</p>
                                </div>
                            </div>
                        </div>
                    </footer>
                </div>
            </div>
            {isNinthGradeApproved && (
                <div id="certificate-page-wrapper" className="relative mt-4 mx-auto" style={{ width: '297mm', height: '210mm' }}>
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
            className="bg-white text-black font-serif p-8 flex flex-col justify-between relative" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box' }}
        >
            <div className="absolute inset-0 border-[10px]" style={{ borderColor: '#00564d' }}>
                 <div className="absolute inset-2 border-2" style={{ borderColor: '#b2945b' }}></div>
            </div>

            <div className="relative z-10 flex flex-col h-full">
                <header className="flex justify-between items-center text-black">
                    <div className="w-16 h-16 relative">
                        <Image src="/logoyuri.png" alt="Logo" width={64} height={64} objectFit="contain" crossOrigin="anonymous" />
                    </div>
                    <div className="text-center">
                        <h1 className="text-xl font-bold" style={{ color: '#00564d' }}>ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES</h1>
                        <p className="text-xs">Reconhecida pela Portaria Nº 105/2021 de 31/12/2021</p>
                    </div>
                    <div className="w-16 h-16 relative">
                        <Image src="/selo.png" alt="Selo da Escola" width={64} height={64} objectFit="contain" crossOrigin="anonymous" />
                    </div>
                </header>
                <main className="text-center flex-grow flex flex-col justify-center items-center -mt-8">
                    <h2 className="text-5xl font-bold tracking-widest uppercase" style={{ color: '#b2945b' }}>Certificado</h2>
                    <p className="text-lg mt-4">Certificamos que</p>
                    <p className="text-4xl font-semibold italic my-4" style={{ fontFamily: 'Brush Script MT, cursive' }}>
                        {student?.nome || '________________'}
                    </p>
                    <p className="text-base max-w-2xl mx-auto">
                        concluiu com aproveitamento o <strong className="font-semibold">Ensino Fundamental</strong>,
                        em conformidade com a legislação vigente, nesta instituição de ensino no ano letivo de {ninthGradeYear}.
                    </p>
                </main>
                <footer className="flex justify-around items-end text-center text-xs mt-8">
                    <div className="w-1/2">
                        <div className="border-t border-dashed border-gray-500 mx-auto w-4/5 pt-1">
                            <p className="mt-2 text-sm">{date}</p>
                            <p className="font-semibold text-sm" style={{ color: '#00564d' }}>Data de Emissão</p>
                        </div>
                    </div>
                    <div className="w-1/2">
                        <div className="relative h-16 w-full mx-auto">
                            <img src="/assinatura.png" alt="Assinatura" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                        </div>
                        <div className="border-t border-gray-500 mx-auto w-4/5 pt-1 mt-1">
                            <p className="font-semibold text-sm" style={{ color: '#00564d' }}>Direção Escolar</p>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
};
