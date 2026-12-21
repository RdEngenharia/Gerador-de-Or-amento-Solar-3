import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Trash2,
  Upload,
  CheckCircle2,
  Landmark,
  Cpu,
  BatteryCharging,
  LayoutTemplate,
} from 'lucide-react';
import { CompanyConfig, EquipmentPhotoOption } from '../types';

interface PhotosPageProps {
  config: CompanyConfig;
  onUpdate: (newConfig: Partial<CompanyConfig>) => void;
}

const MAX_ITEMS = 6;

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Falha ao ler imagem'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export default function PhotosPage({ config, onUpdate }: PhotosPageProps) {
  const [newInverterLabel, setNewInverterLabel] = useState('');
  const [newBatteryLabel, setNewBatteryLabel] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const bankImages = config.bankImages || [];
  const inverterGallery = config.inverterGallery || [];
  const batteryGallery = config.batteryGallery || [];

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleSingleFileChange = async (
    field: 'coverImage' | 'timelineImage' | 'warrantyImage' | 'logo' | 'panelImage' | 'inverterImage' | 'batteryImage',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      onUpdate({ [field]: dataUrl });
      showFeedback('Imagem atualizada com sucesso.');
    } catch {
      showFeedback('Não foi possível carregar a imagem.');
    }
  };

  const handleAddBankImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (bankImages.length >= MAX_ITEMS) {
      showFeedback(`Limite de ${MAX_ITEMS} imagens de bancos atingido.`);
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      onUpdate({ bankImages: [...bankImages, dataUrl] });
      showFeedback(`Banco adicionado (${bankImages.length + 1}/${MAX_ITEMS}).`);
    } catch {
      showFeedback('Não foi possível carregar a imagem do banco.');
    }
  };

  const handleRemoveBankImage = (index: number) => {
    const updated = bankImages.filter((_, idx) => idx !== index);
    onUpdate({ bankImages: updated });
  };

  const handleAddGalleryItem = async (
    target: 'inverter' | 'battery',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const currentList = target === 'inverter' ? inverterGallery : batteryGallery;
    if (currentList.length >= MAX_ITEMS) {
      showFeedback(
        `Limite de ${MAX_ITEMS} marcas/fotos de ${target === 'inverter' ? 'inversores' : 'baterias'} atingido.`
      );
      return;
    }

    const rawLabel = target === 'inverter' ? newInverterLabel : newBatteryLabel;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const label = (rawLabel.trim() || baseName || `Opção ${currentList.length + 1}`).slice(0, 40);

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const newItem: EquipmentPhotoOption = {
        id: `${target}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        label,
        image: dataUrl,
      };

      if (target === 'inverter') {
        onUpdate({
          inverterGallery: [...inverterGallery, newItem],
          inverterImage: config.inverterImage || dataUrl,
        });
        setNewInverterLabel('');
      } else {
        onUpdate({
          batteryGallery: [...batteryGallery, newItem],
          batteryImage: config.batteryImage || dataUrl,
        });
        setNewBatteryLabel('');
      }

      showFeedback(`"${label}" salvo na galeria.`);
    } catch {
      showFeedback('Não foi possível salvar a foto na galeria.');
    }
  };

  const handleSelectGalleryItem = (target: 'inverter' | 'battery', item: EquipmentPhotoOption) => {
    if (target === 'inverter') {
      onUpdate({ inverterImage: item.image });
      showFeedback(`Inversor ativo no PDF: ${item.label}`);
    } else {
      onUpdate({ batteryImage: item.image });
      showFeedback(`Bateria ativa no PDF: ${item.label}`);
    }
  };

  const handleRemoveGalleryItem = (target: 'inverter' | 'battery', id: string) => {
    if (target === 'inverter') {
      const removed = inverterGallery.find((item) => item.id === id);
      const updated = inverterGallery.filter((item) => item.id !== id);
      const nextActive =
        removed && config.inverterImage === removed.image
          ? updated[0]?.image || ''
          : config.inverterImage;
      onUpdate({ inverterGallery: updated, inverterImage: nextActive });
    } else {
      const removed = batteryGallery.find((item) => item.id === id);
      const updated = batteryGallery.filter((item) => item.id !== id);
      const nextActive =
        removed && config.batteryImage === removed.image
          ? updated[0]?.image || ''
          : config.batteryImage || '';
      onUpdate({ batteryGallery: updated, batteryImage: nextActive });
    }
  };

 const singleCards: Array<{
    field: 'coverImage' | 'pumpCoverImage' | 'timelineImage' | 'warrantyImage' | 'logo' | 'panelImage' | 'inverterImage' | 'batteryImage',
    title: string;
    subtitle: string;
    value?: string;
  }> = [
    {
      field: 'timelineImage',
      title: 'Linha do Tempo (1ª Folha)',
      subtitle: 'Arte ~180×42 mm (substitui os cards da linha do tempo)',
      value: config.timelineImage,
    },
    {
     field: 'warrantyImage',
      title: 'Garantias (1ª Folha)',
      subtitle: 'Arte ~180×30 mm (substitui os cards de garantias)',
      value: config.warrantyImage,
    },
    {
      field: 'pumpCoverImage',
      title: 'Capa Bombeamento (1ª Folha)',
      subtitle: 'Arte opcional para o topo da 1ª folha no modo Bombeamento Solar',
      value: config.pumpCoverImage,
    },
    {
      field: 'logo',
      title: 'Logotipo da Empresa',
      subtitle: 'Cabeçalho da 2ª página e dados da empresa',
      value: config.logo,
    },
    {
      field: 'panelImage',
      title: 'Painel Solar (Ativo)',
      subtitle: '1 imagem ativa no bloco técnico',
      value: config.panelImage,
    },
    {
      field: 'inverterImage',
      title: 'Inversor (Ativo)',
      subtitle: '1 imagem ativa no PDF (pode escolher abaixo)',
      value: config.inverterImage,
    },
    {
      field: 'batteryImage',
      title: 'Bateria de Lítio (Ativo)',
      subtitle: '1 imagem ativa no PDF híbrido (pode escolher abaixo)',
      value: config.batteryImage,
    },
  ]; 

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      {/* CAPA EXCLUSIVA DA 1ª FOLHA */}
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LayoutTemplate className="text-orange-600" size={22} />
            <div>
              <h2 className="text-xl font-black text-slate-800 uppercase italic border-l-8 border-orange-600 pl-4">
                Capa da 1ª Folha (Apresentação)
              </h2>
              <p className="text-xs text-slate-500 mt-1 pl-4">
                Quando preenchida, ocupa todo o topo da 1ª folha sem logo nem nome da empresa (a logo e os dados ficam na 2ª folha).
              </p>
            </div>
          </div>

          {feedback && (
            <div className="bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold px-4 py-2 rounded-xl">
              {feedback}
            </div>
          )}
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 space-y-1">
          <p className="font-bold uppercase text-[11px]">Recomendação de tamanho para caber certinho</p>
          <p>
            Proporção aproximada <strong>5:1</strong> (largura total da folha A4 por faixa do topo): ideal{' '}
            <strong>2480 × 496 px</strong> ou <strong>2100 × 420 px</strong>, mínimo <strong>1500 × 300 px</strong>.
            Prefira JPG ou PNG leve (até ~1 MB) e evite textos colados nas bordas.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="h-32 bg-white rounded-xl border border-dashed border-slate-300 flex items-center justify-center overflow-hidden p-2">
            {config.coverImage ? (
              <img
                src={config.coverImage}
                alt="Capa da 1ª folha"
                className="w-full h-full object-cover rounded-lg"
              />
            ) : (
              <span className="text-xs text-slate-400 italic">
                Nenhuma imagem de capa enviada (usará o cabeçalho padrão)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <label className="flex-1 flex items-center justify-center gap-2 bg-orange-600 text-white py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer hover:bg-orange-700 transition-colors">
              <Upload size={15} />
              {config.coverImage ? 'Trocar Capa' : 'Enviar Capa'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleSingleFileChange('coverImage', e)}
              />
            </label>

            {config.coverImage && (
              <button
                type="button"
                onClick={() => onUpdate({ coverImage: '' })}
                className="bg-red-50 text-red-600 p-3 rounded-xl hover:bg-red-600 hover:text-white transition-colors"
                title="Remover capa"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* IMAGENS ATIVAS (1 POR PRODUTO) */}
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
        <div className="flex items-center gap-3 mb-8">
          <ImageIcon className="text-orange-600" size={22} />
          <h2 className="text-2xl font-black text-slate-800 uppercase italic border-l-8 border-orange-600 pl-4">
            Fotos do PDF
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {singleCards.map((card) => (
            <div
              key={card.field}
              className="bg-slate-50 rounded-2xl p-6 border border-slate-200 flex flex-col justify-between gap-4"
            >
              <div>
                <h3 className="text-sm font-black text-slate-800 uppercase">{card.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{card.subtitle}</p>
              </div>

              <div className="h-36 bg-white rounded-xl border border-dashed border-slate-300 flex items-center justify-center overflow-hidden p-3">
                {card.value ? (
                  <img
                    src={card.value}
                    alt={card.title}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400 italic">Nenhuma imagem enviada</span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <label className="flex-1 flex items-center justify-center gap-2 bg-orange-600 text-white py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer hover:bg-orange-700 transition-colors">
                  <Upload size={15} />
                  {card.value ? 'Trocar Foto' : 'Enviar Foto'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSingleFileChange(card.field, e)}
                  />
                </label>

                {card.value && (
                  <button
                    type="button"
                    onClick={() => onUpdate({ [card.field]: '' })}
                    className="bg-red-50 text-red-600 p-3 rounded-xl hover:bg-red-600 hover:text-white transition-colors"
                    title={`Remover ${card.title}`}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* GALERIAS DE MARCAS: INVERSORES E BATERIAS (ATÉ 6 CADA, 1 ATIVA NO PDF) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* INVERSORES */}
        <div className="bg-white rounded-3xl p-7 shadow-xl border border-slate-100 space-y-5">
          <div className="flex items-center gap-2.5">
            <Cpu className="text-orange-600" size={20} />
            <div>
              <h3 className="text-base font-black text-slate-800 uppercase italic">
                Marcas de Inversores
              </h3>
              <p className="text-xs text-slate-500">
                Até {MAX_ITEMS} opções • Selecione qual vai para o PDF ({inverterGallery.length}/{MAX_ITEMS})
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newInverterLabel}
              onChange={(e) => setNewInverterLabel(e.target.value)}
              placeholder="Ex: Deye, Solis, Huawei..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
            />
            <label
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-colors ${
                inverterGallery.length >= MAX_ITEMS
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-slate-900 text-white hover:bg-orange-600 cursor-pointer'
              }`}
            >
              <Upload size={14} />
              Adicionar
              <input
                type="file"
                accept="image/*"
                disabled={inverterGallery.length >= MAX_ITEMS}
                className="hidden"
                onChange={(e) => handleAddGalleryItem('inverter', e)}
              />
            </label>
          </div>

          {inverterGallery.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-slate-200 rounded-2xl text-xs text-slate-400 italic">
              Nenhuma marca cadastrada na galeria de inversores.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {inverterGallery.map((item) => {
                const isSelected = config.inverterImage === item.image;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-3 border flex flex-col gap-2 transition-all ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/60 ring-2 ring-orange-200'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="h-20 bg-white rounded-xl border border-slate-100 flex items-center justify-center p-2 overflow-hidden">
                      <img src={item.image} alt={item.label} className="max-h-full max-w-full object-contain" />
                    </div>
                    <p className="text-[11px] font-bold text-slate-700 truncate" title={item.label}>
                      {item.label}
                    </p>
                    <div className="flex items-center gap-1.5 mt-auto">
                      <button
                        type="button"
                        onClick={() => handleSelectGalleryItem('inverter', item)}
                        className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10px] font-black uppercase transition-colors ${
                          isSelected
                            ? 'bg-orange-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:border-orange-500 hover:text-orange-600'
                        }`}
                      >
                        {isSelected && <CheckCircle2 size={12} />}
                        {isSelected ? 'Ativo' : 'Usar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveGalleryItem('inverter', item.id)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                        title="Remover da galeria"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* BATERIAS */}
        <div className="bg-white rounded-3xl p-7 shadow-xl border border-slate-100 space-y-5">
          <div className="flex items-center gap-2.5">
            <BatteryCharging className="text-orange-600" size={20} />
            <div>
              <h3 className="text-base font-black text-slate-800 uppercase italic">
                Marcas de Baterias
              </h3>
              <p className="text-xs text-slate-500">
                Até {MAX_ITEMS} opções • Selecione qual vai para o PDF ({batteryGallery.length}/{MAX_ITEMS})
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newBatteryLabel}
              onChange={(e) => setNewBatteryLabel(e.target.value)}
              placeholder="Ex: Pylontech, Felicity, Deye..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
            />
            <label
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-colors ${
                batteryGallery.length >= MAX_ITEMS
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-slate-900 text-white hover:bg-orange-600 cursor-pointer'
              }`}
            >
              <Upload size={14} />
              Adicionar
              <input
                type="file"
                accept="image/*"
                disabled={batteryGallery.length >= MAX_ITEMS}
                className="hidden"
                onChange={(e) => handleAddGalleryItem('battery', e)}
              />
            </label>
          </div>

          {batteryGallery.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-slate-200 rounded-2xl text-xs text-slate-400 italic">
              Nenhuma marca cadastrada na galeria de baterias.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {batteryGallery.map((item) => {
                const isSelected = (config.batteryImage || '') === item.image;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-3 border flex flex-col gap-2 transition-all ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/60 ring-2 ring-orange-200'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="h-20 bg-white rounded-xl border border-slate-100 flex items-center justify-center p-2 overflow-hidden">
                      <img src={item.image} alt={item.label} className="max-h-full max-w-full object-contain" />
                    </div>
                    <p className="text-[11px] font-bold text-slate-700 truncate" title={item.label}>
                      {item.label}
                    </p>
                    <div className="flex items-center gap-1.5 mt-auto">
                      <button
                        type="button"
                        onClick={() => handleSelectGalleryItem('battery', item)}
                        className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10px] font-black uppercase transition-colors ${
                          isSelected
                            ? 'bg-orange-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:border-orange-500 hover:text-orange-600'
                        }`}
                      >
                        {isSelected && <CheckCircle2 size={12} />}
                        {isSelected ? 'Ativo' : 'Usar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveGalleryItem('battery', item.id)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                        title="Remover da galeria"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* BANCOS DO FINANCIAMENTO (ATÉ 6 IMAGENS, TODAS VÃO PARA O PDF EM TAMANHO REDUZIDO) */}
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Landmark className="text-orange-600" size={22} />
            <div>
              <h3 className="text-xl font-black text-slate-800 uppercase italic">
                Bancos no Financiamento
              </h3>
              <p className="text-xs text-slate-500">
                Adicione uma por uma, quantas quiser até {MAX_ITEMS} imagens. No PDF elas aparecem menores que os equipamentos ({bankImages.length}/{MAX_ITEMS}).
              </p>
            </div>
          </div>

          <label
            className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-colors ${
              bankImages.length >= MAX_ITEMS
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-orange-600 text-white hover:bg-orange-700 cursor-pointer'
            }`}
          >
            <Upload size={15} />
            {bankImages.length >= MAX_ITEMS ? `Limite (${MAX_ITEMS}/6)` : 'Adicionar Banco'}
            <input
              type="file"
              accept="image/*"
              disabled={bankImages.length >= MAX_ITEMS}
              className="hidden"
              onChange={handleAddBankImage}
            />
          </label>
        </div>

        {bankImages.length === 0 ? (
          <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-2xl text-xs text-slate-400 italic">
            Nenhuma imagem de banco adicionada.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {bankImages.map((img, index) => (
              <div
                key={`bank-${index}`}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-col gap-2.5"
              >
                <div className="h-16 bg-white rounded-xl border border-slate-100 flex items-center justify-center p-2 overflow-hidden">
                  <img src={img} alt={`Banco ${index + 1}`} className="max-h-full max-w-full object-contain" />
                </div>
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                  <span>Banco {index + 1}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBankImage(index)}
                    className="text-red-500 hover:text-red-700 p-1 rounded"
                    title={`Remover Banco ${index + 1}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
