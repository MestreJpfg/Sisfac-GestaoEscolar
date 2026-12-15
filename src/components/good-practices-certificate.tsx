
'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface GoodPracticesCertificateProps {
    selection: any;
}

export default function GoodPracticesCertificate({ selection }: GoodPracticesCertificateProps) {
    if (!selection) return null;

    // Normalização dos dados para exibição conforme o modelo
    const studentName = selection.studentName?.toUpperCase() || '';
    const serie = selection.serie?.toUpperCase() || '';
    const classe = selection.classe?.toUpperCase() || '';
    const turno = selection.turno?.toUpperCase() || '';

    return (
        <div 
            className="bg-white text-black p-0 flex flex-col relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box', fontFamily: "'Times New Roman', serif" }}
        >
            {/* MARCA D'ÁGUA RADIAL (LINHAS FINAS) */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] opacity-[0.05] pointer-events-none text-[#b2945b]">
                <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="0.05">
                    {Array.from({length: 72}).map((_, i) => (
                        <line key={i} x1="50" y1="50" x2="50" y2="0" transform={`rotate(${i * 5} 50 50)`} />
                    ))}
                    <circle cx="50" cy="50" r="10" />
                </svg>
            </div>

            {/* ELEMENTO DECORATIVO TOPO CENTRAL */}
            <div className="absolute top-8 left-1/2 -translate-x-1/2 opacity-60">
                <svg width="60" height="20" viewBox="0 0 60 20" fill="none">
                    <path d="M0 10 Q 30 0 60 10" stroke="#b2945b" strokeWidth="0.5" />
                    <circle cx="30" cy="10" r="2" fill="#b2945b" />
                    <line x1="25" y1="10" x2="35" y2="10" stroke="#b2945b" strokeWidth="0.5" />
                </svg>
            </div>

            {/* MOLDURA GEOMÉTRICA (ESTILO MODELO ENVIADO) */}
            <div className="absolute inset-0 pointer-events-none z-20">
                {/* Linhas Principais Douradas (#b2945b) */}
                <div className="absolute top-6 left-6 right-6 bottom-6 border border-[#b2945b] opacity-40"></div>
                
                {/* Cantos Geométricos Específicos */}
                <div className="absolute top-4 left-4 w-32 h-16 border-t-4 border-l-4 border-[#b2945b]"></div>
                <div className="absolute top-10 left-10 w-24 h-8 border-t border-l border-[#b2945b]"></div>
                
                <div className="absolute top-4 right-4 w-32 h-16 border-t-4 border-r-4 border-[#b2945b]"></div>
                <div className="absolute top-10 right-10 w-24 h-8 border-t border-r border-[#b2945b]"></div>
                
                <div className="absolute bottom-4 left-4 w-32 h-16 border-b-4 border-l-4 border-[#b2945b]"></div>
                <div className="absolute bottom-10 left-10 w-16 h-16 border-b border-l border-[#b2945b]"></div>
                
                <div className="absolute bottom-4 right-4 w-32 h-16 border-b-4 border-r-4 border-[#b2945b]"></div>
                <div className="absolute bottom-10 right-10 w-16 h-16 border-b border-r border-[#b2945b]"></div>

                <div className="absolute top-6 left-6 w-4 h-4 bg-[#b2945b] opacity-20"></div>
                <div className="absolute bottom-6 right-6 w-4 h-4 bg-[#b2945b] opacity-20"></div>
            </div>

            {/* CONTEÚDO PRINCIPAL */}
            <div className="relative z-10 flex flex-col h-full px-20 py-12">
                
                {/* CABEÇALHO COM LOGOS */}
                <header className="flex justify-between items-start w-full mb-4">
                    <div className="flex flex-col items-center">
                        <div className="p-1 border border-[#b2945b] rounded-full">
                           <img src="/logoyuri.png" alt="Selo Escola" width="80" height="80" className="object-contain" crossOrigin="anonymous" />
                        </div>
                        <div className="mt-2 text-center leading-tight">
                            <p className="text-[12px] font-bold tracking-[0.2em] text-gray-800">FORTALEZA</p>
                            <p className="text-[7px] font-bold text-gray-500 uppercase tracking-widest">PREFEITURA</p>
                            <p className="text-[9px] font-black text-[#00857F] mt-0.5">EDUCAÇÃO</p>
                        </div>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center pt-8">
                        <h1 className="text-[52px] font-serif text-[#b2945b] font-black tracking-widest italic leading-none">
                            MEDALHA DE BOAS
                        </h1>
                        <h1 className="text-[52px] font-serif text-[#b2945b] font-black tracking-widest italic leading-tight">
                            PRÁTICAS
                        </h1>
                    </div>

                    <div className="pt-2">
                        <div className="w-24 h-28 bg-[#00a651] rounded-b-[40%] rounded-t-sm border-2 border-black flex flex-col items-center justify-center shadow-lg relative overflow-hidden">
                            <div className="absolute top-0 w-full h-1 bg-black/20"></div>
                            <div className="text-[6px] text-white font-black text-center leading-none mb-3 px-1 uppercase">
                                ESCOLA MUNICIPAL PROFª<br/>FERNANDA MARIA COLARES
                            </div>
                            <div className="text-6xl font-black text-white tracking-tighter leading-none mt-[-10px]">FC</div>
                            <div className="absolute bottom-0 w-full h-2 bg-yellow-500"></div>
                        </div>
                    </div>
                </header>

                {/* CORPO DO TEXTO */}
                <main className="flex-grow flex flex-col items-center justify-center text-center space-y-6">
                    <div className="space-y-4 max-w-[85%]">
                        <p className="text-[22px] text-gray-800 tracking-wide uppercase leading-relaxed font-serif">
                            A ESCOLA PROFESSORA FERNANDA Mª DE<br/>
                            ALENCAR COLARES TEM A HONRA DE<br/>
                            HOMENAGEAR A (O) ESTUDANTE
                        </p>

                        <div className="py-2 border-b-2 border-[#b2945b]/30 inline-block px-10">
                            <h2 
                                className="text-[48px] text-black font-dancing-script" 
                                style={{ fontFamily: 'var(--font-dancing-script), cursive' }}
                            >
                                {selection.studentName}
                            </h2>
                        </div>

                        <p className="text-[22px] text-gray-800 tracking-wide uppercase leading-relaxed font-serif">
                            DO <strong className="font-black">{serie} {classe} {turno}</strong> COM A
                        </p>

                        <p className="text-[32px] text-[#b2945b] font-black tracking-widest uppercase italic">
                            MEDALHA DE BOAS PRÁTICAS
                        </p>

                        <p className="text-[20px] text-gray-800 tracking-wide uppercase font-serif">
                            EM RECONHECIMENTO À SUA MUDANÇA<br/>
                            SIGNIFICATIVA E POSITIVA
                        </p>
                    </div>
                </main>

                {/* ASSINATURAS NO RODAPÉ */}
                <footer className="mt-auto grid grid-cols-2 gap-24 px-12 pb-6">
                    <div className="flex flex-col items-center text-center">
                        <div className="h-14 w-full relative mb-1 flex items-end justify-center">
                            <img src="/assinatura.png" alt="Assinatura Direção" width="130" className="opacity-90" crossOrigin="anonymous" />
                        </div>
                        <div className="w-full border-t border-gray-400 pt-1.5">
                            <p className="text-[10px] font-black uppercase text-gray-700 tracking-widest">DIREÇÃO GERAL</p>
                        </div>
                    </div>
                    <div className="flex flex-col items-center text-center">
                        <div className="h-14 w-full relative mb-1 flex items-end justify-center">
                            {/* Espaço para assinatura manual ou carimbo */}
                        </div>
                        <div className="w-full border-t border-gray-400 pt-1.5">
                            <p className="text-[10px] font-black uppercase text-gray-700 tracking-widest">COORDENAÇÃO PEDAGÓGICA</p>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
