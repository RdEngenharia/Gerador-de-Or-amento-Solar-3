export interface EquipmentPhotoOption {
  id: string;
  label: string;
  image: string;
}

export interface CompanyConfig {
  razao: string;
  cnpj: string;
  tel: string;
  logo: string;
  coverImage?: string;
  timelineImage?: string;
  warrantyImage?: string;
  pumpCoverImage?: string;
  pumpKitImage?: string;
  pumpImage?: string;
  themeColor: string;
  chartColor1: string;
  chartColor2: string;
  inverterImage: string;
  panelImage: string;
  batteryImage?: string;
  bankImages?: string[];
  inverterGallery?: EquipmentPhotoOption[];
  batteryGallery?: EquipmentPhotoOption[];
}

export interface CompensationUnit {
  id: string;
  contractNumber: string;
  consumption: string;
}

export interface Equipment {
  description: string;
}

export type SystemType = 'On-Grid' | 'Híbrido' | 'Bombeamento Solar' | 'Avulso';

export type StandaloneStructureType = 'Telhado Metálico' | 'Fibrocimento' | 'Solo';

export type Page = 'budget' | 'photos' | 'config';
