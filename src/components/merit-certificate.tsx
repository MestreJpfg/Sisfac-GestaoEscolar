'use client';

import React from 'react';

interface MeritCertificateProps {
    student: {
        name: string;
        serie: string;
        classe: string;
        turno: string;
        average: number;
    };
    year: string;
}

/**
 * Componente para o Certificado de Honra ao Mérito Académico.
 * Utiliza o fundo honramerito.jpg e posiciona os dados do ranking.
 */
export default function MeritCertificate({ student, year }: MeritCertificateProps) {
    if (!student) return null;

    return (
        <div 
            className="bg-white text-black p-0 flex flex-col relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box' }}
        >
            {/* IMAGEM DE FUNDO DO MÉRITO */}
            <img 
                src="/honramerito.jpg"
                alt="Fundo Certificado de Mérito" 
                className="absolute inset-0 w-full h-full object-fill"
                style={{ width: '297mm', height: '210mm' }}
                crossOrigin="anonymous"
            />

            {/* CONTEÚDO TEXTUAL SOBREPOSTO */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-40">
                <div className="w-full space-y-6 mt-10">
                    <p className="text-[20px] text-gray-800 tracking-widest uppercase font-serif font-bold">
                        A Escola Municipal Professora Fernanda Maria de Alencar Colares
                    </p>
                    
                    <p className="text-[16px] text-gray-600 uppercase font-medium">
                        Tem a honra de conferir este Certificado de Excelência Académica ao(à) estudante
                    </p>

                    <div className="py-2">
                        <h2 
                            className="text-[58px] text-black font-dancing-script leading-none" 
                            style={{ fontFamily: 'var(--font-dancing-script), cursive' }}
                        >
                            {student.name}
                        </h2>
                    </div>

                    <div className="space-y-4">
                        <p className="text-[18px] text-gray-800 leading-relaxed max-w-3xl mx-auto">
                            Pelo seu notável desempenho escolar no <strong className="font-black">{student.serie} {student.classe}</strong> ({student.turno}), 
                            alcançando a brilhante média de <strong className="text-primary text-[22px] font-black">{student.average.toFixed(2).replace('.', ',')}</strong> durante o ciclo letivo de <strong className="font-black">{year}</strong>.
                        </p>
                        
                        <div className="pt-6">
                            <div className="inline-block border-2 border-primary/30 bg-primary/5 px-8 py-3 rounded-2xl">
                                <p className="text-[12px] font-black uppercase tracking-[0.2em] text-primary">
                                    Quadro de Honra e Excelência
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* MARCADOR DE SEGURANÇA NO RODAPÉ */}
            <div className="absolute bottom-[30px] right-[40px]">
                <p className="text-[7px] font-bold text-gray-400 uppercase tracking-widest opacity-40">
                    Sisfac • Certificação de Mérito Académico • {year} • Fortaleza/CE
                </p>
            </div>
        </div>
    );
}
