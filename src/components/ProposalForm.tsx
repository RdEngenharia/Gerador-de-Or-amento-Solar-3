import React, { useState, useEffect, useRef, Component, ErrorInfo, ReactNode } from 'react';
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
  ClipboardList,
  AlertTriangle,
  Check,
  Copy,
  Download,
  Upload,
  FolderOpen,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  CompanyConfig,
  CompensationUnit,
  Equipment,
  SystemType,
  StandaloneStructureType,
} from '../types';
import {
  hspCapitais,
  inversoresPadrao,
  paineisPadrao,
  tiposSistema,
  estruturasAvulso,
  bateriasPadrao,
} from '../lib/constants';
import { jsPDF } from 'jspdf';
import { Chart, registerables } from 'chart.js';
import { analyzeEnergyConsumption } from '../services/gemini';

Chart.register(...registerables);

// --- DIAGNÓSTICO E ERROR BOUNDARY ---
type DiagnosticSeverity = 'error' | 'warn' | 'info';

interface DiagnosticEntry {
  id: string;
  timestamp: string;
  stage: string;
  severity: DiagnosticSeverity;
  message: string;
  stack?: string;
  snapshot?: Record<string, unknown>;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  onCaptureError: (stage: string, error: unknown, extra?: Record<string, unknown>) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack?: string;
}

class ProposalErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorStack: undefined,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado de renderização',
      errorStack: error?.stack,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onCaptureError('render:boundary', error, {
      componentStack: info.componentStack,
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', errorStack: undefined });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="bg-red-50 border-2 border-red-200 rounded-[2rem] p-8 space-y-4">
        <div className="flex items-center gap-3 text-red-700">
          <AlertTriangle size={24} />
          <h3 className="text-lg font-black uppercase tracking-tight">
            Falha de Renderização no Formulário
          </h3>
        </div>
        <p className="text-sm text-red-900 font-bold">{this.state.errorMessage}</p>
        {this.state.errorStack && (
          <pre className="bg-slate-950 text-red-200 text-[11px] p-4 rounded-2xl overflow-x-auto max-h-52">
            {this.state.errorStack}
          </pre>
        )}
        <button
          type="button"
          onClick={this.handleReset}
          className="px-5 py-3 rounded-xl bg-red-600 text-white text-xs font-black uppercase tracking-wider hover:bg-red-700"
        >
          Tentar Recuperar Tela
        </button>
      </div>
    );
  }
}

interface DiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: DiagnosticEntry[];
  onClear: () => void;
  contextMeta: Record<string, unknown>;
}

