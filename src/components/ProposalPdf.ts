import { jsPDF } from 'jspdf';
import { Chart } from 'chart.js';
import { CompanyConfig, CompensationUnit, SystemType } from '../types';
import { PumpFormData } from '../components/PumpFieldsSection';

export interface GenerateProposalPdfParams {
  companyConfig: CompanyConfig & { pumpKitImage?: string; pumpImage?: string };
  systemType: SystemType;
  clientName: string;
  clientDoc: string;
  clientAddress: string;
  ugContract: string;
  quoteDate: string;
  consumptionType: 'media' | 'individual';
  avgConsumption: string;
  monthlyConsumptions: string[];
  simultaneity: number;
  compensationUnits: CompensationUnit[];
  cityHsp: number;
  inverterBrand: string;
  inverterPower: string;
  manualInverter: string;
  inverterWarranty: string;
  panelBrand: string;
  manualPanel: string;
  panelPower: number;
  overrideQtdP: string;
  calculatedQtdP: number | null;
  batteryBrand: string;
  batteryCapacityKwh: string;
  batteryQty: number;
  selectedInverterPhoto: string;
  selectedBatteryPhoto: string;
  bankImages: string[];
  totalInvest: number;
  cardInstallments: number;
  cardInstallmentValue: number;
  cardTotalInvest: number;
  financingCoeff: { 24: number; 36: number; 48: number; 60: number };
  aiAnalysis: string | null;
  pumpData: PumpFormData;
  chartCanvas: HTMLCanvasElement | null;
  formatCurrency: (v: number) => string;
}

const hexToRgb = (hex: string): [number, number, number] => {
  const clean = (hex || '#ea580c').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 234;
  const g = parseInt(clean.slice(2, 4), 16) || 88;
  const b = parseInt(clean.slice(4, 6), 16) || 12;
  return [r, g, b];
};

const getImageFormat = (dataUrl: string): 'JPEG' | 'PNG' =>
  dataUrl.includes('image/jpeg') || dataUrl.includes('image/jpg') ? 'JPEG' : 'PNG';

const drawScopeNote = (doc: jsPDF, x: number, y: number, width: number) => {
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(7.6);
  doc.setFont(undefined, 'normal');
  const text =
    'Escopo: O valor do kit já inclui a instalação dos equipamentos. Não estão inclusos materiais como canos, conexões e cabos elétricos, pois cada local exige distâncias diferentes e dependem de medição no campo.';
  doc.text(doc.splitTextToSize(text, width), x, y);
};

