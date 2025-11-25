
export enum GrowthStage {
  GERMINATION = 'Germinação',
  SEEDLING = 'Plântula',
  VEGETATION = 'Vegetativo',
  FLOWERING = 'Floração',
  HARVEST = 'Colheita',
  CURING = 'Secagem/Cura'
}

export type PlantOrigin = 'Semente' | 'Clone';

export interface EnvironmentData {
  temperature: number; // Celsius
  humidity: number; // Percent
  ph?: number;
  ec?: number; // Electro-conductivity
  lightHours?: number;
}

export interface LogEntry {
  id: string;
  date: string; // ISO String
  stage: GrowthStage;
  environment: EnvironmentData;
  notes: string;
  images: string[]; // Base64 strings
  weight?: number; // Grams (only for Harvest)
  waterAmount?: number; // Liters (v0.3)
  actions?: string[]; // v0.2 - Array of action tags (e.g., 'watering', 'pruning')
}

export interface EnvironmentLog {
  id: string;
  date: string;
  action: string; // ex: "Mudança de Luz 18/6 -> 12/12"
  details: string;
}

export interface Environment {
  id: string;
  name: string;
  width: number; // cm
  depth: number; // cm
  height: number; // cm
  lightSchedule: string; // ex: "18/6", "12/12", "20/4"
  history: EnvironmentLog[];
}

export interface Task {
  id: string;
  type: string; // 'Watering', 'Nutrients', 'Pruning', 'LST', 'Other'
  date: string; // ISO Date String (Target date)
  completed: boolean;
  completedDate?: string;
  notes?: string;
}

export interface Plant {
  id: string;
  name: string;
  strain?: string; // Genética agora opcional
  origin: PlantOrigin; // Nova opção: Semente ou Clone
  environmentId?: string; // Vínculo com ambiente
  startDate: string;
  currentStage: GrowthStage;
  logs: LogEntry[];
  tasks: Task[]; // v0.2 - Reminders/Tasks system
  archived: boolean;
}

export type ViewState = 'dashboard' | 'calendar' | 'plant-detail' | 'about' | 'gallery';
