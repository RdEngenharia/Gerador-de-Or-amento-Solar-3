import React from 'react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { CompanyConfig } from '../types';

interface PhotosPageProps {
  config: CompanyConfig;
  onUpdate: (newConfig: Partial<CompanyConfig>) => void;
}

export default function PhotosPage({ config, onUpdate }: PhotosPageProps) {
  const handleFileChange = (
    field: 'logo' | 'panelImage' | 'inverterImage' | 'batteryImage',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdate({ [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const cards: Array<{
    field: 'logo' | 'panelImage' | 'inverterImage' | 'batteryImage';
    title: string;
    subtitle: string;
    value?: string;
  }> = [
    {
      field: 'logo',
      title: 'Logotipo da Empresa',
      subtitle: 'Cabeçalho e capa da proposta',
      value: config.logo,
    },
    {
      field: 'panelImage',
      title: 'Painel Solar',
      subtitle: 'Bloco de engenharia e equipamentos',
      value: config.panelImage,
    },
    {
      field: 'inverterImage',
      title: 'Inversor',
      subtitle: 'Bloco de engenharia e equipamentos',
      value: config.inverterImage,
    },
    {
      field: 'batteryImage',
      title: 'Bateria de Lítio',
      subtitle: 'Exibida nos orçamentos híbridos',
      value: config.batteryImage,
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
        <div className="flex items-center gap-3 mb-8">
          <ImageIcon className="text-orange-600" size={22} />
          <h2 className="text-2xl font-black text-slate-800 uppercase italic border-l-8 border-orange-600 pl-4">
            Fotos do PDF
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cards.map((card) => (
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
                    onChange={(e) => handleFileChange(card.field, e)}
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
    </div>
  );
}