const drawPresentationPage = (doc: jsPDF, theme: [number, number, number], config: CompanyConfig) => {
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const [r, g, b] = theme;
  const darkTheme: [number, number, number] = [
    Math.max(0, Math.round(r * 0.72)),
    Math.max(0, Math.round(g * 0.72)),
    Math.max(0, Math.round(b * 0.72)),
  ];
  const softTheme: [number, number, number] = [
    Math.min(255, Math.round(r + (255 - r) * 0.92)),
    Math.min(255, Math.round(g + (255 - g) * 0.92)),
    Math.min(255, Math.round(b + (255 - b) * 0.92)),
  ];
  const borderTheme: [number, number, number] = [
    Math.min(255, Math.round(r + (255 - r) * 0.72)),
    Math.min(255, Math.round(g + (255 - g) * 0.72)),
    Math.min(255, Math.round(b + (255 - b) * 0.72)),
  ];

  if (config.coverImage && config.coverImage.startsWith('data:image/')) {
    try {
      doc.addImage(config.coverImage, getImageFormat(config.coverImage), 0, 0, pageWidth, 42);
    } catch {
      doc.setFillColor(...theme);
      doc.rect(0, 0, pageWidth, 42, 'F');
    }
  } else {
    doc.setFillColor(...theme);
    doc.rect(0, 0, pageWidth, 42, 'F');
    doc.setFillColor(...darkTheme);
    doc.rect(0, 39, pageWidth, 3, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(21);
    doc.setFont(undefined, 'bold');
    doc.text(config.razao || 'RD Engenharia', margin, 17);

    doc.setFontSize(9.5);
    doc.setFont(undefined, 'normal');
    doc.text('Soluções inteligentes em energia fotovoltaica', margin, 25.5);

    doc.setFontSize(8.2);
    doc.text('Energia solar com projeto, instalação e acompanhamento.', margin, 33);

    if (config.logo) {
      try {
        const boxX = 152;
        const boxY = 6.5;
        const boxW = 43;
        const boxH = 29;
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(boxX, boxY, boxW, boxH, 3, 3, 'F');
        const props = doc.getImageProperties(config.logo);
        const pad = 2.5;
        const ratio = Math.min((boxW - pad * 2) / props.width, (boxH - pad * 2) / props.height);
        doc.addImage(
          config.logo,
          getImageFormat(config.logo),
          boxX + (boxW - props.width * ratio) / 2,
          boxY + (boxH - props.height * ratio) / 2,
          props.width * ratio,
          props.height * ratio
        );
      } catch {}
    }
  }

  let y = 54;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(14.5);
  doc.setFont(undefined, 'bold');
  doc.text('Uma solução completa, do início à homologação', margin, y);

  y += 6.5;
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9.2);
  doc.setFont(undefined, 'normal');
  const intro =
    'Na RD Engenharia, cuidamos das etapas essenciais para que seu sistema fotovoltaico seja instalado com organização, segurança e atenção aos detalhes. Nosso objetivo é entregar uma solução bem executada e acompanhar o cliente também depois da instalação.';
  const introLines = doc.splitTextToSize(intro, contentWidth);
  doc.text(introLines, margin, y);
  y += introLines.length * 4.6 + 6;

  const cards = [
    { title: 'Equipamentos certificados', text: 'Trabalhamos com equipamentos que possuem certificação/registro aplicável no INMETRO.' },
    { title: 'Instalação certificada', text: 'Execução da instalação com atenção aos critérios técnicos e às boas práticas do serviço.' },
    { title: 'Orçamento completo', text: 'O orçamento contempla os materiais necessários à instalação e o processo de homologação junto à concessionária.' },
    { title: 'Pós-venda', text: 'Seguimos disponíveis após a entrega para orientar e prestar suporte ao cliente.' },
  ];

  const gap = 6.5;
  const cardW = (contentWidth - gap) / 2;
  const cardH = 31;

  cards.forEach((card, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = margin + col * (cardW + gap);
    const cy = y + row * (cardH + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cy, cardW, cardH, 3, 3, 'FD');
    doc.setFillColor(...theme);
    doc.rect(x, cy, 3, cardH, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.8);
    doc.setFont(undefined, 'bold');
    doc.text(card.title, x + 6.5, cy + 8.5);
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8.2);
    doc.setFont(undefined, 'normal');
    doc.text(doc.splitTextToSize(card.text, cardW - 11), x + 6.5, cy + 15.5);
  });

  y += cardH * 2 + gap + 9;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(12.5);
  doc.setFont(undefined, 'bold');
  doc.text('Linha do tempo do projeto', margin, y);

  y += 5;
  const steps = [
    { step: '1. Compra e Coelba', time: 'Dia 0', desc: 'Pedido feito e projeto enviado à Coelba no mesmo ato.' },
    { step: '2. Entrega e aprovação', time: '~15 dias', desc: 'Kit chega já com o projeto aprovado, ganhando tempo.' },
    { step: '3. Instalação', time: 'Na sequência', desc: 'Montagem e execução técnica do sistema.' },
    { step: '4. Vistoria e medidor', time: 'Até 7 dias úteis', desc: 'Solicitação para troca pelo medidor bidirecional.' },
    { step: '5. Concluído', time: 'Ativo', desc: 'Sistema liberado e em operação.' },
  ];

  const arrowGap = 4.2;
  const stepW = (contentWidth - arrowGap * (steps.length - 1)) / steps.length;
  const stepH = 42;

  if (config.timelineImage && config.timelineImage.startsWith('data:image/')) {
    try {
      doc.addImage(config.timelineImage, getImageFormat(config.timelineImage), margin, y, contentWidth, stepH);
    } catch {}
  } else {
    steps.forEach((item, i) => {
      const x = margin + i * (stepW + arrowGap);
      const isLast = i === steps.length - 1;
      doc.setFillColor(...(isLast ? theme : ([248, 250, 252] as [number, number, number])));
      doc.setDrawColor(...(isLast ? darkTheme : borderTheme));
      doc.roundedRect(x, y, stepW, stepH, 2.5, 2.5, 'FD');
      doc.setTextColor(isLast ? 255 : 15, isLast ? 255 : 23, isLast ? 255 : 42);
      doc.setFontSize(6.8);
      doc.setFont(undefined, 'bold');
      doc.text(doc.splitTextToSize(item.step, stepW - 3), x + stepW / 2, y + 13.5, { align: 'center' });
      doc.setTextColor(isLast ? 241 : 71, isLast ? 245 : 85, isLast ? 249 : 105);
      doc.setFontSize(6.0);
      doc.setFont(undefined, 'normal');
      doc.text(doc.splitTextToSize(item.desc, stepW - 3), x + stepW / 2, y + 24.5, { align: 'center' });
    });
  }

  y += stepH + 9;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(12.5);
  doc.setFont(undefined, 'bold');
  doc.text('Garantias', margin, y);

  y += 5;
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8.6);
  doc.setFont(undefined, 'normal');
  const warrantyIntro =
    'Além da garantia de 12 meses sobre a instalação, os equipamentos contam com as garantias oferecidas pelos respectivos fabricantes:';
  const warrantyIntroLines = doc.splitTextToSize(warrantyIntro, contentWidth);
  doc.text(warrantyIntroLines, margin, y);
  y += warrantyIntroLines.length * 4.3 + 4;

  const warranties = [
    { value: '12 meses', label: 'Instalação' },
    { value: '5 anos', label: 'Baterias de lítio' },
    { value: '10 anos', label: 'Inversores e microinversores' },
    { value: '10 anos', label: 'Painéis solares' },
    { value: '25 anos', label: 'Garantia de eficiência dos painéis' },
  ];

  const wGap = 4;
  const wCardW = (contentWidth - wGap * (warranties.length - 1)) / warranties.length;
  const wCardH = 30;

  warranties.forEach((item, i) => {
    const x = margin + i * (wCardW + wGap);
    doc.setFillColor(...softTheme);
    doc.setDrawColor(...borderTheme);
    doc.roundedRect(x, y, wCardW, wCardH, 3, 3, 'FD');
    doc.setTextColor(...theme);
    doc.setFontSize(9.8);
    doc.setFont(undefined, 'bold');
    doc.text(item.value, x + wCardW / 2, y + 11.5, { align: 'center' });
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(6.9);
    doc.setFont(undefined, 'normal');
    doc.text(doc.splitTextToSize(item.label, wCardW - 3), x + wCardW / 2, y + 19, { align: 'center' });
  });

  const footerY = pageHeight - 32;
  doc.setFillColor(15, 23, 42);
  doc.rect(0, footerY, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11.5);
  doc.setFont(undefined, 'bold');
  doc.text('Vamos conversar sobre seu projeto?', margin, footerY + 11);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.5);
  doc.setFont(undefined, 'normal');
  doc.text(
    `RD Comércio e Serviços Elétricos  |  CNPJ: ${config.cnpj || '67.562.617/0001-71'}  |  WhatsApp: ${config.tel || '(73) 99131-7853'}`,
    margin,
    footerY + 22
  );
};

