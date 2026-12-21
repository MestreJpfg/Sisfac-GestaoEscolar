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

/**
 * Retorna o nome formatado oficial de uma disciplina se ela pertencer à whitelist estrita de 9 disciplinas.
 * Agrupa variações e respeita rigorosamente a segmentação por ciclo escolar.
 */
export const getCanonicalSubjectName = (key: string, studentEnsino?: string): string | null => {
    if (!key) return null;
    const n = normalizeAcademicString(key);

    // 1. Whitelist e Mapeamento Rigoroso (Seguindo o anexo solicitado)
    if (n === 'lingua_portuguesa' || n === 'portugues' || n === 'portuguesa') return "Língua Portuguesa";
    if (n === 'matematica' || n === 'mat') return "Matemática";
    if (n === 'ciencias' || n === 'cien' || n === 'cn' || n === 'cie') return "Ciências";
    if (n === 'historia' || n === 'his') return "História";
    if (n === 'geografia' || n === 'geo') return "Geografia";
    if (n === 'ingles' || n === 'lingua_inglesa' || n === 'ing') return "Inglês";
    if (n === 'educacao_fisica' || n === 'ed_fisica' || n === 'edf' || n === 'ed-fisica') return "Educação Física";
    if (n === 'ensino_religioso' || n === 'religiao' || n === 'ens_religioso' || n === 'rel') return "Ensino Religioso";
    
    // 2. Regra de Artes por Segmento (Fundamental 1 vs Fundamental 2)
    const isArteSimple = n === 'arte' || n === 'artes';
    const isArteLit = n === 'arteliteratura' || n === 'arte_literatura' || n === 'arte-literatura';

    if (studentEnsino) {
        const ensino = studentEnsino.toUpperCase();
        const isF1 = ensino.includes('FUNDAMENTAL I') || ensino.includes('EFI') || ensino.includes('1');
        const isF2 = ensino.includes('FUNDAMENTAL II') || ensino.includes('EFII') || ensino.includes('2');

        if (isF1 && isArteSimple) return "Arte";
        if (isF2 && isArteLit) return "Arte/Literatura";
        
        // Bloqueia qualquer versão de arte que não pertença ao ciclo correto
        if (isArteSimple || isArteLit) return null;
    } else {
        // Fallback genérico para casos onde o ensino não foi passado
        if (isArteSimple) return "Arte";
        if (isArteLit) return "Arte/Literatura";
    }

    return null;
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
 * Agrupa as notas brutas em um mapa canônico baseado apenas na whitelist.
 * Impede que lixo administrativo interfira nos cálculos.
 */
export const getCanonicalGradesMap = (notas: any, studentEnsino?: string): Record<string, any> => {
    if (!notas || typeof notas !== 'object') return {};
    
    const mapped: Record<string, any> = {};
    
    Object.keys(notas).forEach(key => {
        const canonName = getCanonicalSubjectName(key, studentEnsino);
        if (!canonName) return;

        const currentData = notas[key];
        const currentAvg = calculateSubjectAverage(currentData);

        // Prioridade para chaves que possuam dados de notas preenchidos
        if (!mapped[canonName] || (currentAvg !== null && calculateSubjectAverage(mapped[canonName]) === null)) {
            mapped[canonName] = currentData;
        }
    });
    
    return mapped;
};

export const isMetadataKey = (key: string, studentEnsino?: string): boolean => {
    return getCanonicalSubjectName(key, studentEnsino) === null;
};

export const calculateAnnualAverage = (boletimAno: any, studentEnsino?: string): number => {
    if (!boletimAno || !boletimAno.notas || typeof boletimAno.notas !== 'object') {
        return 0;
    }

    const canonicalMap = getCanonicalGradesMap(boletimAno.notas, studentEnsino);
    const values = Object.values(canonicalMap)
        .map(n => calculateSubjectAverage(n))
        .filter((m): m is number => m !== null);

    if (values.length === 0) return 0;
    return values.reduce((acc, curr) => acc + curr, 0) / values.length;
};
