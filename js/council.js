/* ARDEVA · Consejo Financiero (5 Asesores + Peer Review + Chairman Veredicto)
   - Módulo independiente sin MutationObserver
   - Acceso a datos reales vía ARDEVA_COUNCIL_BRIDGE
   - Genera veredictos deterministas basados en ratios numéricos
   - Exporta prompt anónimo para LLM Council (Ole Lehmann / Karpathy protocol) */
(function () {
  'use strict';

  const HISTORY_LIMIT = 15;
  const AI_KEY_STORAGE = 'ardeva_ai_key_v1';
  const AI_MODEL_STORAGE = 'ardeva_ai_model_v1';
  const AI_TIMEOUT_MS = 22000;

  function uid(prefix) {
    return (prefix || 'cn') + '_' + Math.random().toString(36).slice(2, 10);
  }

  function getWarRoomMode() {
    return localStorage.getItem('ardeva_council_mode_v1') || 'local';
  }
  function setWarRoomMode(mode) {
    localStorage.setItem('ardeva_council_mode_v1', mode === 'ai' ? 'ai' : 'local');
  }
  function hasAIApiKey() {
    return !!(localStorage.getItem(AI_KEY_STORAGE) || '').trim();
  }
  function getAIModel() {
    return localStorage.getItem(AI_MODEL_STORAGE) || 'gemini-2.5-flash';
  }
  function setAIModel(m) {
    localStorage.setItem(AI_MODEL_STORAGE, m === 'gemini-2.0-flash' ? 'gemini-2.0-flash' : 'gemini-2.5-flash');
  }

  // Live Gemini API call (BYOK)
  async function runLiveAICouncil(input, snap, localResult) {
    const apiKey = (localStorage.getItem(AI_KEY_STORAGE) || '').trim();
    if (!apiKey) throw new Error('No API key configured');
    const model = getAIModel();
    const prompt = generateLLMPrompt(input, snap, localResult.impact, localResult.advisors, localResult.peerReview, localResult.chairman);
    const systemPrompt = `You are the ARDEVA Financial Council — 5 independent financial advisors analyzing a personal finance decision in Chile (CLP currency). Follow the LLM Council protocol exactly: 5 advisors → blind peer review → chairman verdict. Respond ONLY with valid JSON matching this schema:
{"advisors":[{"id":"contrarian|first_principles|expansionist|outsider|executor","name":"...","role":"...","icon":"...","accent":"#hex","score":0-100,"stance":"aprobado|precaucion|rechazo","headline":"...","body":"...","keyMetric":"..."}],"peerReview":{"avgScore":0,"spread":0,"consensusLevel":"...","keyAgreement":"...","mainClash":"...","strongestArgument":"..."},"chairman":{"verdictCode":"approved|conditional|wait|reject","verdictLabel":"...","verdictSummary":"...","score":0-100}}
All text MUST be in Spanish (Chile). Numbers must be CLP integers. NEVER include personal names, bank names, or account numbers — use only the anonymized ratios provided.`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: systemPrompt + '\n\n---\n\n' + prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: 4096 },
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty response');
      const parsed = JSON.parse(text);
      // Strict schema validation
      if (!parsed.advisors || !Array.isArray(parsed.advisors) || parsed.advisors.length !== 5) throw new Error('Invalid advisors schema');
      if (!parsed.peerReview || !parsed.chairman) throw new Error('Invalid peerReview/chairman schema');
      parsed.advisors.forEach(a => {
        if (typeof a.score !== 'number' || !a.headline || !a.body) throw new Error('Invalid advisor fields');
      });
      return parsed;
    } finally {
      clearTimeout(timeout);
    }
  }

  function attachActionHandlers(input, snap, impact, advisors, peerReview, chairman, actDiv) {
    const bridge = window.ARDEVA_COUNCIL_BRIDGE;
    const question = input.question;
    const amount = input.amount;

    document.getElementById('cn-create-goal')?.addEventListener('click', () => {
      bridge.closeModal();
      const goalModal = document.getElementById('goal-form');
      if (goalModal) {
        const nameInput = goalModal.querySelector('#goal-name');
        const targetInput = goalModal.querySelector('#goal-target');
        if (nameInput) nameInput.value = question;
        if (targetInput) targetInput.value = amount.toLocaleString('es-CL');
      }
      bridge.openGoalModal();
    });

    document.getElementById('cn-copy-prompt')?.addEventListener('click', () => {
      const prompt = generateLLMPrompt(input, snap, impact, advisors, peerReview, chairman);
      navigator.clipboard.writeText(prompt).then(() => {
        bridge.showToast('Prompt copiado al portapapeles (anónimo, sin datos personales)');
      }).catch(() => {
        bridge.showToast('No se pudo copiar (permiso denegado)', 'error');
      });
    });

    document.getElementById('cn-new-query')?.addEventListener('click', () => {
      const resultsDiv = document.getElementById('cn-results');
      const form = document.getElementById('cn-form');
      if (resultsDiv) resultsDiv.classList.add('hidden');
      if (form) form.reset();
      updateFormForMode(currentMode);
    });

    // Save to history
    const verdict = {
      id: uid('cn'),
      createdAt: Date.now(),
      mode: input.mode,
      scenarioType: input.expenseType || '',
      question,
      amount,
      verdictCode: chairman.verdictCode,
      score: chairman.score,
      summary: chairman.verdictSummary,
    };
    const db = bridge.db();
    db.councilHistory = [verdict, ...(db.councilHistory || [])].slice(0, HISTORY_LIMIT);
    bridge.saveDB();
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function formatCLP(val) {
    const v = Math.round(Number(val) || 0);
    return v.toLocaleString('es-CL') + ' CLP';
  }

  // French amortization (cuotas con tasa mensual)
  function calculateInstallment(principal, months, monthlyRatePct) {
    const r = monthlyRatePct / 100;
    if (r === 0) return principal / months;
    return principal * (r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  }

  // Simulación de impacto exacto antes/después
  function simulateImpact(input, snap) {
    const amount = input.amount || 0;
    const mode = input.mode || 'purchase';
    const paymentMethod = input.paymentMethod || 'cash';
    const installments = input.installments || 1;
    const monthlyRate = input.monthlyRate || 0;
    const fromSavings = input.fromSavings || false;

    let immediateCashHit = 0;
    let savingsHit = 0;
    let monthlyQuota = 0;
    let totalInterestCost = 0;

    if (mode === 'purchase') {
      if (paymentMethod === 'cash') {
        immediateCashHit = amount;
      } else if (paymentMethod === 'installments') {
        monthlyQuota = calculateInstallment(amount, installments, monthlyRate);
        immediateCashHit = monthlyQuota;
        totalInterestCost = (monthlyQuota * installments) - amount;
      } else if (paymentMethod === 'savings') {
        immediateCashHit = 0;
        savingsHit = amount;
      }
    } else if (mode === 'loan') {
      immediateCashHit = amount;
    }

    const newLibreReal = Math.max(0, snap.libreReal - immediateCashHit);
    const newBudgetPct = snap.budgetPct + (immediateCashHit / snap.budgetLimit) * 100;
    const newCreditUsedPct = snap.creditCards.creditUsedPct + (immediateCashHit / snap.creditCards.totalCreditLimit) * 100;
    const newWantsPctOfSalary = snap.salaryRule ? Math.min(100, Math.round(((snap.salaryRule.wantsSpent + (input.isWants ? amount : 0)) / snap.salaryRule.effectiveSalary) * 100)) : 0;
    const newEmergencyMonths = snap.salaryRule ? Math.max(0, (snap.totalSavingsPool - savingsHit) / (snap.salaryRule.effectiveSalary * 0.7)) : 0;
    const totalCost = amount + totalInterestCost;
    const workDaysCost = snap.salaryRule && snap.salaryRule.effectiveSalary > 0 ? Number(((totalCost / snap.salaryRule.effectiveSalary) * 22).toFixed(1)) : null;

    // V7.3 · Usar savingsRule si salaryRule no existe
    const salaryRule = snap.salaryRule || (snap.savingsRule ? {
      effectiveSalary: snap.savingsRule.S,
      salaryMode: snap.savingsRule.salaryMode,
      essentialsSpent: snap.savingsRule.actualEssentials,
      essentialsCap: snap.savingsRule.targetEssentials,
      wantsSpent: snap.savingsRule.actualWants,
      wantsCap: snap.savingsRule.targetWants,
      monthlySaved: snap.savingsRule.actualMonthlySaved,
      investGoal: snap.savingsRule.targetInvestMonthly,
      emergencyMonthsCovered: snap.savingsRule.emergencyMonthsCovered,
    } : null);

    return {
      immediateCashHit,
      savingsHit,
      monthlyQuota,
      totalInterestCost,
      newLibreReal,
      newBudgetPct,
      newCreditUsedPct,
      newWantsPctOfSalary,
      newEmergencyMonths,
      totalCost,
      workDaysCost,
    };
  }

  // 5 Asesores independientes
  function runAdvisors(input, snap, impact) {
    const advisors = [];

    // 1. El Escéptico (contrarian)
    const contrarian = {
      id: 'contrarian',
      name: 'El Escéptico',
      role: 'Riesgo Financiero',
      icon: '🔴',
      accent: '#ef4444',
      score: 100,
      stance: 'aprobado',
      headline: '',
      body: '',
      keyMetric: '',
    };
    if (impact.newLibreReal < 0) {
      contrarian.score = 10;
      contrarian.stance = 'rechazo';
      contrarian.headline = 'Te quedarías sin libre real';
      contrarian.body = `Esta decisión te dejaría con un déficit de ${formatCLP(Math.abs(impact.newLibreReal))} en tu disponible para el resto del mes.`;
      contrarian.keyMetric = `-${formatCLP(Math.abs(impact.newLibreReal))}`;
    } else if (impact.newBudgetPct >= 100) {
      contrarian.score = 25;
      contrarian.stance = 'rechazo';
      contrarian.headline = 'El presupuesto se reventaría';
      contrarian.body = `Llegarías al ${Math.round(impact.newBudgetPct)}% de tu límite mensual.`;
      contrarian.keyMetric = `${Math.round(impact.newBudgetPct)}%`;
    } else if (impact.newCreditUsedPct >= 80) {
      contrarian.score = 35;
      contrarian.stance = 'precaucion';
      contrarian.headline = 'Cupo de tarjeta muy alto';
      contrarian.body = `Tu cupo usado subiría al ${Math.round(impact.newCreditUsedPct)}%.`;
      contrarian.keyMetric = `${Math.round(impact.newCreditUsedPct)}%`;
    } else if (impact.totalInterestCost > 0) {
      contrarian.score = 55;
      contrarian.stance = 'precaucion';
      contrarian.headline = 'Intereses innecesarios';
      contrarian.body = `Pagarías ${formatCLP(impact.totalInterestCost)} de intereses adicionales.`;
      contravian.keyMetric = formatCLP(impact.totalInterestCost);
    } else if (impact.savingsHit > 0 && impact.newEmergencyMonths < 3) {
      contrarian.score = 40;
      contrarian.stance = 'precaucion';
      contrarian.headline = 'Saqueando tu colchón';
      contrarian.body = `Tu fondo de emergencia bajaría a ${impact.newEmergencyMonths.toFixed(1)} meses de cobertura.`;
      contrarian.keyMetric = `${impact.newEmergencyMonths.toFixed(1)} meses`;
    } else {
      contrarian.headline = 'No veo riesgo financiero inmediato';
      contrarian.body = 'Tu flujo de caja se mantiene positivo y dentro de límites razonables.';
    }
    advisors.push(contrarian);

    const salaryRule = snap.salaryRule || (snap.savingsRule ? {
      effectiveSalary: snap.savingsRule.S,
      salaryMode: snap.savingsRule.salaryMode,
      essentialsSpent: snap.savingsRule.actualEssentials,
      essentialsCap: snap.savingsRule.targetEssentials,
      wantsSpent: snap.savingsRule.actualWants,
      wantsCap: snap.savingsRule.targetWants,
      monthlySaved: snap.savingsRule.actualMonthlySaved,
      investGoal: snap.savingsRule.targetInvestMonthly,
      emergencyMonthsCovered: snap.savingsRule.emergencyMonthsCovered,
    } : null);

    // 2. Primeros Principios (first_principles)
    const firstPrinciples = {
      id: 'first_principles',
      name: 'Primeros Principios',
      role: 'Fundamentos',
      icon: '🧭',
      accent: '#0ea5e9',
      score: 80,
      stance: 'aprobado',
      headline: '',
      body: '',
      keyMetric: '',
    };
    if (impact.workDaysCost !== null) {
      firstPrinciples.headline = `Equivale a ~${impact.workDaysCost} días de trabajo`;
      firstPrinciples.body = `Para cubrir el costo total (${formatCLP(impact.totalCost)}) necesitarías trabajar aproximadamente ${impact.workDaysCost} días de un mes de 22 días laborales.`;
      firstPrinciples.keyMetric = `${impact.workDaysCost} días`;
    } else {
      firstPrinciples.headline = 'Costo en tiempo de trabajo';
      firstPrinciples.body = 'No hay información de sueldo para calcular el costo en días de trabajo.';
    }
    if (input.expenseType === 'essential') {
      firstPrinciples.score = 95;
      firstPrinciples.body += ' Al ser un gasto esencial, el costo está justificado por necesidad básica.';
    } else if (input.expenseType === 'unnecessary') {
      firstPrinciples.score = 45;
      firstPrinciples.stance = 'precaucion';
      firstPrinciples.body += ' Al ser un gustito evitable, considera si realmente vale el esfuerzo de esos días de trabajo.';
    } else if (input.expenseType === 'investment') {
      firstPrinciples.score = 90;
      firstPrinciples.body += ' Si es una inversión con retorno esperado, el costo en tiempo puede ser una inversión en ti mismo.';
    }
    if (salaryRule && salaryRule.wantsCap > 0) {
      const newWantsPct = impact.newWantsPctOfSalary;
      if (newWantsPct > 20) {
        firstPrinciples.score = Math.min(firstPrinciples.score, 50);
        firstPrinciples.stance = 'precaucion';
        firstPrinciples.body += ` Romperías la regla 20% de gustitos (${newWantsPct}% de tu sueldo).`;
      }
    }
    advisors.push(firstPrinciples);

    // 3. El Estratega (expansionist)
    const expansionist = {
      id: 'expansionist',
      name: 'El Estratega',
      role: 'Crecimiento',
      icon: '🚀',
      accent: '#8b5cf6',
      score: 70,
      stance: 'aprobado',
      headline: '',
      body: '',
      keyMetric: '',
    };
    if (input.paymentMethod === 'installments' && impact.totalInterestCost > 0) {
      const monthlyMargin = Math.max(0, snap.libreReal - impact.monthlyQuota);
      if (monthlyMargin > 0) {
        const monthsToSaveCash = input.amount / monthlyMargin;
        expansionist.headline = `Podrías comprar al contado en ~${Math.ceil(monthsToSaveCash)} meses`;
        expansionist.body = `Si ahorras ${formatCLP(monthlyMargin)} por mes, en ${Math.ceil(monthsToSaveCash)} meses tendrías el efectivo sin pagar ${formatCLP(impact.totalInterestCost)} de intereses.`;
        expansionist.keyMetric = `${Math.ceil(monthsToSaveCash)} meses`;
        expansionist.score = 85;
      } else {
        expansionist.headline = 'No tienes margen para ahorrar';
        expansionist.body = 'Tu flujo mensual no permite ahorrar el cuero suficiente para comprar al contado en tiempo razonable.';
        expansionist.score = 40;
        expansionist.stance = 'precaucion';
      }
    } else if (input.paymentMethod === 'cash' && impact.savingsHit === 0) {
      expansionist.headline = 'Pago al contado sin deuda';
      expansionist.body = 'Al pagar al contado, evitas intereses y mantienes tu libertad financiera intacta.';
      expansionist.score = 90;
    } else if (input.paymentMethod === 'savings') {
      expansionist.headline = 'Usando tu propio capital';
      expansionist.body = 'Al usar tu ahorro, no generas deuda externa, pero reduce tu colchón de emergencia.';
      expansionist.score = 75;
    }
    if (input.expenseType === 'investment') {
      expansionist.score = Math.min(100, expansionist.score + 15);
      expansionist.body += ' Al tratarse de una inversión, el costo puede generar retorno a futuro.';
    }
    advisors.push(expansionist);

    // 4. El Externo (outsider)
    const outsider = {
      id: 'outsider',
      name: 'El Externo',
      role: 'Visión Estructural',
      icon: '👁️',
      accent: '#f59e0b',
      score: 65,
      stance: 'aprobado',
      headline: '',
      body: '',
      keyMetric: '',
    };
    const issues = [];
    if (snap.realBalance < 0) issues.push('Tu Balance Real es negativo');
    if (snap.salaryRule && snap.salaryRule.emergencyMonthsCovered < 3) issues.push('Tienes menos de 3 meses de emergencia');
    if (snap.loansSummary.totalToRepay > 0) issues.push(`Debes ${formatCLP(snap.loansSummary.totalToRepay)} en préstamos`);
    if (snap.creditCards.creditUsedPct > 50) issues.push(`Usas más del 50% de tu cupo`);
    if (snap.budgetPct > 90) issues.push('Tu presupuesto está casi reventado');
    if (issues.length === 0) {
      outsider.headline = 'Tu estructura financiera se ve sana';
      outsider.body = 'No veo huecos estructurales graves: tu balance es positivo, tienes emergencia y tu deuda está controlada.';
      outsider.score = 90;
    } else {
      outsider.headline = `El mayor problema: ${issues[0]}`;
      outsider.body = `Mirando solo los números fríos, lo que más me preocupa es: ${issues.join(', ')}.`;
      outsider.score = Math.max(30, 60 - issues.length * 10);
      outsider.stance = issues.length >= 3 ? 'precaucion' : 'aprobado';
    }
    outsider.keyMetric = `${issues.length} problemas`;
    advisors.push(outsider);

    // 5. El Ejecutor (executor)
    const executor = {
      id: 'executor',
      name: 'El Ejecutor',
      role: 'Acción Práctica',
      icon: '⚙️',
      accent: '#10b981',
      score: 75,
      stance: 'aprobado',
      headline: '',
      body: '',
      keyMetric: '',
    };
    const steps = [];
    if (mode === 'purchase') {
      if (input.paymentMethod === 'installments') {
        steps.push(`Verifica que la cuota mensual (${formatCLP(impact.monthlyQuota)}) no supere el 15% de tu libre real.`);
        steps.push(`Compara el costo total (${formatCLP(impact.totalCost)}) con comprar al contado.`);
      } else if (input.paymentMethod === 'cash') {
        steps.push(`Confirma que tienes ${formatCLP(impact.immediateCashHit)} líquido disponible hoy.`);
      } else if (input.paymentMethod === 'savings') {
        steps.push(`Confirma que tu fondo de emergencia sigue siendo ≥3 meses después de este retiro.`);
      }
      if (input.expenseType === 'essential') {
        steps.push('Al ser esencial, prioriza esta compra sobre gustitos.');
      } else if (input.expenseType === 'unnecessary') {
        steps.push('Considera esperar 72 horas antes de comprar para evitar impulsos.');
      } else if (input.expenseType === 'investment') {
        steps.push('Calcula el retorno esperado y compáralo con el costo (incluyendo intereses si aplica).');
      }
    } else if (mode === 'loan') {
      steps.push(`Confirma que la persona tiene historial de pago confiable.`);
      steps.push(`Pon el monto por escrito con fecha de devolución.`);
      steps.push(`No prestes más del 10% de tu libre real sin garantía.`);
    } else if (mode === 'consult') {
      steps.push('Revisa tu Balance Real y cuántos meses de emergencia tienes.');
      steps.push('Analiza si tu gasto en gustitos supera el 20% de tu sueldo.');
      steps.push('Evalúa si tienes deudas pendientes que deberías priorizar.');
    }
    executor.headline = 'Pasos prácticos';
    executor.body = steps.map((s, i) => `${i + 1}. ${s}`).join('<br>');
    executor.keyMetric = `${steps.length} pasos`;
    advisors.push(executor);

    return advisors;
  }

  // Peer Review + Chairman
  function runPeerReviewAndChairman(advisors, impact, snap) {
    const scores = advisors.map(a => a.score);
    const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);
    const spread = maxScore - minScore;
    let consensusLevel = 'Debate dividido';
    if (spread <= 15) consensusLevel = 'Alto consenso';
    if (spread >= 35) consensusLevel = 'Fuerte conflicto';

    const stanceCounts = { aprobado: 0, precaucion: 0, rechazo: 0 };
    advisors.forEach(a => stanceCounts[a.stance] = (stanceCounts[a.stance] || 0) + 1);
    const topStance = Object.keys(stanceCounts).reduce((a, b) => stanceCounts[a] > stanceCounts[b] ? a : b);
    const keyAgreement = `${topStance.charAt(0).toUpperCase() + topStance.slice(1)} (${stanceCounts[topStance]} de 5)`;

    const highestScoring = advisors.reduce((a, b) => a.score > b.score ? a : b);
    const lowestScoring = advisors.reduce((a, b) => a.score < b.score ? a : b);
    const mainClash = `${highestScoring.name} aprueba (${highestScoring.score}) pero ${lowestScoring.name} advierte (${lowestScoring.score})`;

    const mostSevere = advisors.find(a => a.stance === 'rechazo') || advisors.find(a => a.stance === 'precaucion') || highestScoring;
    const strongestArgument = mostSevere.headline + ': ' + mostSevere.body.replace(/<br>/g, '. ');

    // Chairman Veredict
    let verdictCode = 'approved';
    let verdictLabel = '🟢 APROBADO';
    let verdictSummary = '';
    if (avgScore >= 75 && impact.newLibreReal >= 0 && contrarian.stance !== 'rechazo') {
      verdictCode = 'approved';
      verdictLabel = '🟢 APROBADO';
      verdictSummary = 'Los asesores recomiendan seguir adelante con esta decisión dentro de tu contexto actual.';
    } else if (avgScore >= 55) {
      verdictCode = 'conditional';
      verdictLabel = '🟡 APROBADO CON CONDICIONES';
      verdictSummary = 'Puedes avanzar, pero primero corrige las condiciones críticas señaladas por los asesores.';
    } else if (avgScore >= 35) {
      verdictCode = 'wait';
      verdictLabel = '🟠 CONVIENE ESPERAR';
      const waitMonths = impact.monthlyQuota > 0 ? Math.ceil(impact.amount / Math.max(1, snap.libreReal - impact.monthlyQuota)) : null;
      verdictSummary = waitMonths ? `Espera ~${waitMonths} meses para acumular el cuero necesario.` : 'Mejor esperar hasta mejorar tu flujo de caja o reducir gastos previos.';
    } else {
      verdictCode = 'reject';
      verdictLabel = '🔴 NO CONVIENE AHORA';
      verdictSummary = 'El riesgo financiero es demasiado alto según tus números actuales.';
    }

    return {
      peerReview: {
        avgScore: Math.round(avgScore),
        spread,
        consensusLevel,
        keyAgreement,
        mainClash,
        strongestArgument,
      },
      chairman: {
        verdictCode,
        verdictLabel,
        verdictSummary,
        score: Math.round(avgScore),
      },
    };
  }

  // Generar prompt anónimo para LLM Council
  function generateLLMPrompt(input, snap, impact, advisors, peerReview, chairman) {
    const prompt = `Consejo Financiero LLM (Protocolo Ole Lehmann / Karpathy)

Soy un usuario de Chile analizando una decisión financiera con mis números reales. Quiero que 5 asesores independientes revisen mi caso siguiendo el protocolo exacto:

1. CADA ASESOR (roleplay):
   - Emite su veredicto con puntuación 0-100 y postura (aprobado/precaucion/rechazo)
   - Fundamenta con matemáticas exactas de mi contexto (sin nombres personales ni bancos)
   - Se enfoca en UNA dimensión: Riesgo Financiero, Fundamentos, Crecimiento, Visión Estructural, Acción Práctica

2. PEER REVIEW (blind):
   - Calcula el promedio de scores y el spread (max - min)
   - Identifica el consenso (Alto/Debido/Conflicto) y el acuerdo clave (cuál postura tiene mayoría)
   - Destaca el choque principal entre el asesor con mayor score y el menor
   - Extrae el argumento más fuerte (el que detecta el riesgo más alto o el camino más limpio)

3. CHAIRMAN VEREDICT:
   - Score >= 75 + libre real >= 0 + sin fatalidad → 🟢 APROBADO
   - Score 55-74 → 🟡 APROBADO CON CONDICIONES
   - Score 35-54 → 🟠 CONVIENE ESPERAR (con meses sugeridos si es calculable)
   - Score < 35 o fatalidad → 🔴 NO CONVIENE AHORA

MI CONTEXTO FINANCIERO (todos los números son reales del mes actual):
- Mes: ${snap.monthLabel}
- Libre real (disponible para gastar hoy): ${formatCLP(snap.libreReal)}
- Ingreso del mes: ${formatCLP(snap.monthIncome)}
- Gasto del mes: ${formatCLP(snap.monthExpense)}
- Ahorro del mes: ${formatCLP(snap.monthSavings)}
- Fondo de ahorro total: ${formatCLP(snap.totalSavingsPool)}
- Límite de presupuesto: ${formatCLP(snap.budgetLimit)}
- Presupuesto usado: ${snap.budgetPct}%
- Crédito total: ${formatCLP(snap.creditCards.totalCreditLimit)}
- Crédito usado: ${formatCLP(snap.creditCards.totalCreditUsed)} (${snap.creditCards.creditUsedPct}%)
- Proyección tarjetas este mes: ${formatCLP(snap.creditCards.cardsProjectedMonth)}
- Me deben (préstamos por cobrar): ${formatCLP(snap.loansSummary.totalToCollect)}
- Debo devolver (préstamos pendientes): ${formatCLP(snap.loansSummary.totalToRepay)}
- Deudas formales: ${formatCLP(snap.loansSummary.formalDebts)}
- Balance Real (Activos - Deudas): ${formatCLP(snap.realBalance)}
- Sueldo efectivo: ${snap.salaryRule || snap.savingsRule ? formatCLP((snap.salaryRule || snap.savingsRule).effectiveSalary || snap.savingsRule.S) : 'No disponible'}
- Regla 70/20/10 (gastos esenciales, gustitos, inversión): ${(snap.salaryRule || snap.savingsRule) ? `Esenciales ${formatCLP((snap.salaryRule || snap.savingsRule).essentialsSpent || snap.savingsRule.actualEssentials)}/${formatCLP((snap.salaryRule || snap.savingsRule).essentialsCap || snap.savingsRule.targetEssentials)}, Gustitos ${formatCLP((snap.salaryRule || snap.savingsRule).wantsSpent || snap.savingsRule.actualWants)}/${formatCLP((snap.salaryRule || snap.savingsRule).wantsCap || snap.savingsRule.targetWants)}, Inversión ${formatCLP((snap.salaryRule || snap.savingsRule).monthlySaved || snap.savingsRule.actualMonthlySaved)}/${formatCLP((snap.salaryRule || snap.savingsRule).investGoal || snap.savingsRule.targetInvestMonthly)}` : 'No disponible'}
- Meses de emergencia cubiertos: ${(snap.salaryRule || snap.savingsRule) ? (snap.salaryRule || snap.savingsRule).emergencyMonthsCovered.toFixed(1) : 'No disponible'}
- Metas activas: ${snap.goalsCount} (objetivo total: ${formatCLP(snap.totalGoalsTarget)})

MI DECISIÓN:
- Tipo: ${input.mode === 'purchase' ? 'Compra' : input.mode === 'loan' ? 'Préstamo' : 'Consulta libre'}
- Descripción: ${input.question || 'No especificada'}
- Monto: ${formatCLP(input.amount || 0)}
- Forma de pago: ${input.paymentMethod === 'cash' ? 'Al contado' : input.paymentMethod === 'installments' ? `En ${input.installments} cuotas (tasa ${input.monthlyRate}% mensual)` : 'Desde ahorro'}
- Tipo de gasto: ${input.expenseType === 'essential' ? 'Esencial' : input.expenseType === 'unnecessary' ? 'Gustito/Evitable' : 'Inversión'}

IMPACTO CALCULADO (Antes → Después):
- Libre real: ${formatCLP(snap.libreReal)} → ${formatCLP(impact.newLibreReal)}
- Presupuesto usado: ${snap.budgetPct}% → ${Math.round(impact.newBudgetPct)}%
- Cupo crédito usado: ${snap.creditCards.creditUsedPct}% → ${Math.round(impact.newCreditUsedPct)}%
- Ahorro total: ${formatCLP(snap.totalSavingsPool)} → ${formatCLP(snap.totalSavingsPool - impact.savingsHit)}
- Costo total (con intereses si aplica): ${formatCLP(impact.totalCost)}
- Días de trabajo equivalentes: ${impact.workDaysCost !== null ? impact.workDaysCost : 'No calculable'}

RESULTADO DE LOS 5 ASESORES (para tu referencia, NO lo copies literalmente):
${advisors.map(a => `- ${a.icon} ${a.name} (${a.role}): score ${a.score}, postura ${a.stance}, headline "${a.headline}"`).join('\n')}

PEER REVIEW:
- Promedio: ${peerReview.avgScore}, Spread: ${peerReview.spread}
- Consenso: ${peerReview.consensusLevel}
- Acuerdo clave: ${peerReview.keyAgreement}
- Choque principal: ${peerReview.mainClash}
- Argumento más fuerte: ${peerReview.strongestArgument}

CHAIRMAN VEREDICT:
- Código: ${chairman.verdictCode}
- Label: ${chairman.verdictLabel}
- Score: ${chairman.score}
- Resumen: ${chairman.verdictSummary}

Por favor, genera tu análisis siguiendo estrictamente este protocolo. Responde en español.`;
    return prompt;
  }

  // Abrir modal del Consejo
  function open() {
    const bridge = window.ARDEVA_COUNCIL_BRIDGE;
    if (!bridge) {
      setTimeout(open, 200);
      return;
    }
    const snap = bridge.getFinancialSnapshot();
    const db = bridge.db();
    const history = db.councilHistory || [];

    const historyBtn = history.length > 0
      ? `<button type="button" id="cn-history-toggle" class="text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline">📜 Historial (${history.length})</button>`
      : '';

    const html = `
      <div class="px-6 py-5 space-y-4">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 class="text-lg font-extrabold text-paper-900 dark:text-white">🏛️ Consejo Financiero ARDEVA</h2>
            <p class="text-xs text-paper-500 dark:text-slate-400 mt-0.5">5 asesores independientes analizan tu decisión con tus números reales antes de comprometer tu plata.</p>
          </div>
          ${historyBtn}
        </div>

        <div class="flex flex-wrap gap-2">
          <button type="button" class="cn-mode-pill px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/30" data-mode="purchase">🛍️ Evaluar compra</button>
          <button type="button" class="cn-mode-pill px-3 py-1.5 rounded-xl text-xs font-bold bg-paper-100 dark:bg-obsidian-800 text-paper-700 dark:text-slate-300 border border-paper-300/60 dark:border-slate-700" data-mode="debt">💳 ¿Pagar deuda o ahorrar?</button>
          <button type="button" class="cn-mode-pill px-3 py-1.5 rounded-xl text-xs font-bold bg-paper-100 dark:bg-obsidian-800 text-paper-700 dark:text-slate-300 border border-paper-300/60 dark:border-slate-700" data-mode="loan">🤝 ¿Presto dinero?</button>
          <button type="button" class="cn-mode-pill px-3 py-1.5 rounded-xl text-xs font-bold bg-paper-100 dark:bg-obsidian-800 text-paper-700 dark:text-slate-300 border border-paper-300/60 dark:border-slate-700" data-mode="consult">🧭 Consulta libre / Diagnóstico</button>
        </div>

        <div class="flex gap-2 pt-1">
          <button type="button" id="cn-engine-local" class="flex-1 px-3 py-1.5 rounded-xl text-[11px] font-bold ${getWarRoomMode() === 'local' ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/30' : 'bg-paper-100 dark:bg-obsidian-800 text-paper-700 dark:text-slate-300 border border-paper-300/60 dark:border-slate-700'}">⚡ Motor Local (Instantáneo · $0)</button>
          <button type="button" id="cn-engine-ai" class="flex-1 px-3 py-1.5 rounded-xl text-[11px] font-bold ${getWarRoomMode() === 'ai' ? 'bg-violet-600/15 text-violet-700 dark:text-violet-300 border border-violet-600/30' : 'bg-paper-100 dark:bg-obsidian-800 text-paper-700 dark:text-slate-300 border border-paper-300/60 dark:border-slate-700'}">${hasAIApiKey() ? '🧠 Consejo IA Real (5 Asesores)' : '🧠 Consejo IA Real · Configurar key'}</button>
        </div>

        <div id="cn-form" class="space-y-3">
          <div>
            <label class="block text-[11px] font-semibold text-paper-700 dark:text-slate-300 mb-1">¿Qué decisión quieres evaluar?</label>
            <input type="text" id="cn-question" class="w-full px-3 py-2 rounded-xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/70 dark:border-slate-700 text-xs font-semibold text-paper-900 dark:text-white" placeholder="Ej: Comprar PC gamer, Salir el fin de semana, Prestar a un amigo" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-paper-700 dark:text-slate-300 mb-1">Monto (CLP)</label>
              <input type="text" id="cn-amount" class="w-full px-3 py-2 rounded-xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/70 dark:border-slate-700 text-xs font-semibold text-paper-900 dark:text-white" placeholder="0" data-clp-input />
            </div>
            <div id="cn-payment-container">
              <label class="block text-[11px] font-semibold text-paper-700 dark:text-slate-300 mb-1">¿Cómo pagarías?</label>
              <select id="cn-payment-method" class="w-full px-3 py-2 rounded-xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/70 dark:border-slate-700 text-xs font-semibold text-paper-900 dark:text-white">
                <option value="cash">💵 Al contado (Débito/Efectivo)</option>
                <option value="installments">💳 En cuotas (Tarjeta)</option>
                <option value="savings">🏦 Sacando del Ahorro</option>
              </select>
            </div>
          </div>
          <div id="cn-installments-row" class="hidden grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-paper-700 dark:text-slate-300 mb-1">N° cuotas</label>
              <input type="number" id="cn-installments" class="w-full px-3 py-2 rounded-xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/70 dark:border-slate-700 text-xs font-semibold text-paper-900 dark:text-white" min="1" max="48" value="6" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-paper-700 dark:text-slate-300 mb-1">Tasa mensual %</label>
              <input type="number" id="cn-monthly-rate" class="w-full px-3 py-2 rounded-xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/70 dark:border-slate-700 text-xs font-semibold text-paper-900 dark:text-white" min="0" max="10" step="0.1" value="0" />
            </div>
          </div>
          <div id="cn-expense-type-row">
            <label class="block text-[11px] font-semibold text-paper-700 dark:text-slate-300 mb-1">Tipo de gasto</label>
            <select id="cn-expense-type" class="w-full px-3 py-2 rounded-xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/70 dark:border-slate-700 text-xs font-semibold text-paper-900 dark:text-white">
              <option value="essential">✅ Esencial</option>
              <option value="unnecessary">⚠️ Gustito / Evitable</option>
              <option value="investment">🌱 Inversión</option>
            </select>
          </div>
        </div>

        <button type="button" id="cn-run" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition">🏛️ Convocar al Consejo (5 Asesores)</button>

        <div id="cn-results" class="hidden space-y-4 pt-4 border-t border-paper-200 dark:border-slate-700">
          <div id="cn-advisors" class="space-y-3"></div>
          <div id="cn-peer-review" class="rounded-2xl bg-paper-100 dark:bg-obsidian-800 p-4"></div>
          <div id="cn-chairman" class="rounded-2xl bg-emerald-600/10 dark:bg-emerald-950/35 border border-emerald-600/20 dark:border-emerald-800/45 p-4"></div>
          <div id="cn-actions" class="flex flex-wrap gap-2"></div>
        </div>

        <div id="cn-history" class="hidden space-y-2 pt-4 border-t border-paper-200 dark:border-slate-700"></div>
      </div>
    `;
    bridge.openModal(html, { wide: true });
    setupCouncilHandlers(snap, history);
  }

  function setupCouncilHandlers(snap, history) {
    const form = document.getElementById('cn-form');
    const paymentSelect = document.getElementById('cn-payment-method');
    const installmentsRow = document.getElementById('cn-installments-row');
    const expenseTypeRow = document.getElementById('cn-expense-type-row');
    const runBtn = document.getElementById('cn-run');
    const resultsDiv = document.getElementById('cn-results');
    const advisorsDiv = document.getElementById('cn-advisors');
    const peerReviewDiv = document.getElementById('cn-peer-review');
    const chairmanDiv = document.getElementById('cn-chairman');
    const actionsDiv = document.getElementById('cn-actions');
    const historyToggle = document.getElementById('cn-history-toggle');
    const historyDiv = document.getElementById('cn-history');

    let currentMode = 'purchase';

    // Engine mode pills (Local vs AI)
    const localPill = document.getElementById('cn-engine-local');
    const aiPill = document.getElementById('cn-engine-ai');
    function updateEnginePills() {
      const mode = getWarRoomMode();
      [localPill, aiPill].forEach(p => {
        if (!p) return;
        p.classList.remove('bg-emerald-600/15', 'text-emerald-700', 'dark:text-emerald-300', 'border-emerald-600/30', 'bg-violet-600/15', 'text-violet-700', 'dark:text-violet-300', 'border-violet-600/30');
        p.classList.add('bg-paper-100', 'dark:bg-obsidian-800', 'text-paper-700', 'dark:text-slate-300', 'border-paper-300/60', 'dark:border-slate-700');
      });
      if (mode === 'local' && localPill) {
        localPill.classList.remove('bg-paper-100', 'dark:bg-obsidian-800', 'text-paper-700', 'dark:text-slate-300', 'border-paper-300/60', 'dark:border-slate-700');
        localPill.classList.add('bg-emerald-600/15', 'text-emerald-700', 'dark:text-emerald-300', 'border-emerald-600/30');
      } else if (mode === 'ai' && aiPill) {
        aiPill.classList.remove('bg-paper-100', 'dark:bg-obsidian-800', 'text-paper-700', 'dark:text-slate-300', 'border-paper-300/60', 'dark:border-slate-700');
        aiPill.classList.add('bg-violet-600/15', 'text-violet-700', 'dark:text-violet-300', 'border-violet-600/30');
      }
    }
    localPill?.addEventListener('click', () => { setWarRoomMode('local'); updateEnginePills(); });
    aiPill?.addEventListener('click', () => {
      if (!hasAIApiKey()) {
        bridge.showToast('Configura tu API Key de Gemini gratis en Metas y Configuración.', 'error');
        bridge.closeModal();
        if (bridge.ui) { bridge.ui().activeTab = 'metas'; }
        bridge.renderApp();
        setTimeout(() => {
          const btn = document.querySelector('[data-action="open-ai-key-modal"]');
          if (btn) btn.click();
        }, 300);
        return;
      }
      setWarRoomMode('ai');
      updateEnginePills();
    });

    // Mode pills
    document.querySelectorAll('.cn-mode-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.cn-mode-pill').forEach(p => {
          p.classList.remove('bg-emerald-600/15', 'text-emerald-700', 'dark:text-emerald-300', 'border-emerald-600/30');
          p.classList.add('bg-paper-100', 'dark:bg-obsidian-800', 'text-paper-700', 'dark:text-slate-300', 'border-paper-300/60', 'dark:border-slate-700');
        });
        pill.classList.remove('bg-paper-100', 'dark:bg-obsidian-800', 'text-paper-700', 'dark:text-slate-300', 'border-paper-300/60', 'dark:border-slate-700');
        pill.classList.add('bg-emerald-600/15', 'text-emerald-700', 'dark:text-emerald-300', 'border-emerald-600/30');
        currentMode = pill.dataset.mode;
        updateFormForMode(currentMode);
      });
    });

    function updateFormForMode(mode) {
      const paymentContainer = document.getElementById('cn-payment-container');
      const amountInput = document.getElementById('cn-amount');
      const questionInput = document.getElementById('cn-question');
      if (mode === 'purchase') {
        paymentContainer.classList.remove('hidden');
        expenseTypeRow.classList.remove('hidden');
        amountInput.required = true;
        questionInput.placeholder = 'Ej: Comprar PC gamer, Salir el fin de semana';
      } else if (mode === 'debt' || mode === 'loan') {
        paymentContainer.classList.remove('hidden');
        expenseTypeRow.classList.add('hidden');
        amountInput.required = true;
        questionInput.placeholder = mode === 'loan' ? 'Ej: Prestar a un amigo' : 'Ej: Pagar deuda de tarjeta';
      } else if (mode === 'consult') {
        paymentContainer.classList.add('hidden');
        expenseTypeRow.classList.add('hidden');
        amountInput.required = false;
        questionInput.placeholder = 'Ej: ¿Tengo suficiente emergencia? ¿Debería ahorrar más?';
      }
    }

    // Payment method toggle
    paymentSelect.addEventListener('change', () => {
      if (paymentSelect.value === 'installments') {
        installmentsRow.classList.remove('hidden');
      } else {
        installmentsRow.classList.add('hidden');
      }
    });

    // Run council
    runBtn.addEventListener('click', () => {
      const bridge = window.ARDEVA_COUNCIL_BRIDGE;
      const question = document.getElementById('cn-question').value.trim();
      const amount = bridge.parseCLPInput(document.getElementById('cn-amount').value);
      const paymentMethod = paymentSelect.value;
      const installments = parseInt(document.getElementById('cn-installments').value, 10) || 6;
      const monthlyRate = parseFloat(document.getElementById('cn-monthly-rate').value) || 0;
      const expenseType = document.getElementById('cn-expense-type').value;
      const fromSavings = paymentMethod === 'savings';

      if (currentMode !== 'consult' && (!amount || amount <= 0)) {
        bridge.showToast('Indica un monto válido.', 'error');
        return;
      }
      if (!question) {
        bridge.showToast('Describe tu decisión.', 'error');
        return;
      }

      const input = {
        mode: currentMode,
        question,
        amount,
        paymentMethod,
        installments,
        monthlyRate,
        expenseType,
        fromSavings,
        isWants: expenseType === 'unnecessary',
      };

      const impact = simulateImpact(input, snap);
      const advisors = runAdvisors(input, snap, impact);
      const { peerReview, chairman } = runPeerReviewAndChairman(advisors, impact, snap);

      // === V8.0 · WAR ROOM DELIBERATION SEQUENCE ===
      const warRoomMode = getWarRoomMode();
      resultsDiv.classList.remove('hidden');
      resultsDiv.innerHTML = `
        <div id="cn-war-room" class="space-y-4">
          <div id="cn-war-steps" class="flex flex-wrap gap-1.5"></div>
          <div id="cn-war-loading" class="text-center py-6 text-xs text-paper-500 dark:text-slate-400">
            <div class="text-2xl mb-2 animate-pulse">🏛️</div>
            <div id="cn-war-status">Convocando a los 5 asesores…</div>
          </div>
        </div>
      `;
      const warSteps = document.getElementById('cn-war-steps');
      const warStatus = document.getElementById('cn-war-status');
      const warRoom = document.getElementById('cn-war-room');
      const ts = window.ARDEVA_MOTION ? window.ARDEVA_MOTION.getTimeScale() : 1;
      const reducedMode = !ts || ts === 0 || document.body.classList.contains('reduced-motion');
      const W = reducedMode ? 0 : ts;

      // Stage 1: 6 pills secuenciales (5 asesores + peer review)
      const warPills = [
        { icon: '🔴', label: 'Escéptico' },
        { icon: '🧭', label: 'Primeros Principios' },
        { icon: '🚀', label: 'Estratega' },
        { icon: '👁️', label: 'Externo' },
        { icon: '⚙️', label: 'Ejecutor' },
        { icon: '⚖️', label: 'Revisión cruzada' },
      ];
      warSteps.innerHTML = warPills.map((p, i) => `
        <span id="cn-wp-${i}" class="cn-war-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-paper-100 dark:bg-obsidian-800 text-paper-500 dark:text-slate-400 border border-paper-300/60 dark:border-slate-700 transition-all duration-300">
          ${p.icon} ${p.label}
        </span>
      `).join('');

      // Stage 2: Render staggered advisors + peer review + chairman
      function renderCouncilResults(advData, revData) {
        const advs = advData || advisors;
        const rev = revData || peerReview;
        const chm = chairman;
        const warEl = document.getElementById('cn-war-room');
        if (!warEl) return;

        warEl.innerHTML = `
          <div id="cn-advisors" class="space-y-3"></div>
          <div id="cn-peer-review" class="rounded-2xl bg-paper-100 dark:bg-obsidian-800 p-4"></div>
          <div id="cn-chairman" class="rounded-2xl bg-emerald-600/10 dark:bg-emerald-950/35 border border-emerald-600/20 dark:border-emerald-800/45 p-4"></div>
          <div id="cn-actions" class="flex flex-wrap gap-2"></div>
        `;

        const advDiv = document.getElementById('cn-advisors');
        advs.forEach((a, i) => {
          const card = document.createElement('div');
          card.className = 'cn-adv-card rounded-2xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/70 dark:border-slate-700 p-3';
          card.style.opacity = '0';
          card.style.transform = 'translateY(12px)';
          card.innerHTML = `
            <div class="flex items-center gap-2 mb-1">
              <span class="text-lg">${a.icon}</span>
              <span class="text-xs font-bold text-paper-900 dark:text-white">${a.name}</span>
              <span class="text-[10px] text-paper-500 dark:text-slate-400">${a.role}</span>
              <span class="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full" style="background:${a.accent}20;color:${a.accent}">${a.score}</span>
            </div>
            <div class="text-[11px] font-semibold text-paper-700 dark:text-slate-300 mb-0.5">${a.headline}</div>
            <div class="text-[10px] text-paper-600 dark:text-slate-400">${a.body}</div>
            <div class="mt-1 text-[10px] font-bold text-paper-900 dark:text-white">${a.keyMetric}</div>
            <div class="mt-2 h-1.5 rounded-full bg-paper-200 dark:bg-obsidian-700 overflow-hidden">
              <div class="cn-adv-bar h-full rounded-full" style="width:0%;background:${a.accent};transition:width ${Math.round(700 * W)}ms cubic-bezier(0.22,1,0.36,1) ${Math.round(i * 85 * W)}ms"></div>
            </div>
          `;
          advDiv.appendChild(card);
        });

        const peerDiv = document.getElementById('cn-peer-review');
        peerDiv.innerHTML = `
          <div class="text-xs font-bold text-paper-900 dark:text-white mb-2">👥 Peer Review</div>
          <div class="grid grid-cols-2 gap-2 text-[10px] text-paper-600 dark:text-slate-400">
            <div>Promedio: <span class="font-bold text-paper-900 dark:text-white">${rev.avgScore}</span></div>
            <div>Spread: <span class="font-bold text-paper-900 dark:text-white">${rev.spread}</span></div>
            <div>Consenso: <span class="font-bold text-paper-900 dark:text-white">${rev.consensusLevel}</span></div>
            <div>Acuerdo clave: <span class="font-bold text-paper-900 dark:text-white">${rev.keyAgreement}</span></div>
          </div>
          <div class="mt-2 text-[10px] text-paper-600 dark:text-slate-400"><strong>Choque principal:</strong> ${rev.mainClash}</div>
          <div class="mt-1 text-[10px] text-paper-600 dark:text-slate-400"><strong>Argumento más fuerte:</strong> ${rev.strongestArgument}</div>
        `;
        peerDiv.style.opacity = '0';
        peerDiv.style.transform = 'translateY(10px)';

        const chmDiv = document.getElementById('cn-chairman');
        chmDiv.innerHTML = `
          <div class="flex items-center gap-3">
            <div class="cn-score-gauge relative w-14 h-14 rounded-full border-2 border-emerald-600/40 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 36 36" class="w-12 h-12 -rotate-90">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="3"/>
                <circle class="cn-gauge-arc" cx="18" cy="18" r="15.9" fill="none" stroke="#10b981" stroke-width="3" stroke-dasharray="0 100" stroke-linecap="round"/>
              </svg>
              <span class="cn-gauge-num absolute text-xs font-extrabold text-paper-900 dark:text-white">0</span>
            </div>
            <div class="flex-1">
              <div class="text-xs font-bold text-paper-900 dark:text-white mb-1">🎯 Veredicto del Presidente</div>
              <div class="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">${chm.verdictLabel}</div>
              <div class="text-[10px] text-paper-600 dark:text-slate-400">${chm.verdictSummary}</div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 text-[10px] text-paper-600 dark:text-slate-400 border-t border-paper-200 dark:border-slate-700 pt-2 mt-2">
            <div>Libre real: <span class="font-bold text-paper-900 dark:text-white">${formatCLP(snap.libreReal)} → ${formatCLP(impact.newLibreReal)}</span></div>
            <div>Presupuesto: <span class="font-bold text-paper-900 dark:text-white">${snap.budgetPct}% → ${Math.round(impact.newBudgetPct)}%</span></div>
            <div>Ahorro: <span class="font-bold text-paper-900 dark:text-white">${formatCLP(snap.totalSavingsPool)} → ${formatCLP(snap.totalSavingsPool - impact.savingsHit)}</span></div>
            <div>Cupo: <span class="font-bold text-paper-900 dark:text-white">${snap.creditCards.creditUsedPct}% → ${Math.round(impact.newCreditUsedPct)}%</span></div>
          </div>
        `;
        chmDiv.style.opacity = '0';
        chmDiv.style.transform = 'scale(0.92)';

        const actDiv = document.getElementById('cn-actions');
        const actions = [];
        if (currentMode === 'purchase' && amount > 0) {
          actions.push(`<button type="button" id="cn-create-goal" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold transition">🎯 Crear como Meta en vez de comprar ahora</button>`);
        }
        actions.push(`<button type="button" id="cn-copy-prompt" class="px-3 py-1.5 rounded-xl bg-paper-100 dark:bg-obsidian-800 text-paper-700 dark:text-slate-300 text-[10px] font-bold transition">📋 Copiar consulta para Consejo IA</button>`);
        actions.push(`<button type="button" id="cn-new-query" class="px-3 py-1.5 rounded-xl bg-paper-100 dark:bg-obsidian-800 text-paper-700 dark:text-slate-300 text-[10px] font-bold transition">🔄 Nueva consulta</button>`);
        actDiv.innerHTML = actions.join('');

        attachActionHandlers(input, snap, impact, advs, rev, chm, actDiv);

        // === ANIMATIONS ===
        if (reducedMode) {
          advDiv.querySelectorAll('.cn-adv-card').forEach(c => { c.style.opacity = '1'; c.style.transform = 'none'; });
          advDiv.querySelectorAll('.cn-adv-bar').forEach(b => { b.style.width = b.closest('.cn-adv-card').querySelector('.cn-adv-bar') ? (advs[advDiv.querySelectorAll('.cn-adv-card').indexOf(b.closest('.cn-adv-card'))]?.score || 0) + '%' : '0%'; });
          peerDiv.style.opacity = '1'; peerDiv.style.transform = 'none';
          chmDiv.style.opacity = '1'; chmDiv.style.transform = 'none';
          const arc = chmDiv.querySelector('.cn-gauge-arc');
          if (arc) arc.setAttribute('stroke-dasharray', `${chm.score} 100`);
          const num = chmDiv.querySelector('.cn-gauge-num');
          if (num) num.textContent = chm.score;
          return;
        }

        // Animate advisor cards staggered
        advDiv.querySelectorAll('.cn-adv-card').forEach((card, i) => {
          const delay = i * 85 * W;
          card.animate([
            { opacity: 0, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], { duration: 400 * W, delay, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'both' });
          const bar = card.querySelector('.cn-adv-bar');
          const score = advs[i]?.score || 0;
          setTimeout(() => { bar.style.width = score + '%'; }, delay + 150 * W);
        });

        // Animate peer review
        setTimeout(() => {
          peerDiv.animate([
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], { duration: 350 * W, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'both' });
        }, advs.length * 85 * W + 200 * W);

        // Animate chairman with gauge
        setTimeout(() => {
          chmDiv.animate([
            { opacity: 0, transform: 'scale(0.92)' },
            { opacity: 1, transform: 'scale(1)' }
          ], { duration: 400 * W, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'both' });
          const arc = chmDiv.querySelector('.cn-gauge-arc');
          const num = chmDiv.querySelector('.cn-gauge-num');
          if (arc && num) {
            const targetScore = chm.score;
            const start = performance.now();
            const dur = 800 * W;
            function tick(now) {
              const p = Math.min(1, (now - start) / dur);
              const e = 1 - Math.pow(1 - p, 3);
              const v = Math.round(targetScore * e);
              num.textContent = v;
              arc.setAttribute('stroke-dasharray', `${v} 100`);
              if (p < 1) requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
          }
        }, (advs.length * 85 + 400) * W);
      }

      // === DELIBERATION SEQUENCE ===
      if (warRoomMode === 'ai' && hasAIApiKey()) {
        // Live AI mode: show deliberation pills while waiting for Gemini
        warPills.forEach((p, i) => {
          setTimeout(() => {
            const el = document.getElementById(`cn-wp-${i}`);
            if (el) {
              el.classList.remove('bg-paper-100', 'dark:bg-obsidian-800', 'text-paper-500', 'dark:text-slate-400', 'border-paper-300/60', 'dark:border-slate-700');
              el.classList.add('bg-emerald-600/15', 'text-emerald-700', 'dark:text-emerald-300', 'border-emerald-600/30');
            }
            if (warStatus) warStatus.textContent = `Asesor ${i + 1}/6 analizando…`;
          }, i * 180 * W);
        });

        runLiveAICouncil(input, snap, { advisors, peerReview, chairman, impact })
          .then(aiResult => {
            if (aiResult && aiResult.advisors && aiResult.peerReview && aiResult.chairman) {
              // AI returned valid result
              chairman = aiResult.chairman;
              renderCouncilResults(aiResult.advisors, aiResult.peerReview);
            } else {
              // Fallback to local
              bridge.showToast('Sin respuesta de IA · Mostrando veredicto del Motor Local.');
              renderCouncilResults(advisors, peerReview);
            }
          })
          .catch(err => {
            console.warn('[ARDEVA_COUNCIL] AI fallback:', err.message);
            bridge.showToast('Sin respuesta de IA · Mostrando veredicto del Motor Local.');
            renderCouncilResults(advisors, peerReview);
          });
      } else {
        // Local mode: sequential pill light-up then render
        warPills.forEach((p, i) => {
          setTimeout(() => {
            const el = document.getElementById(`cn-wp-${i}`);
            if (el) {
              el.classList.remove('bg-paper-100', 'dark:bg-obsidian-800', 'text-paper-500', 'dark:text-slate-400', 'border-paper-300/60', 'dark:border-slate-700');
              el.classList.add('bg-emerald-600/15', 'text-emerald-700', 'dark:text-emerald-300', 'border-emerald-600/30');
            }
            if (warStatus) warStatus.textContent = `Asesor ${i + 1}/6 analizando…`;
          }, i * 150 * W);
        });

        setTimeout(() => {
          if (warStatus) warStatus.textContent = 'Sintetizando veredicto…';
          setTimeout(() => renderCouncilResults(advisors, peerReview), 200 * W);
        }, warPills.length * 150 * W);
      }
    });

    // History toggle
    historyToggle?.addEventListener('click', () => {
      if (historyDiv.classList.contains('hidden')) {
        renderHistory(history);
        historyDiv.classList.remove('hidden');
        historyToggle.textContent = '📜 Ocultar historial';
      } else {
        historyDiv.classList.add('hidden');
        historyToggle.textContent = `📜 Historial (${history.length})`;
      }
    });
  }

  function renderHistory(history) {
    const historyDiv = document.getElementById('cn-history');
    if (!historyDiv) return;
    if (history.length === 0) {
      historyDiv.innerHTML = '<div class="text-[10px] text-paper-500 dark:text-slate-400">Sin veredictos previos.</div>';
      return;
    }
    historyDiv.innerHTML = history.map(v => {
      const date = new Date(v.createdAt).toLocaleDateString('es-CL');
      const icon = v.verdictCode === 'approved' ? '🟢' : v.verdictCode === 'conditional' ? '🟡' : v.verdictCode === 'wait' ? '🟠' : '🔴';
      return `
        <div class="flex items-center justify-between gap-2 text-[10px] text-paper-600 dark:text-slate-400">
          <span>${icon} ${v.question.slice(0, 30)}${v.question.length > 30 ? '...' : ''}</span>
          <span class="font-bold">${v.score}</span>
          <span>${date}</span>
        </div>
      `;
    }).join('');
  }

  window.ARDEVA_COUNCIL = { open };
})();