const drawPumpPresentationPage = (doc: jsPDF, theme: [number, number, number], config: CompanyConfig) => {
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const [r, g, b] = theme;
  const darkTheme: [number, number, number] = [
    Math.max(0, Math.round(r * 0.72)),
    Math.max(0, Math.round(g * 0.72)),
    Math.max(0, Math.round(b * 0.72)),
  ];
  const softTheme: [number, number, number] = [
    Math.min(255, Math.round(r + (255 - r) * 0.92)),
    Math.min(255, Math.round(g + (255 - g) * 0.92)),
    Math.min(255, Math.round(b + (255 - b) * 0.92)),
  ];

  const cover = config.pumpCoverImage || config.coverImage;
  if (cover && cover.startsWith('data:image/')) {
    try {
      doc.addImage(cover, getImageFormat(cover), 0, 0, pageWidth, 42);
    } catch {
      doc.setFillColor(...theme);
      doc.rect(0, 0, pageWidth, 42, 'F');
    }
  } else {
    doc.setFillColor(...theme);
    doc.rect(0, 0, pageWidth, 42, 'F');
    doc.setFillColor(...darkTheme);
    doc.rect(0, 39, pageWidth, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont(undefined, 'bold');
    doc.text(config.razao || 'RD Engenharia', margin, 17);
    doc.setFontSize(9.5);
    doc.setFont(undefined, 'normal');
    doc.text('Bombeamento Solar para o Campo', margin, 26);
  }

  let y = 55;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(14.5);
  doc.setFont(undefined, 'bold');
  doc.text('Água no campo sem depender da rede elétrica', margin, y);

  y += 6.5;
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9.2);
  doc.setFont(undefined, 'normal');
  const intro =
    'O sistema de bombeamento solar aciona a bomba diretamente pelos módulos fotovoltaicos durante o dia, reduzindo custos operacionais e eliminando a necessidade de concessionária próxima ou banco de baterias.';
  const introLines = doc.splitTextToSize(intro, contentWidth);
  doc.text(introLines, margin, y);
  y += introLines.length * 4.6 + 7;

  const benefits = [
    { title: 'Independência energética', text: 'Ideal para áreas rurais, sítios e poços distantes da rede elétrica.' },
    { title: 'Sem baterias complexas', text: 'Operação direta com o sol, reduzindo manutenção e troca de insumos.' },
    { title: 'Economia operacional', text: 'Dispensa gastos recorrentes com energia da rede ou combustível de gerador.' },
    { title: 'Uso versátil', text: 'Atende bebedouros, reservatórios, irrigação e abastecimento da propriedade.' },
  ];

  const gap = 6.5;
  const cardW = (contentWidth - gap) / 2;
  const cardH = 30;

  benefits.forEach((card, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = margin + col * (cardW + gap);
    const cy = y + row * (cardH + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cy, cardW, cardH, 3, 3, 'FD');
    doc.setFillColor(...theme);
    doc.rect(x, cy, 3, cardH, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.8);
    doc.setFont(undefined, 'bold');
    doc.text(card.title, x + 6.5, cy + 8.5);
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8.2);
    doc.setFont(undefined, 'normal');
    doc.text(doc.splitTextToSize(card.text, cardW - 11), x + 6.5, cy + 15.5);
  });

  y += cardH * 2 + gap + 10;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(12.5);
  doc.setFont(undefined, 'bold');
  doc.text('Dúvidas frequentes (FAQ)', margin, y);
  y += 6;

  const faqs = [
    { q: 'Como o sistema funciona sem energia da rede?', a: 'Os painéis solares alimentam o controlador/bomba durante as horas de sol, recalcando a água para caixa d’água ou reservatório.' },
    { q: 'E nos dias nublados ou à noite?', a: 'A vazão acompanha a radiação solar do dia; por isso, recomenda-se dimensionar reservatório com autonomia para o consumo diário.' },
    { q: 'Quais dados definem o kit correto?', a: 'Altura manométrica total (profundidade + desnível + perdas), volume diário desejado (L/dia) e potência de placa/bomba.' },
    { q: 'Qual a manutenção necessária?', a: 'Limpeza periódica dos módulos, verificação das conexões elétricas e acompanhamento do nível do reservatório.' },
  ];

  faqs.forEach((item) => {
    doc.setFillColor(...softTheme);
    doc.roundedRect(margin, y, contentWidth, 21, 2.5, 2.5, 'F');
    doc.setTextColor(...darkTheme);
    doc.setFontSize(8.8);
    doc.setFont(undefined, 'bold');
    doc.text(`• ${item.q}`, margin + 4, y + 6.5);
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8.0);
    doc.setFont(undefined, 'normal');
    doc.text(doc.splitTextToSize(item.a, contentWidth - 8), margin + 4, y + 12.5);
    y += 24;
  });

  const footerY = pageHeight - 32;
  doc.setFillColor(15, 23, 42);
  doc.rect(0, footerY, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11.5);
  doc.setFont(undefined, 'bold');
  doc.text('Vamos conversar sobre seu projeto?', margin, footerY + 11);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.5);
  doc.setFont(undefined, 'normal');
  doc.text(
    `RD Comércio e Serviços Elétricos  |  CNPJ: ${config.cnpj || '67.562.617/0001-71'}  |  WhatsApp: ${config.tel || '(73) 99131-7853'}`,
    margin,
    footerY + 22
  );
};

