import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Plant, LogEntry, GrowthStage, ViewState, Environment, EnvironmentLog, Task, PlantOrigin } from './types';
import { analyzePlantHealth } from './services/geminiService';
import { EnvironmentChart } from './components/ChartComponent';
import { CalendarView } from './components/CalendarView';
import { 
  Leaf, Droplet, Thermometer, CalendarIcon, Camera, Plus, 
  ChevronLeft, Activity, Wind, Brain, Trash2, Sprout, Pencil, Settings, Filter, Scale, Clock,
  Sun, Ruler, Warehouse, History, Box, Info, Bell, CheckCircle, Circle, AlertCircle,
  Scissors, Bug, Shovel, Anchor, Check, Flag, Timer, Dna, X, Images, ChevronDown, ChevronUp
} from './components/Icons';

// --- MOCK DATA FOR INITIAL LOAD ---
const INITIAL_ENVIRONMENTS: Environment[] = [
  {
    id: 'env-1',
    name: 'Tenda Vega (80x80)',
    width: 80,
    depth: 80,
    height: 160,
    lightSchedule: '18/6',
    history: []
  }
];

const INITIAL_PLANTS: Plant[] = [
  {
    id: '1',
    name: 'OG Kush #1',
    strain: 'OG Kush',
    origin: 'Semente',
    environmentId: 'env-1',
    startDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    currentStage: GrowthStage.VEGETATION,
    archived: false,
    tasks: [],
    logs: [
      {
        id: '101',
        date: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
        stage: GrowthStage.GERMINATION,
        environment: { temperature: 24, humidity: 80 },
        notes: 'Início da germinação.',
        images: [],
        actions: []
      },
      {
        id: '102',
        date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        stage: GrowthStage.VEGETATION,
        environment: { temperature: 24, humidity: 60, ph: 6.2 },
        notes: 'Transplantada para vaso de 11L. Respondendo bem.',
        images: [],
        actions: ['transplant']
      }
    ]
  }
];

// --- CONSTANTS ---
const ACTION_TYPES = [
  { id: 'watering', label: 'Rega', icon: Droplet, color: 'text-blue-500', bg: 'bg-blue-50' },
  { id: 'nutrients', label: 'Nutrientes', icon: Activity, color: 'text-purple-500', bg: 'bg-purple-50' },
  { id: 'pruning', label: 'Poda', icon: Scissors, color: 'text-orange-500', bg: 'bg-orange-50' },
  { id: 'lst', label: 'LST / Treino', icon: Anchor, color: 'text-indigo-500', bg: 'bg-indigo-50' },
  { id: 'pest', label: 'Pragas', icon: Bug, color: 'text-red-500', bg: 'bg-red-50' },
  { id: 'defoliation', label: 'Desfolha', icon: Leaf, color: 'text-green-500', bg: 'bg-green-50' },
  { id: 'transplant', label: 'Transplante', icon: Shovel, color: 'text-amber-500', bg: 'bg-amber-50' },
];

const TASK_TYPES = [
  { id: 'Rega', label: 'Rega' },
  { id: 'Nutrientes', label: 'Fertilização' },
  { id: 'Poda', label: 'Poda' },
  { id: 'LST', label: 'Treino (LST/HST)' },
  { id: 'Outro', label: 'Outro / Personalizado' },
];

// Helper to map Task Type to Action ID for auto-logging
const getActionFromTaskType = (taskType: string) => {
  const map: {[key:string]: string} = {
    'Rega': 'watering',
    'Nutrientes': 'nutrients',
    'Poda': 'pruning',
    'LST': 'lst',
    'Pragas': 'pest',
    'Transplante': 'transplant'
  };
  return map[taskType];
};