function ProposalDiagnosticsModal({
  isOpen,
  onClose,
  entries,
  onClear,
  contextMeta,
}: DiagnosticsModalProps) {
  const [filter, setFilter] = useState<'all' | DiagnosticSeverity>('all');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const filtered =
    filter === 'all' ? entries : entries.filter((item) => item.severity === filter);

  const buildReport = () =>
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        url: typeof window !== 'undefined' ? window.location.href : '',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        context: contextMeta,
        entries: filtered,
      },
      null,
      2
    );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildReport());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleDownloadJson = () => {
    const blob = new Blob([buildReport()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `diagnostico_proposta_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-4xl max-h-[88vh] rounded-[2rem] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-black uppercase tracking-widest">
              Página de Diagnóstico / Logs do Orçamento
            </h3>
            <p className="text-[11px] text-slate-400">
              {entries.length} registro(s) • Copie o JSON para colar direto na análise
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copiado' : 'Copiar Relatório'}
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold hover:bg-slate-700"
            >
              <Download size={14} /> JSON
            </button>
            <button
              type="button"
              onClick={onClear}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 text-red-300 text-xs font-bold hover:bg-slate-700"
            >
              <Trash2 size={14} /> Limpar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
              aria-label="Fechar diagnóstico"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          {(['all', 'error', 'warn', 'info'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setFilter(level)}
              className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase ${
                filter === level
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {level === 'all' ? 'Todos' : level}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm italic">
              Nenhum erro ou aviso registrado nesta etapa.
            </div>
          ) : (
            filtered.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-2xl border p-4 space-y-2 ${
                  entry.severity === 'error'
                    ? 'bg-red-50/70 border-red-200'
                    : entry.severity === 'warn'
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-black uppercase text-slate-800">
                    [{entry.severity}] {entry.stage}
                  </span>
                  <span className="text-slate-500 font-mono">{entry.timestamp}</span>
                </div>
                <p className="text-xs font-bold text-slate-900">{entry.message}</p>
                {entry.snapshot && (
                  <pre className="bg-white/80 border border-slate-200 rounded-xl p-2.5 text-[10px] text-slate-700 overflow-x-auto">
                    {JSON.stringify(entry.snapshot, null, 2)}
                  </pre>
                )}
                {entry.stack && (
                  <pre className="bg-slate-900 text-slate-200 rounded-xl p-2.5 text-[10px] overflow-x-auto max-h-40">
                    {entry.stack}
                  </pre>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// --- ARMAZENAMENTO LOCAL (SEM BANCO DE DADOS) ---
const SAVED_QUOTES_STORAGE_KEY = 'rd_solar_quotes_v1';

interface SavedQuoteSnapshot {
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
  systemType: SystemType;
  cityHsp: number;
  inverterBrand: string;
  inverterPower: string;
  manualInverter: string;
  inverterWarranty: string;
  panelBrand: string;
  manualPanel: string;
  panelPower: number;
  panelWarranty: string;
  pumpPanelBrand: string;
  pumpPanelPower: string;
  pumpBrand: string;
  pumpPower: string;
  pumpHeadMeters: string;
  dailyWaterLiters: string;
  pumpCashValue: number;
  autoSumStandalone: boolean;
  includeStandalonePanel: boolean;
  standalonePanelBrand: string;
  standaloneManualPanel: string;
  standalonePanelQty: number;
  standalonePanelPower: string;
  standalonePanelWarranty: string;
  standalonePanelPrice: number;
  includeStandaloneInverter: boolean;
  standaloneInverterQty: number;
  standaloneInverterBrand: string;
  standaloneManualInverter: string;
  standaloneInverterPower: string;
  standaloneInverterWarranty: string;
  standaloneInverterPrice: number;
  includeStandaloneStructure: boolean;
  standaloneStructure: StandaloneStructureType;
  standaloneStructureWarranty: string;
  standaloneStructureNotes: string;
  standaloneStructurePrice: number;
  includeStandaloneCabling: boolean;
  standaloneCabling: string;
  standaloneCablingLifespan: string;
  standaloneCablingPrice: number;
  includeStringBoxCC: boolean;
  stringBoxCCSpec: string;
  stringBoxCCQty: number;
  stringBoxCCWarranty: string;
  stringBoxCCPrice: number;
  includeStringBoxCA: boolean;
  stringBoxCASpec: string;
  stringBoxCAQty: number;
  stringBoxCAWarranty: string;
  stringBoxCAPrice: number;
  includeStandaloneLabor: boolean;
  standaloneLaborDesc: string;
  standaloneLaborWarranty: string;
  standaloneLaborPrice: number;
  includeStandaloneFreight: boolean;
  standaloneFreightDesc: string;
  standaloneFreightPrice: number;
  standaloneCashValue: number;
  standaloneNotes: string;
  cardInstallments: number;
  cardFeePercent: number;
  batteryBrand: string;
  batteryCapacityKwh: string;
  batteryQty: number;
  batteryValue: number;
  overrideQtdP: string;
  kitValue: number;
  laborValue: number;
  aiAnalysis: string | null;
}

interface SavedQuoteRecord {
  id: string;
  savedAt: string;
  clientName: string;
  systemType: SystemType;
  quoteDate: string;
  totalInvest: number;
  data: SavedQuoteSnapshot;
}

interface SavedQuotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  quotes: SavedQuoteRecord[];
  onLoad: (quote: SavedQuoteRecord) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  formatCurrency: (value: number) => string;
}

function SavedQuotesModal({
  isOpen,
  onClose,
  quotes,
  onLoad,
  onDelete,
  onClearAll,
  onExportJson,
  onImportJson,
  formatCurrency,
}: SavedQuotesModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredQuotes = normalizedSearch
    ? quotes.filter((q) => q.clientName.toLowerCase().includes(normalizedSearch))
    : quotes;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-4xl max-h-[88vh] rounded-[2rem] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black uppercase tracking-widest">
              Orçamentos Salvos (LocalStorage)
            </h3>
            <p className="text-[11px] text-slate-400">
              {quotes.length} salvo(s) neste navegador • Sem banco de dados
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportJson}
              disabled={quotes.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold hover:bg-slate-700 disabled:opacity-40"
            >
              <Download size={14} /> Exportar JSON
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold hover:bg-slate-700"
            >
              <Upload size={14} /> Importar JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
            {quotes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Excluir TODOS os orçamentos salvos neste navegador?')) {
                    onClearAll();
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 text-red-300 text-xs font-bold hover:bg-slate-700"
              >
                <Trash2 size={14} /> Excluir Todos
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
              aria-label="Fechar orçamentos salvos"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Pesquisar por nome do cliente..."
              className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-orange-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Limpar busca"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
            {filteredQuotes.length} exibido(s)
          </span>
        </div>

        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {filteredQuotes.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm italic">
              {quotes.length === 0
                ? 'Nenhum orçamento salvo ainda. Clique em "Salvar Orçamento" para guardar aqui.'
                : `Nenhum orçamento encontrado para "${searchTerm}".`}
            </div>
          ) : (
            filteredQuotes.map((quote) => (
              <div
                key={quote.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-orange-300 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-slate-900 truncate">
                      {quote.clientName || 'Cliente sem nome'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-orange-100 text-orange-700 text-[10px] font-black uppercase">
                      {quote.systemType}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Valor: <strong className="text-slate-800">{formatCurrency(quote.totalInvest)}</strong> • Data
                    da proposta:{' '}
                    {quote.quoteDate ? new Date(`${quote.quoteDate}T00:00:00`).toLocaleDateString('pt-BR') : '---'} •
                    Salvo em: {new Date(quote.savedAt).toLocaleString('pt-BR')}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onLoad(quote);
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black uppercase tracking-wider hover:bg-orange-600 transition-colors"
                  >
                    <FolderOpen size={14} /> Carregar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Excluir o orçamento de "${quote.clientName || 'Cliente sem nome'}"?`)) {
                        onDelete(quote.id);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 text-red-600 border border-red-200 text-xs font-black uppercase hover:bg-red-600 hover:text-white transition-colors"
                  >
                    <Trash2 size={14} /> Excluir
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

interface ProposalFormProps {
  companyConfig: CompanyConfig;
}

export default function ProposalForm({ companyConfig }: ProposalFormProps) {
  // --- ESTADOS DO CLIENTE ---
  const [clientName, setClientName] = useState('');
  const [clientDoc, setClientDoc] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [ugContract, setUgContract] = useState('');
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().split('T')[0]);

  // --- ESTADOS DE CONSUMO ---
  const [consumptionType, setConsumptionType] = useState<'media' | 'individual'>('media');
  const [avgConsumption, setAvgConsumption] = useState('');
  const [monthlyConsumptions, setMonthlyConsumptions] = useState<string[]>(Array(12).fill(''));
  const [simultaneity, setSimultaneity] = useState(0.3);
  const [compensationUnits, setCompensationUnits] = useState<CompensationUnit[]>([]);

  // --- ESTADOS TÉCNICOS ---
  const [systemType, setSystemType] = useState<SystemType>('On-Grid');
  const [cityHsp, setCityHsp] = useState(5.22);
  const [inverterBrand, setInverterBrand] = useState(inversoresPadrao[0]);
  const [inverterPower, setInverterPower] = useState('5');
  const [manualInverter, setManualInverter] = useState('');
  const [inverterWarranty, setInverterWarranty] = useState('10');
  const [panelBrand, setPanelBrand] = useState(paineisPadrao[0]);
  const [manualPanel, setManualPanel] = useState('');
  const [panelPower, setPanelPower] = useState(575);
  const [panelWarranty, setPanelWarranty] = useState('12');
  const [manualEquipment, setManualEquipment] = useState<Equipment[]>([]);

  // --- ESTADOS DE BOMBEAMENTO SOLAR ---
  const [pumpPanelBrand, setPumpPanelBrand] = useState(paineisPadrao[0]);
  const [pumpPanelPower, setPumpPanelPower] = useState('575');
  const [pumpBrand, setPumpBrand] = useState('Fortlev');
  const [pumpPower, setPumpPower] = useState('750 W');
  const [pumpHeadMeters, setPumpHeadMeters] = useState('');
  const [dailyWaterLiters, setDailyWaterLiters] = useState('');
  const [pumpCashValue, setPumpCashValue] = useState(0);
  const [formattedPumpCashValue, setFormattedPumpCashValue] = useState('');

  // --- ESTADOS DE ORÇAMENTO AVULSO (1 FOLHA PDF) ---
  const [autoSumStandalone, setAutoSumStandalone] = useState(true);

  const [includeStandalonePanel, setIncludeStandalonePanel] = useState(true);
  const [standalonePanelBrand, setStandalonePanelBrand] = useState(paineisPadrao[0]);
  const [standaloneManualPanel, setStandaloneManualPanel] = useState('');
  const [standalonePanelQty, setStandalonePanelQty] = useState(8);
  const [standalonePanelPower, setStandalonePanelPower] = useState('575');
  const [standalonePanelWarranty, setStandalonePanelWarranty] = useState('10 anos produto / 25 anos eficiência');
  const [standalonePanelPrice, setStandalonePanelPrice] = useState(0);
  const [formattedStandalonePanelPrice, setFormattedStandalonePanelPrice] = useState('');

  const [includeStandaloneInverter, setIncludeStandaloneInverter] = useState(true);
  const [standaloneInverterQty, setStandaloneInverterQty] = useState(1);
  const [standaloneInverterBrand, setStandaloneInverterBrand] = useState(inversoresPadrao[0]);
  const [standaloneManualInverter, setStandaloneManualInverter] = useState('');
  const [standaloneInverterPower, setStandaloneInverterPower] = useState('5');
  const [standaloneInverterWarranty, setStandaloneInverterWarranty] = useState('10 anos');
  const [standaloneInverterPrice, setStandaloneInverterPrice] = useState(0);
  const [formattedStandaloneInverterPrice, setFormattedStandaloneInverterPrice] = useState('');

  const [includeStandaloneStructure, setIncludeStandaloneStructure] = useState(true);
  const [standaloneStructure, setStandaloneStructure] = useState<StandaloneStructureType>('Telhado Metálico');
  const [standaloneStructureWarranty, setStandaloneStructureWarranty] = useState('35 anos');
  const [standaloneStructureNotes, setStandaloneStructureNotes] = useState('');
  const [standaloneStructurePrice, setStandaloneStructurePrice] = useState(0);
  const [formattedStandaloneStructurePrice, setFormattedStandaloneStructurePrice] = useState('');

  const [includeStandaloneCabling, setIncludeStandaloneCabling] = useState(true);
  const [standaloneCabling, setStandaloneCabling] = useState('Cabo solar 6mm² (vermelho/preto)');
  const [standaloneCablingLifespan, setStandaloneCablingLifespan] = useState('Vida útil de pelo menos 35 anos');
  const [standaloneCablingPrice, setStandaloneCablingPrice] = useState(0);
  const [formattedStandaloneCablingPrice, setFormattedStandaloneCablingPrice] = useState('');

  const [includeStringBoxCC, setIncludeStringBoxCC] = useState(false);
  const [stringBoxCCSpec, setStringBoxCCSpec] = useState('String Box CC (DPS + Fusível / Seccionadora)');
  const [stringBoxCCQty, setStringBoxCCQty] = useState(1);
  const [stringBoxCCWarranty, setStringBoxCCWarranty] = useState('12 meses / fabricante');
  const [stringBoxCCPrice, setStringBoxCCPrice] = useState(0);
  const [formattedStringBoxCCPrice, setFormattedStringBoxCCPrice] = useState('');

  const [includeStringBoxCA, setIncludeStringBoxCA] = useState(false);
  const [stringBoxCASpec, setStringBoxCASpec] = useState('String Box CA (DPS + Disjuntor)');
  const [stringBoxCAQty, setStringBoxCAQty] = useState(1);
  const [stringBoxCAWarranty, setStringBoxCAWarranty] = useState('12 meses / fabricante');
  const [stringBoxCAPrice, setStringBoxCAPrice] = useState(0);
  const [formattedStringBoxCAPrice, setFormattedStringBoxCAPrice] = useState('');

  const [includeStandaloneLabor, setIncludeStandaloneLabor] = useState(false);
  const [standaloneLaborDesc, setStandaloneLaborDesc] = useState('Instalação e comissionamento');
  const [standaloneLaborWarranty, setStandaloneLaborWarranty] = useState('12 meses');
  const [standaloneLaborPrice, setStandaloneLaborPrice] = useState(0);
  const [formattedStandaloneLaborPrice, setFormattedStandaloneLaborPrice] = useState('');

  const [includeStandaloneFreight, setIncludeStandaloneFreight] = useState(false);
  const [standaloneFreightDesc, setStandaloneFreightDesc] = useState('Transporte e entrega no local');
  const [standaloneFreightPrice, setStandaloneFreightPrice] = useState(0);
  const [formattedStandaloneFreightPrice, setFormattedStandaloneFreightPrice] = useState('');

  const [standaloneCashValue, setStandaloneCashValue] = useState(0);
  const [formattedStandaloneCashValue, setFormattedStandaloneCashValue] = useState('');
  const [standaloneNotes, setStandaloneNotes] = useState('');

  // --- PARCELAMENTO NO CARTÃO DE CRÉDITO ---
  const [cardInstallments, setCardInstallments] = useState<number>(1);
  const [cardFeePercent, setCardFeePercent] = useState<number>(0);

  // --- SELEÇÃO PRÉVIA DE FOTO ATIVA (INVERSOR / BATERIA) ---
  const inverterGallery = (companyConfig.inverterGallery || []).slice(0, 6);
  const batteryGallery = (companyConfig.batteryGallery || []).slice(0, 6);
  const bankImages = (companyConfig.bankImages || []).slice(0, 6);

  const [selectedInverterPhoto, setSelectedInverterPhoto] = useState<string>(
    companyConfig.inverterImage || ''
  );
  const [selectedBatteryPhoto, setSelectedBatteryPhoto] = useState<string>(
    companyConfig.batteryImage || ''
  );

  useEffect(() => {
    setSelectedInverterPhoto(companyConfig.inverterImage || '');
  }, [companyConfig.inverterImage]);

  useEffect(() => {
    setSelectedBatteryPhoto(companyConfig.batteryImage || '');
  }, [companyConfig.batteryImage]);

  // --- ESTADOS DE BATERIA (SISTEMA HÍBRIDO) ---
  const [batteryBrand, setBatteryBrand] = useState(bateriasPadrao[0]);
  const [batteryCapacityKwh, setBatteryCapacityKwh] = useState('5.0');
  const [batteryQty, setBatteryQty] = useState(1);
  const [batteryValue, setBatteryValue] = useState(0);
  const [formattedBatteryValue, setFormattedBatteryValue] = useState('');

  // --- ESTADOS FINANCEIROS ---
  const [overrideQtdP, setOverrideQtdP] = useState('');
  const [calculatedQtdP, setCalculatedQtdP] = useState<number | null>(null);
  const [kitValue, setKitValue] = useState(0);
  const [formattedKitValue, setFormattedKitValue] = useState('');
  const [laborValue, setLaborValue] = useState(0);
  const [formattedLaborValue, setFormattedLaborValue] = useState('');

  // --- ESTADOS DE DIAGNÓSTICO E ORÇAMENTOS SALVOS ---
  const [diagnostics, setDiagnostics] = useState<DiagnosticEntry[]>([]);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [savedQuotes, setSavedQuotes] = useState<SavedQuoteRecord[]>([]);
  const [isSavedQuotesOpen, setIsSavedQuotesOpen] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const isHybrid = systemType === 'Híbrido';
  const isPump = systemType === 'Bombeamento Solar';
  const isStandalone = systemType === 'Avulso';
  const availableSystemTypes = tiposSistema;

  const formatCurrency = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const standaloneItemsSum =
    (includeStandalonePanel ? standalonePanelPrice * Math.max(1, standalonePanelQty) : 0) +
    (includeStandaloneInverter ? standaloneInverterPrice * Math.max(1, standaloneInverterQty) : 0) +
    (includeStandaloneStructure ? standaloneStructurePrice : 0) +
    (includeStandaloneCabling ? standaloneCablingPrice : 0) +
    (includeStringBoxCC ? stringBoxCCPrice * Math.max(1, stringBoxCCQty) : 0) +
    (includeStringBoxCA ? stringBoxCAPrice * Math.max(1, stringBoxCAQty) : 0) +
    (includeStandaloneLabor ? standaloneLaborPrice : 0) +
    (includeStandaloneFreight ? standaloneFreightPrice : 0);

  const hasStandaloneItemPrices = standaloneItemsSum > 0;

  useEffect(() => {
    if (!isStandalone || !autoSumStandalone) return;
    setStandaloneCashValue(standaloneItemsSum);
    setFormattedStandaloneCashValue(standaloneItemsSum === 0 ? '' : formatCurrency(standaloneItemsSum));
  }, [isStandalone, autoSumStandalone, standaloneItemsSum]);

  const totalInvest = isPump
    ? pumpCashValue
    : isStandalone
      ? autoSumStandalone
        ? standaloneItemsSum
        : standaloneCashValue
      : kitValue + laborValue + (isHybrid ? batteryValue : 0);

  const cardTotalInvest =
    cardInstallments > 1 ? totalInvest * (1 + cardFeePercent / 100) : totalInvest;
  const cardInstallmentValue = cardTotalInvest / Math.max(1, cardInstallments);

  const financingCoeff = { 24: 0.076, 36: 0.059, 48: 0.051, 60: 0.034 };

  const chartCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const pushDiagnostic = (
    severity: DiagnosticSeverity,
    stage: string,
    errorOrMessage: unknown,
    extraSnapshot?: Record<string, unknown>
  ) => {
    const isErr = errorOrMessage instanceof Error;
    const message = isErr
      ? errorOrMessage.message
      : typeof errorOrMessage === 'string'
        ? errorOrMessage
        : 'Falha não especificada';

    const entry: DiagnosticEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toLocaleTimeString('pt-BR'),
      stage,
      severity,
      message,
      stack: isErr ? errorOrMessage.stack : undefined,
      snapshot: {
        systemType,
        clientName: clientName || '(vazio)',
        quoteDate,
        totalInvest,
        panelPower,
        cityHsp,
        ...extraSnapshot,
      },
    };

    setDiagnostics((prev) => [entry, ...prev].slice(0, 100));
  };

  // --- CARREGAR E PERSISTIR ORÇAMENTOS NO LOCALSTORAGE ---
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_QUOTES_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setSavedQuotes(parsed);
      }
    } catch (err) {
      pushDiagnostic('warn', 'storage:quotes', err, { action: 'load_initial' });
    }
  }, []);

  const persistQuotes = (next: SavedQuoteRecord[]) => {
    try {
      localStorage.setItem(SAVED_QUOTES_STORAGE_KEY, JSON.stringify(next));
      setSavedQuotes(next);
    } catch (err) {
      pushDiagnostic('error', 'storage:quotes', err, { action: 'persist', count: next.length });
      alert('Não foi possível salvar no navegador (limite de espaço do localStorage).');
    }
  };

  const handleSaveQuote = () => {
    const snapshot: SavedQuoteSnapshot = {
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
      systemType,
      cityHsp,
      inverterBrand,
      inverterPower,
      manualInverter,
      inverterWarranty,
      panelBrand,
      manualPanel,
      panelPower,
      panelWarranty,
      pumpPanelBrand,
      pumpPanelPower,
      pumpBrand,
      pumpPower,
      pumpHeadMeters,
      dailyWaterLiters,
      pumpCashValue,
      autoSumStandalone,
      includeStandalonePanel,
      standalonePanelBrand,
      standaloneManualPanel,
      standalonePanelQty,
      standalonePanelPower,
      standalonePanelWarranty,
      standalonePanelPrice,
      includeStandaloneInverter,
      standaloneInverterQty,
      standaloneInverterBrand,
      standaloneManualInverter,
      standaloneInverterPower,
      standaloneInverterWarranty,
      standaloneInverterPrice,
      includeStandaloneStructure,
      standaloneStructure,
      standaloneStructureWarranty,
      standaloneStructureNotes,
      standaloneStructurePrice,
      includeStandaloneCabling,
      standaloneCabling,
      standaloneCablingLifespan,
      standaloneCablingPrice,
      includeStringBoxCC,
      stringBoxCCSpec,
      stringBoxCCQty,
      stringBoxCCWarranty,
      stringBoxCCPrice,
      includeStringBoxCA,
      stringBoxCASpec,
      stringBoxCAQty,
      stringBoxCAWarranty,
      stringBoxCAPrice,
      includeStandaloneLabor,
      standaloneLaborDesc,
      standaloneLaborWarranty,
      standaloneLaborPrice,
      includeStandaloneFreight,
      standaloneFreightDesc,
      standaloneFreightPrice,
      standaloneCashValue,
      standaloneNotes,
      cardInstallments,
      cardFeePercent,
      batteryBrand,
      batteryCapacityKwh,
      batteryQty,
      batteryValue,
      overrideQtdP,
      kitValue,
      laborValue,
      aiAnalysis,
    };

    const record: SavedQuoteRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      savedAt: new Date().toISOString(),
      clientName: clientName.trim() || 'Cliente sem nome',
      systemType,
      quoteDate,
      totalInvest,
      data: snapshot,
    };

    const next = [record, ...savedQuotes].slice(0, 200);
    persistQuotes(next);
    setSaveFeedback('Salvo');
    setTimeout(() => setSaveFeedback(null), 2000);
  };

  const handleLoadQuote = (quote: SavedQuoteRecord) => {
    const d = quote.data;
    setClientName(d.clientName || '');
    setClientDoc(d.clientDoc || '');
    setClientAddress(d.clientAddress || '');
    setUgContract(d.ugContract || '');
    setQuoteDate(d.quoteDate || new Date().toISOString().split('T')[0]);
    setConsumptionType(d.consumptionType || 'media');
    setAvgConsumption(d.avgConsumption || '');
    setMonthlyConsumptions(Array.isArray(d.monthlyConsumptions) ? d.monthlyConsumptions : Array(12).fill(''));
    setSimultaneity(d.simultaneity ?? 0.3);
    setCompensationUnits(Array.isArray(d.compensationUnits) ? d.compensationUnits : []);
    setSystemType(d.systemType || 'On-Grid');
    setCityHsp(d.cityHsp ?? 5.22);
    setInverterBrand(d.inverterBrand || inversoresPadrao[0]);
    setInverterPower(d.inverterPower || '5');
    setManualInverter(d.manualInverter || '');
    setInverterWarranty(d.inverterWarranty || '10');
    setPanelBrand(d.panelBrand || paineisPadrao[0]);
    setManualPanel(d.manualPanel || '');
    setPanelPower(d.panelPower ?? 575);
    setPanelWarranty(d.panelWarranty || '12');

    setPumpPanelBrand(d.pumpPanelBrand || paineisPadrao[0]);
    setPumpPanelPower(d.pumpPanelPower || '575');
    setPumpBrand(d.pumpBrand || 'Fortlev');
    setPumpPower(d.pumpPower || '750 W');
    setPumpHeadMeters(d.pumpHeadMeters || '');
    setDailyWaterLiters(d.dailyWaterLiters || '');
    setPumpCashValue(d.pumpCashValue || 0);
    setFormattedPumpCashValue(d.pumpCashValue ? formatCurrency(d.pumpCashValue) : '');

    setAutoSumStandalone(d.autoSumStandalone ?? true);
    setIncludeStandalonePanel(d.includeStandalonePanel ?? true);
    setStandalonePanelBrand(d.standalonePanelBrand || paineisPadrao[0]);
    setStandaloneManualPanel(d.standaloneManualPanel || '');
    setStandalonePanelQty(d.standalonePanelQty ?? 8);
    setStandalonePanelPower(d.standalonePanelPower || '575');
    setStandalonePanelWarranty(d.standalonePanelWarranty || '10 anos produto / 25 anos eficiência');
    setStandalonePanelPrice(d.standalonePanelPrice || 0);
    setFormattedStandalonePanelPrice(d.standalonePanelPrice ? formatCurrency(d.standalonePanelPrice) : '');

    setIncludeStandaloneInverter(d.includeStandaloneInverter ?? true);
    setStandaloneInverterQty(d.standaloneInverterQty ?? 1);
    setStandaloneInverterBrand(d.standaloneInverterBrand || inversoresPadrao[0]);
    setStandaloneManualInverter(d.standaloneManualInverter || '');
    setStandaloneInverterPower(d.standaloneInverterPower || '5');
    setStandaloneInverterWarranty(d.standaloneInverterWarranty || '10 anos');
    setStandaloneInverterPrice(d.standaloneInverterPrice || 0);
    setFormattedStandaloneInverterPrice(d.standaloneInverterPrice ? formatCurrency(d.standaloneInverterPrice) : '');

    setIncludeStandaloneStructure(d.includeStandaloneStructure ?? true);
    setStandaloneStructure(d.standaloneStructure || 'Telhado Metálico');
    setStandaloneStructureWarranty(d.standaloneStructureWarranty || '35 anos');
    setStandaloneStructureNotes(d.standaloneStructureNotes || '');
    setStandaloneStructurePrice(d.standaloneStructurePrice || 0);
    setFormattedStandaloneStructurePrice(
      d.standaloneStructurePrice ? formatCurrency(d.standaloneStructurePrice) : ''
    );

    setIncludeStandaloneCabling(d.includeStandaloneCabling ?? true);
    setStandaloneCabling(d.standaloneCabling || 'Cabo solar 6mm² (vermelho/preto)');
    setStandaloneCablingLifespan(d.standaloneCablingLifespan || 'Vida útil de pelo menos 35 anos');
    setStandaloneCablingPrice(d.standaloneCablingPrice || 0);
    setFormattedStandaloneCablingPrice(d.standaloneCablingPrice ? formatCurrency(d.standaloneCablingPrice) : '');

    setIncludeStringBoxCC(d.includeStringBoxCC ?? false);
    setStringBoxCCSpec(d.stringBoxCCSpec || 'String Box CC (DPS + Fusível / Seccionadora)');
    setStringBoxCCQty(d.stringBoxCCQty ?? 1);
    setStringBoxCCWarranty(d.stringBoxCCWarranty || '12 meses / fabricante');
    setStringBoxCCPrice(d.stringBoxCCPrice || 0);
    setFormattedStringBoxCCPrice(d.stringBoxCCPrice ? formatCurrency(d.stringBoxCCPrice) : '');

    setIncludeStringBoxCA(d.includeStringBoxCA ?? false);
    setStringBoxCASpec(d.stringBoxCASpec || 'String Box CA (DPS + Disjuntor)');
    setStringBoxCAQty(d.stringBoxCAQty ?? 1);
    setStringBoxCAWarranty(d.stringBoxCAWarranty || '12 meses / fabricante');
    setStringBoxCAPrice(d.stringBoxCAPrice || 0);
    setFormattedStringBoxCAPrice(d.stringBoxCAPrice ? formatCurrency(d.stringBoxCAPrice) : '');

    setIncludeStandaloneLabor(d.includeStandaloneLabor ?? false);
    setStandaloneLaborDesc(d.standaloneLaborDesc || 'Instalação e comissionamento');
    setStandaloneLaborWarranty(d.standaloneLaborWarranty || '12 meses');
    setStandaloneLaborPrice(d.standaloneLaborPrice || 0);
    setFormattedStandaloneLaborPrice(d.standaloneLaborPrice ? formatCurrency(d.standaloneLaborPrice) : '');

    setIncludeStandaloneFreight(d.includeStandaloneFreight ?? false);
    setStandaloneFreightDesc(d.standaloneFreightDesc || 'Transporte e entrega no local');
    setStandaloneFreightPrice(d.standaloneFreightPrice || 0);
    setFormattedStandaloneFreightPrice(
      d.standaloneFreightPrice ? formatCurrency(d.standaloneFreightPrice) : ''
    );

    setStandaloneCashValue(d.standaloneCashValue || 0);
    setFormattedStandaloneCashValue(d.standaloneCashValue ? formatCurrency(d.standaloneCashValue) : '');
    setStandaloneNotes(d.standaloneNotes || '');

    setCardInstallments(d.cardInstallments ?? 1);
    setCardFeePercent(d.cardFeePercent ?? 0);

    setBatteryBrand(d.batteryBrand || bateriasPadrao[0]);
    setBatteryCapacityKwh(d.batteryCapacityKwh || '5.0');
    setBatteryQty(d.batteryQty ?? 1);
    setBatteryValue(d.batteryValue || 0);
    setFormattedBatteryValue(d.batteryValue ? formatCurrency(d.batteryValue) : '');

    setOverrideQtdP(d.overrideQtdP || '');
    setKitValue(d.kitValue || 0);
    setFormattedKitValue(d.kitValue ? formatCurrency(d.kitValue) : '');
    setLaborValue(d.laborValue || 0);
    setFormattedLaborValue(d.laborValue ? formatCurrency(d.laborValue) : '');
    setAiAnalysis(d.aiAnalysis ?? null);
  };

  const handleDeleteQuote = (id: string) => {
    persistQuotes(savedQuotes.filter((q) => q.id !== id));
  };

  const handleClearAllQuotes = () => {
    persistQuotes([]);
  };

  const handleExportQuotesJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            storageKey: SAVED_QUOTES_STORAGE_KEY,
            quotes: savedQuotes,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `orcamentos_salvos_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportQuotesJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.quotes)
          ? parsed.quotes
          : null;

      if (!incoming) {
        throw new Error('Arquivo JSON inválido: lista de orçamentos não encontrada.');
      }

      const validRecords: SavedQuoteRecord[] = incoming.filter(
        (item: any) => item && typeof item.id === 'string' && item.data
      );

      const mergedById = new Map<string, SavedQuoteRecord>();
      [...validRecords, ...savedQuotes].forEach((rec) => {
        mergedById.set(rec.id, rec);
      });

      const merged = Array.from(mergedById.values()).slice(0, 200);
      persistQuotes(merged);
    } catch (err) {
      pushDiagnostic('error', 'storage:quotes', err, { action: 'import', fileName: file.name });
      alert('Falha ao importar JSON. Confira os Logs / Erros.');
    }
  };

  const errorCount = diagnostics.filter((e) => e.severity === 'error').length;
  const warnCount = diagnostics.filter((e) => e.severity === 'warn').length;

  // --- LÓGICA DE DIMENSIONAMENTO ---
  useEffect(() => {
    if (isPump || isStandalone) return setCalculatedQtdP(null);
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
  }, [isPump, isStandalone, consumptionType, avgConsumption, monthlyConsumptions, panelPower, cityHsp, compensationUnits]);

  // --- FUNÇÕES DE AUXÍLIO ---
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

  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = (hex || '#ea580c').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 234;
    const g = parseInt(clean.slice(2, 4), 16) || 88;
    const b = parseInt(clean.slice(4, 6), 16) || 12;
    return [r, g, b];
  };

  const getImageFormat = (dataUrl: string): 'JPEG' | 'PNG' =>
    dataUrl.includes('image/jpeg') || dataUrl.includes('image/jpg') ? 'JPEG' : 'PNG';

  const safeAddImage = (
    doc: jsPDF,
    slot: string,
    dataUrl: string,
    format: 'JPEG' | 'PNG',
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    try {
      doc.addImage(dataUrl, format, x, y, w, h);
    } catch (err) {
      pushDiagnostic('warn', 'pdf:addImage', err, { slot });
    }
  };

  const drawScopeNote = (
    doc: jsPDF,
    x: number,
    y: number,
    width: number,
    isPumpScope = false
  ) => {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.6);
    doc.setFont(undefined, 'normal');
    const text = isPumpScope
      ? 'Escopo: O valor do kit já inclui a instalação dos equipamentos. Não estão inclusos materiais como canos, conexões e cabos elétricos, pois cada local exige distâncias diferentes e dependem de medição no campo.'
      : 'Escopo: O orçamento contempla os equipamentos, a instalação e o acompanhamento da homologação conforme condições da proposta. Adequações de padrão de entrada, serviços civis extras ou materiais fora do escopo seguem medição técnica.';
    doc.text(doc.splitTextToSize(text, width), x, y);
  };

  // --- PÁGINA 3: DEPOIMENTO REAL (SOMENTE ON-GRID, SEM VAZAMENTO) ---
  const drawTestimonialPage = (
    doc: jsPDF,
    theme: [number, number, number],
    config: CompanyConfig
  ) => {
    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    const [r, g, b] = theme;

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
    doc.rect(0, 0, pageWidth, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15.5);
    doc.setFont(undefined, 'bold');
    doc.text('Prova Real — Qualidade de Vida', margin, 14);
    doc.setFontSize(8.2);
    doc.setFont(undefined, 'normal');
    doc.text('Relato de quem vive o dia a dia com energia solar', margin, 24);

    if (config.logo) {
      try {
        const boxX = 162;
        const boxY = 4.5;
        const boxW = 33;
        const boxH = 23;
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(boxX, boxY, boxW, boxH, 2.5, 2.5, 'F');

        const props = doc.getImageProperties(config.logo);
        const pad = 2;
        const ratio = Math.min((boxW - pad * 2) / props.width, (boxH - pad * 2) / props.height);
        const drawW = props.width * ratio;
        const drawH = props.height * ratio;
        safeAddImage(
          doc,
          'testimonial:logo',
          config.logo,
          getImageFormat(config.logo),
          boxX + (boxW - drawW) / 2,
          boxY + (boxH - drawH) / 2,
          drawW,
          drawH
        );
      } catch (err) {
        pushDiagnostic('warn', 'pdf:logoProps', err, { slot: 'testimonial:logo' });
      }
    }

    let y = 39;
    const stripW = (contentWidth - 8) / 2;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, stripW, 20, 3, 3, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.2);
    doc.setFont(undefined, 'bold');
    doc.text('ANTES DO SOLAR', margin + 5, y + 6.8);
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9.2);
    doc.text('~ R$ 100/mês • Sem conforto térmico', margin + 5, y + 15, {
      maxWidth: stripW - 8,
    });

    doc.setFillColor(...softTheme);
    doc.setDrawColor(...borderTheme);
    doc.roundedRect(margin + stripW + 8, y, stripW, 20, 3, 3, 'FD');
    doc.setTextColor(...theme);
    doc.setFontSize(7.2);
    doc.setFont(undefined, 'bold');
    doc.text('HOJE NA ROTINA', margin + stripW + 13, y + 6.8);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.2);
    doc.text('~ R$ 38/mês • Casa completa', margin + stripW + 13, y + 15, {
      maxWidth: stripW - 8,
    });

    y += 26;
    const highlights = [
      { title: '2 Ar-Condicionados', desc: 'Quarto + sala/cozinha sem culpa' },
      { title: 'Secadora em ~2h30', desc: 'Adeus ao sufoco do varal' },
      { title: 'Fogão e Forno Elétricos', desc: 'Pão e bolo em casa, menos gás' },
    ];
    const hGap = 5;
    const hW = (contentWidth - hGap * 2) / 3;

    highlights.forEach((h, i) => {
      const hx = margin + i * (hW + hGap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(hx, y, hW, 17.5, 2.5, 2.5, 'FD');
      doc.setFillColor(...theme);
      doc.rect(hx, y, 2.5, 17.5, 'F');

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(7.8);
      doc.setFont(undefined, 'bold');
      doc.text(h.title, hx + 5.5, y + 7, { maxWidth: hW - 8 });

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(6.7);
      doc.setFont(undefined, 'normal');
      doc.text(h.desc, hx + 5.5, y + 13.2, { maxWidth: hW - 8 });
    });

    const footerH = 25;
    const footerY = pageHeight - footerH;
    y += 23.5;

    const padX = 7;
    const textWidth = contentWidth - padX * 2;

    const p1 =
      'Antes da energia solar, a nossa conta girava em torno de R$ 100/mês, mas o peso maior não era só o boleto: era a sensação constante de ter que segurar a vida. Não tínhamos ar-condicionado nem secadora, e cada aparelho novo parecia uma ameaça no orçamento. Nas noites abafadas, dormir virava luta — calor pesado, sono picado. No dia a dia, minha esposa sofria para tirar roupa do varal quando o tempo virava, com peças úmidas e chuva estragando o que tinha acabado de lavar. Aos finais de semana, receber família ou amigos exigia jogo de cintura, e até o pão e o bolo iam quase sempre para a padaria.';

    const p2 =
      'Quando colocamos o sistema solar, a casa respirou de novo. Hoje ligamos 2 ar-condicionados — quarto e sala/cozinha — sem aperto no peito. A secadora tirou um peso enorme das costas da minha esposa: em cerca de 2h30 a roupa sai seca e pronta. Com fogão e forno elétrico, fazemos pão e bolo em casa, reduzindo gás e idas extras à padaria — e, mesmo com tudo isso, a fatura daqui tem ficado na casa de R$ 38/mês.';

    doc.setFontSize(8.7);
    doc.setFont(undefined, 'normal');
    const lineH = 4.3;
    const p1Lines = doc.splitTextToSize(p1, textWidth);
    const p2Lines = doc.splitTextToSize(p2, textWidth);

    const neededH = 20 + p1Lines.length * lineH + 5 + p2Lines.length * lineH + 14;
    const boxH = Math.min(neededH, footerY - y - 6);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, boxH, 4, 4, 'FD');

    doc.setTextColor(...theme);
    doc.setFontSize(10.1);
    doc.setFont(undefined, 'bold');
    doc.text(
      'Quando a energia solar deixa de ser só uma conta menor — e vira paz em casa',
      margin + padX,
      y + 10,
      { maxWidth: textWidth }
    );

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8.7);
    doc.setFont(undefined, 'normal');
    let curY = y + 18.5;

    for (const line of p1Lines) {
      if (curY > y + boxH - 14) break;
      doc.text(String(line), margin + padX, curY, { maxWidth: textWidth });
      curY += lineH;
    }

    curY += 4.5;
    for (const line of p2Lines) {
      if (curY > y + boxH - 12) break;
      doc.text(String(line), margin + padX, curY, { maxWidth: textWidth });
      curY += lineH;
    }

    doc.setTextColor(...theme);
    doc.setFontSize(8.5);
    doc.setFont(undefined, 'bold');
    doc.text('— Família RD Engenharia', pageWidth - margin - padX, y + boxH - 5.5, {
      align: 'right',
    });

    doc.setFillColor(15, 23, 42);
    doc.rect(0, footerY, pageWidth, footerH, 'F');

    doc.setTextColor(226, 232, 240);
    doc.setFontSize(7.4);
    doc.setFont(undefined, 'normal');
    doc.text(
      'Relato real da nossa casa — resultados variam conforme dimensionamento, hábitos de consumo e regras da distribuidora.',
      margin,
      footerY + 9.5,
      { maxWidth: contentWidth }
    );

    doc.setTextColor(148, 163, 184);
    doc.setFontSize(7.3);
    doc.text(
      `${config.razao || 'RD Engenharia'}  •  CNPJ: ${config.cnpj || '---'}  •  WhatsApp: ${config.tel || '---'}`,
      margin,
      footerY + 18,
      { maxWidth: contentWidth }
    );
  };

  // --- PDF DE 1 ÚNICA FOLHA (ORÇAMENTO AVULSO ESTILO TABELA) ---
  const generateStandalonePDF = (doc: jsPDF, theme: [number, number, number]) => {
    const pageWidth = 210;
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;
    const [r, g, b] = theme;
    const softTheme: [number, number, number] = [
      Math.min(255, Math.round(r + (255 - r) * 0.92)),
      Math.min(255, Math.round(g + (255 - g) * 0.92)),
      Math.min(255, Math.round(b + (255 - b) * 0.92)),
    ];

    const finalPanel =
      standalonePanelBrand === 'Outro'
        ? standaloneManualPanel.trim() || 'Módulo Solar'
        : standalonePanelBrand;
    const finalInv =
      standaloneInverterBrand === 'Outro'
        ? standaloneManualInverter.trim() || 'Inversor'
        : standaloneInverterBrand;
    const totalKwp = includeStandalonePanel
      ? (
          (Math.max(0, standalonePanelQty) * (parseFloat(standalonePanelPower) || 0)) /
          1000
        ).toFixed(2)
      : '0.00';

    doc.setFillColor(...theme);
    doc.rect(0, 0, pageWidth, 32, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text(companyConfig.razao || 'RD Engenharia', margin, 12);

    doc.setFontSize(7.8);
    doc.setFont(undefined, 'normal');
    doc.text(
      `CNPJ: ${companyConfig.cnpj || '---'}  |  WhatsApp: ${companyConfig.tel || '---'}`,
      margin,
      19.5
    );
    doc.text('ORÇAMENTO AVULSO — FOLHA ÚNICA (ITENS SELECIONADOS)', margin, 26);

    if (companyConfig.logo) {
      safeAddImage(
        doc,
        'standalone:logo',
        companyConfig.logo,
        getImageFormat(companyConfig.logo),
        166,
        3.5,
        32,
        25
      );
    }

    let y = 39;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, 23, 2, 2, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8.4);
    doc.setFont(undefined, 'bold');
    doc.text(`Cliente: ${clientName || 'Não identificado'}`, margin + 4, y + 7);
    doc.text(`CPF/CNPJ: ${clientDoc || '---'}`, margin + 115, y + 7);

    doc.setFont(undefined, 'normal');
    doc.setFontSize(7.9);
    const addrLines = doc.splitTextToSize(`Endereço: ${clientAddress || '---'}`, contentWidth - 8);
    doc.text(addrLines[0] || 'Endereço: ---', margin + 4, y + 13.5);
    const kwpInfo = includeStandalonePanel ? `  |  Potência Placas: ${totalKwp} kWp` : '';
    doc.text(
      `Data: ${new Date(quoteDate).toLocaleDateString('pt-BR')}${kwpInfo}`,
      margin + 4,
      y + 19.8
    );

    y += 29;
    const showPriceCol = hasStandaloneItemPrices;
    const cols = showPriceCol
      ? [
          { label: 'ITEM', w: 30 },
          { label: 'ESPECIFICAÇÃO TÉCNICA', w: 54 },
          { label: 'QTD', w: 14 },
          { label: 'GARANTIA / VIDA ÚTIL', w: 60 },
          { label: 'VALOR', w: contentWidth - (30 + 54 + 14 + 60) },
        ]
      : [
          { label: 'ITEM', w: 34 },
          { label: 'ESPECIFICAÇÃO TÉCNICA', w: 66 },
          { label: 'QTD', w: 17 },
          { label: 'GARANTIA / VIDA ÚTIL', w: contentWidth - (34 + 66 + 17) },
        ];

    type RowItem = { cells: string[] };
    const rows: RowItem[] = [];

    if (includeStandalonePanel) {
      const panelQty = Math.max(1, standalonePanelQty);
      rows.push({
        cells: [
          'Placa Solar',
          `${finalPanel} — ${standalonePanelPower || '---'} Wp`,
          `${panelQty} un`,
          standalonePanelWarranty || 'Conforme fabricante',
          standalonePanelPrice > 0 ? formatCurrency(standalonePanelPrice * panelQty) : '—',
        ],
      });
    }
    if (includeStandaloneInverter) {
      const invQty = Math.max(1, standaloneInverterQty);
      const isMicro = finalInv.toLowerCase().includes('micro');
      rows.push({
        cells: [
          isMicro ? 'Microinversor' : 'Inversor',
          `${finalInv} — ${standaloneInverterPower || '---'} kW`,
          `${invQty} un`,
          standaloneInverterWarranty || 'Conforme fabricante',
          standaloneInverterPrice > 0 ? formatCurrency(standaloneInverterPrice * invQty) : '—',
        ],
      });
    }
    if (includeStandaloneStructure) {
      rows.push({
        cells: [
          'Estrutura Fixação',
          standaloneStructureNotes
            ? `${standaloneStructure} — ${standaloneStructureNotes}`
            : standaloneStructure,
          '1 conj',
          standaloneStructureWarranty || '35 anos',
          standaloneStructurePrice > 0 ? formatCurrency(standaloneStructurePrice) : '—',
        ],
      });
    }
    if (includeStandaloneCabling) {
      rows.push({
        cells: [
          'Cabeamento Solar',
          standaloneCabling || 'Cabo solar dedicado',
          '1 lote',
          standaloneCablingLifespan || 'Vida útil de pelo menos 35 anos',
          standaloneCablingPrice > 0 ? formatCurrency(standaloneCablingPrice) : '—',
        ],
      });
    }
    if (includeStringBoxCC) {
      const ccQty = Math.max(1, stringBoxCCQty);
      rows.push({
        cells: [
          'String Box CC',
          stringBoxCCSpec || 'String Box CC',
          `${ccQty} un`,
          stringBoxCCWarranty || '12 meses / fabricante',
          stringBoxCCPrice > 0 ? formatCurrency(stringBoxCCPrice * ccQty) : '—',
        ],
      });
    }
    if (includeStringBoxCA) {
      const caQty = Math.max(1, stringBoxCAQty);
      rows.push({
        cells: [
          'String Box CA',
          stringBoxCASpec || 'String Box CA',
          `${caQty} un`,
          stringBoxCAWarranty || '12 meses / fabricante',
          stringBoxCAPrice > 0 ? formatCurrency(stringBoxCAPrice * caQty) : '—',
        ],
      });
    }
    if (includeStandaloneLabor) {
      rows.push({
        cells: [
          'Mão de Obra',
          standaloneLaborDesc || 'Instalação e comissionamento',
          '1 serv',
          standaloneLaborWarranty || '12 meses',
          standaloneLaborPrice > 0 ? formatCurrency(standaloneLaborPrice) : '—',
        ],
      });
    }
    if (includeStandaloneFreight) {
      rows.push({
        cells: [
          'Frete',
          standaloneFreightDesc || 'Transporte e entrega no local',
          '1 serv',
          'Não aplicável',
          standaloneFreightPrice > 0 ? formatCurrency(standaloneFreightPrice) : '—',
        ],
      });
    }

    if (rows.length === 0) {
      rows.push({
        cells: ['Item Avulso', 'Nenhum item selecionado — informe na observação', '1 un', 'Conforme fabricante', '—'],
      });
    }

    const headerH = 8.5;
    doc.setFillColor(...theme);
    doc.rect(margin, y, contentWidth, headerH, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.2);
    doc.setFont(undefined, 'bold');

    let cx = margin;
    cols.forEach((c) => {
      doc.text(c.label, cx + 2.2, y + 5.6);
      cx += c.w;
    });

    y += headerH;

    doc.setFontSize(7.3);
    rows.forEach((row, idx) => {
      const wrappedItem = doc.splitTextToSize(row.cells[0], cols[0].w - 4);
      const wrappedSpec = doc.splitTextToSize(row.cells[1], cols[1].w - 4);
      const wrappedWar = doc.splitTextToSize(row.cells[3], cols[3].w - 4);
      const lineCount = Math.max(wrappedItem.length, wrappedSpec.length, wrappedWar.length, 1);
      const rowH = Math.max(11, lineCount * 3.8 + 4.2);

      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 252 : 252);
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin, y, contentWidth, rowH, 'FD');

      let rx = margin;
      cols.forEach((c, cIdx) => {
        if (cIdx < cols.length - 1) {
          doc.line(rx + c.w, y, rx + c.w, y + rowH);
        }
        doc.setTextColor(cIdx === 0 ? 15 : 51, cIdx === 0 ? 23 : 65, cIdx === 0 ? 42 : 85);
        doc.setFont(undefined, cIdx === 0 || cIdx === 2 || cIdx === 4 ? 'bold' : 'normal');

        if (cIdx === 0) {
          doc.text(wrappedItem, rx + 2, y + 4.7);
        } else if (cIdx === 1) {
          doc.text(wrappedSpec, rx + 2, y + 4.7);
        } else if (cIdx === 3) {
          doc.text(wrappedWar, rx + 2, y + 4.7);
        } else if (cIdx === 2) {
          doc.text(row.cells[2], rx + c.w / 2, y + rowH / 2 + 1.2, { align: 'center' });
        } else if (cIdx === 4) {
          doc.text(row.cells[4], rx + c.w - 2, y + rowH / 2 + 1.2, { align: 'right' });
        }
        rx += c.w;
      });

      y += rowH;
    });

    if (standaloneNotes.trim()) {
      y += 5;
      const obsLines = doc.splitTextToSize(standaloneNotes.trim(), contentWidth - 8);
      const obsH = Math.max(13, obsLines.length * 4 + 6.5);
      doc.setFillColor(...softTheme);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(margin, y, contentWidth, obsH, 2, 2, 'FD');
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(7.4);
      doc.setFont(undefined, 'bold');
      doc.text('Observações:', margin + 4, y + 5.2);
      doc.setFont(undefined, 'normal');
      doc.text(obsLines, margin + 4, y + 9.8);
      y += obsH;
    }

    y += 6;
    doc.setFillColor(...theme);
    doc.roundedRect(margin, y, contentWidth, 17, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text(`VALOR TOTAL À VISTA: ${formatCurrency(totalInvest)}`, margin + 5, y + 11);

    y += 21;
    if (cardInstallments > 1) {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(margin, y, contentWidth, 10.5, 2, 2, 'FD');
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(8.4);
      doc.setFont(undefined, 'bold');
      doc.text(
        `Cartão de Crédito: ${cardInstallments}x de ${formatCurrency(cardInstallmentValue)} (Total estimado: ${formatCurrency(cardTotalInvest)})`,
        margin + 4,
        y + 6.8
      );
      y += 14.5;
    }

    const legalText =
      'As garantias dos equipamentos seguem os prazos e condições dos respectivos fabricantes. O cabeamento solar não possui garantia de fabricante no formato de equipamento, sendo informada sua vida útil estimada de pelo menos 35 anos. Orçamento avulso válido por 7 dias, sujeito à disponibilidade de estoque.';
    const wrappedLegal = doc.splitTextToSize(legalText, contentWidth - 8);
    const legalBoxH = Math.max(24, wrappedLegal.length * 3.9 + 11);

    if (y + legalBoxH > 278) {
      y = 278 - legalBoxH;
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, legalBoxH, 2, 2, 'FD');
    doc.setTextColor(...theme);
    doc.setFontSize(8.2);
    doc.setFont(undefined, 'bold');
    doc.text('GARANTIAS, VIDA ÚTIL E CONDIÇÕES', margin + 4, y + 6);

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.3);
    doc.setFont(undefined, 'normal');
    doc.text(wrappedLegal, margin + 4, y + 11.5);

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.1);
    doc.text(
      `${companyConfig.razao || 'RD Engenharia'}  •  ${companyConfig.tel || ''}`,
      margin + 4,
      288
    );

    doc.save(`Orcamento_Avulso_${clientName || 'RD_Solar'}.pdf`);
  };

  // --- PÁGINA 1: APRESENTAÇÃO DA EMPRESA (ON-GRID / HÍBRIDO) ---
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

    if (config.coverImage && config.coverImage.startsWith('data:image/')) {
      try {
        doc.addImage(config.coverImage, getImageFormat(config.coverImage), 0, 0, pageWidth, 42);
      } catch (err) {
        pushDiagnostic('warn', 'pdf:addImage', err, { slot: 'presentation:cover' });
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
          const drawW = props.width * ratio;
          const drawH = props.height * ratio;
          const drawX = boxX + (boxW - drawW) / 2;
          const drawY = boxY + (boxH - drawH) / 2;

          safeAddImage(
            doc,
            'presentation:logo',
            config.logo,
            getImageFormat(config.logo),
            drawX,
            drawY,
            drawW,
            drawH
          );
        } catch (err) {
          pushDiagnostic('warn', 'pdf:logoProps', err, { slot: 'presentation:logo' });
        }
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
      safeAddImage(
        doc,
        'presentation:timeline',
        config.timelineImage,
        getImageFormat(config.timelineImage),
        margin,
        y,
        contentWidth,
        stepH
      );
    } else {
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

        doc.setTextColor(isLast ? 255 : 15, isLast ? 255 : 23, isLast ? 255 : 42);
        doc.setFontSize(6.8);
        doc.setFont(undefined, 'bold');
        doc.text(doc.splitTextToSize(item.step, stepW - 3), x + stepW / 2, y + 13.5, { align: 'center' });

        doc.setTextColor(isLast ? 241 : 71, isLast ? 245 : 85, isLast ? 249 : 105);
        doc.setFontSize(6.0);
        doc.setFont(undefined, 'normal');
        doc.text(doc.splitTextToSize(item.desc, stepW - 3), x + stepW / 2, y + 24.5, { align: 'center' });

        if (!isLast) {
          const arrowStartX = x + stepW + 0.7;
          const arrowEndX = x + stepW + arrowGap - 1.5;
          const arrowY = y + stepH / 2;

          doc.setDrawColor(...theme);
          doc.setFillColor(...theme);
          doc.setLineWidth(0.7);
          doc.line(arrowStartX, arrowY, arrowEndX, arrowY);
          doc.triangle(arrowEndX, arrowY - 1.8, arrowEndX + 2.2, arrowY, arrowEndX, arrowY + 1.8, 'F');
          doc.setLineWidth(0.2);
        }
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

    if (config.warrantyImage && config.warrantyImage.startsWith('data:image/')) {
      safeAddImage(
        doc,
        'presentation:warranty',
        config.warrantyImage,
        getImageFormat(config.warrantyImage),
        margin,
        y,
        contentWidth,
        wCardH
      );
    } else {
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
    }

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

  // --- PÁGINA 1: APRESENTAÇÃO BOMBEAMENTO SOLAR ---
  const drawPumpPresentationPage = (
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

    const cover = config.pumpCoverImage || config.coverImage;
    if (cover && cover.startsWith('data:image/')) {
      try {
        doc.addImage(cover, getImageFormat(cover), 0, 0, pageWidth, 42);
      } catch (err) {
        pushDiagnostic('warn', 'pdf:addImage', err, { slot: 'pump:cover' });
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

      doc.setFontSize(8.2);
      doc.text('Captação e transferência de água direto com energia do sol.', margin, 33.5);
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
      {
        title: 'Independência energética',
        text: 'Ideal para áreas rurais, sítios e poços distantes da rede elétrica.',
      },
      {
        title: 'Sem baterias complexas',
        text: 'Operação direta com o sol, reduzindo manutenção e troca de insumos.',
      },
      {
        title: 'Economia operacional',
        text: 'Dispensa gastos recorrentes com energia da rede ou combustível de gerador.',
      },
      {
        title: 'Uso versátil',
        text: 'Atende bebedouros, reservatórios, irrigação e abastecimento da propriedade.',
      },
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
      {
        q: 'Como o sistema funciona sem energia da rede?',
        a: 'Os painéis solares alimentam o controlador/bomba durante as horas de sol, recalcando a água para caixa d’água ou reservatório.',
      },
      {
        q: 'E nos dias nublados ou à noite?',
        a: 'A vazão acompanha a radiação solar do dia; por isso, recomenda-se dimensionar reservatório com autonomia para o consumo diário.',
      },
      {
        q: 'Quais dados definem o kit correto?',
        a: 'Altura manométrica total (profundidade + desnível + perdas), volume diário desejado (L/dia) e potência de placa/bomba.',
      },
      {
        q: 'Qual a manutenção necessária?',
        a: 'Limpeza periódica dos módulos, verificação das conexões elétricas e acompanhamento do nível do reservatório.',
      },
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

  // --- GERAÇÃO DE PDF ---
  const generatePDF = async () => {
    setIsGenerating(true);
    try {
      const doc = new jsPDF();
      const theme = hexToRgb(companyConfig.themeColor);

      if (!companyConfig.logo) {
        pushDiagnostic('warn', 'pdf:preflight', 'Logo da empresa não configurada.');
      }

      if (isStandalone) {
        if (totalInvest <= 0) {
          pushDiagnostic('warn', 'pdf:preflight', 'Orçamento avulso com valor total zerado.');
        }
        generateStandalonePDF(doc, theme);
        return;
      }

      if (isPump) {
        if (totalInvest <= 0) {
          pushDiagnostic('warn', 'pdf:preflight', 'Bombeamento solar com valor total zerado.');
        }
        drawPumpPresentationPage(doc, theme, companyConfig);
        doc.addPage();

        doc.setFillColor(...theme);
        doc.rect(0, 0, 210, 35, 'F');
        doc.setTextColor(255);
        doc.setFontSize(20);
        doc.text(companyConfig.razao || 'RD Engenharia', 15, 12);

        doc.setFontSize(8);
        doc.text(`CNPJ: ${companyConfig.cnpj || 'Não informado'}`, 15, 18);
        doc.text(`WhatsApp: ${companyConfig.tel || 'Não informado'}`, 15, 23);
        doc.text('Soluções em Bombeamento Solar', 15, 28);

        if (companyConfig.logo) {
          safeAddImage(
            doc,
            'pump:logo',
            companyConfig.logo,
            getImageFormat(companyConfig.logo),
            165,
            3,
            30,
            25
          );
        }

        let y = 48;
        doc.setTextColor(40);
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text('PROPOSTA TÉCNICO-COMERCIAL — BOMBEAMENTO SOLAR', 15, y);

        y += 9;
        doc.setFontSize(9);
        doc.setFont(undefined, 'normal');
        doc.text(`Cliente: ${clientName || 'Não identificado'}`, 15, y);
        doc.text(`Doc: ${clientDoc || '---'}`, 120, y);
        y += 5;
        doc.text(`Endereço: ${clientAddress || '---'}`, 15, y);
        y += 5;
        doc.text(`Data: ${new Date(quoteDate).toLocaleDateString('pt-BR')}  |  Sistema: ${systemType}`, 15, y);

        y += 12;
        doc.setFillColor(248, 250, 252);
        doc.rect(15, y, 180, 74, 'F');
        doc.setTextColor(...theme);
        doc.setFontSize(10.5);
        doc.setFont(undefined, 'bold');
        doc.text('ESPECIFICAÇÕES DO CONJUNTO', 20, y + 9);

        doc.setTextColor(51, 65, 85);
        doc.setFontSize(9.2);
        doc.setFont(undefined, 'normal');
        doc.text(`• Placa (Marca / Potência): ${pumpPanelBrand || '---'} — ${pumpPanelPower || '---'} Wp`, 20, y + 19);
        doc.text(`• Bomba (Marca / Potência): ${pumpBrand || '---'} — ${pumpPower || '---'}`, 20, y + 27.5);
        doc.text(`• Altura Manométrica: ${pumpHeadMeters || '---'} m`, 20, y + 36);
        doc.text(`• Água por Dia: ${dailyWaterLiters || '---'} L/dia`, 20, y + 44.5);
        doc.text('• Incluso: Kit de equipamentos + instalação dos equipamentos', 20, y + 53);
        doc.text('• Não incluso: Canos, conexões e cabos elétricos (medição no local)', 20, y + 61.5);
        doc.text('• Dimensionamento: Validado conforme tabela/simulador do fabricante', 20, y + 70);

        y += 88;
        doc.setFillColor(...theme);
        doc.rect(15, y, 180, 18, 'F');
        doc.setTextColor(255);
        doc.setFontSize(13);
        doc.setFont(undefined, 'bold');
        doc.text(`VALOR TOTAL À VISTA: ${formatCurrency(totalInvest)}`, 25, y + 11.5);

        y += 28;
        if (cardInstallments > 1) {
          doc.setTextColor(30, 41, 59);
          doc.setFontSize(9.8);
          doc.setFont(undefined, 'bold');
          const cardLines = doc.splitTextToSize(
            `Cartão de Crédito: ${cardInstallments}x de ${formatCurrency(cardInstallmentValue)} (Total estimado: ${formatCurrency(cardTotalInvest)})`,
            180
          );
          doc.text(cardLines, 15, y);
          y += cardLines.length * 5.2 + 9;
        }

        drawScopeNote(doc, 15, y, 180, true);

        y += 20;
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8);
        doc.text('* Orçamento válido por 7 dias. Sujeito à disponibilidade de estoque do fornecedor.', 15, y);

        doc.save(`Proposta_Bombeamento_${clientName || 'RD_Solar'}.pdf`);
        return;
      }

      const qtd = overrideQtdP ? Number(overrideQtdP) : calculatedQtdP || 0;
      const totalKwp = ((qtd * Number(panelPower)) / 1000).toFixed(2);

      if (qtd <= 0) {
        pushDiagnostic('warn', 'pdf:preflight', 'Quantidade de módulos igual a 0; verifique consumo ou override.');
      }
      if (totalInvest <= 0) {
        pushDiagnostic('warn', 'pdf:preflight', 'Investimento total igual a R$ 0,00.');
      }

      const custoKwhInjetado = 0.35;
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
        safeAddImage(
          doc,
          'page2:logo',
          companyConfig.logo,
          getImageFormat(companyConfig.logo),
          165,
          3,
          30,
          25
        );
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

      if (chartCanvasRef.current) {
        const ctx = chartCanvasRef.current.getContext('2d');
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

          const chartImg = chart.toBase64Image();
          safeAddImage(doc, 'page2:chart', chartImg, 'PNG', 15, y + 4, 180, 50);
          chart.destroy();
        }
      } else {
        pushDiagnostic('warn', 'pdf:chart', 'Canvas do gráfico não encontrado.');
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
        safeAddImage(
          doc,
          'page2:panel',
          companyConfig.panelImage,
          getImageFormat(companyConfig.panelImage),
          165,
          y + 8,
          20,
          20
        );
      }
      if (activeInverterImg) {
        safeAddImage(
          doc,
          'page2:inverter',
          activeInverterImg,
          getImageFormat(activeInverterImg),
          140,
          y + 8,
          20,
          20
        );
      }
      if (isHybrid && activeBatteryImg) {
        safeAddImage(
          doc,
          'page2:battery',
          activeBatteryImg,
          getImageFormat(activeBatteryImg),
          115,
          y + 8,
          20,
          20
        );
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

      const tariff = 1.17;
      const totalMonthlyCons =
        consumptionType === 'media'
          ? parseFloat(avgConsumption || '0')
          : monthlyConsumptions.reduce((a, b) => Number(a) + Number(b), 0) / 12;
      const totalCompCons = compensationUnits.reduce((acc, u) => acc + (parseFloat(u.consumption) || 0), 0);
      const totalSystemCons = totalMonthlyCons + totalCompCons;

      const currentMonthlyBill = totalSystemCons * tariff;
      const totalRateioFatura = compensationUnits.reduce((acc, u) => {
        const c = parseFloat(u.consumption) || 0;
        return acc + Math.max(taxaMinima, c * custoKwhInjetado);
      }, 0);
      const newEstimatedBill = faturaUG + totalRateioFatura;
      const monthlySaving = currentMonthlyBill - newEstimatedBill;
      const tariffEscalation = 0.06;

      let accumulated25Years = 0;
      let accumulatedForPayback = 0;
      let paybackYears = 0;
      let paybackReached = false;

      for (let year = 1; year <= 25; year++) {
        const annualSaving = monthlySaving * 12 * Math.pow(1 + tariffEscalation, year - 1);
        accumulated25Years += annualSaving;

        if (!paybackReached && monthlySaving > 0) {
          if (accumulatedForPayback + annualSaving >= totalInvest) {
            const remaining = totalInvest - accumulatedForPayback;
            paybackYears = (year - 1) + remaining / annualSaving;
            paybackReached = true;
          } else {
            accumulatedForPayback += annualSaving;
          }
        }
      }

      y += 8;
      doc.setTextColor(60);
      doc.setFontSize(9);
      doc.setFont(undefined, 'normal');
      doc.text(
        `• Payback (Retorno do Investimento): ~ ${paybackReached ? paybackYears.toFixed(1) : '0.0'} anos`,
        15,
        y
      );
      doc.text(`• Economia Estimada (25 anos): ~ ${formatCurrency(accumulated25Years)}`, 110, y);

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
            const drawW = props.width * ratio;
            const drawH = props.height * ratio;
            const drawX = bx + (bankSlotW - drawW) / 2;
            const drawY = y + (bankSlotH - drawH) / 2;

            safeAddImage(doc, `page2:bank:${idx}`, bankImg, getImageFormat(bankImg), drawX, drawY, drawW, drawH);
          } catch (err) {
            pushDiagnostic('warn', 'pdf:bankProps', err, { slot: `page2:bank:${idx}` });
          }
        });
        y += bankSlotH + 3;
      }

      y += 6;
      drawScopeNote(doc, 15, y, 180, false);

      y += 14;
      doc.setFontSize(7);
      doc.setTextColor(150);
      doc.text('* ORÇAMENTO VÁLIDO POR 7 DIAS.', 15, y);

      if (systemType === 'On-Grid') {
        doc.addPage();
        drawTestimonialPage(doc, theme, companyConfig);
      }

      doc.save(`Proposta_${clientName || 'RD_Solar'}.pdf`);
    } catch (error) {
      console.error(error);
      pushDiagnostic('error', 'pdf:generate', error);
      alert('Erro ao gerar PDF. Abra o painel de Logs / Erros para copiar o diagnóstico.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAIAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const result = await analyzeEnergyConsumption({
        clientCity: hspCapitais.find((c) => c.hsp === cityHsp)?.capital || 'Desconhecida',
        avgConsumption: Number(avgConsumption) || 0,
        monthlyConsumptions: monthlyConsumptions.map((v) => Number(v) || 0),
        panelPower: Number(panelPower),
        inverterBrand,
      });
      setAiAnalysis(result);
    } catch (error) {
      console.error(error);
      pushDiagnostic('error', 'ai:analyze', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <ProposalErrorBoundary
      onCaptureError={(stage, err, extra) => pushDiagnostic('error', stage, err, extra)}
    >
      <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-3xl font-black text-slate-800 tracking-tighter uppercase italic">Novo Orçamento</h2>
            <p className="text-slate-400 text-sm font-medium">Preencha os dados abaixo para gerar a proposta técnica.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSaveQuote}
              className="flex items-center gap-2 px-4 py-4 rounded-2xl font-black uppercase text-xs tracking-widest border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all"
            >
              {saveFeedback ? <Check size={16} className="text-emerald-600" /> : <Save size={16} />}
              {saveFeedback || 'Salvar'}
            </button>
            <button
              type="button"
              onClick={() => setIsSavedQuotesOpen(true)}
              className="flex items-center gap-2 px-4 py-4 rounded-2xl font-black uppercase text-xs tracking-widest border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all"
            >
              <FolderOpen size={16} />
              Salvos ({savedQuotes.length})
            </button>
            <button
              type="button"
              onClick={() => setIsDiagnosticsOpen(true)}
              className={`flex items-center gap-2 px-4 py-4 rounded-2xl font-black uppercase text-xs tracking-widest border transition-all ${
                errorCount > 0
                  ? 'bg-red-50 text-red-700 border-red-300 hover:bg-red-100'
                  : warnCount > 0
                    ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <AlertTriangle size={16} />
              Logs / Erros ({diagnostics.length})
            </button>
            <button
              onClick={generatePDF}
              disabled={isGenerating}
              className="flex items-center gap-2 bg-orange-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-orange-700 transition-all shadow-xl shadow-orange-900/20 active:scale-95 disabled:bg-slate-400"
            >
              {isGenerating ? 'Processando...' : <><FileDown size={18} /> Gerar Proposta PDF</>}
            </button>
          </div>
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
              {isPump ? (
                <Droplets className="text-orange-600" size={18} />
              ) : isStandalone ? (
                <ClipboardList className="text-orange-600" size={18} />
              ) : (
                <HardHat className="text-orange-600" size={18} />
              )}
              <span className="text-[10px] font-black text-slate-400">
                {isPump
                  ? 'Bombeamento Solar'
                  : isStandalone
                    ? 'Orçamento Avulso (1 Folha PDF)'
                    : 'Engenharia e Equipamentos'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-1 rounded-xl">
              {availableSystemTypes.map((tipo) => (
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

          {isStandalone ? (
            <div className="space-y-6">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Escolha o que entra neste orçamento avulso
                  </p>
                  <button
                    type="button"
                    onClick={() => setAutoSumStandalone((v) => !v)}
                    className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase border transition-all ${
                      autoSumStandalone
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {autoSumStandalone ? 'Soma automática: ON' : 'Soma automática: OFF (Manual)'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Placa Solar', active: includeStandalonePanel, toggle: () => setIncludeStandalonePanel((v) => !v) },
                    { label: 'Inversor', active: includeStandaloneInverter, toggle: () => setIncludeStandaloneInverter((v) => !v) },
                    { label: 'Estrutura', active: includeStandaloneStructure, toggle: () => setIncludeStandaloneStructure((v) => !v) },
                    { label: 'Cabeamento', active: includeStandaloneCabling, toggle: () => setIncludeStandaloneCabling((v) => !v) },
                    { label: 'String Box CC', active: includeStringBoxCC, toggle: () => setIncludeStringBoxCC((v) => !v) },
                    { label: 'String Box CA', active: includeStringBoxCA, toggle: () => setIncludeStringBoxCA((v) => !v) },
                    { label: 'Mão de Obra', active: includeStandaloneLabor, toggle: () => setIncludeStandaloneLabor((v) => !v) },
                    { label: 'Frete', active: includeStandaloneFreight, toggle: () => setIncludeStandaloneFreight((v) => !v) },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={chip.toggle}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all ${
                        chip.active
                          ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                          : 'bg-white text-slate-500 border-slate-200 hover:border-orange-400'
                      }`}
                    >
                      {chip.active ? '✓ ' : '+ '}
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {includeStandalonePanel && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Placa Solar — Marca</label>
                      <select
                        value={standalonePanelBrand}
                        onChange={(e) => setStandalonePanelBrand(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                      >
                        {paineisPadrao.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    {standalonePanelBrand === 'Outro' && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Marca Manual da Placa</label>
                        <input
                          type="text"
                          value={standaloneManualPanel}
                          onChange={(e) => setStandaloneManualPanel(e.target.value)}
                          className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                          placeholder="Ex: Tier 1 N-Type"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Quantidade de Placas</label>
                      <input
                        type="number"
                        min={1}
                        value={standalonePanelQty}
                        onChange={(e) => setStandalonePanelQty(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Potência da Placa (Wp)</label>
                      <input
                        type="text"
                        value={standalonePanelPower}
                        onChange={(e) => setStandalonePanelPower(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: 575"
                      />
                    </div>

                    <div className="md:col-span-2 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Garantia Placa Solar</label>
                      <input
                        type="text"
                        value={standalonePanelWarranty}
                        onChange={(e) => setStandalonePanelWarranty(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: 10 anos produto / 25 anos eficiência"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor Unitário Placa (R$)</label>
                      <input
                        type="text"
                        value={formattedStandalonePanelPrice}
                        onChange={(e) =>
                          handleCurrencyInput(e.target.value, setStandalonePanelPrice, setFormattedStandalonePanelPrice)
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                {includeStandaloneInverter && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Inversor — Marca</label>
                      <select
                        value={standaloneInverterBrand}
                        onChange={(e) => setStandaloneInverterBrand(e.target.value)}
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
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Qtd Inversor / Micro</label>
                      <input
                        type="number"
                        min={1}
                        value={standaloneInverterQty}
                        onChange={(e) => setStandaloneInverterQty(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                      />
                    </div>

                    {standaloneInverterBrand === 'Outro' && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Marca Manual do Inversor</label>
                        <input
                          type="text"
                          value={standaloneManualInverter}
                          onChange={(e) => setStandaloneManualInverter(e.target.value)}
                          className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                          placeholder="Ex: Microinversor Hoymiles / APsystems"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Potência Inversor (kW)</label>
                      <input
                        type="text"
                        value={standaloneInverterPower}
                        onChange={(e) => setStandaloneInverterPower(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: 5"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Garantia Inversor</label>
                      <input
                        type="text"
                        value={standaloneInverterWarranty}
                        onChange={(e) => setStandaloneInverterWarranty(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: 10 anos"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor Unitário Inversor (R$)</label>
                      <input
                        type="text"
                        value={formattedStandaloneInverterPrice}
                        onChange={(e) =>
                          handleCurrencyInput(
                            e.target.value,
                            setStandaloneInverterPrice,
                            setFormattedStandaloneInverterPrice
                          )
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                {includeStandaloneStructure && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Estrutura de Fixação</label>
                      <select
                        value={standaloneStructure}
                        onChange={(e) => setStandaloneStructure(e.target.value as StandaloneStructureType)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                      >
                        {estruturasAvulso.map((est) => (
                          <option key={est} value={est}>
                            {est}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Garantia Estrutura</label>
                      <input
                        type="text"
                        value={standaloneStructureWarranty}
                        onChange={(e) => setStandaloneStructureWarranty(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: 35 anos"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Detalhe da Estrutura (Opcional)</label>
                      <input
                        type="text"
                        value={standaloneStructureNotes}
                        onChange={(e) => setStandaloneStructureNotes(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: Perfil alumínio / trilho duplo"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor Estrutura (R$)</label>
                      <input
                        type="text"
                        value={formattedStandaloneStructurePrice}
                        onChange={(e) =>
                          handleCurrencyInput(
                            e.target.value,
                            setStandaloneStructurePrice,
                            setFormattedStandaloneStructurePrice
                          )
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                {includeStandaloneCabling && (
                  <>
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Cabeamento Solar</label>
                      <input
                        type="text"
                        value={standaloneCabling}
                        onChange={(e) => setStandaloneCabling(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: Cabo solar 6mm² (100m vermelho + 100m preto)"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Vida Útil Cabeamento</label>
                      <input
                        type="text"
                        value={standaloneCablingLifespan}
                        onChange={(e) => setStandaloneCablingLifespan(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Vida útil de pelo menos 35 anos"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor Cabeamento (R$)</label>
                      <input
                        type="text"
                        value={formattedStandaloneCablingPrice}
                        onChange={(e) =>
                          handleCurrencyInput(
                            e.target.value,
                            setStandaloneCablingPrice,
                            setFormattedStandaloneCablingPrice
                          )
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                {includeStringBoxCC && (
                  <>
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">String Box CC</label>
                      <input
                        type="text"
                        value={stringBoxCCSpec}
                        onChange={(e) => setStringBoxCCSpec(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: String Box CC 1000V 2 entradas"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Qtd CC</label>
                        <input
                          type="number"
                          min={1}
                          value={stringBoxCCQty}
                          onChange={(e) => setStringBoxCCQty(Math.max(1, Number(e.target.value) || 1))}
                          className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Garantia CC</label>
                        <input
                          type="text"
                          value={stringBoxCCWarranty}
                          onChange={(e) => setStringBoxCCWarranty(e.target.value)}
                          className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor Unitário String Box CC (R$)</label>
                      <input
                        type="text"
                        value={formattedStringBoxCCPrice}
                        onChange={(e) =>
                          handleCurrencyInput(e.target.value, setStringBoxCCPrice, setFormattedStringBoxCCPrice)
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                {includeStringBoxCA && (
                  <>
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">String Box CA</label>
                      <input
                        type="text"
                        value={stringBoxCASpec}
                        onChange={(e) => setStringBoxCASpec(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: String Box CA DPS + Disjuntor 32A"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Qtd CA</label>
                        <input
                          type="number"
                          min={1}
                          value={stringBoxCAQty}
                          onChange={(e) => setStringBoxCAQty(Math.max(1, Number(e.target.value) || 1))}
                          className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Garantia CA</label>
                        <input
                          type="text"
                          value={stringBoxCAWarranty}
                          onChange={(e) => setStringBoxCAWarranty(e.target.value)}
                          className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor Unitário String Box CA (R$)</label>
                      <input
                        type="text"
                        value={formattedStringBoxCAPrice}
                        onChange={(e) =>
                          handleCurrencyInput(e.target.value, setStringBoxCAPrice, setFormattedStringBoxCAPrice)
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                {includeStandaloneLabor && (
                  <>
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Mão de Obra — Descrição</label>
                      <input
                        type="text"
                        value={standaloneLaborDesc}
                        onChange={(e) => setStandaloneLaborDesc(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: Instalação, montagem e comissionamento"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Garantia Mão de Obra</label>
                      <input
                        type="text"
                        value={standaloneLaborWarranty}
                        onChange={(e) => setStandaloneLaborWarranty(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: 12 meses"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor Mão de Obra (R$)</label>
                      <input
                        type="text"
                        value={formattedStandaloneLaborPrice}
                        onChange={(e) =>
                          handleCurrencyInput(
                            e.target.value,
                            setStandaloneLaborPrice,
                            setFormattedStandaloneLaborPrice
                          )
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                {includeStandaloneFreight && (
                  <>
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Frete — Descrição</label>
                      <input
                        type="text"
                        value={standaloneFreightDesc}
                        onChange={(e) => setStandaloneFreightDesc(e.target.value)}
                        className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                        placeholder="Ex: Frete até a obra / transportadora"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">Valor do Frete (R$)</label>
                      <input
                        type="text"
                        value={formattedStandaloneFreightPrice}
                        onChange={(e) =>
                          handleCurrencyInput(
                            e.target.value,
                            setStandaloneFreightPrice,
                            setFormattedStandaloneFreightPrice
                          )
                        }
                        className="w-full p-4 bg-orange-50/60 border-2 border-orange-100 rounded-2xl font-black text-orange-600 outline-none"
                        placeholder="R$ 0,00"
                      />
                    </div>
                  </>
                )}

                <div className="md:col-span-2 lg:col-span-3 space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Observações no PDF (Opcional)</label>
                  <input
                    type="text"
                    value={standaloneNotes}
                    onChange={(e) => setStandaloneNotes(e.target.value)}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                    placeholder="Ex: Retirada no depósito ou entrega combinada"
                  />
                </div>

                <div className="md:col-span-2 lg:col-span-3 space-y-1">
                  <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">
                    Valor Total à Vista (Orçamento Avulso){' '}
                    {autoSumStandalone ? '— Soma automática dos itens' : '— Manual'}
                  </label>
                  <input
                    type="text"
                    readOnly={autoSumStandalone}
                    value={autoSumStandalone ? formatCurrency(standaloneItemsSum) : formattedStandaloneCashValue}
                    onChange={(e) =>
                      handleCurrencyInput(e.target.value, setStandaloneCashValue, setFormattedStandaloneCashValue)
                    }
                    className={`w-full p-5 bg-orange-50 border-2 border-orange-100 rounded-2xl text-2xl font-black text-orange-600 outline-none focus:border-orange-500 ${
                      autoSumStandalone ? 'opacity-90 cursor-not-allowed' : ''
                    }`}
                    placeholder="R$ 0,00"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Cartão de Crédito (Parcelas)</label>
                  <select
                    value={cardInstallments}
                    onChange={(e) => setCardInstallments(Number(e.target.value))}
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
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Acréscimo / Encargos Estimados (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={cardFeePercent}
                    onChange={(e) => setCardFeePercent(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Simulação Cartão</label>
                  <div className="w-full p-4 bg-slate-900 text-white rounded-2xl font-black text-sm flex items-center justify-between">
                    <span>{cardInstallments > 1 ? `${cardInstallments}x` : 'À vista'}</span>
                    <span>
                      {cardInstallments > 1
                        ? `${formatCurrency(cardInstallmentValue)}/mês`
                        : formatCurrency(totalInvest)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : isPump ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Placa — Marca</label>
                  <select
                    value={pumpPanelBrand}
                    onChange={(e) => setPumpPanelBrand(e.target.value)}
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
                    value={pumpPanelPower}
                    onChange={(e) => setPumpPanelPower(e.target.value)}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                    placeholder="Ex: 575"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Bomba — Marca</label>
                  <input
                    type="text"
                    value={pumpBrand}
                    onChange={(e) => setPumpBrand(e.target.value)}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                    placeholder="Ex: Fortlev"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Bomba — Potência</label>
                  <input
                    type="text"
                    value={pumpPower}
                    onChange={(e) => setPumpPower(e.target.value)}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                    placeholder="Ex: 750 W ou 1 CV"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Altura Manométrica (m)</label>
                  <input
                    type="text"
                    value={pumpHeadMeters}
                    onChange={(e) => setPumpHeadMeters(e.target.value)}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                    placeholder="Ex: 45"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Água por Dia (L/dia)</label>
                  <input
                    type="text"
                    value={dailyWaterLiters}
                    onChange={(e) => setDailyWaterLiters(e.target.value)}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                    placeholder="Ex: 10000"
                  />
                </div>

                <div className="md:col-span-2 lg:col-span-3 space-y-1">
                  <label className="text-[10px] font-bold text-orange-600 uppercase ml-2">
                    Valor Total à Vista (Kit + Instalação dos Equipamentos)
                  </label>
                  <input
                    type="text"
                    value={formattedPumpCashValue}
                    onChange={(e) => handleCurrencyInput(e.target.value, setPumpCashValue, setFormattedPumpCashValue)}
                    className="w-full p-5 bg-orange-50 border-2 border-orange-100 rounded-2xl text-2xl font-black text-orange-600 outline-none focus:border-orange-500"
                    placeholder="R$ 0,00"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Cartão de Crédito (Parcelas)</label>
                  <select
                    value={cardInstallments}
                    onChange={(e) => setCardInstallments(Number(e.target.value))}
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
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Acréscimo / Encargos Estimados (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={cardFeePercent}
                    onChange={(e) => setCardFeePercent(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none"
                    placeholder="Ex: 0 ou 12.5"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Simulação Cartão</label>
                  <div className="w-full p-4 bg-slate-900 text-white rounded-2xl font-black text-sm flex items-center justify-between">
                    <span>{cardInstallments > 1 ? `${cardInstallments}x` : 'À vista'}</span>
                    <span>
                      {cardInstallments > 1
                        ? `${formatCurrency(cardInstallmentValue)}/mês`
                        : formatCurrency(totalInvest)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
                <p className="font-black uppercase text-[11px]">Escopo do orçamento e medição em campo</p>
                <p>
                  <strong>Incluso:</strong> kit de equipamentos + instalação dos equipamentos.{' '}
                  <strong>Não incluso:</strong> canos, conexões e cabos elétricos, pois cada propriedade exige distâncias
                  diferentes e dependem de medição no local.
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
                      onChange={(e) => setConsumptionType(e.target.value as any)}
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
                              const tariff = 1.17;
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
                              const fUG = Math.max(50, injetadoUG * 0.35);
                              const fRateio = compensationUnits.reduce(
                                (acc, u) => acc + Math.max(50, (parseFloat(u.consumption) || 0) * 0.35),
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
                  {cardInstallments > 1 && (
                    <p className="text-sm font-black text-white mb-2">
                      Ou {cardInstallments}x de {formatCurrency(cardInstallmentValue)} no cartão
                    </p>
                  )}
                  <p className="text-xs text-orange-200 font-bold uppercase tracking-widest">
                    Inclui instalação e homologação • Adequações sob medição
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {(isPump || isStandalone) && (
          <div className="bg-orange-600 rounded-[2.5rem] p-10 text-white shadow-2xl flex flex-col justify-center items-center text-center">
            <span className="text-[10px] font-black text-orange-200 uppercase tracking-[0.4em] mb-4">
              {isStandalone
                ? 'Valor Total à Vista — Orçamento Avulso'
                : 'Valor Total à Vista — Bombeamento Solar'}
            </span>
            <h2 className="text-5xl font-black leading-none mb-4">{formatCurrency(totalInvest)}</h2>
            {cardInstallments > 1 && (
              <p className="text-sm font-black text-white mb-2">
                Ou {cardInstallments}x de {formatCurrency(cardInstallmentValue)} no cartão
              </p>
            )}
            <p className="text-xs text-orange-200 font-bold uppercase tracking-widest">
              {isStandalone
                ? [
                    includeStandalonePanel
                      ? `${standalonePanelQty}x ${standalonePanelBrand === 'Outro' ? standaloneManualPanel || 'Placa' : standalonePanelBrand} ${standalonePanelPower}Wp`
                      : null,
                    includeStandaloneInverter
                      ? `${Math.max(1, standaloneInverterQty)}x ${standaloneInverterBrand === 'Outro' ? standaloneManualInverter || 'Inversor' : standaloneInverterBrand} ${standaloneInverterPower}kW`
                      : null,
                    includeStandaloneStructure ? standaloneStructure : null,
                    includeStandaloneCabling ? 'Cabeamento' : null,
                    includeStringBoxCC ? 'String Box CC' : null,
                    includeStringBoxCA ? 'String Box CA' : null,
                    includeStandaloneLabor ? 'Mão de Obra' : null,
                    includeStandaloneFreight ? 'Frete' : null,
                  ]
                    .filter(Boolean)
                    .join(' • ') || 'Itens avulsos selecionados'
                : `${pumpBrand} ${pumpPower} • ${pumpPanelBrand} ${pumpPanelPower}Wp • Inclui instalação`}
            </p>
          </div>
        )}

        <div className="hidden">
          <canvas ref={chartCanvasRef} width="800" height="400"></canvas>
        </div>

        <SavedQuotesModal
          isOpen={isSavedQuotesOpen}
          onClose={() => setIsSavedQuotesOpen(false)}
          quotes={savedQuotes}
          onLoad={handleLoadQuote}
          onDelete={handleDeleteQuote}
          onClearAll={handleClearAllQuotes}
          onExportJson={handleExportQuotesJson}
          onImportJson={handleImportQuotesJson}
          formatCurrency={formatCurrency}
        />

        <ProposalDiagnosticsModal
          isOpen={isDiagnosticsOpen}
          onClose={() => setIsDiagnosticsOpen(false)}
          entries={diagnostics}
          onClear={() => setDiagnostics([])}
          contextMeta={{
            razao: companyConfig.razao || 'RD Engenharia',
            systemType,
            clientName: clientName || '(vazio)',
            quoteDate,
            totalInvest,
            panelPower,
            cityHsp,
            calculatedQtdP,
            overrideQtdP: overrideQtdP || null,
            savedQuotesCount: savedQuotes.length,
          }}
        />
      </div>
    </ProposalErrorBoundary>
  );
}
