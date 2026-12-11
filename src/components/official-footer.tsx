'use client';

import React from 'react';

export default function OfficialFooter() {
  return (
    <div className="w-full mt-auto pt-2">
        <div className="flex w-full mb-2">
            <div className="h-1.5 w-full" style={{backgroundColor: '#00857F'}}></div>
            <div className="h-1.5 w-1/4" style={{backgroundColor: '#F38A00'}}></div>
        </div>
        <div className="flex items-start text-[8px] font-bold text-black uppercase tracking-tight">
            <div className="pr-4 border-r border-gray-400 leading-tight">
                <p>EDUCAÇÃO</p>
            </div>
            <div className="pl-4 text-left leading-tight">
                <p>ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES</p>
                <p className="font-normal">AV. RECREIO, 1540 - CEP 60831-600 - LAGOA REDONDA</p>
                <p className="font-normal">INEP 23070188</p>
            </div>
        </div>
    </div>
  );
}
