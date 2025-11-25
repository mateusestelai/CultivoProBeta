import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { LogEntry } from '../types';

interface ChartConfig {
  showTemp: boolean;
  showHum: boolean;
  showPh: boolean;
  showEc: boolean;
}

interface ChartProps {
  logs: LogEntry[];
  config: ChartConfig;
}

export const EnvironmentChart: React.FC<ChartProps> = ({ logs, config }) => {
  // Sort logs by date just in case
  const data = [...logs]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map(log => ({
      date: new Date(log.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      temp: log.environment.temperature,
      hum: log.environment.humidity,
      ph: log.environment.ph,
      ec: log.environment.ec
    }));

  if (data.length === 0) {
    return <div className="p-4 text-center text-gray-500 text-sm">Sem dados suficientes para gerar gráfico.</div>;
  }

  // Check if we need right axis for humidity (0-100) vs others
  const hasLeftAxisData = config.showTemp || config.showPh || config.showEc;

  return (
    <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-100 animate-fade-in">
      {/* 
        FIX: Usando style inline para garantir altura/largura independente do carregamento do CSS do Tailwind.
        Isso previne o erro "width(-1)" do Recharts.
      */}
      <div style={{ width: '100%', height: '250px', minHeight: '250px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            
            <XAxis 
              dataKey="date" 
              tick={{fontSize: 10, fill: '#6b7280'}} 
              tickMargin={10} 
              axisLine={false} 
              tickLine={false} 
            />

            {/* Left Axis: Temp, pH, EC */}
            {hasLeftAxisData && (
              <YAxis 
                yAxisId="left" 
                domain={['auto', 'auto']} 
                tick={{fontSize: 10, fill: '#6b7280'}} 
                axisLine={false} 
                tickLine={false} 
              />
            )}

            {/* Right Axis: Humidity */}
            {config.showHum && (
              <YAxis 
                yAxisId="right" 
                orientation="right" 
                domain={[0, 100]} 
                tick={{fontSize: 10, fill: '#3b82f6'}} 
                axisLine={false} 
                tickLine={false} 
                unit="%" 
              />
            )}

            <Tooltip 
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              labelStyle={{ color: '#374151', fontWeight: 'bold', marginBottom: '4px' }}
            />
            
            <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />

            {config.showTemp && (
              <Line 
                yAxisId="left" 
                type="monotone" 
                dataKey="temp" 
                name="Temperatura (°C)" 
                stroke="#ef4444" 
                strokeWidth={2} 
                dot={false} 
                activeDot={{ r: 6, strokeWidth: 0 }} 
              />
            )}

            {config.showHum && (
              <Line 
                yAxisId="right" 
                type="monotone" 
                dataKey="hum" 
                name="Umidade (%)" 
                stroke="#3b82f6" 
                strokeWidth={2} 
                dot={false} 
                activeDot={{ r: 6, strokeWidth: 0 }} 
              />
            )}

            {config.showPh && (
              <Line 
                yAxisId="left" 
                type="monotone" 
                dataKey="ph" 
                name="pH" 
                stroke="#eab308" 
                strokeWidth={2} 
                dot={false} 
                strokeDasharray="5 5"
                activeDot={{ r: 6, strokeWidth: 0 }} 
              />
            )}

            {config.showEc && (
              <Line 
                yAxisId="left" 
                type="monotone" 
                dataKey="ec" 
                name="EC" 
                stroke="#a855f7" 
                strokeWidth={2} 
                dot={false} 
                strokeDasharray="3 3"
                activeDot={{ r: 6, strokeWidth: 0 }} 
              />
            )}

          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};