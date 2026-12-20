  // --- PÁGINA 1: APRESENTAÇÃO DA EMPRESA (ACOMPANHA COR DO TEMA) ---
  const drawPresentationPage = (
    doc: jsPDF,
    theme: [number, number, number],
    config: CompanyConfig
  ) => {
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
        const drawW = props.width * ratio;
        const drawH = props.height * ratio;
        const drawX = boxX + (boxW - drawW) / 2;
        const drawY = boxY + (boxH - drawH) / 2;

        const format =
          config.logo.includes('image/jpeg') || config.logo.includes('image/jpg') ? 'JPEG' : 'PNG';
        doc.addImage(config.logo, format, drawX, drawY, drawW, drawH);
      } catch {}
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
      {
        title: 'Equipamentos certificados',
        text: 'Trabalhamos com equipamentos que possuem certificação/registro aplicável no INMETRO.',
      },
      {
        title: 'Instalação certificada',
        text: 'Execução da instalação com atenção aos critérios técnicos e às boas práticas do serviço.',
      },
      {
        title: 'Orçamento completo',
        text: 'O orçamento contempla os materiais necessários à instalação e o processo de homologação junto à concessionária.',
      },
      {
        title: 'Pós-venda',
        text: 'Seguimos disponíveis após a entrega para orientar e prestar suporte ao cliente.',
      },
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

    // --- LINHA DO TEMPO DO PROJETO (COM SETAS INDICADORAS) ---
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12.5);
    doc.setFont(undefined, 'bold');
    doc.text('Linha do tempo do projeto', margin, y);

    y += 5;
    const steps = [
      {
        step: '1. Compra e Coelba',
        time: 'Dia 0',
        desc: 'Pedido feito e projeto enviado à Coelba no mesmo ato.',
      },
      {
        step: '2. Entrega e aprovação',
        time: '~15 dias',
        desc: 'Kit chega já com o projeto aprovado, ganhando tempo.',
      },
      {
        step: '3. Instalação',
        time: 'Na sequência',
        desc: 'Montagem e execução técnica do sistema.',
      },
      {
        step: '4. Vistoria e medidor',
        time: 'Até 7 dias úteis',
        desc: 'Solicitação para troca pelo medidor bidirecional.',
      },
      {
        step: '5. Concluído',
        time: 'Ativo',
        desc: 'Sistema liberado e em operação.',
      },
    ];

    const arrowGap = 4.2;
    const stepW = (contentWidth - arrowGap * (steps.length - 1)) / steps.length;
    const stepH = 42;

    steps.forEach((item, i) => {
      const x = margin + i * (stepW + arrowGap);
      const isLast = i === steps.length - 1;

      if (isLast) {
        doc.setFillColor(...theme);
        doc.setDrawColor(...darkTheme);
      } else {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(...borderTheme);
      }
      doc.roundedRect(x, y, stepW, stepH, 2.5, 2.5, 'FD');

      // Badge de prazo
      if (isLast) {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(x + 2, y + 2.5, stepW - 4, 5.5, 1.5, 1.5, 'F');
        doc.setTextColor(...theme);
      } else {
        doc.setFillColor(...softTheme);
        doc.roundedRect(x + 2, y + 2.5, stepW - 4, 5.5, 1.5, 1.5, 'F');
        doc.setTextColor(...darkTheme);
      }
      doc.setFontSize(6.2);
      doc.setFont(undefined, 'bold');
      doc.text(item.time, x + stepW / 2, y + 6.4, { align: 'center' });

      // Título da etapa
      doc.setTextColor(isLast ? 255 : 15, isLast ? 255 : 23, isLast ? 255 : 42);
      doc.setFontSize(6.8);
      doc.setFont(undefined, 'bold');
      const titleLines = doc.splitTextToSize(item.step, stepW - 3);
      doc.text(titleLines, x + stepW / 2, y + 13.5, { align: 'center' });

      // Descrição curta
      doc.setTextColor(isLast ? 241 : 71, isLast ? 245 : 85, isLast ? 249 : 105);
      doc.setFontSize(6.0);
      doc.setFont(undefined, 'normal');
      const descLines = doc.splitTextToSize(item.desc, stepW - 3);
      doc.text(descLines, x + stepW / 2, y + 24.5, { align: 'center' });

      // Seta indicadora para a próxima etapa
      if (!isLast) {
        const arrowStartX = x + stepW + 0.7;
        const arrowEndX = x + stepW + arrowGap - 1.5;
        const arrowY = y + stepH / 2;

        doc.setDrawColor(...theme);
        doc.setFillColor(...theme);
        doc.setLineWidth(0.7);
        doc.line(arrowStartX, arrowY, arrowEndX, arrowY);
        doc.triangle(
          arrowEndX,
          arrowY - 1.8,
          arrowEndX + 2.2,
          arrowY,
          arrowEndX,
          arrowY + 1.8,
          'F'
        );
        doc.setLineWidth(0.2);
      }
    });

    y += stepH + 9;

    // --- GARANTIAS ---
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
      doc.text(doc.splitTextToSize(item.label, wCardW - 3), x + wCardW / 2, y + 19, {
        align: 'center',
      });
    });

    y += wCardH + 5.5;
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.6);
    const warrantyNote =
      'As garantias das baterias de lítio, inversores, microinversores e painéis solares são concedidas pelos fabricantes e seguem os prazos e condições estabelecidos por cada um.';
    doc.text(doc.splitTextToSize(warrantyNote, contentWidth), margin, y);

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
