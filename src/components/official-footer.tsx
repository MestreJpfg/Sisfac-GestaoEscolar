
'use client';

import React from 'react';

/**
 * Componente de rodapé oficial padronizado para todos os documentos e visualizações.
 * Segue a identidade visual da Secretaria de Educação.
 */
export default function OfficialFooter() {
  return (
    <div className="w-full mt-auto pt-2 non-printable">
        {/* Barras coloridas institucionais com proporção 80/20 */}
        <div className="flex w-full mb-2">
            <div className="h-1.5 w-[80%]" style={{backgroundColor: '#00857F'}}></div>
            <div className="h-1.5 w-[20%]" style={{backgroundColor: '#F38A00'}}></div>
        </div>
        
        {/* Informações da Unidade Escolar */}
        <div className="flex items-start text-[8px] font-bold text-black uppercase tracking-tight">
            <div className="pr-4 border-r border-gray-400 leading-tight">
                <p>EDUCAÇÃO</p>
            </div>
            <div className="pl-4 text-left leading-tight">
                <p>ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES</p>
                <p className="font-normal normal-case">AV. RECREIO, 1540 - CEP 60831-600 - LAGOA REDONDA</p>
                <p className="font-normal">INEP 23070188</p>
            </div>
        </div>
    </div>
  );
}