export async function generateProposalPDF(params: GenerateProposalPdfParams): Promise<void> {
  const {
    companyConfig,
    systemType,
    clientName,
    clientDoc,
    clientAddress,
    ugContract,
    quoteDate,
    consumptionType,
    avgConsumption,
    monthlyConsumptions,
    simultaneity,
    compensationUnits,
    cityHsp,
    inverterBrand,
    inverterPower,
    manualInverter,
    inverterWarranty,
    panelBrand,
    manualPanel,
    panelPower,
    overrideQtdP,
    calculatedQtdP,
    batteryBrand,
    batteryCapacityKwh,
    batteryQty,
    selectedInverterPhoto,
    selectedBatteryPhoto,
    bankImages,
    totalInvest,
    cardInstallments,
    cardInstallmentValue,
    cardTotalInvest,
    financingCoeff,
    aiAnalysis,
    pumpData,
    chartCanvas,
    formatCurrency,
  } = params;

  const doc = new jsPDF();
  const theme = hexToRgb(companyConfig.themeColor);
  const isHybrid = systemType === 'Híbrido';
  const isPump = systemType === 'Bombeamento Solar';

  if (isPump) {
    drawPumpPresentationPage(doc, theme, companyConfig);
    doc.addPage();

    // Cabeçalho da 2.ª folha
    doc.setFillColor(...theme);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setTextColor(255);
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text(companyConfig.razao || 'RD Engenharia', 15, 13);

    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    doc.text(`CNPJ: ${companyConfig.cnpj || 'Não informado'}  |  WhatsApp: ${companyConfig.tel || 'Não informado'}`, 15, 21);
    doc.text('Proposta Técnico-Comercial — Bombeamento Solar', 15, 27);

    if (companyConfig.logo) {
      try {
        doc.addImage(companyConfig.logo, getImageFormat(companyConfig.logo), 166, 4, 29, 25);
      } catch {}
    }

    // Dados do cliente
    let y = 45;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(15, y, 180, 20, 2.5, 2.5, 'FD');
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(8.5);
    doc.setFont(undefined, 'bold');
    doc.text(`Cliente: ${clientName || 'Não identificado'}`, 20, y + 7.5);
    doc.setFont(undefined, 'normal');
    doc.text(`Doc: ${clientDoc || '---'}`, 125, y + 7.5);
    doc.text(`Endereço: ${clientAddress || '---'}`, 20, y + 14.5);
    doc.text(`Data: ${new Date(quoteDate).toLocaleDateString('pt-BR')}`, 152, y + 14.5);

    // Bloco 1: O que faz parte do kit (esquerda) + Foto do kit (direita)
    y += 27;
    const leftW = 116;
    const rightX = 136;
    const rightW = 59;
    const kitBoxH = 68;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(15, y, leftW, kitBoxH, 3, 3, 'FD');
    doc.setFillColor(...theme);
    doc.rect(15, y, leftW, 8.5, 'F');
    doc.setTextColor(255);
    doc.setFontSize(8.5);
    doc.setFont(undefined, 'bold');
    doc.text('1. COMPOSIÇÃO DO KIT (INCLUSO NO ORÇAMENTO)', 19, y + 5.7);

    const panelQtyLabel = pumpData.pumpPanelQty ? `${pumpData.pumpPanelQty}x ` : '';
    const kitItems = [
      `• Placas solares: ${panelQtyLabel}${pumpData.pumpPanelBrand || '---'} (${pumpData.pumpPanelPower || '---'} Wp)`,
      `• Bomba solar: ${pumpData.pumpBrand || '---'} (${pumpData.pumpPower || '---'})`,
      `• Altura manométrica: ${pumpData.pumpHeadMeters || '---'} m`,
      `• Vazão/consumo diário: ${pumpData.dailyWaterLiters || '---'} L/dia`,
      `• Mão de obra: Instalação completa dos equipamentos`,
    ];

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8.4);
    doc.setFont(undefined, 'normal');
    kitItems.forEach((line, idx) => {
      doc.text(doc.splitTextToSize(line, leftW - 8), 19, y + 16.5 + idx * 10);
    });

    // Foto do kit anexada
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(rightX, y, rightW, kitBoxH, 3, 3, 'FD');
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(7.5);
    doc.setFont(undefined, 'bold');
    doc.text('FOTO DO KIT', rightX + rightW / 2, y + 7, { align: 'center' });

    const pumpPhoto = pumpData.pumpKitImage || companyConfig.pumpKitImage || companyConfig.pumpImage;
    if (pumpPhoto && pumpPhoto.startsWith('data:image/')) {
      try {
        const props = doc.getImageProperties(pumpPhoto);
        const boxPad = 4;
        const availW = rightW - boxPad * 2;
        const availH = kitBoxH - 18;
        const ratio = Math.min(availW / props.width, availH / props.height);
        const drawW = props.width * ratio;
        const drawH = props.height * ratio;
        doc.addImage(
          pumpPhoto,
          getImageFormat(pumpPhoto),
          rightX + (rightW - drawW) / 2,
          y + 11 + (availH - drawH) / 2,
          drawW,
          drawH
        );
      } catch {}
    } else {
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(7.5);
      doc.setFont(undefined, 'normal');
      doc.text('Foto do kit não anexada', rightX + rightW / 2, y + kitBoxH / 2 + 2, { align: 'center' });
    }

    // Bloco 2: Escopo (Incluso x Não Incluso)
    y += kitBoxH + 7;
    const scopeH = 38;
    doc.setFillColor(254, 252, 232);
    doc.setDrawColor(253, 224, 71);
    doc.roundedRect(15, y, 180, scopeH, 3, 3, 'FD');
    doc.setTextColor(120, 53, 15);
    doc.setFontSize(8.8);
    doc.setFont(undefined, 'bold');
    doc.text('2. O QUE ESTÁ INCLUSO X O QUE NÃO ESTÁ INCLUSO', 20, y + 8);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(8.2);
    doc.setFont(undefined, 'normal');
    doc.text('INCLUSO: Kit de bombeamento (placas + bomba) + instalação dos equipamentos.', 20, y + 17.5);
    doc.text(
      'NÃO INCLUSO: Canos, conexões hidráulicas e cabos elétricos (variam por distância e dependem de medição no local).',
      20,
      y + 26.5
    );
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text('Dimensionamento validado conforme tabela/simulador do fabricante.', 20, y + 34);

    // Bloco 3: Resumo financeiro
    y += scopeH + 8;
    doc.setFillColor(...theme);
    doc.roundedRect(15, y, 180, 22, 3, 3, 'F');
    doc.setTextColor(255);
    doc.setFontSize(13.5);
    doc.setFont(undefined, 'bold');
    doc.text(`VALOR TOTAL À VISTA (KIT + INSTALAÇÃO): ${formatCurrency(totalInvest)}`, 22, y + 13.8);

    if (cardInstallments > 1) {
      y += 28;
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(15, y, 180, 14, 2.5, 2.5, 'F');
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(9.2);
      doc.setFont(undefined, 'bold');
      doc.text(
        `Cartão de Crédito: ${cardInstallments}x de ${formatCurrency(cardInstallmentValue)} (Total estimado: ${formatCurrency(cardTotalInvest)})`,
        20,
        y + 9.2
      );
    }

    y += 24;
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    doc.text('* Orçamento válido por 7 dias. Sujeito à disponibilidade de estoque do fornecedor.', 15, y);

    doc.save(`Proposta_Bombeamento_${clientName || 'RD_Solar'}.pdf`);
    return;
  }

  // Fluxo On-Grid / Híbrido (inalterado)
  const qtd = overrideQtdP ? Number(overrideQtdP) : calculatedQtdP || 0;
  const totalKwp = ((qtd * Number(panelPower)) / 1000).toFixed(2);
  const custoKwhInjetado = 0.22;
  const taxaMinima = 50.0;
  const mediaUG =
    consumptionType === 'media'
      ? parseFloat(avgConsumption || '0')
      : monthlyConsumptions.reduce((a, b) => Number(a) + Number(b), 0) / 12;
  const injetadoUG = mediaUG * (1 - simultaneity);
  const faturaUG = Math.max(taxaMinima, injetadoUG * custoKwhInjetado);

  drawPresentationPage(doc, theme, companyConfig);
  doc.addPage();

  doc.setFillColor(...theme);
  doc.rect(0, 0, 210, 35, 'F');
  doc.setTextColor(255);
  doc.setFontSize(20);
  doc.text(companyConfig.razao, 15, 12);
  doc.setFontSize(8);
  doc.text(`CNPJ: ${companyConfig.cnpj || 'Não informado'}`, 15, 18);
  doc.text(`WhatsApp: ${companyConfig.tel || 'Não informado'}`, 15, 23);
  doc.text('Soluções Inteligentes em Energia Fotovoltaica', 15, 28);

  if (companyConfig.logo) {
    try {
      doc.addImage(companyConfig.logo, getImageFormat(companyConfig.logo), 165, 3, 30, 25);
    } catch {}
  }

  let y = 45;
  doc.setTextColor(40);
  doc.setFontSize(11);
  doc.setFont(undefined, 'bold');
  doc.text('PROPOSTA TÉCNICO-COMERCIAL', 15, y);

  y += 8;
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text(`Cliente: ${clientName || 'Não identificado'}`, 15, y);
  doc.text(`Doc: ${clientDoc || '---'}`, 120, y);
  y += 4;
  doc.text(`Endereço: ${clientAddress || '---'}`, 15, y);
  y += 4;
  doc.text(`Data: ${new Date(quoteDate).toLocaleDateString('pt-BR')}  |  Sistema: ${systemType}`, 15, y);

  if (chartCanvas) {
    const ctx = chartCanvas.getContext('2d');
    if (ctx) {
      const consData =
        consumptionType === 'media'
          ? Array(12).fill(avgConsumption)
          : monthlyConsumptions.map((v) => Number(v));
      const genData = Array(12).fill((qtd * Number(panelPower) * cityHsp * 30 * 0.8) / 1000);
      const chart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
          datasets: [
            { label: 'Consumo', data: consData.map((c) => Number(c) || 0), backgroundColor: companyConfig.chartColor1 },
            { label: 'Geração', data: genData, backgroundColor: companyConfig.chartColor2 },
          ],
        },
        options: { animation: false, responsive: false, devicePixelRatio: 2 },
      });
      doc.addImage(chart.toBase64Image(), 'PNG', 15, y + 4, 180, 50);
      chart.destroy();
    }
  }

  y += 60;
  const activeInverterImg = selectedInverterPhoto || companyConfig.inverterImage;
  const activeBatteryImg = selectedBatteryPhoto || companyConfig.batteryImage;
  const specBoxHeight = isHybrid ? 46 : 40;

  doc.setFillColor(248, 250, 252);
  doc.rect(15, y, 180, specBoxHeight, 'F');
  doc.setTextColor(...theme);
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  doc.text('ENGENHARIA E EQUIPAMENTOS', 20, y + 8);

  doc.setTextColor(60);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  const finalInv = inverterBrand === 'Outro' ? manualInverter : inverterBrand;
  const finalPan = panelBrand === 'Outro' ? manualPanel : panelBrand;

  doc.text(`• Potência do Sistema: ${totalKwp} kWp`, 20, y + 16);
  doc.text(`• Módulos Solar: ${qtd}x ${finalPan} ${panelPower}Wp`, 20, y + 21);
  doc.text(`• Inversor: ${finalInv} ${inverterPower ? `${inverterPower} kW` : ''} (Gar. ${inverterWarranty} Anos)`, 20, y + 26);
  doc.text(`• Produção Estimada: ${(Number(totalKwp) * cityHsp * 30 * 0.8).toFixed(0)} kWh/mês`, 20, y + 31);
  if (isHybrid) {
    doc.text(`• Baterias de Lítio: ${batteryQty}x ${batteryBrand} (${batteryCapacityKwh || '0'} kWh - Gar. 5 Anos)`, 20, y + 36);
  }

  if (companyConfig.panelImage) {
    try { doc.addImage(companyConfig.panelImage, getImageFormat(companyConfig.panelImage), 165, y + 8, 20, 20); } catch {}
  }
  if (activeInverterImg) {
    try { doc.addImage(activeInverterImg, getImageFormat(activeInverterImg), 140, y + 8, 20, 20); } catch {}
  }
  if (isHybrid && activeBatteryImg) {
    try { doc.addImage(activeBatteryImg, getImageFormat(activeBatteryImg), 115, y + 8, 20, 20); } catch {}
  }

  y += specBoxHeight + 8;
  doc.setTextColor(...theme);
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  doc.text('ESTIMATIVA DE NOVAS FATURAS (Pós-Solar)', 15, y);

  doc.setTextColor(60);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  y += 6;
  doc.text(`Unidade Geradora (${ugContract || 'Principal'}): ~ ${formatCurrency(faturaUG)} (Consumo + Taxa)`, 15, y);
  compensationUnits.forEach((unit) => {
    y += 5;
    const cons = parseFloat(unit.consumption) || 0;
    const f = Math.max(taxaMinima, cons * custoKwhInjetado);
    doc.text(`Unidade Rateio (${unit.contractNumber || 'Contrato'}): ~ ${formatCurrency(f)} (Incluso Taxa Mínima)`, 15, y);
  });

  if (aiAnalysis) {
    y += 10;
    doc.setTextColor(...theme);
    doc.setFontSize(9);
    doc.setFont(undefined, 'bold');
    doc.text('ANÁLISE DO ESPECIALISTA IA', 15, y);
    doc.setTextColor(80);
    doc.setFontSize(7);
    doc.setFont(undefined, 'italic');
    const lines = doc.splitTextToSize(aiAnalysis, 180);
    doc.text(lines, 15, y + 5);
    y += lines.length * 3.5 + 4;
  } else {
    y += 8;
  }

  doc.setFillColor(...theme);
  doc.rect(15, y, 180, 16, 'F');
  doc.setTextColor(255);
  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.text(`TOTAL A VISTA: ${formatCurrency(totalInvest)}`, 25, y + 10);

  if (cardInstallments > 1) {
    y += 21;
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(8.8);
    doc.setFont(undefined, 'bold');
    doc.text(
      `Cartão de Crédito: ${cardInstallments}x de ${formatCurrency(cardInstallmentValue)} (Total estimado: ${formatCurrency(cardTotalInvest)})`,
      15,
      y
    );
  }

  y += 14;
  doc.setTextColor(...theme);
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  doc.text('RETORNO FINANCEIRO E ECONOMIA', 15, y);

  const tariff = 0.95;
  const totalMonthlyCons =
    consumptionType === 'media'
      ? parseFloat(avgConsumption || '0')
      : monthlyConsumptions.reduce((a, b) => Number(a) + Number(b), 0) / 12;
  const totalCompCons = compensationUnits.reduce((acc, u) => acc + (parseFloat(u.consumption) || 0), 0);
  const currentMonthlyBill = (totalMonthlyCons + totalCompCons) * tariff;
  const totalRateioFatura = compensationUnits.reduce(
    (acc, u) => acc + Math.max(taxaMinima, (parseFloat(u.consumption) || 0) * custoKwhInjetado),
    0
  );
  const monthlySaving = currentMonthlyBill - (faturaUG + totalRateioFatura);
  const paybackMonths = monthlySaving > 0 ? totalInvest / monthlySaving : 0;

  y += 8;
  doc.setTextColor(60);
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.text(`• Payback (Retorno do Investimento): ~ ${(paybackMonths / 12).toFixed(1)} anos`, 15, y);
  doc.text(`• Economia Estimada (25 anos): ~ ${formatCurrency(monthlySaving * 12 * 25)}`, 110, y);

  y += 12;
  doc.setTextColor(...theme);
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  doc.text('OPÇÕES DE FINANCIAMENTO (Sujeito a Análise)', 15, y);

  y += 8;
  doc.setTextColor(60);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text(`• 24x de ${formatCurrency(totalInvest * financingCoeff[24])}`, 15, y);
  doc.text(`• 36x de ${formatCurrency(totalInvest * financingCoeff[36])}`, 65, y);
  doc.text(`• 48x de ${formatCurrency(totalInvest * financingCoeff[48])}`, 115, y);
  doc.text(`• 60x de ${formatCurrency(totalInvest * financingCoeff[60])}`, 165, y);

  if (bankImages.length > 0) {
    y += 6;
    const bankSlotW = 24;
    const bankSlotH = 9.5;
    const bankGap = 4;
    bankImages.forEach((bankImg, idx) => {
      const bx = 15 + idx * (bankSlotW + bankGap);
      try {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(bx, y, bankSlotW, bankSlotH, 1.5, 1.5, 'FD');
        const props = doc.getImageProperties(bankImg);
        const pad = 1.2;
        const ratio = Math.min((bankSlotW - pad * 2) / props.width, (bankSlotH - pad * 2) / props.height);
        doc.addImage(
          bankImg,
          getImageFormat(bankImg),
          bx + (bankSlotW - props.width * ratio) / 2,
          y + (bankSlotH - props.height * ratio) / 2,
          props.width * ratio,
          props.height * ratio
        );
      } catch {}
    });
    y += bankSlotH + 3;
  }

  y += 6;
  drawScopeNote(doc, 15, y, 180);

  y += 14;
  doc.setFontSize(7);
  doc.setTextColor(150);
  doc.text('* ORÇAMENTO VÁLIDO POR 7 DIAS.', 15, y);

  doc.save(`Proposta_${clientName || 'RD_Solar'}.pdf`);
}
