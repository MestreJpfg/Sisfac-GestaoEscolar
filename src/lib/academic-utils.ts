'use client';

export const normalizeAcademicString = (str: string): string => {
  if (typeof str !== 'string') return '';
  return str.trim().toLowerCase()
    .replace(/[áàâã]/g, 'a')
    .replace(/[éèê]/g, 'e')
    .replace(/[íìî]/g, 'i')
    .replace(/[óòôõ]/g, 'o')
    .replace(/[úùû]/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/º/g, '')
    .replace(/\./g, '')
    .replace(/\//g, '-') 
    .replace(/[\[\]*~]/g, '') 
    .replace(/\s+/g, '_');
};

export const calculateSubjectAverage = (notas: any): number | null => {
    if (!notas || typeof notas !== 'object') return null;
    
    const etapaGrades = [notas.etapa1, notas.etapa2, notas.etapa3, notas.etapa4];
    const validGrades = etapaGrades
        .map(g => {
            if (g === null || g === undefined || String(g).trim() === '') return null;
            const numericGrade = typeof g === 'string' ? parseFloat(g.replace(',', '.')) : g;
            return isNaN(numericGrade) ? null : numericGrade;
        })
        .filter((g): g is number => g !== null);

    if (validGrades.length === 0) {
        return (notas.mediaFinal !== null && notas.mediaFinal !== undefined && !isNaN(notas.mediaFinal)) 
            ? notas.mediaFinal 
            : null;
    }

    return validGrades.reduce((sum, grade) => sum + grade, 0) / validGrades.length;
};

/**
 * FILTRO RIGOROSO DE DISCIPLINAS (Whitelist)
 * Considera apenas as 9 disciplinas oficiais conforme anexo.
 * Ignora variações curtas (Portugues, Religiao) e metadados (Nome da Origem).
 */
export const isMetadataKey = (key: string, studentEnsino?: string): boolean => {
    if (!key) return true;
    const n = normalizeAcademicString(key);
    
    // 1. Bloqueio explícito de chaves curtas e metadados comuns de importação
    const banned = ['portugues', 'religiao', 'nome_da_origem', 'situacao', 'numero', 'idade', 'origem'];
    if (banned.includes(n)) return true;

    // 2. Definição da Whitelist Base (9 Disciplinas do Anexo)
    const isLinguaPortuguesa = n === 'lingua_portuguesa';
    const isMatematica = n === 'matematica';
    const isCiencias = n === 'ciencias';
    const isHistoria = n === 'historia';
    const isGeografia = n === 'geografia';
    const isIngles = n === 'ingles' || n === 'lingua_inglesa';
    const isEdFisica = n === 'educacao_fisica';
    const isReligiao = n === 'ensino_religioso';
    const isArte = n === 'arte';
    const isArteLiteratura = n === 'arteliteratura' || n === 'arte_literatura';

    const isAuthorizedSubject = isLinguaPortuguesa || isMatematica || isCiencias || isHistoria || 
                               isGeografia || isIngles || isEdFisica || isReligiao || 
                               isArte || isArteLiteratura;

    if (!isAuthorizedSubject) return true;

    // 3. Regra de Segmentação para ARTE vs ARTE/LITERATURA
    if (studentEnsino) {
        const ensino = studentEnsino.toUpperCase();
        const isFund1 = ensino.includes('FUNDAMENTAL I') || ensino.includes('EFI') || ensino.includes('FUNDAMENTAL 1');
        const isFund2 = ensino.includes('FUNDAMENTAL II') || ensino.includes('EFII') || ensino.includes('FUNDAMENTAL 2');

        // Fundamental 1: Apenas "ARTE". Ignora "ARTE/LITERATURA".
        if (isFund1 && isArteLiteratura) return true;
        // Fundamental 2: Apenas "ARTE/LITERATURA". Ignora "ARTE".
        if (isFund2 && isArte) return true;
    }

    return false; // É uma disciplina válida
};

export const calculateAnnualAverage = (boletimAno: any, studentEnsino?: string): number => {
    if (!boletimAno || !boletimAno.notas || typeof boletimAno.notas !== 'object') {
        return 0;
    }

    const disciplineKeys = Object.keys(boletimAno.notas);
    const allSubjectAverages: number[] = [];
    
    disciplineKeys.forEach(key => {
        if (isMetadataKey(key, studentEnsino)) return;
        
        const average = calculateSubjectAverage(boletimAno.notas[key]);
        if (average !== null) {
            allSubjectAverages.push(average);
        }
    });

    if (allSubjectAverages.length === 0) {
        return 0;
    }

    const sum = allSubjectAverages.reduce((acc, curr) => acc + curr, 0);
    return sum / allSubjectAverages.length;
};
