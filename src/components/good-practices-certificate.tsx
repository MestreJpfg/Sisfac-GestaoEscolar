
'use client';

import React from 'react';

interface GoodPracticesCertificateProps {
    selection: any;
}

/**
 * Este componente utiliza a imagem 'public/background-certificado.jpg' como base.
 * O texto é sobreposto em coordenadas específicas para harmonizar com o design.
 */
export default function GoodPracticesCertificate({ selection }: GoodPracticesCertificateProps) {
    if (!selection) return null;

    // Normalização dos dados para exibição
    const studentName = selection.studentName || '';
    const serie = selection.serie?.toUpperCase() || '';
    const classe = selection.classe?.toUpperCase() || '';
    const turno = selection.turno?.toUpperCase() || '';

    return (
        <div 
            className="bg-white text-black p-0 flex flex-col relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box' }}
        >
            {/* IMAGEM DE FUNDO OFICIAL */}
            <img 
                src="/background-certificado.jpg" 
                alt="Background Certificado" 
                className="absolute inset-0 w-full h-full object-fill"
                crossOrigin="anonymous"
            />

            {/* ÁREA DE TEXTO PRINCIPAL (CENTRALIZADA) */}
            {/* Definimos limites verticais estritos (top 28% e bottom 38%) para evitar logos e assinaturas */}
            <div className="absolute inset-x-0 top-[28%] bottom-[38%] flex flex-col items-center justify-center text-center px-44">
                <div className="w-full space-y-4">
                    <p className="text-[20px] text-gray-800 tracking-wide uppercase leading-snug font-serif font-medium">
                        A ESCOLA PROFESSORA FERNANDA Mª DE<br/>
                        ALENCAR COLARES TEM A HONRA DE<br/>
                        HOMENAGEAR A (O) ESTUDANTE
                    </p>

                    <div className="py-2">
                        <h2 
                            className="text-[62px] text-black font-dancing-script leading-none" 
                            style={{ fontFamily: 'var(--font-dancing-script), cursive' }}
                        >
                            {studentName}
                        </h2>
                    </div>

                    <p className="text-[20px] text-gray-800 tracking-wide uppercase leading-snug font-serif font-medium">
                        DO <strong className="font-black">{serie} {classe} {turno}</strong> EM RECONHECIMENTO<br/>
                        À SUA MUDANÇA SIGNIFICATIVA E POSITIVA
                    </p>
                </div>
            </div>

            {/* CAMPO DE IDENTIFICAÇÃO NO RODAPÉ (#ALUNO:) */}
            {/* Ajustado para subir e cobrir o texto fixo #ALUNO: da imagem e aproximar da medalha FC */}
            <div className="absolute bottom-[84px] right-[78px] w-[210px] text-left">
                 <div className="bg-white px-2 py-0.5 inline-block">
                    <p className="text-[13px] font-black uppercase text-gray-900 truncate tracking-tighter leading-none">
                        {studentName}
                    </p>
                 </div>
            </div>
            
            {/* MARCADOR DE RODAPÉ ADICIONAL (OPCIONAL/ESTÉTICO) */}
            <div className="absolute bottom-[20px] right-[80px]">
                <p className="text-[7px] font-bold text-gray-400 uppercase tracking-widest opacity-50">
                    CERTIFICADO DE MÉRITO • {new Date().getFullYear()}
                </p>
            </div>
        </div>
    );
}
