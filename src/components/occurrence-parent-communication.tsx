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
        <div id={`occ-comm-${occurrence.id}`} className="bg-white text-black font-sans shadow-sm" style={{ width: '210mm', height: '297mm', padding: '15mm', boxSizing: 'border-box' }}>
            <div className="flex flex-col h-full border-[1.5px] border-gray-900 p-10 relative overflow-hidden">
                {/* Marca d'água institucional */}
                <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none rotate-12">
                    <ShieldAlert size={500} />
                </div>

                {/* Cabeçalho Oficial Consolidado */}
                <header className="flex flex-col items-center text-center mb-8 border-b-2 border-gray-900 pb-6 relative z-10">
                    <div className="flex items-center gap-6 mb-4">
                       <img src="/logoyuri.png" alt="Logo" width="65" height="65" crossOrigin="anonymous" />
                       <div className="h-14 border-l-2 border-gray-400"></div>
                       <div className="text-left">
                           <h2 className="text-xl font-black leading-tight uppercase tracking-tighter">SISTEMA DE GESTÃO ESCOLAR</h2>
                           <p className="text-[11px] text-gray-600 font-bold uppercase tracking-widest">Secretaria Municipal de Educação</p>
                       </div>
                    </div>
                    <p className="text-sm font-black uppercase text-gray-900">Escola Municipal Professora Fernanda Maria de Alencar Colares</p>
                    <p className="text-[10px] font-bold text-gray-500 mt-1 uppercase">Ato de Criação: Portaria Nº 105/2021 | INEP: 23070188</p>
                    <p className="text-[9px] text-gray-400 mt-0.5">AV. Professor José Arthur de Carvalho, 1540 - Lagoa Redonda - Fortaleza/CE</p>
                </header>

                {/* Título do Documento */}
                <div className="text-center mb-10 relative z-10">
                    <h1 className="text-2xl font-black tracking-[0.25em] uppercase border-y-2 border-black py-3 inline-block px-12 bg-gray-50">
                        CONVOCATÓRIA OFICIAL
                    </h1>
                    <p className="text-sm mt-4 font-black text-gray-800 uppercase tracking-widest">Ref: Incidente Disciplinar Interno</p>
                    <div className="text-[10px] text-gray-500 font-mono mt-1">Registo Nº: {occurrence.id.toUpperCase()}</div>
                </div>

                {/* Corpo do Texto Formal */}
                <main className="flex-grow space-y-10 text-justify relative z-10">
                    <p className="indent-12 text-[17px] leading-[1.6] font-medium">
                        Prezados Pais ou Responsáveis do(a) discente <strong className="font-black text-black underline underline-offset-4">{occurrence.studentName}</strong>, 
                        matriculado(a) no <strong className="font-black">{occurrence.studentClass}</strong> (RM: {occurrence.studentId}).
                    </p>

                    <p className="indent-12 text-[17px] leading-[1.6]">
                        Pelo presente instrumento, informamos que consta no Prontuário Disciplinar desta Unidade Escolar um registo de natureza 
                        <span className="bg-gray-100 px-3 py-1 rounded font-black border border-gray-300 mx-1"> {occurrence.type.toUpperCase()}</span> ocorrido na data de 
                        <strong> {format(dateObj, "dd/MM/yyyy")}</strong> às <strong>{format(dateObj, "HH:mm")}</strong>.
                    </p>

                    <div className="bg-gray-50 border-l-[6px] border-gray-900 p-8 rounded-r-2xl italic shadow-sm relative mx-4">
                        <BadgeCheck className="absolute -top-3 -right-3 h-8 w-8 text-gray-900 bg-white rounded-full" />
                        <h4 className="not-italic font-black text-xs uppercase mb-3 flex items-center gap-2 text-gray-900">
                            <FileText className="h-4 w-4" /> Síntese do Acontecimento:
                        </h4>
                        <p className="text-gray-800 leading-relaxed text-[16px]">"{occurrence.description}"</p>
                    </div>

                    <div className="space-y-6 pt-4">
                        <p className="indent-12 text-[17px] leading-[1.8]">
                            Considerando os pilares de nossa proposta pedagógica e a necessária parceria <strong className="uppercase">Família-Escola</strong>, 
                            <span className="text-black font-black uppercase bg-yellow-100 px-2 py-1 rounded-sm border border-yellow-200"> solicitamos o vosso comparecimento</span> à Secretaria desta Escola na data de amanhã, ou no primeiro dia útil subsequente, para reunião com a Coordenação Pedagógica.
                        </p>
                        <div className="p-5 border-2 border-dashed border-gray-300 rounded-xl bg-gray-50/50 mx-4">
                            <p className="text-xs font-black text-gray-700 uppercase mb-2">Deliberação Inicial da Unidade:</p>
                            <p className="text-[17px] font-black text-gray-900 uppercase">{occurrence.penalty}</p>
                        </div>
                    </div>

                    <p className="text-center text-[17px] mt-12 font-medium">
                        Fortaleza/CE, {formattedToday}.
                    </p>
                </main>

                {/* Bloco de Assinaturas Executivo */}
                <footer className="mt-auto pt-10 border-t-2 border-gray-200 grid grid-cols-2 gap-16 relative z-10">
                    <div className="flex flex-col items-center text-center">
                        <div className="relative h-20 w-full mb-2">
                             <img src="/assinatura.png" alt="Assinatura" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                        </div>
                        <div className="w-full border-t-2 border-black pt-1.5">
                            <p className="text-[11px] font-black uppercase text-gray-900">Coordenação Pedagógica / Direção</p>
                            <p className="text-[9px] text-gray-500 uppercase tracking-tighter">Carimbo e Assinatura</p>
                        </div>
                    </div>
                    <div className="flex flex-col items-center text-center justify-end">
                        <div className="w-full border-t-2 border-black pt-1.5">
                            <p className="text-[11px] font-black uppercase text-gray-900">Assinatura do Responsável</p>
                            <p className="text-[9px] text-gray-500 uppercase tracking-tighter">Ciente em: ____/____/______</p>
                        </div>
                    </div>
                </footer>
                
                <div className="mt-8">
                    <OfficialFooter />
                </div>
            </div>
        </div>
    );
}
