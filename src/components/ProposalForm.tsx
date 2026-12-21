import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Zap,
  HardHat,
  MapPin,
  Plus,
  Trash2,
  FileDown,
  Info,
  Layers,
  Sun,
  Sparkles,
  RefreshCcw,
  BatteryCharging,
  Droplets,
} from 'lucide-react';
import { CompanyConfig, CompensationUnit, SystemType } from '../types';
import { hspCapitais, inversoresPadrao, paineisPadrao, tiposSistema, bateriasPadrao } from '../lib/constants';
import { analyzeEnergyConsumption } from '../services/gemini';
import { generateProposalPDF } from '../lib/proposalPdf';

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

interface ProposalFormProps {
  companyConfig: CompanyConfig;
}

export default function ProposalForm({ companyConfig }: ProposalFormProps) {
  const [clientName, setClientName] = useState('');
  const [clientDoc, setClientDoc] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [ugContract, setUgContract] = useState('');
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().split('T')[0]);

  const [consumptionType, setConsumptionType] = useState<'media' | 'individual'>('media');
  const [avgConsumption, setAvgConsumption] = useState('');
  const [monthlyConsumptions, setMonthlyConsumptions] = useState<string[]>(Array(12).fill(''));
  const [simultaneity, setSimultaneity] = useState(0.3);
  const [compensationUnits, setCompensationUnits] = useState<CompensationUnit[]>([]);

  const [systemType, setSystemType] = useState<SystemType>('On-Grid');
  const [cityHsp, setCityHsp] = useState(5.22);
  const [inverterBrand, setInverterBrand] = useState(inversoresPadrao[0]);
  const [inverterPower, setInverterPower] = useState('5');
  const [manualInverter, setManualInverter] = useState('');
  const [inverterWarranty, setInverterWarranty] = useState('10');
  const [panelBrand, setPanelBrand] = useState(paineisPadrao[0]);
  const [manualPanel, setManualPanel] = useState('');
  const [panelPower, setPanelPower] = useState(575);

  const [pumpData, setPumpData] = useState<PumpFormData>({
    pumpPanelBrand: paineisPadrao[0],
    pumpPanelPower: '575',
    pumpPanelQty: '',
    pumpBrand: 'Fortlev',
    pumpPower: '750 W',
    pumpHeadMeters: '',
    dailyWaterLiters: '',
    pumpKitImage: '',
    pumpCashValue: 0,
    formattedPumpCashValue: '',
    cardInstallments: 1,
    cardFeePercent: 0,
  });

  const inverterGallery = (companyConfig.inverterGallery || []).slice(0, 6);
  const batteryGallery = (companyConfig.batteryGallery || []).slice(0, 6);
  const bankImages = (companyConfig.bankImages || []).slice(0, 6);

  const [selectedInverterPhoto, setSelectedInverterPhoto] = useState<string>(companyConfig.inverterImage || '');
  const [selectedBatteryPhoto, setSelectedBatteryPhoto] = useState<string>(companyConfig.batteryImage || '');

  useEffect(() => {
    setSelectedInverterPhoto(companyConfig.inverterImage || '');
  }, [companyConfig.inverterImage]);

  useEffect(() => {
    setSelectedBatteryPhoto(companyConfig.batteryImage || '');
  }, [companyConfig.batteryImage]);

  const [batteryBrand, setBatteryBrand] = useState(bateriasPadrao[0]);
  const [batteryCapacityKwh, setBatteryCapacityKwh] = useState('5.0');
  const [batteryQty, setBatteryQty] = useState(1);
  const [batteryValue, setBatteryValue] = useState(0);
  const [formattedBatteryValue, setFormattedBatteryValue] = useState('');

  const [overrideQtdP, setOverrideQtdP] = useState('');
  const [calculatedQtdP, setCalculatedQtdP] = useState<number | null>(null);
  const [kitValue, setKitValue] = useState(0);
  const [formattedKitValue, setFormattedKitValue] = useState('');
  const [laborValue, setLaborValue] = useState(0);
  const [formattedLaborValue, setFormattedLaborValue] = useState('');

  const [cardInstallments, setCardInstallments] = useState<number>(1);
  const [cardFeePercent, setCardFeePercent] = useState<number>(0);

  const isHybrid = systemType === 'Híbrido';
  const isPump = systemType === 'Bombeamento Solar';
  const totalInvest = isPump ? pumpData.pumpCashValue : kitValue + laborValue + (isHybrid ? batteryValue : 0);

  const activeInstallments = isPump ? pumpData.cardInstallments : cardInstallments;
  const activeFeePercent = isPump ? pumpData.cardFeePercent : cardFeePercent;
  const cardTotalInvest = activeInstallments > 1 ? totalInvest * (1 + activeFeePercent / 100) : totalInvest;
  const cardInstallmentValue = cardTotalInvest / Math.max(1, activeInstallments);

  const financingCoeff = { 24: 0.076, 36: 0.059, 48: 0.051, 60: 0.034 };

  const chartCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    if (isPump) return setCalculatedQtdP(null);
    const pot = parseFloat(panelPower.toString() || '0');
    if (pot <= 0) return setCalculatedQtdP(null);

    let mediaUG = 0;
    if (consumptionType === 'media') {
      mediaUG = parseFloat(avgConsumption || '0');
    } else {
      const valid = monthlyConsumptions.map((v) => parseFloat(v || '0')).filter((v) => v > 0);
      if (valid.length > 0) mediaUG = valid.reduce((a, b) => a + b, 0) / valid.length;
    }

    const totalComp = compensationUnits.reduce((acc, u) => acc + (parseFloat(u.consumption) || 0), 0);
    const totalNec = mediaUG + totalComp;
    if (totalNec <= 0) return setCalculatedQtdP(null);

    const kwpNec = totalNec / 30 / (cityHsp * 0.8);
    setCalculatedQtdP(Math.ceil((kwpNec * 1000) / pot));
  }, [isPump, consumptionType, avgConsumption, monthlyConsumptions, panelPower, cityHsp, compensationUnits]);

  const formatCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const handleCurrencyInput = (
    val: string,
    setterValue: (v: number) => void,
    setterFormatted: (v: string) => void
  ) => {
    const numeric = val.replace(/\D/g, '');
    const num = numeric ? parseInt(numeric, 10) / 100 : 0;
    setterValue(num);
    setterFormatted(num === 0 ? '' : formatCurrency(num));
  };

  const patchPump = (patch: Partial<PumpFormData>) => {
    setPumpData((prev) => ({ ...prev, ...patch }));
  };

  const handlePumpPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        patchPump({ pumpKitImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGeneratePDF = async () => {
    setIsGenerating(true);
    try {
      await generateProposalPDF({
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
        cardInstallments: activeInstallments,
        cardInstallmentValue,
        cardTotalInvest,
        financingCoeff,
        aiAnalysis,
        pumpData,
        chartCanvas: chartCanvasRef.current,
        formatCurrency,
      });
    } catch (error) {
      console.error(error);
      alert('Erro ao gerar PDF. Verifique os dados.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAIAnalysis = async () => {
    setIsAnalyzing(true);
    const result = await analyzeEnergyConsumption({
      clientCity: hspCapitais.find((c) => c.hsp === cityHsp)?.capital || 'Desconhecida',
      avgConsumption: Number(avgConsumption) || 0,
      monthlyConsumptions: monthlyConsumptions.map((v) => Number(v) || 0),
      panelPower: Number(panelPower),
      inverterBrand,
    });
    setAiAnalysis(result);
    setIsAnalyzing(false);
  };

  const companyPumpImage = companyConfig.pumpKitImage || companyConfig.pumpImage || '';
  const activePumpPhoto = pumpData.pumpKitImage || companyPumpImage;

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tighter uppercase italic">Novo Orçamento</h2>
          <p className="text-slate-400 text-sm font-medium">Preencha os dados abaixo para gerar a proposta técnica.</p>
        </div>
        <button
          type="button"
          onClick={handleGeneratePDF}
          disabled={isGenerating}
          className="flex items-center gap-2 bg-orange-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-orange-700 transition-all shadow-xl shadow-orange-900/20 active:scale-95 disabled:bg-slate-400"
        >
          {isGenerating ? 'Processando...' : <><FileDown size={18} /> Gerar Proposta PDF</>}
        </button>
      </div>

      {/* PERFIL DO CLIENTE */}
      <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="md:col-span-2 flex items-center gap-2 mb-2">
          <Users className="text-orange-600" size={18} />
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Perfil do Cliente</span>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Nome Completo</label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-orange-500 outline-none transition-all font-bold"
            placeholder="Ex: João Silva"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">CPF / CNPJ</label>
          <input
            type="text"
            value={clientDoc}
            onChange={(e) => setClientDoc(e.target.value)}
            className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-orange-500 outline-none transition-all font-bold"
            placeholder="000.000.000-00"
          />
        </div>

        <div className="md:col-span-2 space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Endereço da Instalação</label>
          <div className="relative">
            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
            <input
              type="text"
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              className="w-full p-4 pl-12 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-orange-500 outline-none transition-all font-bold"
              placeholder="Rua, Número, Bairro, Cidade - UF"
            />
          </div>
        </div>
      </div>

      {/* SELEÇÃO DE SISTEMA */}
      <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 uppercase tracking-[0.2em]">
          <div className="flex items-center gap-2">
            {isPump ? <Droplets className="text-orange-600" size={18} /> : <HardHat className="text-orange-600" size={18} />}
            <span className="text-[10px] font-black text-slate-400">
              {isPump ? 'Bombeamento Solar' : 'Engenharia e Equipamentos'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-1 rounded-xl">
            {tiposSistema.map((tipo) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setSystemType(tipo)}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black transition-all ${
                  systemType === tipo ? 'bg-orange-600 text-white shadow-md' : 'text-slate-400 hover:text-orange-600'
                }`}
              >
                {tipo}
              </button>
            ))}
          </div>
        </div>

        {isPump ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Placa — Marca</label>
                <select
                  value={pumpData.pumpPanelBrand}
                  onChange={(e) => patchPump({ pumpPanelBrand: e.target.value })}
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
                  value={pumpData.pumpPanelPower}
                  onChange={(e) => patchPump({ pumpPanelPower: e.target.value })}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: 575"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Qtd. de Placas (opcional)</label>
                <input
                  type="text"
                  value={pumpData.pumpPanelQty || ''}
                  onChange={(e) => patchPump({ pumpPanelQty: e.target.value })}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: 2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Bomba — Marca</label>
                <input
                  type="text"
                  value={pumpData.pumpBrand}
                  onChange={(e) => patchPump({ pumpBrand: e.target.value })}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: Fortlev"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Bomba — Potência</label>
                <input
                  type="text"
                  value={pumpData.pumpPower}
                  onChange={(e) => patchPump({ pumpPower: e.target.value })}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: 750 W ou 1 CV"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Altura Manométrica (m)</label>
                <input
                  type="text"
                  value={pumpData.pumpHeadMeters}
                  onChange={(e) => patchPump({ pumpHeadMeters: e.target.value })}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: 45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Água por Dia (L/dia)</label>
                <input
                  type="text"
                  value={pumpData.dailyWaterLiters}
                  onChange={(e) => patchPump({ dailyWaterLiters: e.target.value })}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: 10000"
                />
              </div>

              <div className="md:col-span-2 p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {activePumpPhoto ? (
                    <img
                      src={activePumpPhoto}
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
                      {pumpData.pumpKitImage
                        ? 'Foto específica deste orçamento anexada.'
                        : companyPumpImage
                        ? 'Usando foto padrão da página de fotos.'
                        : 'Anexe 1 foto para aparecer na 2.ª folha.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <label className="cursor-pointer bg-white border border-slate-200 hover:border-orange-500 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors">
                    Escolher foto
                    <input type="file" accept="image/*" onChange={handlePumpPhotoUpload} className="hidden" />
                  </label>
                  {pumpData.pumpKitImage && (
                    <button
                      type="button"
                      onClick={() => patchPump({ pumpKitImage: '' })}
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
                  value={pumpData.formattedPumpCashValue}
                  onChange={(e) =>
                    handleCurrencyInput(
                      e.target.value,
                      (v) => patchPump({ pumpCashValue: v }),
                      (f) => patchPump({ formattedPumpCashValue: f })
                    )
                  }
                  className="w-full p-5 bg-orange-50 border-2 border-orange-100 rounded-2xl text-2xl font-black text-orange-600 outline-none focus:border-orange-500"
                  placeholder="R$ 0,00"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Cartão de Crédito (Parcelas)</label>
                <select
                  value={pumpData.cardInstallments}
                  onChange={(e) => patchPump({ cardInstallments: Number(e.target.value) })}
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
                  value={pumpData.cardFeePercent}
                  onChange={(e) => patchPump({ cardFeePercent: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: 0 ou 12.5"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Simulação Cartão</label>
                <div className="w-full p-4 bg-slate-900 text-white rounded-2xl font-black text-sm flex items-center justify-between">
                  <span>{pumpData.cardInstallments > 1 ? `${pumpData.cardInstallments}x` : 'À vista'}</span>
                  <span>
                    {pumpData.cardInstallments > 1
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
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
                  <div className="flex items-center gap-2">
                    <Zap className="text-orange-600" size={18} />
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Unidade Geradora (UG)</span>
                  </div>

                  <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-xl">
                    <span className="text-[8px] font-black text-slate-400 uppercase ml-2 mr-1">Simultaneidade:</span>
                    {[0.3, 0.5, 0.7].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSimultaneity(val)}
                        className={`px-3 py-1.5 rounded-lg text-[9px] font-black transition-all ${
                          simultaneity === val ? 'bg-orange-600 text-white shadow-md' : 'text-slate-400 hover:text-orange-600'
                        }`}
                      >
                        {val * 100}%
                      </button>
                    ))}
                  </div>

                  <select
                    value={consumptionType}
                    onChange={(e) => setConsumptionType(e.target.value as 'media' | 'individual')}
                    className="bg-slate-100 px-4 py-2 rounded-xl text-[10px] font-black uppercase outline-none"
                  >
                    <option value="media">Média Mensal</option>
                    <option value="individual">Consumo 12 Meses</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-2 mb-1 block">Conta Contrato / UC</label>
                    <input
                      type="text"
                      value={ugContract}
                      onChange={(e) => setUgContract(e.target.value)}
                      className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none font-bold"
                    />
                  </div>

                  {consumptionType === 'media' ? (
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2 mb-1 block">Média de Consumo (kWh)</label>
                      <input
                        type="number"
                        value={avgConsumption}
                        onChange={(e) => setAvgConsumption(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none font-black text-orange-600 text-xl"
                        placeholder="0"
                      />
                    </div>
                  ) : (
                    <div className="md:col-span-2 grid grid-cols-4 md:grid-cols-6 gap-3 pt-2">
                      {monthlyConsumptions.map((val, i) => (
                        <div key={i}>
                          <label className="text-[8px] font-black text-slate-300 uppercase block text-center mb-1">Mês {i + 1}</label>
                          <input
                            type="number"
                            value={val}
                            onChange={(e) => {
                              const newVals = [...monthlyConsumptions];
                              newVals[i] = e.target.value;
                              setMonthlyConsumptions(newVals);
                            }}
                            className="w-full p-2 bg-slate-50 border border-slate-100 rounded-lg text-center font-bold text-xs outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-10 pt-8 border-t border-slate-100">
                  <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-2">
                      <Layers className="text-orange-600" size={16} />
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Unidades de Rateio</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCompensationUnits([
                          ...compensationUnits,
                          { id: Math.random().toString(), contractNumber: '', consumption: '' },
                        ])
                      }
                      className="text-[10px] font-black text-orange-600 flex items-center gap-1 hover:underline"
                    >
                      <Plus size={14} /> ADICIONAR UNIDADE
                    </button>
                  </div>

                  <div className="space-y-4">
                    {compensationUnits.map((unit) => (
                      <div key={unit.id} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end bg-slate-50 p-4 rounded-2xl">
                        <div className="md:col-span-2">
                          <label className="text-[8px] font-black text-slate-400 uppercase block mb-1">Conta Contrato</label>
                          <input
                            type="text"
                            value={unit.contractNumber}
                            onChange={(e) =>
                              setCompensationUnits((prev) =>
                                prev.map((u) => (u.id === unit.id ? { ...u, contractNumber: e.target.value } : u))
                              )
                            }
                            className="w-full p-2 rounded-lg border-none shadow-sm text-sm"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-[8px] font-black text-slate-400 uppercase block mb-1">Consumo (kWh)</label>
                          <input
                            type="number"
                            value={unit.consumption}
                            onChange={(e) =>
                              setCompensationUnits((prev) =>
                                prev.map((u) => (u.id === unit.id ? { ...u, consumption: e.target.value } : u))
                              )
                            }
                            className="w-full p-2 rounded-lg border-none shadow-sm text-sm"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setCompensationUnits((prev) => prev.filter((u) => u.id !== unit.id))}
                          className="bg-red-50 text-red-500 p-2 rounded-lg flex justify-center hover:bg-red-500 hover:text-white transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                    {compensationUnits.length === 0 && (
                      <div className="text-center py-6 border-2 border-dashed border-slate-100 rounded-2xl">
                        <p className="text-xs text-slate-300 font-medium italic">Nenhuma unidade de rateio vinculada</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden">
                <Sun className="absolute -top-10 -right-10 text-orange-600 opacity-20" size={200} />
                <div className="relative z-10">
                  <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em]">Resumo Técnico</span>
                  <h3 className="text-2xl font-black mt-2 mb-10 leading-none">
                    Dimensionamento
                    <br />
                    Sugerido
                  </h3>

                  <div className="space-y-8">
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-slate-400 font-bold">kWp Necessário</span>
                      <span className="text-xl font-black text-orange-500">
                        {calculatedQtdP ? ((calculatedQtdP * panelPower) / 1000).toFixed(2) : '0.00'} kWp
                      </span>
                    </div>

                    <div className="bg-slate-800/50 p-6 rounded-3xl border border-slate-700">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Painéis Sugeridos</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-5xl font-black">{calculatedQtdP || 0}</span>
                        <span className="text-xs font-bold text-slate-400 uppercase">Módulos</span>
                      </div>
                      <p className="text-[10px] font-medium text-slate-400 mt-2 italic">
                        Baseado em HSP {cityHsp} para {panelPower}Wp
                      </p>
                    </div>

                    <div className="bg-orange-600 p-6 rounded-3xl">
                      <p className="text-[10px] font-bold text-orange-200 uppercase tracking-widest mb-1 text-center">
                        Produção Estimada
                      </p>
                      <p className="text-3xl font-black text-center">
                        ~{' '}
                        {calculatedQtdP ? ((calculatedQtdP * panelPower * cityHsp * 30 * 0.8) / 1000).toFixed(0) : '0'}{' '}
                        <span className="text-sm">kWh/mês</span>
                      </p>
                    </div>

                    {totalInvest > 0 && (
                      <div className="bg-slate-800/80 p-6 rounded-3xl border border-slate-700">
                        <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1 text-center">
                          Payback Estimado
                        </p>
                        <p className="text-4xl font-black text-white text-center">
                          {(() => {
                            const tariff = 0.95;
                            const totalMonthlyCons =
                              consumptionType === 'media'
                                ? parseFloat(avgConsumption || '0')
                                : monthlyConsumptions.reduce((a, b) => Number(a) + Number(b), 0) / 12;
                            const totalCompCons = compensationUnits.reduce(
                              (acc, u) => acc + (parseFloat(u.consumption) || 0),
                              0
                            );
                            const totalSystemCons = totalMonthlyCons + totalCompCons;

                            const currentMonthlyBill = totalSystemCons * tariff;
                            const injetadoUG =
                              (consumptionType === 'media'
                                ? parseFloat(avgConsumption || '0')
                                : monthlyConsumptions.reduce((a, b) => Number(a) + Number(b), 0) / 12) *
                              (1 - simultaneity);
                            const fUG = Math.max(50, injetadoUG * 0.22);
                            const fRateio = compensationUnits.reduce(
                              (acc, u) => acc + Math.max(50, (parseFloat(u.consumption) || 0) * 0.22),
                              0
                            );

                            const savings = currentMonthlyBill - (fUG + fRateio);
                            return savings > 0 ? (totalInvest / savings / 12).toFixed(1) : '0';
                          })()}{' '}
                          <span className="text-sm text-slate-400 font-bold uppercase">Anos</span>
                        </p>
                      </div>
                    )}

                    <div className="mt-8 pt-6 border-t border-slate-700">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Sparkles className="text-orange-400" size={16} />
                          <span className="text-[10px] font-black uppercase text-slate-300 tracking-wider">Assistente IA</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleAIAnalysis}
                          disabled={isAnalyzing}
                          className="bg-slate-800 hover:bg-slate-700 text-white p-2 rounded-xl transition-all active:scale-95 disabled:opacity-50"
                          title="Analisar com IA"
                        >
                          <RefreshCcw size={14} className={isAnalyzing ? 'animate-spin' : ''} />
                        </button>
                      </div>

                      {aiAnalysis ? (
                        <div className="bg-slate-800/80 p-4 rounded-2xl text-[10px] leading-relaxed text-slate-300 font-medium italic animate-in fade-in zoom-in duration-300">
                          {aiAnalysis}
                        </div>
                      ) : (
                        <p className="text-[9px] text-slate-500 italic text-center">
                          Clique em analisar para obter recomendações técnicas inteligentes.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Cidade Base (HSP)</label>
                <select
                  value={cityHsp}
                  onChange={(e) => setCityHsp(Number(e.target.value))}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                >
                  {hspCapitais.map((c) => (
                    <option key={c.capital} value={c.hsp}>
                      {c.capital} ({c.hsp})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Marca Inversor</label>
                <select
                  value={inverterBrand}
                  onChange={(e) => setInverterBrand(e.target.value)}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                >
                  {inversoresPadrao.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Potência Inversor (kW)</label>
                <input
                  type="number"
                  step="0.5"
                  value={inverterPower}
                  onChange={(e) => setInverterPower(e.target.value)}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  placeholder="Ex: 5"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Marca Painel</label>
                <select
                  value={panelBrand}
                  onChange={(e) => setPanelBrand(e.target.value)}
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
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Potência Painel (W)</label>
                <input
                  type="number"
                  value={panelPower}
                  onChange={(e) => setPanelPower(Number(e.target.value))}
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                />
              </div>
            </div>

            {inverterGallery.length > 0 && (
              <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Foto do Inversor no PDF (1 selecionada)
                  </span>
                  <span className="text-[10px] text-slate-400">{inverterGallery.length}/6 na galeria</span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {inverterGallery.map((item) => {
                    const active = selectedInverterPhoto === item.image;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedInverterPhoto(item.image)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                          active
                            ? 'border-orange-600 bg-orange-50 text-orange-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-orange-400'
                        }`}
                      >
                        <img src={item.image} alt={item.label} className="w-6 h-6 object-contain" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isHybrid && (
              <div className="mt-6 p-6 bg-orange-50/70 border-2 border-orange-100 rounded-3xl space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="md:col-span-2 lg:col-span-4 flex items-center gap-2">
                    <BatteryCharging className="text-orange-600" size={18} />
                    <span className="text-[10px] font-black text-orange-700 uppercase tracking-[0.2em]">
                      Banco de Baterias (Sistema Híbrido)
                    </span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-2">Marca Bateria</label>
                    <select
                      value={batteryBrand}
                      onChange={(e) => setBatteryBrand(e.target.value)}
                      className="w-full p-4 bg-white border-2 border-orange-100 rounded-2xl font-bold outline-none"
                    >
                      {bateriasPadrao.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-2">Capacidade (kWh)</label>
                    <input
                      type="text"
                      value={batteryCapacityKwh}
                      onChange={(e) => setBatteryCapacityKwh(e.target.value)}
                      className="w-full p-4 bg-white border-2 border-orange-100 rounded-2xl font-bold outline-none"
                      placeholder="Ex: 5.0"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-2">Quantidade</label>
                    <input
                      type="number"
                      min={1}
                      value={batteryQty}
                      onChange={(e) => setBatteryQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full p-4 bg-white border-2 border-orange-100 rounded-2xl font-bold outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-2">Valor Baterias (R$)</label>
                    <input
                      type="text"
                      value={formattedBatteryValue}
                      onChange={(e) => handleCurrencyInput(e.target.value, setBatteryValue, setFormattedBatteryValue)}
                      className="w-full p-4 bg-white border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                      placeholder="R$ 0,00"
                    />
                  </div>
                </div>

                {batteryGallery.length > 0 && (
                  <div className="pt-3 border-t border-orange-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-orange-700 uppercase tracking-widest">
                        Foto da Bateria no PDF (1 selecionada)
                      </span>
                      <span className="text-[10px] text-orange-600/80">{batteryGallery.length}/6 na galeria</span>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {batteryGallery.map((item) => {
                        const active = selectedBatteryPhoto === item.image;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedBatteryPhoto(item.image)}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                              active
                                ? 'border-orange-600 bg-orange-600 text-white'
                                : 'border-orange-200 bg-white text-slate-700 hover:border-orange-500'
                            }`}
                          >
                            <img
                              src={item.image}
                              alt={item.label}
                              className="w-6 h-6 object-contain bg-white rounded p-0.5"
                            />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-8 flex flex-col md:flex-row gap-4 items-center">
              <div className="w-full md:w-1/3">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase ml-2 mb-1">
                  Definir Quantidade Manualmente <Info size={12} className="text-blue-500" />
                </label>
                <input
                  type="number"
                  value={overrideQtdP}
                  onChange={(e) => setOverrideQtdP(e.target.value)}
                  placeholder={`Automático: ${calculatedQtdP || 0}`}
                  className="w-full p-4 bg-orange-50 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                />
              </div>
              <div className="hidden md:block flex-grow">
                <p className="text-[10px] text-slate-400 uppercase font-black italic tracking-widest text-right">
                  Kit Solar RD PRÓ - Garantia de Desempenho e Tecnologia
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
              <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 space-y-6">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-4">
                  Composição de Preços
                </span>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2 italic">
                    Valor do Kit (Equipamentos + Instalação)
                  </label>
                  <input
                    type="text"
                    value={formattedKitValue}
                    onChange={(e) => handleCurrencyInput(e.target.value, setKitValue, setFormattedKitValue)}
                    className="w-full p-5 bg-slate-50 border-2 border-slate-100 rounded-2xl text-2xl font-black text-slate-600 outline-none focus:border-orange-500"
                    placeholder="R$ 0,00"
                  />
                </div>

                {isHybrid && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-orange-600 uppercase ml-2 italic">
                      Baterias (Sistema Híbrido)
                    </label>
                    <input
                      type="text"
                      value={formattedBatteryValue}
                      onChange={(e) => handleCurrencyInput(e.target.value, setBatteryValue, setFormattedBatteryValue)}
                      className="w-full p-5 bg-orange-50 border-2 border-orange-100 rounded-2xl text-2xl font-black text-orange-600 outline-none focus:border-orange-500"
                      placeholder="R$ 0,00"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2 italic">Serviços e Projetos</label>
                  <input
                    type="text"
                    value={formattedLaborValue}
                    onChange={(e) => handleCurrencyInput(e.target.value, setLaborValue, setFormattedLaborValue)}
                    className="w-full p-5 bg-slate-50 border-2 border-slate-100 rounded-2xl text-2xl font-black text-slate-600 outline-none focus:border-orange-500"
                    placeholder="R$ 0,00"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Cartão de Crédito</label>
                    <select
                      value={cardInstallments}
                      onChange={(e) => setCardInstallments(Number(e.target.value))}
                      className="w-full p-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none text-sm"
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
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Encargos Cartão (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={cardFeePercent}
                      onChange={(e) => setCardFeePercent(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full p-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none text-sm"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest block mb-3">
                    Simulação de Parcelamento (Estimado)
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    {[24, 36, 48, 60].map((month) => (
                      <div key={month} className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <p className="text-[8px] font-black text-slate-400 uppercase">{month} Vezes</p>
                        <p className="text-sm font-bold text-slate-700">
                          {formatCurrency(totalInvest * financingCoeff[month as keyof typeof financingCoeff])}
                        </p>
                      </div>
                    ))}
                  </div>

                  {bankImages.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                        Bancos no PDF ({bankImages.length}/6)
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {bankImages.map((img, idx) => (
                          <div
                            key={`ui-bank-${idx}`}
                            className="h-7 px-2 bg-white border border-slate-200 rounded-lg flex items-center justify-center"
                          >
                            <img src={img} alt={`Banco ${idx + 1}`} className="max-h-5 max-w-[52px] object-contain" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-orange-600 rounded-[2.5rem] p-10 text-white shadow-2xl flex flex-col justify-center items-center text-center">
                <span className="text-[10px] font-black text-orange-200 uppercase tracking-[0.4em] mb-4">
                  Valor Final Proposta
                </span>
                <h2 className="text-5xl font-black leading-none mb-4">{formatCurrency(totalInvest)}</h2>
                {activeInstallments > 1 && (
                  <p className="text-sm font-black text-white mb-2">
                    Ou {activeInstallments}x de {formatCurrency(cardInstallmentValue)} no cartão
                  </p>
                )}
                <p className="text-xs text-orange-200 font-bold uppercase tracking-widest">
                  Inclui instalação dos equipamentos • Canos e cabos sob medição
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      {isPump && (
        <div className="bg-orange-600 rounded-[2.5rem] p-10 text-white shadow-2xl flex flex-col justify-center items-center text-center">
          <span className="text-[10px] font-black text-orange-200 uppercase tracking-[0.4em] mb-4">
            Valor Total à Vista — Bombeamento Solar
          </span>
          <h2 className="text-5xl font-black leading-none mb-4">{formatCurrency(totalInvest)}</h2>
          {activeInstallments > 1 && (
            <p className="text-sm font-black text-white mb-2">
              Ou {activeInstallments}x de {formatCurrency(cardInstallmentValue)} no cartão
            </p>
          )}
          <p className="text-xs text-orange-200 font-bold uppercase tracking-widest">
            {pumpData.pumpBrand} {pumpData.pumpPower} • {pumpData.pumpPanelBrand} {pumpData.pumpPanelPower}Wp • Inclui
            instalação
          </p>
        </div>
      )}

      <div className="hidden">
        <canvas ref={chartCanvasRef} width="800" height="400"></canvas>
      </div>
    </div>
  );
}