// --- STAGE COLORS HELPER ---
export const getStageColor = (stage: GrowthStage) => {
  switch (stage) {
    case GrowthStage.GERMINATION:
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case GrowthStage.SEEDLING:
      return 'bg-lime-100 text-lime-800 border-lime-200';
    case GrowthStage.VEGETATION:
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case GrowthStage.FLOWERING:
      return 'bg-pink-100 text-pink-800 border-pink-200';
    case GrowthStage.HARVEST:
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case GrowthStage.CURING:
      return 'bg-purple-100 text-purple-800 border-purple-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

// Helper for Card Headers (Stronger colors/Gradients)
const getStageGradient = (stage: GrowthStage) => {
  switch (stage) {
    case GrowthStage.GERMINATION:
      return 'bg-gradient-to-r from-blue-600 to-blue-500';
    case GrowthStage.SEEDLING:
      return 'bg-gradient-to-r from-lime-600 to-lime-500';
    case GrowthStage.VEGETATION:
      return 'bg-gradient-to-r from-emerald-600 to-emerald-500';
    case GrowthStage.FLOWERING:
      return 'bg-gradient-to-r from-pink-600 to-pink-500';
    case GrowthStage.HARVEST:
      return 'bg-gradient-to-r from-amber-600 to-amber-500';
    case GrowthStage.CURING:
      return 'bg-gradient-to-r from-purple-600 to-purple-500';
    default:
      return 'bg-gradient-to-r from-gray-700 to-gray-600';
  }
};

export default function App() {
  // --- STATE ---
  const [plants, setPlants] = useState<Plant[]>(() => {
    const saved = localStorage.getItem('cultivo-plants');
    if (saved) {
      const parsed = JSON.parse(saved);
      // Migration Logic for v0.2 / v0.3
      return parsed.map((p: any) => ({
        ...p,
        tasks: p.tasks || [], 
        origin: p.origin || 'Semente', 
        logs: p.logs.map((l: any) => ({ 
          ...l, 
          actions: l.actions || [],
          waterAmount: l.waterAmount // ensure field exists
        })), 
        currentStage: p.currentStage || (p.logs.length > 0 ? p.logs[p.logs.length - 1].stage : GrowthStage.GERMINATION)
      }));
    }
    return INITIAL_PLANTS;
  });

  const [environments, setEnvironments] = useState<Environment[]>(() => {
    const saved = localStorage.getItem('cultivo-environments');
    return saved ? JSON.parse(saved) : INITIAL_ENVIRONMENTS;
  });
  
  const [view, setView] = useState<ViewState>('dashboard');
  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);
  const [selectedEnvironmentId, setSelectedEnvironmentId] = useState<string | null>(null); 
  const [filterStage, setFilterStage] = useState<GrowthStage | 'ALL'>('ALL');
  
  // Gallery Filters
  const [galleryFilterPlant, setGalleryFilterPlant] = useState<string>('ALL');
  const [galleryFilterStage, setGalleryFilterStage] = useState<GrowthStage | 'ALL'>('ALL');
  
  // Image Viewer State
  const [viewingImage, setViewingImage] = useState<string | null>(null);

  // Chart Configuration State (v0.3)
  const [showChart, setShowChart] = useState(true);
  const [chartConfig, setChartConfig] = useState({
    showTemp: true,
    showHum: true,
    showPh: false,
    showEc: false
  });
  const [showChartSettings, setShowChartSettings] = useState(false);

  // Modal States
  const [showAddPlantModal, setShowAddPlantModal] = useState(false);
  const [showEditPlantModal, setShowEditPlantModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showStageModal, setShowStageModal] = useState(false);
  const [showAIAnalysis, setShowAIAnalysis] = useState(false);
  const [showEnvModal, setShowEnvModal] = useState(false);
  const [showLightModal, setShowLightModal] = useState(false);
  const [showHistoryEditModal, setShowHistoryEditModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  
  // Unified Delete Confirmation State
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    type: 'log' | 'plant' | 'environment' | 'history' | 'task' | null;
    targetId: string | null;
  }>({ isOpen: false, type: null, targetId: null });
  
  // AI States
  const [aiResult, setAiResult] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Form Refs & States
  const newPlantNameRef = useRef<HTMLInputElement>(null);
  const newPlantStrainRef = useRef<HTMLInputElement>(null);
  const newPlantDateRef = useRef<HTMLInputElement>(null); 
  const [newPlantEnvId, setNewPlantEnvId] = useState<string>('');
  const [newPlantOrigin, setNewPlantOrigin] = useState<PlantOrigin>('Semente');

  // Environment Form State
  const [envFormData, setEnvFormData] = useState<Partial<Environment> & { id?: string }>({
    name: '', width: 80, depth: 80, height: 160, lightSchedule: '18/6'
  });
  const [customLightInput, setCustomLightInput] = useState('');
  
  // History Edit State
  const [historyEditData, setHistoryEditData] = useState<{ logId: string, date: string, action: string }>({ logId: '', date: '', action: '' });
  
  // Edit Plant State
  const [editPlantData, setEditPlantData] = useState<{name: string, strain: string, origin: PlantOrigin, environmentId: string, startDate: string}>({ name: '', strain: '', origin: 'Semente', environmentId: '', startDate: '' });

  // Task Form State (Enhanced v0.3)
  const [taskFormData, setTaskFormData] = useState<{ type: string, customType: string, date: string, notes: string }>({ type: 'Rega', customType: '', date: '', notes: '' });

  // Log Form State
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logFormData, setLogFormData] = useState<Partial<LogEntry> & { tempImage?: string, dateInput?: string, timeInput?: string, actionsSet?: Set<string> }>({
    environment: { temperature: 24, humidity: 50 },
    notes: '',
    weight: undefined,
    waterAmount: undefined,
    actionsSet: new Set()
  });
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});

  // --- EFFECT ---
  useEffect(() => {
    localStorage.setItem('cultivo-plants', JSON.stringify(plants));
  }, [plants]);

  useEffect(() => {
    localStorage.setItem('cultivo-environments', JSON.stringify(environments));
  }, [environments]);

  // --- GALLERY DATA PROCESSING ---
  const galleryImages = useMemo(() => {
    const allImages: { url: string, date: string, plantName: string, stage: GrowthStage }[] = [];
    
    plants.forEach(plant => {
      if (galleryFilterPlant !== 'ALL' && plant.id !== galleryFilterPlant) return;

      plant.logs.forEach(log => {
        if (galleryFilterStage !== 'ALL' && log.stage !== galleryFilterStage) return;

        log.images.forEach(img => {
          allImages.push({
            url: img,
            date: log.date,
            plantName: plant.name,
            stage: log.stage
          });
        });
      });
    });

    return allImages.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [plants, galleryFilterPlant, galleryFilterStage]);

  const galleryGroupedByDate = useMemo(() => {
    const grouped: { [key: string]: typeof galleryImages } = {};
    galleryImages.forEach(img => {
      const dateKey = new Date(img.date).toLocaleDateString('pt-BR');
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(img);
    });
    return grouped;
  }, [galleryImages]);

  // --- HANDLERS ---
  
  // Environment Handlers
  const openEnvModal = (env?: Environment) => {
    if (env) {
      setEnvFormData({
        id: env.id,
        name: env.name,
        width: env.width,
        depth: env.depth,
        height: env.height,
        lightSchedule: env.lightSchedule
      });
    } else {
      setEnvFormData({ name: '', width: 80, depth: 80, height: 160, lightSchedule: '18/6' });
    }
    setShowEnvModal(true);
  };

  const handleSaveEnvironment = () => {
    if (!envFormData.name) return;
    
    if (envFormData.id) {
      setEnvironments(environments.map(e => e.id === envFormData.id ? {
        ...e,
        name: envFormData.name!,
        width: Number(envFormData.width),
        depth: Number(envFormData.depth),
        height: Number(envFormData.height),
        lightSchedule: envFormData.lightSchedule || '18/6'
      } : e));
    } else {
      const newEnv: Environment = {
        id: crypto.randomUUID(),
        name: envFormData.name,
        width: Number(envFormData.width),
        depth: Number(envFormData.depth),
        height: Number(envFormData.height),
        lightSchedule: envFormData.lightSchedule || '18/6',
        history: []
      };
      setEnvironments([...environments, newEnv]);
    }
    
    setShowEnvModal(false);
    setEnvFormData({name: '', width: 80, depth: 80, height: 160, lightSchedule: '18/6'});
  };

  const handleChangeLightSchedule = (newSchedule: string) => {
    if (!selectedEnvironmentId || !newSchedule) return;
    
    setEnvironments(environments.map(env => {
      if (env.id === selectedEnvironmentId) {
        const log: EnvironmentLog = {
          id: crypto.randomUUID(),
          date: new Date().toISOString(),
          action: `Luz alterada: ${env.lightSchedule} ➔ ${newSchedule}`,
          details: 'Alteração manual pelo usuário'
        };
        return { ...env, lightSchedule: newSchedule, history: [log, ...env.history] };
      }
      return env;
    }));
    setShowLightModal(false);
    setCustomLightInput('');
  };

  const openHistoryEdit = (log: EnvironmentLog) => {
    setHistoryEditData({
      logId: log.id,
      date: log.date.split('T')[0],
      action: log.action
    });
    setShowHistoryEditModal(true);
  };

  const handleUpdateHistoryLog = () => {
    if (!selectedEnvironmentId || !historyEditData.action) return;
    
    setEnvironments(prev => prev.map(env => {
      if (env.id === selectedEnvironmentId) {
        const updatedHistory = env.history.map(h => {
          if (h.id === historyEditData.logId) {
            const originalTime = h.date.split('T')[1] || '12:00:00.000Z';
            return {
              ...h,
              date: `${historyEditData.date}T${originalTime}`,
              action: historyEditData.action
            };
          }
          return h;
        });
        updatedHistory.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        return { ...env, history: updatedHistory };
      }
      return env;
    }));
    setShowHistoryEditModal(false);
  };

  const handleDeleteHistoryLog = (logId: string) => {
    setDeleteConfirmation({ isOpen: true, type: 'history', targetId: logId });
  };

  // Task Handlers
  const handleAddTask = () => {
    if (!selectedPlantId || !taskFormData.date) return;
    
    const finalType = taskFormData.type === 'Outro' ? (taskFormData.customType || 'Tarefa Personalizada') : taskFormData.type;

    const newTask: Task = {
      id: crypto.randomUUID(),
      type: finalType,
      date: taskFormData.date,
      notes: taskFormData.notes,
      completed: false
    };
    
    setPlants(prev => prev.map(p => {
      if (p.id === selectedPlantId) {
        return { ...p, tasks: [...p.tasks, newTask].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) };
      }
      return p;
    }));
    setShowTaskModal(false);
  };

  const toggleTaskCompletion = (taskId: string) => {
    setPlants(prev => prev.map(p => {
      if (p.id === selectedPlantId) {
        const task = p.tasks.find(t => t.id === taskId);
        const isCompleting = !task?.completed;
        
        // 1. Logic for Auto-Logging
        let newLogs = p.logs;
        if (isCompleting && task) {
           const actionTag = getActionFromTaskType(task.type);
           const lastEnv = p.logs.length > 0 ? p.logs[p.logs.length - 1].environment : { temperature: 24, humidity: 50 };
           
           const autoLog: LogEntry = {
             id: crypto.randomUUID(),
             date: new Date().toISOString(),
             stage: p.currentStage,
             environment: { ...lastEnv }, // Copy last known env data
             notes: `Tarefa concluída: ${task.type}${task.notes ? ` - ${task.notes}` : ''}`,
             images: [],
             actions: actionTag ? [actionTag] : []
           };
           newLogs = [...p.logs, autoLog].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        }

        // 2. Update Task Status
        const newTasks = p.tasks.map(t => 
          t.id === taskId 
            ? { ...t, completed: !t.completed, completedDate: !t.completed ? new Date().toISOString() : undefined } 
            : t
        ).sort((a, b) => {
          if (a.completed === b.completed) return new Date(a.date).getTime() - new Date(b.date).getTime();
          return a.completed ? 1 : -1;
        });

        return { ...p, logs: newLogs, tasks: newTasks };
      }
      return p;
    }));
  };

  // Plant Handlers
  const handleAddPlant = () => {
    if (newPlantNameRef.current?.value) {
      const startDateVal = newPlantDateRef.current?.value ? new Date(newPlantDateRef.current.value).toISOString() : new Date().toISOString();
      const newPlant: Plant = {
        id: crypto.randomUUID(),
        name: newPlantNameRef.current.value,
        strain: newPlantStrainRef.current?.value || '',
        origin: newPlantOrigin,
        environmentId: newPlantEnvId || undefined,
        startDate: startDateVal,
        currentStage: GrowthStage.GERMINATION,
        logs: [],
        tasks: [],
        archived: false
      };
      setPlants([...plants, newPlant]);
      setShowAddPlantModal(false);
      // Reset defaults
      setNewPlantOrigin('Semente');
      setNewPlantEnvId('');
    }
  };

  const openEditPlantModal = () => {
    const plant = plants.find(p => p.id === selectedPlantId);
    if (plant) {
      setEditPlantData({ 
        name: plant.name, 
        strain: plant.strain || '', 
        origin: plant.origin || 'Semente',
        environmentId: plant.environmentId || '',
        startDate: plant.startDate.split('T')[0]
      });
      setShowEditPlantModal(true);
    }
  };

  const handleUpdatePlant = () => {
    if (!selectedPlantId || !editPlantData.name) return;

    setPlants(plants.map(p => {
      if (p.id === selectedPlantId) {
        return { 
          ...p, 
          name: editPlantData.name, 
          strain: editPlantData.strain,
          origin: editPlantData.origin,
          environmentId: editPlantData.environmentId || undefined,
          startDate: editPlantData.startDate ? new Date(editPlantData.startDate).toISOString() : p.startDate
        };
      }
      return p;
    }));
    setShowEditPlantModal(false);
  };

  // Helper to get Date/Time strings
  const getLocalStrings = (dateObj: Date) => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    return {
      dateStr: `${year}-${month}-${day}`,
      timeStr: `${hours}:${minutes}`
    };
  };

  const openLogModal = (logToEdit?: LogEntry, isBatchMode: boolean = false) => {
    setFormErrors({}); 

    if (isBatchMode) {
      const now = new Date();
      const { dateStr, timeStr } = getLocalStrings(now);
      setEditingLogId(null);
      setSelectedPlantId(null);
      
      setLogFormData({
        environment: { temperature: 24, humidity: 50 },
        notes: '',
        tempImage: undefined,
        weight: undefined,
        waterAmount: undefined,
        dateInput: dateStr,
        timeInput: timeStr,
        actionsSet: new Set()
      });
    } else if (logToEdit) {
      const dateObj = new Date(logToEdit.date);
      const { dateStr, timeStr } = getLocalStrings(dateObj);

      setEditingLogId(logToEdit.id);
      setLogFormData({
        stage: logToEdit.stage, 
        environment: { ...logToEdit.environment },
        notes: logToEdit.notes,
        tempImage: logToEdit.images[0],
        weight: logToEdit.weight,
        waterAmount: logToEdit.waterAmount,
        dateInput: dateStr,
        timeInput: timeStr,
        actionsSet: new Set(logToEdit.actions || [])
      });
    } else {
      const now = new Date();
      const { dateStr, timeStr } = getLocalStrings(now);
      
      setEditingLogId(null);
      setLogFormData({
        environment: { temperature: 24, humidity: 50 },
        notes: '',
        tempImage: undefined,
        weight: undefined,
        waterAmount: undefined,
        dateInput: dateStr,
        timeInput: timeStr,
        actionsSet: new Set()
      });
    }
    setShowLogModal(false);
    setTimeout(() => setShowLogModal(true), 10);
  };

  const toggleLogAction = (actionId: string) => {
    const newSet = new Set(logFormData.actionsSet);
    if (newSet.has(actionId)) {
      newSet.delete(actionId);
    } else {
      newSet.add(actionId);
    }
    setLogFormData({ ...logFormData, actionsSet: newSet });
  };

  const handleSaveLog = () => {
    const isBatch = !!selectedEnvironmentId && !selectedPlantId;
    const singlePlant = plants.find(p => p.id === selectedPlantId);

    if (!isBatch && !singlePlant) return;

    const contextStage = isBatch ? GrowthStage.VEGETATION : (editingLogId ? logFormData.stage : singlePlant?.currentStage);

    const isHarvest = contextStage === GrowthStage.HARVEST;
    const isCuring = contextStage === GrowthStage.CURING;
    const isStandardStage = !isHarvest && !isCuring;

    const errors: { [key: string]: string } = {};
    const temp = Number(logFormData.environment?.temperature);
    const hum = Number(logFormData.environment?.humidity);
    const ph = logFormData.environment?.ph;
    const ec = logFormData.environment?.ec;
    const weight = logFormData.weight;
    const water = logFormData.waterAmount;

    if (!logFormData.dateInput || !logFormData.timeInput) errors.date = "Data/Hora obrigatórias.";
    if (isNaN(temp) || temp < -10 || temp > 60) errors.temperature = "Inválido (-10 a 60°C).";
    if (isNaN(hum) || hum < 0 || hum > 100) errors.humidity = "Inválido (0 a 100%).";
    
    if ((isStandardStage || isBatch) && ph !== undefined && String(ph) !== '' && (Number(ph) < 0 || Number(ph) > 14)) errors.ph = "pH 0-14.";
    if ((isStandardStage || isBatch) && ec !== undefined && String(ec) !== '' && (Number(ec) < 0 || Number(ec) > 10)) errors.ec = "EC 0-10.";
    
    if (isHarvest && weight !== undefined && String(weight) !== '' && Number(weight) < 0) errors.weight = "Peso inválido.";
    if (water !== undefined && String(water) !== '' && Number(water) < 0) errors.waterAmount = "Quantidade inválida.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    
    let finalDateIso = new Date().toISOString();
    if (logFormData.dateInput && logFormData.timeInput) {
      const [y, m, d] = logFormData.dateInput.split('-').map(Number);
      const [h, min] = logFormData.timeInput.split(':').map(Number);
      finalDateIso = new Date(y, m - 1, d, h, min).toISOString();
    }

    const baseEnvironment = {
      temperature: temp,
      humidity: hum,
      ph: ph ? Number(ph) : undefined,
      ec: ec ? Number(ec) : undefined
    };

    const actionsArray = Array.from(logFormData.actionsSet || []) as string[];

    if (isBatch) {
      setPlants(prev => prev.map(p => {
        if (p.environmentId === selectedEnvironmentId) {
          const newLog: LogEntry = {
            id: crypto.randomUUID(),
            date: finalDateIso,
            stage: p.currentStage,
            environment: baseEnvironment,
            notes: logFormData.notes || 'Registro em lote do ambiente',
            images: logFormData.tempImage ? [logFormData.tempImage] : [],
            actions: actionsArray,
            waterAmount: water ? Number(water) : undefined
          };
          const newLogs = [...p.logs, newLog].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          return { ...p, logs: newLogs };
        }
        return p;
      }));
    } else if (singlePlant) {
      const entry: LogEntry = {
        id: editingLogId || crypto.randomUUID(),
        date: finalDateIso,
        stage: contextStage as GrowthStage,
        environment: baseEnvironment,
        weight: isHarvest && weight ? Number(weight) : undefined,
        waterAmount: water ? Number(water) : undefined,
        notes: logFormData.notes || '',
        images: logFormData.tempImage ? [logFormData.tempImage] : [],
        actions: actionsArray
      };

      setPlants(prev => prev.map(p => {
        if (p.id === selectedPlantId) {
          let newLogs;
          if (editingLogId) {
             newLogs = p.logs.map(l => l.id === editingLogId ? entry : l);
          } else {
             newLogs = [...p.logs, entry];
          }
          newLogs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          return { ...p, logs: newLogs };
        }
        return p;
      }));
    }
    
    setShowLogModal(false);
    if (isBatch) setSelectedEnvironmentId(null);
  };

  const openDeleteModal = (type: 'log' | 'plant' | 'environment' | 'task', id: string) => {
    setDeleteConfirmation({
      isOpen: true,
      type: type,
      targetId: id
    });
  };

  const executeDeletion = () => {
    const { type, targetId } = deleteConfirmation;
    if (!targetId || !type) return;

    if (type === 'log') {
       setPlants(prev => prev.map(p => {
        if (p.logs.some(l => l.id === targetId)) {
          return { ...p, logs: p.logs.filter(l => l.id !== targetId) };
        }
        return p;
      }));
      setShowLogModal(false);
    } else if (type === 'plant') {
      setPlants(prev => prev.filter(p => p.id !== targetId));
      if (selectedPlantId === targetId) {
        setView('dashboard');
        setSelectedPlantId(null);
      }
    } else if (type === 'environment') {
      setPlants(prev => prev.map(p => p.environmentId === targetId ? { ...p, environmentId: undefined } : p));
      setEnvironments(prev => prev.filter(e => e.id !== targetId));
    } else if (type === 'history') {
      if (selectedEnvironmentId) {
        setEnvironments(prev => prev.map(env => {
          if (env.id === selectedEnvironmentId) {
            return { ...env, history: env.history.filter(h => h.id !== targetId) };
          }
          return env;
        }));
      }
    } else if (type === 'task') {
      if (selectedPlantId) {
        setPlants(prev => prev.map(p => {
          if (p.id === selectedPlantId) {
            return { ...p, tasks: p.tasks.filter(t => t.id !== targetId) };
          }
          return p;
        }));
      }
    }

    setDeleteConfirmation({ isOpen: false, type: null, targetId: null });
  };

  const handleChangeStage = (newStage: GrowthStage) => {
    if (!selectedPlantId) return;
    setPlants(plants.map(p => {
      if (p.id === selectedPlantId) {
        const lastLog = p.logs.length > 0 ? p.logs[p.logs.length - 1] : null;
        const defaultEnv = { temperature: 24, humidity: 50 };
        const envData = lastLog ? { ...lastLog.environment } : defaultEnv;
        const stageChangeLog: LogEntry = {
          id: crypto.randomUUID(),
          date: new Date().toISOString(),
          stage: newStage,
          environment: envData,
          notes: `Mudança de fase: ${p.currentStage} ➔ ${newStage}`,
          images: [],
          actions: []
        };
        const newLogs = [...p.logs, stageChangeLog].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        return { ...p, currentStage: newStage, logs: newLogs };
      }
      return p;
    }));
    setShowStageModal(false);
  };

  // --- IMAGE COMPRESSION HELPER ---
  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 800; // Limit width to 800px
          const scaleSize = MAX_WIDTH / img.width;
          
          if (scaleSize < 1) {
             canvas.width = MAX_WIDTH;
             canvas.height = img.height * scaleSize;
          } else {
             canvas.width = img.width;
             canvas.height = img.height;
          }
          
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          
          // Compress to JPEG with 0.7 quality
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(compressedDataUrl);
        };
        img.onerror = (error) => reject(error);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressedImage = await compressImage(file);
        setLogFormData(prev => ({ ...prev, tempImage: compressedImage }));
      } catch (error) {
        console.error("Erro ao comprimir imagem", error);
        alert("Erro ao processar imagem.");
      }
    }
  };

  const runAIAnalysis = async () => {
    const plant = plants.find(p => p.id === selectedPlantId);
    if (!plant || plant.logs.length === 0) return;
    setAiLoading(true);
    setShowAIAnalysis(true);
    setAiResult(null);
    const lastLog = plant.logs[plant.logs.length - 1];
    try {
      const result = await analyzePlantHealth(plant, lastLog, lastLog.images[0]);
      setAiResult(result);
    } catch (e) {
      setAiResult({ status: 'Erro', analysis: 'Falha ao conectar com Gemini.', recommendations: [] });
    } finally {
      setAiLoading(false);
    }
  };

  const calculateAge = (dateString: string) => {
    const diff = new Date().getTime() - new Date(dateString).getTime();
    return Math.floor(diff / (1000 * 3600 * 24));
  };

  // --- RENDER FUNCTIONS ---
  
  const renderPlantTimeline = (plant: Plant) => {
    // 1. Start with Seed/Germination
    const timeline = [{
      date: plant.startDate,
      label: 'Início',
      stage: GrowthStage.GERMINATION,
      isAuto: true
    }];

    // 2. Iterate logs to find first instance of each NEW stage
    const sortedLogs = [...plant.logs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let currentKnownStage = GrowthStage.GERMINATION;

    sortedLogs.forEach(log => {
       if (log.stage !== currentKnownStage) {
         timeline.push({
           date: log.date,
           label: log.stage,
           stage: log.stage,
           isAuto: false
         });
         currentKnownStage = log.stage;
       }
    });
    
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden p-4">
        <h3 className="text-sm font-bold text-gray-700 flex items-center gap-2 mb-4">
          <Flag size={16} className="text-emerald-500"/> Linha do Tempo
        </h3>
        <div className="relative pl-2 space-y-0">
          {/* Vertical Line */}
          <div className="absolute top-2 bottom-6 left-[15px] w-0.5 bg-gray-200"></div>

          {timeline.map((event, index) => {
            const nextEvent = timeline[index + 1];
            const endDate = nextEvent ? new Date(nextEvent.date) : new Date();
            const startDate = new Date(event.date);
            const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)); 
            const isCurrent = !nextEvent;

            return (
              <div key={index} className="relative pl-8 pb-6 last:pb-0">
                 {/* Dot */}
                 <div className={`absolute left-0 top-1 w-8 h-8 rounded-full border-4 border-white flex items-center justify-center z-10 ${getStageColor(event.stage).split(' ')[0]}`}>
                    <div className="w-2 h-2 bg-current rounded-full opacity-50"></div>
                 </div>
                 
                 <div className="flex justify-between items-start">
                    <div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${getStageColor(event.stage)}`}>{event.label}</span>
                      <span className="block text-[10px] text-gray-400 mt-1">{new Date(event.date).toLocaleDateString()}</span>
                    </div>
                    <div className="text-right">
                       <span className="text-xs font-mono font-medium text-gray-500 flex items-center gap-1 justify-end">
                         <Timer size={12}/> {Math.max(0, diffDays)} dias
                       </span>
                       {isCurrent && <span className="text-[10px] text-emerald-600 font-bold">Atualmente</span>}
                    </div>
                 </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderGallery = () => {
    return (
      <div className="min-h-screen bg-gray-50 pb-20">
        <div className="sticky top-0 z-20 bg-white shadow-sm border-b border-gray-100 px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setView('dashboard')} className="p-1 rounded-full hover:bg-gray-100">
              <ChevronLeft className="text-gray-600" />
            </button>
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><Images size={20} className="text-emerald-500"/> Galeria de Fotos</h2>
          </div>
          
          <div className="flex gap-2 mt-4 overflow-x-auto pb-2 scrollbar-hide">
            <select 
              value={galleryFilterPlant}
              onChange={(e) => setGalleryFilterPlant(e.target.value)}
              className="bg-gray-100 text-xs font-bold px-3 py-2 rounded-lg border-none outline-none focus:ring-2 focus:ring-emerald-500 text-gray-600"
            >
              <option value="ALL">Todas as Plantas</option>
              {plants.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            
            <select 
              value={galleryFilterStage}
              onChange={(e) => setGalleryFilterStage(e.target.value as GrowthStage | 'ALL')}
              className="bg-gray-100 text-xs font-bold px-3 py-2 rounded-lg border-none outline-none focus:ring-2 focus:ring-emerald-500 text-gray-600"
            >
              <option value="ALL">Todas as Fases</option>
              {Object.values(GrowthStage).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="p-2 space-y-6">
          {Object.keys(galleryGroupedByDate).length === 0 ? (
             <div className="text-center py-20 text-gray-400">
               <Images size={48} className="mx-auto mb-4 opacity-20"/>
               <p>Nenhuma foto encontrada com estes filtros.</p>
             </div>
          ) : (
            Object.keys(galleryGroupedByDate).map(dateKey => (
              <div key={dateKey}>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 px-2 sticky top-28 bg-gray-50/90 backdrop-blur-sm py-2 z-10 w-fit rounded-r-full pr-4">{dateKey}</h3>
                <div className="grid grid-cols-3 gap-1">
                  {galleryGroupedByDate[dateKey].map((img, idx) => (
                    <div 
                      key={`${dateKey}-${idx}`} 
                      className="relative aspect-square group cursor-zoom-in overflow-hidden bg-gray-200"
                      onClick={() => setViewingImage(img.url)}
                    >
                      <img src={img.url} alt={img.plantName} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2">
                        <span className="text-[10px] font-bold text-white truncate">{img.plantName}</span>
                        <span className={`text-[8px] text-white/80 px-1 rounded w-fit ${getStageColor(img.stage).replace('text-', 'text-white bg-').split(' ')[0]}`}>{img.stage}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  const renderDashboard = () => {
    const unassignedPlants = plants.filter(p => !p.environmentId);
    const filterFn = (p: Plant) => filterStage === 'ALL' || p.currentStage === filterStage;

    return (
      <div className="p-4 space-y-6 pb-24 max-w-6xl mx-auto">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">CultivoPro</h1>
            <p className="text-xs text-gray-500">v0.3 - Avançado</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setView('about')} className="p-2 bg-white border border-gray-200 rounded-lg text-gray-600 shadow-sm hover:bg-gray-50">
              <Info size={20} />
            </button>
            <button onClick={() => setView('gallery')} className="p-2 bg-white border border-gray-200 rounded-lg text-emerald-600 shadow-sm hover:bg-gray-50">
              <Images size={20} />
            </button>
            <button onClick={() => openEnvModal()} className="p-2 bg-white border border-gray-200 rounded-lg text-emerald-600 shadow-sm hover:bg-gray-50">
              <Warehouse size={20} />
            </button>
            <button onClick={() => setView('calendar')} className="p-2 bg-white border border-gray-200 rounded-lg text-emerald-600 shadow-sm hover:bg-gray-50">
              <CalendarIcon size={20} />
            </button>
          </div>
        </div>

        <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide">
          <button onClick={() => setFilterStage('ALL')} className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${filterStage === 'ALL' ? 'bg-gray-800 text-white' : 'bg-white text-gray-600 border border-gray-200'}`}>Todos</button>
          {Object.values(GrowthStage).map(stage => (
            <button key={stage} onClick={() => setFilterStage(stage)} className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors border ${filterStage === stage ? getStageColor(stage).replace('bg-', 'bg-').replace('text-', 'text-white bg-').replace('border-', 'border-transparent ') : 'bg-white text-gray-600 border-gray-200'}`}>{stage}</button>
          ))}
        </div>

        {environments.map(env => {
          const envPlants = plants.filter(p => p.environmentId === env.id).filter(filterFn);
          if (envPlants.length === 0 && filterStage !== 'ALL') return null;

          return (
            <div key={env.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="bg-gray-50 p-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                   <div className="bg-emerald-100 p-2 rounded-lg text-emerald-700">
                     <Warehouse size={24} />
                   </div>
                   <div>
                     <h2 className="font-bold text-gray-800 flex items-center gap-2">
                       {env.name}
                       <button onClick={() => openEnvModal(env)} className="text-gray-300 hover:text-emerald-600"><Pencil size={14} /></button>
                       <button onClick={() => openDeleteModal('environment', env.id)} className="text-gray-300 hover:text-red-400"><Trash2 size={14} /></button>
                     </h2>
                     <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                       <span className="flex items-center gap-1"><Ruler size={12}/> {env.width}x{env.depth}x{env.height}cm</span>
                       <button 
                          onClick={() => { setSelectedEnvironmentId(env.id); setShowLightModal(true); }}
                          className="flex items-center gap-1 hover:text-emerald-600 hover:underline cursor-pointer"
                        >
                          <Sun size={12}/> {env.lightSchedule} <Pencil size={10} />
                       </button>
                     </div>
                   </div>
                </div>
                
                <button 
                  onClick={() => { setSelectedEnvironmentId(env.id); openLogModal(undefined, true); }}
                  className="flex items-center gap-2 bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-emerald-700 shadow-sm active:scale-95 transition-transform w-full sm:w-auto justify-center"
                >
                  <Activity size={14} /> Registrar Clima ({envPlants.length})
                </button>
              </div>

              <div className="p-4 bg-gray-50/50">
                {envPlants.length === 0 ? (
                  <div className="text-center py-6 text-gray-400 text-sm border-2 border-dashed border-gray-200 rounded-xl">
                     Ambiente vazio. Adicione plantas aqui.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {envPlants.map(plant => (
                      <div 
                        key={plant.id} 
                        onClick={() => { setSelectedPlantId(plant.id); setView('plant-detail'); }}
                        className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden active:scale-[0.98] transition-transform cursor-pointer hover:shadow-md"
                      >
                        <div className={`h-20 p-3 flex justify-between items-start text-white ${getStageGradient(plant.currentStage)}`}>
                          <div>
                            <h3 className="font-bold text-lg leading-tight">{plant.name}</h3>
                            {plant.strain && <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">{plant.strain}</span>}
                          </div>
                          <span className="font-mono text-xl font-bold block">{calculateAge(plant.startDate)}<span className="text-[10px] font-normal ml-1">d</span></span>
                        </div>
                        <div className="p-3">
                          <div className="flex justify-between items-center mb-2">
                             <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getStageColor(plant.currentStage)}`}>{plant.currentStage}</span>
                          </div>
                          {plant.logs.length > 0 ? (
                            <div className="flex gap-3 text-xs text-gray-600">
                              <div className="flex items-center gap-1"><Thermometer size={12} className="text-red-400"/> {plant.logs[plant.logs.length-1].environment.temperature}°</div>
                              <div className="flex items-center gap-1"><Droplet size={12} className="text-blue-400"/> {plant.logs[plant.logs.length-1].environment.humidity}%</div>
                            </div>
                          ) : <span className="text-[10px] text-gray-400 italic">Sem dados</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {unassignedPlants.filter(filterFn).length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden mt-6">
             <div className="bg-gray-100 p-3 border-b border-gray-200">
               <h3 className="font-bold text-gray-600 flex items-center gap-2"><Box size={18}/> Plantas sem Ambiente</h3>
             </div>
             <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
               {unassignedPlants.filter(filterFn).map(plant => (
                  <div 
                    key={plant.id} 
                    onClick={() => { setSelectedPlantId(plant.id); setView('plant-detail'); }}
                    className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex justify-between items-center cursor-pointer hover:bg-gray-50"
                  >
                    <div>
                       <h4 className="font-bold text-gray-800">{plant.name}</h4>
                       <span className={`text-[10px] px-2 py-0.5 rounded ${getStageColor(plant.currentStage)}`}>{plant.currentStage}</span>
                    </div>
                    <ChevronLeft className="rotate-180 text-gray-400" size={20} />
                  </div>
               ))}
             </div>
          </div>
        )}

        <button onClick={() => setShowAddPlantModal(true)} className="fixed bottom-6 right-6 w-14 h-14 bg-emerald-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-emerald-700 transition-colors z-10">
          <Plus size={28} />
        </button>
      </div>
    );
  };

  const renderAbout = () => (
    <div className="min-h-screen bg-white">
      <div className="sticky top-0 z-20 bg-emerald-600 text-white shadow-sm border-b border-emerald-700 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => setView('dashboard')} className="p-1 rounded-full hover:bg-emerald-700">
            <ChevronLeft size={24} />
          </button>
          <h2 className="text-lg font-bold">Sobre o CultivoPro</h2>
        </div>
      </div>
      <div className="max-w-2xl mx-auto p-6 space-y-8">
        <div className="text-center">
          <div className="inline-block p-4 bg-emerald-100 rounded-full text-emerald-600 mb-4">
            <Sprout size={48} />
          </div>
          <h1 className="text-3xl font-bold text-gray-800">CultivoPro</h1>
          <p className="text-gray-500 mt-2">v0.3.0</p>
        </div>

        <div className="space-y-6">
          <div className="border-l-4 border-emerald-500 pl-4 py-1">
             <h3 className="text-xl font-bold text-gray-800 mb-2">Versão 0.3 <span className="text-sm font-normal text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full ml-2">Novo</span></h3>
             <ul className="space-y-2 text-gray-600">
               <li className="flex gap-2"><Check size={16} className="text-emerald-500 mt-1"/> <strong>Galeria de Fotos:</strong> Visualização de todas as fotos em grade com filtros.</li>
               <li className="flex gap-2"><Check size={16} className="text-emerald-500 mt-1"/> <strong>Gráficos Avançados:</strong> Dados de pH e EC no gráfico, opções para ligar/desligar linhas e ocultar o painel.</li>
               <li className="flex gap-2"><Check size={16} className="text-emerald-500 mt-1"/> <strong>Tarefas Melhoradas:</strong> Campo de observações, tarefas personalizadas (Outro) com nome customizável.</li>
               <li className="flex gap-2"><Check size={16} className="text-emerald-500 mt-1"/> <strong>Registro de Rega:</strong> Campo específico para quantidade de água (Litros) ao registrar regas.</li>
             </ul>
          </div>

          <div className="border-l-4 border-gray-300 pl-4 py-1 opacity-75">
             <h3 className="text-lg font-bold text-gray-700 mb-2">Versão 0.2</h3>
             <ul className="space-y-2 text-gray-500 text-sm">
               <li className="flex gap-2"><Check size={14} className="text-gray-400 mt-1"/> Ambientes e Grow Tents.</li>
               <li className="flex gap-2"><Check size={14} className="text-gray-400 mt-1"/> Sistema de Lembretes e Tarefas.</li>
               <li className="flex gap-2"><Check size={14} className="text-gray-400 mt-1"/> Action Tags nos registros.</li>
               <li className="flex gap-2"><Check size={14} className="text-gray-400 mt-1"/> Linha do Tempo da Planta.</li>
             </ul>
          </div>
          
          <div className="border-l-4 border-gray-300 pl-4 py-1 opacity-75">
             <h3 className="text-lg font-bold text-gray-700 mb-2">Versão 0.1</h3>
             <ul className="space-y-2 text-gray-500 text-sm">
               <li className="flex gap-2"><Check size={14} className="text-gray-400 mt-1"/> Diário de Bordo básico.</li>
               <li className="flex gap-2"><Check size={14} className="text-gray-400 mt-1"/> Monitoramento de Temp/Umidade.</li>
               <li className="flex gap-2"><Check size={14} className="text-gray-400 mt-1"/> Integração IA (Gemini).</li>
             </ul>
          </div>
        </div>
        
        <div className="pt-8 border-t text-center text-xs text-gray-400">
          <p>Desenvolvido para auxiliar cultivadores medicinais.</p>
        </div>
      </div>
    </div>
  );
  
  const renderImageViewer = () => {
    if (!viewingImage) return null;
    return (
      <div className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-4 animate-fade-in" onClick={() => setViewingImage(null)}>
        <button onClick={() => setViewingImage(null)} className="absolute top-4 right-4 text-white p-2 hover:bg-white/10 rounded-full">
           <X size={24} />
        </button>
        <img 
          src={viewingImage} 
          alt="Full screen view" 
          className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    );
  };

  const renderPlantDetail = () => {
    const plant = plants.find(p => p.id === selectedPlantId);
    if (!plant) return null;
    const env = environments.find(e => e.id === plant.environmentId);
    const today = new Date().toISOString().split('T')[0];

    const pendingTasks = plant.tasks?.filter(t => !t.completed) || [];
    const completedTasks = plant.tasks?.filter(t => t.completed) || [];
    const recentCompletedTasks = completedTasks.slice(0, 3);
    const hiddenCount = completedTasks.length - recentCompletedTasks.length;

    return (
      <div className="pb-24 bg-gray-50 min-h-screen">
        <div className="sticky top-0 z-20 bg-white shadow-sm border-b border-gray-100 px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <button onClick={() => setView('dashboard')} className="p-1 rounded-full hover:bg-gray-100">
                <ChevronLeft className="text-gray-600" />
              </button>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-gray-800 leading-tight">{plant.name}</h2>
                  <button onClick={openEditPlantModal} className="text-gray-400 hover:text-emerald-600">
                    <Pencil size={14} />
                  </button>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                  <span>{plant.strain || 'Genética desc.'}</span>
                  <span className="flex items-center gap-1 bg-gray-100 px-1.5 rounded"><Dna size={10} /> {plant.origin || 'Semente'}</span>
                  {env && <span className="bg-gray-100 px-1.5 rounded flex items-center gap-1"><Warehouse size={10}/> {env.name}</span>}
                </div>
              </div>
            </div>
            <button onClick={() => openDeleteModal('plant', plant.id)} className="text-red-400 p-2 hover:bg-red-50 rounded-full">
              <Trash2 size={18} />
            </button>
          </div>
          
          <div className="flex justify-between items-center bg-gray-50 p-2 rounded-lg border border-gray-200">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Fase Atual</span>
              <span className={`text-sm font-bold mt-1 px-2 py-0.5 rounded w-fit ${getStageColor(plant.currentStage)}`}>{plant.currentStage}</span>
            </div>
            <button onClick={() => setShowStageModal(true)} className="text-xs bg-white border border-gray-300 px-3 py-1.5 rounded text-gray-700 font-medium hover:bg-gray-50 shadow-sm">
              Alterar Fase
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-4 text-white shadow-md relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="text-yellow-300" />
                <h3 className="font-bold">IA Assistant</h3>
              </div>
              <p className="text-sm opacity-90 mb-3">Obtenha análises instantâneas sobre a saúde da sua planta.</p>
              <button onClick={runAIAnalysis} className="bg-white text-indigo-700 text-xs font-bold px-3 py-2 rounded-lg shadow-sm active:scale-95 transition-transform">
                Analisar Último Log
              </button>
            </div>
            <div className="absolute -right-4 -bottom-8 opacity-20 rotate-12"><Leaf size={120} /></div>
          </div>

          {renderPlantTimeline(plant)}

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
              <h3 className="text-sm font-bold text-gray-700 flex items-center gap-2"><Bell size={16} className="text-emerald-500"/> Tarefas / Lembretes</h3>
              <button onClick={() => { 
                setTaskFormData({ type: 'Rega', customType: '', date: today, notes: '' });
                setShowTaskModal(true);
              }} className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded hover:bg-emerald-200 font-medium flex items-center gap-1">
                <Plus size={12}/> Agendar
              </button>
            </div>
            <div className="p-2">
              {pendingTasks.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400 italic">Nenhuma tarefa pendente.</div>
              ) : (
                <div className="space-y-1">
                  {pendingTasks.map(task => {
                    const isOverdue = task.date < today;
                    return (
                      <div key={task.id} className={`flex items-center justify-between p-2 rounded-lg border ${isOverdue ? 'bg-red-50 border-red-100' : 'bg-white border-gray-100'}`}>
                        <div className="flex items-center gap-3">
                          <button onClick={() => toggleTaskCompletion(task.id)} className="text-gray-300 hover:text-emerald-500">
                            <Circle size={20} />
                          </button>
                          <div>
                            <span className={`block text-sm font-medium ${isOverdue ? 'text-red-700' : 'text-gray-700'}`}>{task.type}</span>
                            {task.notes && <span className="block text-[10px] text-gray-500 italic">"{task.notes}"</span>}
                            <span className={`text-[10px] flex items-center gap-1 ${isOverdue ? 'text-red-500 font-bold' : 'text-gray-400'}`}>
                              {isOverdue && <AlertCircle size={10}/>} {new Date(task.date).toLocaleDateString('pt-BR')}
                            </span>
                          </div>
                        </div>
                        <button onClick={() => openDeleteModal('task', task.id)} className="text-gray-300 hover:text-red-400 p-1"><Trash2 size={14}/></button>
                      </div>
                    );
                  })}
                </div>
              )}
              {completedTasks.length > 0 && (
                <div className="mt-2 pt-2 border-t border-gray-100">
                  <p className="text-[10px] text-gray-400 font-bold uppercase mb-1 px-2">Concluídas Recentemente</p>
                  {recentCompletedTasks.map(task => (
                    <div key={task.id} className="flex items-center justify-between p-2 opacity-60 hover:opacity-100 transition-opacity">
                       <div className="flex items-center gap-2">
                          <CheckCircle size={16} className="text-emerald-500"/>
                          <div className="flex flex-col">
                            <span className="text-xs text-gray-500 line-through decoration-gray-400">{task.type}</span>
                            {task.notes && <span className="text-[9px] text-gray-400">{task.notes}</span>}
                          </div>
                       </div>
                       <button onClick={() => openDeleteModal('task', task.id)} className="text-gray-300 hover:text-red-400 p-1"><Trash2 size={12}/></button>
                    </div>
                  ))}
                  {hiddenCount > 0 && (
                     <p className="text-[10px] text-center text-gray-400 italic mt-1">+ {hiddenCount} tarefas arquivadas no diário</p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
             <div className="flex items-center justify-between p-3 border-b border-gray-100 bg-gray-50">
               <button onClick={() => setShowChart(!showChart)} className="flex items-center gap-2 font-bold text-gray-700 text-sm">
                 <Activity size={16} className="text-blue-500"/> Análise Ambiental
                 {showChart ? <ChevronUp size={14} className="text-gray-400"/> : <ChevronDown size={14} className="text-gray-400"/>}
               </button>
               {showChart && (
                 <button onClick={() => setShowChartSettings(!showChartSettings)} className={`text-xs p-1.5 rounded transition-colors ${showChartSettings ? 'bg-emerald-100 text-emerald-700' : 'text-gray-400 hover:bg-gray-200'}`}>
                    <Settings size={14}/>
                 </button>
               )}
             </div>
             
             {showChart && (
               <div className="transition-all">
                  {showChartSettings && (
                    <div className="p-3 bg-gray-50 grid grid-cols-4 gap-2 border-b border-gray-100 text-xs">
                       <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={chartConfig.showTemp} onChange={e => setChartConfig({...chartConfig, showTemp: e.target.checked})} className="accent-red-500"/> Temp</label>
                       <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={chartConfig.showHum} onChange={e => setChartConfig({...chartConfig, showHum: e.target.checked})} className="accent-blue-500"/> Umid</label>
                       <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={chartConfig.showPh} onChange={e => setChartConfig({...chartConfig, showPh: e.target.checked})} className="accent-yellow-500"/> pH</label>
                       <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={chartConfig.showEc} onChange={e => setChartConfig({...chartConfig, showEc: e.target.checked})} className="accent-purple-500"/> EC</label>
                    </div>
                  )}
                  <EnvironmentChart logs={plant.logs} config={chartConfig} />
               </div>
             )}
          </div>

          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-gray-700">Diário de Bordo</h3>
              <button onClick={() => openLogModal()} className="text-xs flex items-center gap-1 bg-emerald-600 text-white px-3 py-1.5 rounded-lg shadow-sm hover:bg-emerald-700">
                <Plus size={14} /> Novo Registro
              </button>
            </div>

            <div className="space-y-3">
              {[...plant.logs].reverse().map(log => (
                <div key={log.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm relative group">
                  <div className="flex justify-between items-start mb-2">
                     <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getStageColor(log.stage)}`}>{log.stage}</span>
                    <div className="flex items-center gap-2">
                       <span className="text-xs font-mono text-gray-400">
                        {new Date(log.date).toLocaleDateString('pt-BR')} {new Date(log.date).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}
                      </span>
                      <button onClick={() => openLogModal(log)} className="text-gray-300 hover:text-emerald-600 p-1"><Pencil size={14} /></button>
                    </div>
                  </div>
                  
                  {log.actions && log.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {log.actions.map(actionId => {
                        const act = ACTION_TYPES.find(a => a.id === actionId);
                        if (!act) return null;
                        const Icon = act.icon;
                        return (
                          <span key={actionId} className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold border border-transparent ${act.bg} ${act.color}`}>
                            <Icon size={12} /> {act.label}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 mb-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-red-50 px-2 py-1 rounded"><Thermometer size={14} className="text-red-500" /> {log.environment.temperature}°C</div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-blue-50 px-2 py-1 rounded"><Droplet size={14} className="text-blue-500" /> {log.environment.humidity}%</div>
                    {log.environment.ph && <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-yellow-50 px-2 py-1 rounded"><Activity size={14} className="text-yellow-600" /> pH {log.environment.ph}</div>}
                    {log.weight !== undefined && <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-amber-50 px-2 py-1 rounded border border-amber-100"><Scale size={14} className="text-amber-600" /> {log.weight}g</div>}
                    {log.waterAmount !== undefined && <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-blue-50 px-2 py-1 rounded border border-blue-100"><Droplet size={14} className="text-blue-600" /> {log.waterAmount}L</div>}
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed mb-3">{log.notes}</p>
                  
                  {log.images.length > 0 && (
                    <div className="flex gap-3 overflow-x-auto pb-2 mt-2">
                      {log.images.map((img, idx) => (
                        <img 
                          key={idx} 
                          src={img} 
                          alt="Log" 
                          onClick={(e) => { e.stopPropagation(); setViewingImage(img); }}
                          className="h-32 w-32 object-cover rounded-xl border border-gray-200 cursor-zoom-in hover:opacity-90 transition-opacity shadow-sm" 
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {plant.logs.length === 0 && <div className="text-center py-8 text-gray-400 text-sm">Nenhum registro encontrado.</div>}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ... (renderAddPlantModal and renderEditPlantModal remain mostly unchanged) ...

  const renderAddPlantModal = () => (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl animate-fade-in max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold mb-4 text-gray-800">Nova Planta</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
            <input ref={newPlantNameRef} type="text" placeholder="Ex: Gorilla Glue #1" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Origem</label>
            <div className="flex gap-2">
              <button onClick={() => setNewPlantOrigin('Semente')} className={`flex-1 py-2 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 ${newPlantOrigin === 'Semente' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                <Sprout size={16} /> Semente
              </button>
              <button onClick={() => setNewPlantOrigin('Clone')} className={`flex-1 py-2 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 ${newPlantOrigin === 'Clone' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                <Scissors size={16} /> Clone
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ambiente</label>
            <select 
              value={newPlantEnvId} 
              onChange={e => setNewPlantEnvId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
            >
              <option value="">-- Sem ambiente --</option>
              {environments.map(env => <option key={env.id} value={env.id}>{env.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Data de Início</label>
            <input 
              ref={newPlantDateRef} 
              type="date" 
              defaultValue={new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Genética (Opcional)</label>
            <input ref={newPlantStrainRef} type="text" placeholder="Ex: Indica Dominant" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none" />
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setShowAddPlantModal(false)} className="flex-1 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
            <button onClick={handleAddPlant} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium">Criar</button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderEditPlantModal = () => (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl animate-fade-in max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold mb-4 text-gray-800">Editar Planta</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
            <input value={editPlantData.name} onChange={e => setEditPlantData({...editPlantData, name: e.target.value})} type="text" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Origem</label>
            <div className="flex gap-2">
              <button onClick={() => setEditPlantData({...editPlantData, origin: 'Semente'})} className={`flex-1 py-2 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 ${editPlantData.origin === 'Semente' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                <Sprout size={16} /> Semente
              </button>
              <button onClick={() => setEditPlantData({...editPlantData, origin: 'Clone'})} className={`flex-1 py-2 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 ${editPlantData.origin === 'Clone' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                <Scissors size={16} /> Clone
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ambiente</label>
            <select 
              value={editPlantData.environmentId} 
              onChange={e => setEditPlantData({...editPlantData, environmentId: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
            >
              <option value="">-- Sem ambiente --</option>
              {environments.map(env => <option key={env.id} value={env.id}>{env.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Data de Início</label>
             <input 
              type="date" 
              value={editPlantData.startDate}
              onChange={e => setEditPlantData({...editPlantData, startDate: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Genética</label>
            <input value={editPlantData.strain} onChange={e => setEditPlantData({...editPlantData, strain: e.target.value})} type="text" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none" />
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setShowEditPlantModal(false)} className="flex-1 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
            <button onClick={handleUpdatePlant} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium">Salvar</button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderTaskModal = () => (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold mb-4 text-gray-800 flex items-center gap-2"><Bell className="text-emerald-500"/> Agendar Tarefa</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Tarefa</label>
            <select 
              value={taskFormData.type} 
              onChange={e => setTaskFormData({...taskFormData, type: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none bg-white"
            >
              {TASK_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          
          {taskFormData.type === 'Outro' && (
             <div className="animate-fade-in">
               <label className="block text-sm font-medium text-gray-700 mb-1">Nome da Tarefa</label>
               <input 
                 type="text" 
                 placeholder="Ex: Limpeza, Calibração..."
                 value={taskFormData.customType}
                 onChange={e => setTaskFormData({...taskFormData, customType: e.target.value})}
                 className="w-full px-3 py-2 border border-emerald-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
               />
             </div>
          )}

          <div>
             <label className="block text-sm font-medium text-gray-700 mb-1">Data</label>
             <input 
              type="date" 
              value={taskFormData.date}
              onChange={e => setTaskFormData({...taskFormData, date: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
             />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Observações (Opcional)</label>
            <textarea 
              rows={2}
              value={taskFormData.notes}
              onChange={e => setTaskFormData({...taskFormData, notes: e.target.value})}
              placeholder="Detalhes adicionais..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          <div className="flex gap-3 mt-6">
            <button onClick={() => setShowTaskModal(false)} className="flex-1 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
            <button onClick={handleAddTask} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700">Agendar</button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderEnvironmentModal = () => {
    // ... (Same as v0.2, kept for brevity) ...
    const PRESETS = ['18/6', '12/12', '20/4', '24/0'];
    const isCustom = !PRESETS.includes(envFormData.lightSchedule || '') && envFormData.lightSchedule !== '';

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl max-h-[90vh] overflow-y-auto">
          <h3 className="text-lg font-bold mb-4 text-gray-800">{envFormData.id ? 'Editar Ambiente' : 'Novo Ambiente'}</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nome (ex: Vega 1)</label>
              <input value={envFormData.name} onChange={e => setEnvFormData({...envFormData, name: e.target.value})} type="text" className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Larg. (cm)</label>
                <input type="number" value={envFormData.width} onChange={e => setEnvFormData({...envFormData, width: Number(e.target.value)})} className="w-full px-2 py-2 border rounded-lg outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Prof. (cm)</label>
                <input type="number" value={envFormData.depth} onChange={e => setEnvFormData({...envFormData, depth: Number(e.target.value)})} className="w-full px-2 py-2 border rounded-lg outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Alt. (cm)</label>
                <input type="number" value={envFormData.height} onChange={e => setEnvFormData({...envFormData, height: Number(e.target.value)})} className="w-full px-2 py-2 border rounded-lg outline-none" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Luz</label>
              <select 
                value={isCustom ? 'custom' : envFormData.lightSchedule} 
                onChange={e => {
                  if (e.target.value === 'custom') {
                    setEnvFormData({...envFormData, lightSchedule: ''});
                  } else {
                    setEnvFormData({...envFormData, lightSchedule: e.target.value});
                  }
                }} 
                className="w-full px-3 py-2 border rounded-lg outline-none bg-white mb-2"
              >
                <option value="18/6">18/6 (Vega)</option>
                <option value="12/12">12/12 (Flora)</option>
                <option value="20/4">20/4 (Automáticas)</option>
                <option value="24/0">24/0 (Contínuo)</option>
                <option value="custom">Personalizado / Outro</option>
              </select>
              
              {(isCustom || envFormData.lightSchedule === '') && (
                <input 
                  type="text" 
                  placeholder="Ex: 11/13, 16/8, Luz Natural..." 
                  value={envFormData.lightSchedule} 
                  onChange={e => setEnvFormData({...envFormData, lightSchedule: e.target.value})}
                  className="w-full px-3 py-2 border border-emerald-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 text-sm animate-fade-in" 
                  autoFocus
                />
              )}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowEnvModal(false)} className="flex-1 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
              <button onClick={handleSaveEnvironment} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700">Salvar</button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ... (renderLightModal, renderHistoryEditModal, renderDeleteConfirmModal - standard) ...
  const renderLightModal = () => {
    const env = environments.find(e => e.id === selectedEnvironmentId);
    if (!env) return null;

    return (
       <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl max-h-[90vh] overflow-y-auto">
          <h3 className="text-lg font-bold mb-2 text-gray-800 flex items-center gap-2"><Sun className="text-amber-500"/> Fotoperíodo</h3>
          <p className="text-sm text-gray-500 mb-4">Alterar o ciclo de luz registrará um evento no histórico do ambiente.</p>
          
          <div className="space-y-2">
            {['18/6', '12/12', '20/4', '24/0'].map(schedule => (
              <button
                key={schedule}
                onClick={() => handleChangeLightSchedule(schedule)}
                className={`w-full text-left px-4 py-3 rounded-lg border flex justify-between items-center ${env.lightSchedule === schedule ? 'bg-emerald-50 border-emerald-500 text-emerald-700 font-bold' : 'border-gray-100 hover:bg-gray-50'}`}
              >
                <span>{schedule}</span>
                {env.lightSchedule === schedule && <span className="text-xs bg-white px-2 py-1 rounded border border-emerald-200">Atual</span>}
              </button>
            ))}
            
            <div className="pt-2 border-t border-gray-100 mt-2">
              <label className="text-xs font-bold text-gray-500 mb-1 block">Outro / Personalizado</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="Ex: 11/13"
                  value={customLightInput}
                  onChange={(e) => setCustomLightInput(e.target.value)}
                  className="flex-1 px-3 py-2 border rounded-lg text-sm outline-none focus:border-emerald-500"
                />
                <button 
                  onClick={() => handleChangeLightSchedule(customLightInput)} 
                  disabled={!customLightInput}
                  className="bg-emerald-600 text-white px-3 py-2 rounded-lg text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
          
          <div className="mt-6 border-t border-gray-100 pt-4">
             <h4 className="text-xs font-bold text-gray-400 uppercase mb-2 flex items-center gap-1"><History size={12}/> Histórico de Alterações</h4>
             <div className="max-h-48 overflow-y-auto space-y-2">
               {env.history.length === 0 ? <p className="text-xs text-gray-300 italic">Sem alterações registradas.</p> : 
                 env.history.map(h => (
                   <div key={h.id} className="text-xs bg-gray-50 p-2 rounded text-gray-600 flex justify-between items-start group">
                      <div>
                        <span className="font-mono block text-[10px] text-gray-400">{new Date(h.date).toLocaleDateString()}</span>
                        <span>{h.action}</span>
                      </div>
                      <div className="flex gap-1 opacity-50 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openHistoryEdit(h)} className="p-1 hover:text-emerald-600"><Pencil size={10} /></button>
                        <button onClick={() => handleDeleteHistoryLog(h.id)} className="p-1 hover:text-red-500"><Trash2 size={10} /></button>
                      </div>
                   </div>
                 ))
               }
             </div>
          </div>

          <button onClick={() => setShowLightModal(false)} className="w-full mt-4 py-2 text-gray-500 font-medium text-sm hover:text-gray-800">Fechar</button>
        </div>
      </div>
    );
  }

  const renderHistoryEditModal = () => (
    <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold mb-4 text-gray-800">Editar Histórico</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Data do Evento</label>
            <input 
              type="date" 
              value={historyEditData.date}
              onChange={e => setHistoryEditData({...historyEditData,date: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
            <textarea 
              value={historyEditData.action}
              onChange={e => setHistoryEditData({...historyEditData, action: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 resize-none h-20"
            />
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setShowHistoryEditModal(false)} className="flex-1 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
            <button onClick={handleUpdateHistoryLog} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700">Salvar</button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDeleteConfirmModal = () => {
    const { type } = deleteConfirmation;
    let title = 'Excluir Item?';
    let message = 'Esta ação não pode ser desfeita.';
    let buttonText = 'Sim, Excluir';

    if (type === 'plant') {
      title = 'Excluir Planta?';
      message = 'Você perderá todo o diário e fotos desta planta permanentemente.';
    } else if (type === 'environment') {
      title = 'Excluir Ambiente?';
      message = 'O ambiente será removido. As plantas que estavam nele ficarão sem local definido.';
    } else if (type === 'log') {
      title = 'Excluir Registro?';
      message = 'Este registro será apagado do histórico da planta.';
    } else if (type === 'history') {
      title = 'Excluir Histórico?';
      message = 'O registro de alteração de luz será removido.';
    } else if (type === 'task') {
      title = 'Excluir Tarefa?';
      message = 'A tarefa será removida da lista.';
    }

    return (
      <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4 animate-fade-in">
        <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl transform transition-all scale-100">
          <div className="flex flex-col items-center text-center">
            <div className="bg-red-100 p-3 rounded-full text-red-500 mb-4">
              <Trash2 size={32} />
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">{title}</h3>
            <p className="text-gray-500 text-sm mb-6">{message}</p>
            
            <div className="flex gap-3 w-full">
              <button 
                onClick={() => setDeleteConfirmation({isOpen: false, type: null, targetId: null})} 
                className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={executeDeletion} 
                className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors shadow-md"
              >
                {buttonText}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderLogModal = () => {
    const isBatch = !!selectedEnvironmentId && !selectedPlantId;
    const plant = plants.find(p => p.id === selectedPlantId);
    const contextStage = isBatch ? GrowthStage.VEGETATION : (editingLogId ? logFormData.stage : plant?.currentStage);

    const isHarvest = contextStage === GrowthStage.HARVEST;
    const isCuring = contextStage === GrowthStage.CURING;
    const isStandardStage = !isHarvest && !isCuring;

    const tempLabel = isCuring ? "Temp. Pote" : isHarvest ? "Temp. Secagem" : "Temp. Ambiente";
    const humLabel = isCuring ? "Umid. Pote" : isHarvest ? "Umid. Secagem" : "Umidade Relativa";
    
    // Check if Watering or Nutrients is active
    const showWaterInput = logFormData.actionsSet?.has('watering') || logFormData.actionsSet?.has('nutrients');

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center sm:p-4">
        <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-md p-6 shadow-xl animate-slide-up max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-6">
             <div>
                <h3 className="text-lg font-bold text-gray-800">{editingLogId ? 'Editar Registro' : isBatch ? 'Registro em Lote' : 'Novo Registro'}</h3>
                {isBatch && <span className="text-xs text-emerald-600 font-medium bg-emerald-50 px-2 py-0.5 rounded">Aplicar a todas as plantas do ambiente</span>}
             </div>
             <button onClick={() => { setShowLogModal(false); if(isBatch) setSelectedEnvironmentId(null); }} className="text-gray-400 hover:text-gray-600">✕</button>
          </div>

          <div className="space-y-5">
            {!editingLogId && !isBatch && (
               <div className={`text-xs p-2 rounded border flex items-center justify-between ${getStageColor(contextStage as GrowthStage)}`}>
                 <span>Fase do Registro:</span>
                 <strong className="uppercase tracking-wider">{contextStage}</strong>
               </div>
            )}
            
            <div className="grid grid-cols-2 gap-4">
               <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1"><CalendarIcon size={14}/> Data</label>
                  <input type="date" value={logFormData.dateInput || ''} onChange={e => setLogFormData({...logFormData, dateInput: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 text-sm"/>
               </div>
               <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1"><Clock size={14}/> Hora</label>
                  <input type="time" value={logFormData.timeInput || ''} onChange={e => setLogFormData({...logFormData, timeInput: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 text-sm"/>
               </div>
            </div>

            <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
               <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide">Atividades Realizadas</label>
               <div className="grid grid-cols-3 gap-2">
                 {ACTION_TYPES.map(action => {
                   const isSelected = logFormData.actionsSet?.has(action.id);
                   const Icon = action.icon;
                   return (
                     <button
                       key={action.id}
                       type="button"
                       onClick={() => toggleLogAction(action.id)}
                       className={`flex flex-col items-center justify-center p-2 rounded-lg border transition-all ${isSelected ? `bg-white ${action.color} border-current shadow-sm` : 'bg-transparent border-transparent hover:bg-white text-gray-400'}`}
                     >
                       <Icon size={20} className="mb-1" />
                       <span className="text-[10px] font-medium">{action.label}</span>
                     </button>
                   );
                 })}
               </div>
            </div>

            {/* Conditional Input for Harvest Weight */}
            {isHarvest && (
              <div className="bg-amber-50 p-3 rounded-lg border border-amber-100 animate-fade-in">
                <label className="block text-sm font-bold text-amber-800 mb-1 flex items-center gap-1"><Scale size={14} /> Peso Colhido (g)</label>
                <input type="number" step="0.1" placeholder="0.0 g" value={logFormData.weight ?? ''} onChange={e => { const val = e.target.value === '' ? undefined : parseFloat(e.target.value); setLogFormData({...logFormData, weight: val}); }} className={`w-full px-3 py-2 border bg-white rounded-lg outline-none ${formErrors.weight ? 'border-red-500' : 'border-amber-200 focus:ring-2 focus:ring-amber-500'}`} />
                {formErrors.weight && <span className="text-xs text-red-500 mt-1 block">{formErrors.weight}</span>}
              </div>
            )}
            
            {/* Conditional Input for Watering */}
            {showWaterInput && (
               <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 animate-fade-in">
                 <label className="block text-sm font-bold text-blue-800 mb-1 flex items-center gap-1"><Droplet size={14} /> Quantidade de Água (Litros)</label>
                 <input type="number" step="0.1" placeholder="0.0 L" value={logFormData.waterAmount ?? ''} onChange={e => { const val = e.target.value === '' ? undefined : parseFloat(e.target.value); setLogFormData({...logFormData, waterAmount: val}); }} className={`w-full px-3 py-2 border bg-white rounded-lg outline-none ${formErrors.waterAmount ? 'border-red-500' : 'border-blue-200 focus:ring-2 focus:ring-blue-500'}`} />
                 {formErrors.waterAmount && <span className="text-xs text-red-500 mt-1 block">{formErrors.waterAmount}</span>}
               </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1 truncate" title={tempLabel}>{tempLabel} (°C) <span className="text-red-500">*</span></label>
                <input type="number" value={logFormData.environment?.temperature ?? ''} onChange={e => { const val = e.target.value === '' ? undefined : parseFloat(e.target.value); setLogFormData({...logFormData, environment: {...logFormData.environment!, temperature: val as number}}); }} className={`w-full px-3 py-2 border rounded-lg outline-none ${formErrors.temperature ? 'border-red-500' : 'border-gray-300 focus:ring-2 focus:ring-emerald-500'}`} />
                {formErrors.temperature && <span className="text-xs text-red-500 mt-1 block">{formErrors.temperature}</span>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1 truncate" title={humLabel}>{humLabel} (%) <span className="text-red-500">*</span></label>
                <input type="number" value={logFormData.environment?.humidity ?? ''} onChange={e => { const val = e.target.value === '' ? undefined : parseFloat(e.target.value); setLogFormData({...logFormData, environment: {...logFormData.environment!, humidity: val as number}}); }} className={`w-full px-3 py-2 border rounded-lg outline-none ${formErrors.humidity ? 'border-red-500' : 'border-gray-300 focus:ring-2 focus:ring-emerald-500'}`} />
                {formErrors.humidity && <span className="text-xs text-red-500 mt-1 block">{formErrors.humidity}</span>}
              </div>
              
              {(isStandardStage || isBatch) && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">pH (Op)</label>
                    <input type="number" step="0.1" value={logFormData.environment?.ph ?? ''} onChange={e => { const val = e.target.value === '' ? undefined : parseFloat(e.target.value); setLogFormData({...logFormData, environment: {...logFormData.environment!, ph: val as number}}); }} className={`w-full px-3 py-2 border rounded-lg outline-none ${formErrors.ph ? 'border-red-500' : 'border-gray-300 focus:ring-2 focus:ring-emerald-500'}`} />
                     {formErrors.ph && <span className="text-xs text-red-500 mt-1 block">{formErrors.ph}</span>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">EC (Op)</label>
                    <input type="number" step="0.1" value={logFormData.environment?.ec ?? ''} onChange={e => { const val = e.target.value === '' ? undefined : parseFloat(e.target.value); setLogFormData({...logFormData, environment: {...logFormData.environment!, ec: val as number}}); }} className={`w-full px-3 py-2 border rounded-lg outline-none ${formErrors.ec ? 'border-red-500' : 'border-gray-300 focus:ring-2 focus:ring-emerald-500'}`} />
                    {formErrors.ec && <span className="text-xs text-red-500 mt-1 block">{formErrors.ec}</span>}
                  </div>
                </>
              )}
            </div>

            <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Foto</label>
               <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 relative overflow-hidden">
                  {logFormData.tempImage ? <img src={logFormData.tempImage} className="absolute inset-0 w-full h-full object-cover" /> : <div className="flex flex-col items-center justify-center pt-5 pb-6"><Camera className="text-gray-400 mb-2"/><p className="text-xs text-gray-500">Adicionar foto</p></div>}
                  <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notas / Observações</label>
              <textarea rows={3} value={logFormData.notes} onChange={e => setLogFormData({...logFormData, notes: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none resize-none" placeholder="Observações gerais..." />
            </div>

            <div className="flex gap-3">
               {editingLogId && <button type="button" onClick={() => openDeleteModal('log', editingLogId)} className="flex items-center justify-center w-14 bg-red-100 text-red-500 rounded-xl hover:bg-red-200 border-2 border-transparent focus:border-red-300 transition-colors"><Trash2 size={20} /></button>}
               <button type="button" onClick={handleSaveLog} className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 shadow-md">{editingLogId ? 'Atualizar' : isBatch ? 'Salvar em Lote' : 'Salvar'}</button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderStageModal = () => (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold mb-2 text-gray-800">Alterar Fase de Vida</h3>
        <p className="text-sm text-gray-500 mb-4">Selecione a nova fase. Uma marcação automática será criada.</p>
        <div className="space-y-2">
          {Object.values(GrowthStage).map(stage => (
            <button key={stage} onClick={() => handleChangeStage(stage)} className={`w-full text-left px-4 py-3 rounded-lg border flex justify-between items-center transition-colors ${plants.find(p => p.id === selectedPlantId)?.currentStage === stage ? 'bg-gray-100 border-gray-400 text-gray-800 font-bold' : `border-gray-100 hover:bg-gray-50 ${getStageColor(stage).split(' ')[1]}`}`}>
              <span className={`flex items-center gap-2`}><span className={`w-3 h-3 rounded-full ${getStageColor(stage).split(' ')[0].replace('bg-', 'bg-')}`}></span>{stage}</span>
              {plants.find(p => p.id === selectedPlantId)?.currentStage === stage && <span className="text-xs bg-gray-200 px-2 py-1 rounded">Atual</span>}
            </button>
          ))}
        </div>
        <button onClick={() => setShowStageModal(false)} className="w-full mt-4 py-2 text-gray-500 font-medium text-sm hover:text-gray-800">Cancelar</button>
      </div>
    </div>
  );

  const renderAIModal = () => (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button onClick={() => setShowAIAnalysis(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">✕</button>
        <div className="flex items-center gap-2 mb-6 text-indigo-600"><Brain size={24} /><h3 className="text-xl font-bold">Análise Botânica IA</h3></div>
        {aiLoading ? (
          <div className="py-10 text-center space-y-4"><div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto"></div><p className="text-gray-500 animate-pulse">Analisando...</p></div>
        ) : aiResult ? (
          <div className="space-y-4">
            <div className={`p-3 rounded-lg flex items-center gap-3 ${aiResult.status === 'Saudável' ? 'bg-green-100 text-green-800' : aiResult.status === 'Atenção' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}><Activity /><span className="font-bold text-lg">{aiResult.status}</span></div>
            <div className="bg-gray-50 p-4 rounded-lg"><h4 className="text-xs font-bold uppercase text-gray-500 mb-2">Diagnóstico</h4><p className="text-gray-800 text-sm leading-relaxed">{aiResult.analysis}</p></div>
            <div><h4 className="text-xs font-bold uppercase text-gray-500 mb-2">Recomendações</h4><ul className="space-y-2">{aiResult.recommendations?.map((rec: string, i: number) => <li key={i} className="flex gap-2 text-sm text-gray-700"><span className="text-indigo-500 mt-1">•</span>{rec}</li>)}</ul></div>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {view === 'dashboard' && renderDashboard()}
      {view === 'calendar' && <CalendarView plants={plants} onBack={() => setView('dashboard')} onDateClick={(date, plantId) => { setSelectedPlantId(plantId); setView('plant-detail'); }} />}
      {view === 'plant-detail' && renderPlantDetail()}
      {view === 'about' && renderAbout()}
      {view === 'gallery' && renderGallery()}

      {showAddPlantModal && renderAddPlantModal()}
      {showEditPlantModal && renderEditPlantModal()}
      {showLogModal && renderLogModal()}
      {showStageModal && renderStageModal()}
      {showAIAnalysis && renderAIModal()}
      {showEnvModal && renderEnvironmentModal()}
      {showLightModal && renderLightModal()}
      {showHistoryEditModal && renderHistoryEditModal()}
      {showTaskModal && renderTaskModal()}
      {deleteConfirmation.isOpen && renderDeleteConfirmModal()}
      {viewingImage && renderImageViewer()}
    </div>
  );
}
