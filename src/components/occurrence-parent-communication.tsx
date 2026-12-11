'use client';

import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ShieldAlert, FileText, BadgeCheck } from 'lucide-react';
import OfficialFooter from './official-footer';

interface OccurrenceParentCommunicationProps {
    occurrence: any | null;
}

export default function OccurrenceParentCommunication({ occurrence }: OccurrenceParentCommunicationProps) {
    if (!occurrence) return null;

    const dateObj = new Date(occurrence.date);
    const today = new Date();
    const formattedToday = format(today, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });

    return (
        <div id={`occ-comm-${occurrence.id}`} className="bg-white text-black font-sans" style={{ width: '210mm', height: '297mm', padding: '15mm', boxSizing: 'border-box' }}>
            <div className="flex flex-col h-full border-2 border-black p-12 relative overflow-hidden">
                {/* Cabeçalho Oficial */}
                <header className="flex flex-col items-center text-center mb-8 border-b-2 border-black pb-6">
                    <div className="flex items-center gap-6 mb-4">
                       <img src="/logoyuri.png" alt="Logo" width="60" height="60" crossOrigin="anonymous" />
                       <div className="h-12 border-l-2 border-gray-400"></div>
                       <div className="text-left leading-tight">
                           <h2 className="text-lg font-black uppercase">SISTEMA DE GESTÃO ESCOLAR</h2>
                           <p className="text-[10px] text-gray-600 font-bold uppercase">Secretaria Municipal de Educação</p>
                       </div>
                    </div>
                    <p className="text-sm font-black uppercase">Escola Municipal Professora Fernanda Maria de Alencar Colares</p>
                    <p className="text-[9px] font-bold text-gray-500 uppercase mt-1">Ato de Criação: Portaria Nº 105/2021 | INEP: 23070188</p>
                </header>

                {/* Título do Documento */}
                <div className="text-center mb-10">
                    <h1 className="text-xl font-black tracking-widest uppercase border-y-2 border-black py-2 inline-block px-10">
                        CONVOCATÓRIA OFICIAL
                    </h1>
                    <p className="text-xs mt-4 font-black uppercase tracking-widest">Ref: Incidente Disciplinar Interno</p>
                </div>

                {/* Corpo do Texto */}
                <main className="flex-grow space-y-8 text-justify">
                    <p className="text-[15px] leading-relaxed">
                        Prezados Pais ou Responsáveis do(a) discente <strong className="font-black underline">{occurrence.studentName}</strong>, 
                        matriculado(a) no <strong>{occurrence.studentClass}</strong> (RM: {occurrence.studentId}).
                    </p>

                    <p className="text-[15px] leading-relaxed">
                        Informamos que consta no Prontuário Disciplinar desta Unidade Escolar um registo de natureza 
                        <strong> {occurrence.type.toUpperCase()}</strong> ocorrido em 
                        <strong> {format(dateObj, "dd/MM/yyyy")}</strong> às <strong>{format(dateObj, "HH:mm")}</strong>.
                    </p>

                    <div className="bg-gray-50 border-l-4 border-black p-6 rounded-r-lg shadow-sm">
                        <h4 className="font-black text-[10px] uppercase mb-2 flex items-center gap-2">
                            <FileText size={14} /> Síntese do Acontecimento:
                        </h4>
                        <p className="text-[14px] leading-normal italic text-gray-800">"{occurrence.description}"</p>
                    </div>

                    <div className="space-y-4">
                        <p className="text-[15px] leading-relaxed">
                            Considerando a necessária parceria <strong className="uppercase">Família-Escola</strong>, 
                            <span className="font-black uppercase"> solicitamos o vosso comparecimento</span> à Secretaria desta Escola no próximo dia útil para reunião com a Coordenação.
                        </p>
                        <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50/50">
                            <p className="text-[10px] font-black text-gray-600 uppercase mb-1">Deliberação Inicial:</p>
                            <p className="text-[15px] font-black uppercase">{occurrence.penalty}</p>
                        </div>
                    </div>

                    <p className="text-center text-[15px] mt-10">
                        Fortaleza/CE, {formattedToday}.
                    </p>
                </main>

                {/* Assinaturas */}
                <footer className="mt-auto pt-8 border-t-2 border-gray-100 grid grid-cols-2 gap-12">
                    <div className="flex flex-col items-center text-center">
                        <div className="h-16 w-full relative mb-1 flex items-end justify-center">
                             <img src="/assinatura.png" alt="Assinatura" width="140" crossOrigin="anonymous" />
                        </div>
                        <div className="w-full border-t border-black pt-1">
                            <p className="text-[10px] font-black uppercase">Coordenação / Direção</p>
                        </div>
                    </div>
                    <div className="flex flex-col items-center text-center justify-end">
                        <div className="w-full border-t border-black pt-1">
                            <p className="text-[10px] font-black uppercase">Assinatura do Responsável</p>
                            <p className="text-[8px] text-gray-400">Ciente em: ____/____/______</p>
                        </div>
                    </div>
                </footer>
                
                <div className="mt-6">
                    <OfficialFooter />
                </div>
            </div>
        </div>
    );
}