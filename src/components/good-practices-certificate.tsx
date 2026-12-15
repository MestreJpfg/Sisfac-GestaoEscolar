
'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface GoodPracticesCertificateProps {
    selection: any;
}

export default function GoodPracticesCertificate({ selection }: GoodPracticesCertificateProps) {
    if (!selection) return null;

    // Normalização dos dados para exibição
    const studentName = selection.studentName?.toUpperCase() || '';
    const serie = selection.serie?.toUpperCase() || '';
    const classe = selection.classe?.toUpperCase() || '';
    const turno = selection.turno?.toUpperCase() || '';
    const currentYear = selection.year || new Date().getFullYear().toString();

    return (
        <div 
            className="bg-white text-black p-0 flex flex-col relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box', fontFamily: "'Times New Roman', serif" }}
        >
            {/* SISTEMA DE MOLDURA ORNAMENTAL COMPLEXA */}
            <div className="absolute inset-0 pointer-events-none z-50 p-6">
                <div className="w-full h-full border-[16px] border-double border-[#b2945b] relative shadow-2xl">
                    {/* Cantoneiras Vitorianas */}
                    {[0, 90, 180, 270].map((rot) => (
                        <div key={rot} className="absolute w-40 h-40" style={{ 
                            top: rot === 0 || rot === 270 ? -12 : 'auto',
                            bottom: rot === 90 || rot === 180 ? -12 : 'auto',
                            left: rot === 0 || rot === 90 ? -12 : 'auto',
                            right: rot === 180 || rot === 270 ? -12 : 'auto',
                            transform: `rotate(${rot}deg)`,
                            color: '#b2945b'
                        }}>
                             <svg viewBox="0 0 100 100" fill="currentColor">
                                <path d="M0 0 L 100 0 L 100 4 L 12 4 L 12 100 L 0 100 Z" />
                                <path d="M18 18 C 50 18, 18 50, 18 85 L 24 85 C 24 50, 50 24, 85 24 L 85 18 Z" opacity="0.6" />
                                <circle cx="10" cy="10" r="4" />
                                <rect x="30" y="8" width="40" height="2" />
                                <rect x="8" y="30" width="2" height="40" />
                             </svg>
                        </div>
                    ))}
                    
                    {/* Linha Decorativa Interna */}
                    <div className="absolute inset-4 border border-[#b2945b]/30"></div>
                </div>
            </div>

            {/* MARCAS D'ÁGUA E PADRÕES DE FUNDO */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] opacity-[0.03] pointer-events-none text-[#b2945b]">
                <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="0.1">
                    <circle cx="50" cy="50" r="45" />
                    <circle cx="50" cy="50" r="40" strokeDasharray="1,2" />
                    {Array.from({length: 36}).map((_, i) => (
                        <line key={i} x1="50" y1="50" x2="50" y2="5" transform={`rotate(${i * 10} 50 50)`} />
                    ))}
                </svg>
            </div>

            <div className="relative z-10 flex flex-col h-full px-24 py-20">
                {/* CABEÇALHO INSTITUCIONAL */}
                <header className="flex justify-between items-start w-full mb-10">
                    {/* Brasão da Prefeitura */}
                    <div className="flex flex-col items-center w-40">
                        <img src="/logoyuri.png" alt="Prefeitura" width="110" className="object-contain" crossOrigin="anonymous" />
                        <div className="mt-3 text-center">
                            <p className="text-[16px] font-black uppercase tracking-[0.25em] leading-none text-gray-800">Fortaleza</p>
                            <p className="text-[9px] font-bold tracking-[0.15em] text-gray-500">PREFEITURA</p>
                            <p className="text-[12px] font-black mt-1 text-[#00857F]">EDUCAÇÃO</p>
                        </div>
                    </div>

                    {/* Elemento Decorativo Central e Título */}
                    <div className="flex flex-col items-center flex-1 pt-4">
                        <div className="mb-6 scale-150 opacity-80">
                            <svg width="100" height="30" viewBox="0 0 100 30" fill="none">
                                <path d="M10 20 Q 50 0 90 20" stroke="#b2945b" strokeWidth="1" fill="none" />
                                <circle cx="50" cy="15" r="6" fill="#b2945b" />
                                <path d="M40 15 L 60 15 M 50 5 L 50 25" stroke="white" strokeWidth="0.5" />
                                <path d="M20 25 L 30 20 M 80 25 L 70 20" stroke="#b2945b" strokeWidth="0.5" />
                            </svg>
                        </div>
                        <h1 className="text-[48px] font-serif text-[#b2945b] font-black tracking-widest uppercase italic drop-shadow-sm">
                            MEDALHA DE BOAS PRÁTICAS
                        </h1>
                    </div>

                    {/* Escudo FC da Escola */}
                    <div className="w-40 flex justify-end pt-2">
                        <div className="relative w-24 h-32 bg-[#00a651] rounded-b-[45%] rounded-t-sm border-2 border-black flex flex-col items-center justify-center shadow-2xl">
                            <div className="text-[7px] text-white font-black text-center leading-tight mb-4 px-1 uppercase tracking-tighter">
                                ESCOLA MUNICIPAL PROFª<br/>FERNANDA MARIA COLARES
                            </div>
                            <div className="text-6xl font-black text-white tracking-tighter leading-none">FC</div>
                            <div className="absolute -bottom-1 w-12 h-1 bg-yellow-500 rounded-full"></div>
                        </div>
                    </div>
                </header>

                {/* CORPO DO TEXTO SOLENE */}
                <main className="flex-grow flex flex-col items-center justify-center text-center px-10">
                    <p className="text-[32px] leading-[1.8] text-gray-900 tracking-wide font-serif uppercase max-w-[90%]">
                        A ESCOLA PROFESSORA FERNANDA Mª DE ALENCAR COLARES TEM A HONRA DE HOMENAGEAR A (O) ESTUDANTE <br/>
                        <strong className="text-black font-black underline decoration-[#b2945b] underline-offset-[12px] decoration-4 px-4">{studentName}</strong>, <br/>
                        DO <strong className="text-black font-black">{serie} {classe} {turno}</strong> COM A <br/>
                        <span className="text-[#b2945b] font-black text-[36px]">MEDALHA DE BOAS PRÁTICAS</span> <br/>
                        EM RECONHECIMENTO À SUA MUDANÇA SIGNIFICATIVA E POSITIVA, <br/>
                        CONTRIBUINDO PARA A MELHORIA DA ESCOLA.
                    </p>
                </main>

                {/* RODAPÉ COM ASSINATURAS E SELO DOURADO */}
                <footer className="flex justify-between items-end w-full mt-auto pt-4">
                    {/* Painel de Assinaturas */}
                    <div className="flex flex-col gap-14 pl-12 pb-6">
                        <div className="flex flex-col items-center">
                            <p className="font-dancing-script text-5xl text-[#1a365d] mb-[-15px] opacity-90 scale-x-110 tracking-tighter">Jamile Moura Almeida</p>
                            <div className="w-72 border-t-2 border-black pt-1.5">
                                <p className="text-[14px] font-black text-center uppercase tracking-[0.4em] text-gray-700">Diretora</p>
                            </div>
                        </div>
                        <div className="flex flex-col items-center">
                            <div className="h-12 w-48 flex items-center justify-center mb-[-15px] opacity-80">
                                <img src="/assinatura.png" alt="Assinatura" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                            </div>
                            <div className="w-72 border-t-2 border-black pt-1.5">
                                <p className="text-[14px] font-black text-center uppercase tracking-[0.4em] text-gray-700">Coordenadora</p>
                            </div>
                        </div>
                    </div>

                    {/* Selo de Ouro e Identificador */}
                    <div className="flex flex-col items-center pr-12">
                        {/* A Medalha Dourada com Ribbons */}
                        <div className="relative w-56 h-56 flex items-center justify-center">
                            {/* Ribbons (Fitas) */}
                            <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-44 h-24 -z-10 flex gap-10">
                                <div className="w-16 h-full bg-[#b2945b] skew-x-12 origin-top border-x-2 border-[#8c6d31] shadow-lg"></div>
                                <div className="w-16 h-full bg-[#b2945b] -skew-x-12 origin-top border-x-2 border-[#8c6d31] shadow-lg"></div>
                            </div>

                            {/* Disco de Ouro Principal */}
                            <div className="absolute inset-0 bg-gradient-to-br from-[#b2945b] via-[#fdf2c4] via-[#b2945b] to-[#8c6d31] rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.3)] border-2 border-white/30 p-1">
                                <div className="w-full h-full rounded-full border-4 border-double border-white/20"></div>
                            </div>
                            
                            {/* Conteúdo do Selo */}
                            <div className="z-10 flex flex-col items-center text-center px-6">
                                <div className="text-[10px] font-black text-[#5e4215] uppercase leading-tight mb-4 tracking-tighter">
                                    Honra ao Mérito<br/>Escolar
                                </div>
                                {/* Mini Escudo Verde */}
                                <div className="w-16 h-20 bg-[#00a651] rounded-b-[40%] rounded-t-sm border-2 border-white shadow-xl flex flex-col items-center justify-center p-1">
                                    <div className="text-3xl font-black text-white tracking-tighter">FC</div>
                                </div>
                                <div className="text-[16px] font-black text-[#5e4215] mt-4 tracking-[0.3em] border-t border-[#5e4215]/30 pt-1">{currentYear}</div>
                            </div>
                            
                            {/* Brilho do Selo */}
                            <div className="absolute top-4 left-4 w-12 h-12 bg-white/20 rounded-full blur-xl"></div>
                        </div>
                        
                        {/* Rodapé Institucional Integrado */}
                        <div className="mt-14 w-full flex flex-col items-center">
                             <div className="flex w-64 h-1 mb-2">
                                <div className="h-full w-[80%] bg-[#00857F]"></div>
                                <div className="h-full w-[20%] bg-[#F38A00]"></div>
                             </div>
                             <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase">Secretaria Municipal de Educação</p>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
