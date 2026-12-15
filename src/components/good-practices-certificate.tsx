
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
                style={{ width: '297mm', height: '210mm' }}
                crossOrigin="anonymous"
            />

            {/* ÁREA DE TEXTO PRINCIPAL (CENTRALIZADA) */}
            <div className="absolute inset-x-0 top-[28%] bottom-[45%] flex flex-col items-center justify-center text-center px-44">
                <div className="w-full space-y-4">
                    <p className="text-[18px] text-gray-800 tracking-wide uppercase leading-snug font-serif font-medium">
                        A ESCOLA PROFESSORA FERNANDA Mª DE<br/>
                        ALENCAR COLARES TEM A HONRA DE<br/>
                        HOMENAGEAR A (O) ESTUDANTE
                    </p>

                    <div className="py-2">
                        <h2 
                            className="text-[54px] text-black font-dancing-script leading-none" 
                            style={{ fontFamily: 'var(--font-dancing-script), cursive' }}
                        >
                            {studentName}
                        </h2>
                    </div>

                    <p className="text-[18px] text-gray-800 tracking-wide uppercase leading-snug font-serif font-medium">
                        DO <strong className="font-black">{serie} {classe} {turno}</strong> EM RECONHECIMENTO<br/>
                        À SUA MUDANÇA SIGNIFICATIVA E POSITIVA
                    </p>
                </div>
            </div>

            {/* NOME DO ALUNO ABAIXO DA MEDALHA */}
            {/* Posicionado sem máscaras, com tipografia preta nítida para contraste máximo */}
            <div className="absolute bottom-[115px] right-[75px] w-[220px] text-center z-30">
                <p className="text-[15px] font-black uppercase text-black tracking-tight leading-tight">
                    {studentName}
                </p>
            </div>
            
            {/* MARCADOR DE RODAPÉ ADICIONAL (ESTÉTICO) */}
            <div className="absolute bottom-[15px] right-[40px]">
                <p className="text-[6px] font-bold text-gray-300 uppercase tracking-widest opacity-30">
                    CERTIFICADO DE MÉRITO • SISFAC • {new Date().getFullYear()}
                </p>
            </div>
        </div>
    );
}
