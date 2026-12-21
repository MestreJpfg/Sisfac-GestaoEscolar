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

    // Whitelist Estrita (Nomes oficiais seguindo anexo)
    if (n === 'lingua_portuguesa' || n === 'portugues' || n === 'portuguesa') return "Língua Portuguesa";
    if (n === 'matematica' || n === 'mat') return "Matemática";
    if (n === 'ciencias' || n === 'cien' || n === 'cn' || n === 'cie') return "Ciências";
    if (n === 'historia' || n === 'his') return "História";
    if (n === 'geografia' || n === 'geo') return "Geografia";
    if (n === 'ingles' || n === 'lingua_inglesa' || n === 'ing') return "Inglês";
    if (n === 'educacao_fisica' || n === 'ed_fisica' || n === 'edf' || n === 'ed-fisica') return "Educação Física";
    if (n === 'ensino_religioso' || n === 'religiao' || n === 'ens_religioso' || n === 'rel') return "Ensino Religioso";
    
    // Regra de Artes por Segmento
    const isArteSimple = n === 'arte' || n === 'artes';
    const isArteLit = n === 'arteliteratura' || n === 'arte_literatura' || n === 'arte-literatura';

    if (studentEnsino) {
        const ensino = studentEnsino.toUpperCase();
        const isF1 = ensino.includes('FUNDAMENTAL I') || ensino.includes('EFI') || ensino.includes('1');
        const isF2 = ensino.includes('FUNDAMENTAL II') || ensino.includes('EFII') || ensino.includes('2');

        if (isF1) return (isArteSimple || isArteLit) ? "Arte" : null;
        if (isF2) return (isArteSimple || isArteLit) ? "Arte/Literatura" : null;
    }

    if (isArteSimple) return "Arte";
    if (isArteLit) return "Arte/Literatura";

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
 * Resolve conflitos de nomes (ex: PORTUGUES vs LINGUA PORTUGUESA) priorizando 
 * dados reais e nomes oficiais através de um sistema de pontuação.
 */
export const getCanonicalGradesMap = (notas: any, studentEnsino?: string): Record<string, any> => {
    if (!notas || typeof notas !== 'object') return {};
    
    const mapped: Record<string, any> = {};
    const groups: Record<string, { key: string, data: any, score: number }[]> = {};

    Object.keys(notas).forEach(key => {
        const canonName = getCanonicalSubjectName(key, studentEnsino);
        if (!canonName) return;

        const data = notas[key];
        const avg = calculateSubjectAverage(data);
        
        // Sistema de pontuação para desempate:
        // 1. Tem dados reais (média calculada ou final)? +100
        // 2. O nome da chave bate exatamente com o oficial normalizado? +10
        // 3. Preferência para chaves mais longas (evita siglas)? +comprimento
        let score = (avg !== null) ? 100 : 0;
        if (normalizeAcademicString(key) === normalizeAcademicString(canonName)) score += 10;
        score += key.length * 0.1;

        if (!groups[canonName]) groups[canonName] = [];
        groups[canonName].push({ key, data, score });
    });

    // Resolve o vencedor para cada disciplina do grupo
    Object.keys(groups).forEach(canonName => {
        const candidates = groups[canonName].sort((a, b) => b.score - a.score);
        mapped[canonName] = candidates[0].data;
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
