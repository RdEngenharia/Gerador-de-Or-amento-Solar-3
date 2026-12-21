import React from 'react';
import { paineisPadrao } from '../lib/constants';

export interface PumpFormData {
  pumpPanelBrand: string;
  pumpPanelPower: string;
  pumpPanelQty?: string;
  pumpBrand: string;
  pumpPower: string;
  pumpHeadMeters: string;
  dailyWaterLiters: string;
  pumpKitImage?: string;
  pumpCashValue: number;
  formattedPumpCashValue: string;
  cardInstallments: number;
  cardFeePercent: number;
}

interface PumpFieldsSectionProps {
  data: PumpFormData;
  companyPumpImage?: string;
  totalInvest: number;
  cardInstallmentValue: number;
  onChange: (patch: Partial<PumpFormData>) => void;
  onCurrencyInput: (
    val: string,
    setterValue: (v: number) => void,
    setterFormatted: (v: string) => void
  ) => void;
  formatCurrency: (v: number) => string;
}

export default function PumpFieldsSection({
  data,
  companyPumpImage,
  totalInvest,
  cardInstallmentValue,
  onChange,
  onCurrencyInput,
  formatCurrency,
}: PumpFieldsSectionProps) {
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ pumpKitImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const activePhoto = data.pumpKitImage || companyPumpImage || '';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Placa — Marca</label>
          <select
            value={data.pumpPanelBrand}
            onChange={(e) => onChange({ pumpPanelBrand: e.target.value })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
          >
            {paineisPadrao.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Placa — Potência (Wp)</label>
          <input
            type="text"
            value={data.pumpPanelPower}
            onChange={(e) => onChange({ pumpPanelPower: e.target.value })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
            placeholder="Ex: 575"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Qtd. de Placas (opcional)</label>
          <input
            type="text"
            value={data.pumpPanelQty || ''}
            onChange={(e) => onChange({ pumpPanelQty: e.target.value })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
            placeholder="Ex: 2"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Bomba — Marca</label>
          <input
            type="text"
            value={data.pumpBrand}
            onChange={(e) => onChange({ pumpBrand: e.target.value })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
            placeholder="Ex: Fortlev"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Bomba — Potência</label>
          <input
            type="text"
            value={data.pumpPower}
            onChange={(e) => onChange({ pumpPower: e.target.value })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
            placeholder="Ex: 750 W ou 1 CV"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Altura Manométrica (m)</label>
          <input
            type="text"
            value={data.pumpHeadMeters}
            onChange={(e) => onChange({ pumpHeadMeters: e.target.value })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
            placeholder="Ex: 45"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Água por Dia (L/dia)</label>
          <input
            type="text"
            value={data.dailyWaterLiters}
            onChange={(e) => onChange({ dailyWaterLiters: e.target.value })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
            placeholder="Ex: 10000"
          />
        </div>

        <div className="md:col-span-2 p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {activePhoto ? (
              <img
                src={activePhoto}
                alt="Kit de Bombeamento"
                className="w-16 h-16 object-contain bg-white rounded-xl border border-slate-200 p-1"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-400 text-center px-1">
                Sem foto
              </div>
            )}
            <div>
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                Foto do Kit (2.ª folha do PDF)
              </p>
              <p className="text-[11px] text-slate-400">
                {data.pumpKitImage
                  ? 'Foto específica deste orçamento anexada.'
                  : companyPumpImage
                  ? 'A utilizar foto padrão da página de fotos.'
                  : 'Anexe 1 foto para aparecer na 2.ª folha.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="cursor-pointer bg-white border border-slate-200 hover:border-orange-500 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors">
              Escolher foto
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
            {data.pumpKitImage && (
              <button
                type="button"
                onClick={() => onChange({ pumpKitImage: '' })}
                className="text-xs font-bold text-red-500 hover:underline px-2"
              >
                Remover
              </button>
            )}
          </div>
        </div>

        <div className="md:col-span-2 lg:col-span-3 space-y-1">
          <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">
            Valor Total à Vista (Kit + Instalação dos Equipamentos)
          </label>
          <input
            type="text"
            value={data.formattedPumpCashValue}
            onChange={(e) =>
              onCurrencyInput(
                e.target.value,
                (v) => onChange({ pumpCashValue: v }),
                (f) => onChange({ formattedPumpCashValue: f })
              )
            }
            className="w-full p-5 bg-orange-50 border-2 border-orange-100 rounded-2xl text-2xl font-black text-orange-600 outline-none focus:border-orange-500"
            placeholder="R$ 0,00"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Cartão de Crédito (Parcelas)</label>
          <select
            value={data.cardInstallments}
            onChange={(e) => onChange({ cardInstallments: Number(e.target.value) })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
          >
            <option value={1}>À vista / 1x</option>
            {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
              <option key={n} value={n}>
                {n}x no cartão
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">
            Acréscimo / Encargos Estimados (%)
          </label>
          <input
            type="number"
            step="0.1"
            min={0}
            value={data.cardFeePercent}
            onChange={(e) => onChange({ cardFeePercent: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
            placeholder="Ex: 0 ou 12.5"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Simulação Cartão</label>
          <div className="w-full p-4 bg-slate-900 text-white rounded-2xl font-black text-sm flex items-center justify-between">
            <span>{data.cardInstallments > 1 ? `${data.cardInstallments}x` : 'À vista'}</span>
            <span>
              {data.cardInstallments > 1
                ? `${formatCurrency(cardInstallmentValue)}/mês`
                : formatCurrency(totalInvest)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
        <p className="font-black uppercase text-[11px]">Escopo do orçamento e medição em campo</p>
        <p>
          <strong>Incluso no kit:</strong> placas, bomba/controlador do conjunto e instalação dos equipamentos.{' '}
          <strong>Não incluso:</strong> canos, conexões e cabos elétricos (dependem de medição no local).
        </p>
      </div>
    </div>
  );
}
