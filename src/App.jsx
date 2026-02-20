import React, { useState, useEffect, useMemo } from 'react';
import { Settings, Calendar, Play, Download, BarChart2, Database, LayoutTemplate, Layers, FileSpreadsheet } from 'lucide-react';

// --- UTILIDADES DE FECHAS ---
const addBusinessDays = (startDate, daysToAdd) => {
  let currentDate = new Date(startDate);
  let addedDays = 0;
  
  if (daysToAdd === 0) {
      if (currentDate.getDay() === 0) currentDate.setDate(currentDate.getDate() + 1);
      if (currentDate.getDay() === 6) currentDate.setDate(currentDate.getDate() + 2);
      return currentDate;
  }

  while (addedDays < daysToAdd) {
    currentDate.setDate(currentDate.getDate() + 1);
    if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
      addedDays++;
    }
  }
  return currentDate;
};

const formatDate = (date) => {
  return date.toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' });
};

export default function App() {
  const [activeTab, setActiveTab] = useState('macro'); // 'macro' o 'micro'
  const [projectName, setProjectName] = useState('Torre 1 - VIS');
  const [startDate, setStartDate] = useState('2026-02-24');
  
  // --- BASE DE DATOS: MACRO (Diagrama de Encadenamiento) ---
  const [phases, setPhases] = useState([
    { id: 'pre', name: 'Preliminares (Pre)', duration: 15, predecessor: '', advance: 0, color: 'bg-blue-400' },
    { id: 'cim', name: 'Cimentación (Cim)', duration: 30, predecessor: 'pre', advance: 100, color: 'bg-blue-500' },
    { id: 'est', name: 'Estructura (Est)', duration: 90, predecessor: 'cim', advance: 100, color: 'bg-blue-600' },
    { id: 'obr', name: 'Obra Gris (Obr-Gri)', duration: 60, predecessor: 'est', advance: 60, color: 'bg-orange-400' },
    { id: 'fch', name: 'Fachada Mam (Fch-Mam)', duration: 45, predecessor: 'est', advance: 80, color: 'bg-yellow-400' },
    { id: 'aca', name: 'Acabados (Aca)', duration: 60, predecessor: 'obr', advance: 50, color: 'bg-orange-300' },
    { id: 'ent', name: 'Entrega Calidad', duration: 15, predecessor: 'aca', advance: 100, color: 'bg-red-400' },
  ]);

  const [schedule, setSchedule] = useState([]);

  // --- BASE DE DATOS: MICRO (Librerías de Actividades desde tu Excel) ---
  const [selectedLibrary, setSelectedLibrary] = useState('aca-fin');
  const libraries = {
    'aca-fin': {
      title: 'Acabados Finos (Aca-Fin)',
      data: [
        { id: 'Aca-Fin-01', act: 'Inst. y cargue de marco y puerta ppal', dur: 8, pred: '-', diaReal: 1, seq: 1, contrato: 'Carpinteria Metalica', cuadrilla: 'Inst. Puertas' },
        { id: 'Aca-Fin-02', act: 'Tapado, Enmacillada y pintura Drywall (opcional)', dur: 8, pred: 'Aca-Fin-01', diaReal: 5, seq: 1, contrato: 'Inst. Drywall/Super Board', cuadrilla: 'Inst. Drywall' },
        { id: 'Aca-Fin-03', act: 'Inst. Meson cocina', dur: 8, pred: 'Aca-Fin-01', diaReal: 6, seq: 1, contrato: 'Inst. Meson', cuadrilla: 'Inst. Meson' },
        { id: 'Aca-Fin-04', act: 'Inst. Lavadero', dur: 8, pred: 'Aca-Fin-03', diaReal: 7, seq: 1, contrato: 'Inst. Prefabricados', cuadrilla: 'Inst. Lavaderos' },
        { id: 'Aca-Fin-05', act: 'Alambrada e Inst. Aparatos electricos', dur: 8, pred: 'Aca-Fin-04', diaReal: 8, seq: 1, contrato: 'Inst. Electricas', cuadrilla: 'Inst. Aparatos Ele' },
        { id: 'Aca-Fin-06', act: 'Inst. Aparatos sanitarios y griferias', dur: 8, pred: 'Aca-Fin-05', diaReal: 9, seq: 1, contrato: 'Inst. Hidraulicas', cuadrilla: 'Inst. Aparatos Hidra.' },
        { id: 'Aca-Fin-07', act: 'Inst. Calentador (si aplica)', dur: 8, pred: 'Aca-Fin-06', diaReal: 10, seq: 1, contrato: 'Inst. Gasodomesticos', cuadrilla: 'Inst. Equipos Especiales' },
      ]
    },
    'obr-gri': {
      title: 'Obra Gris (Obr-Gri)',
      data: [
        { id: 'Obr-Gri-01', act: 'Resane de muros y placas', dur: 8, pred: '-', diaReal: 1, seq: 1, contrato: 'Obra Civil', cuadrilla: 'Oficial + Ayudante' },
        { id: 'Obr-Gri-02', act: 'Muros internos (Mamposteria)', dur: 8, pred: 'Obr-Gri-01', diaReal: 2, seq: 1, contrato: 'Mampostería', cuadrilla: 'Oficial + Ayudante' },
        { id: 'Obr-Gri-03', act: 'Descolg, Prolong. Inst. hidrosanitarias', dur: 8, pred: 'Obr-Gri-02', diaReal: 3, seq: 1, contrato: 'Plomeria', cuadrilla: 'Plomeros' },
      ]
    }
  };

  // --- MOTOR DE CÁLCULO MACRO ---
  useEffect(() => {
    let results = [];
    let dict = {};
    
    let [year, month, day] = startDate.split('-');
    let globalStart = new Date(year, month - 1, day);

    phases.forEach(p => {
      let sDate = new Date(globalStart);
      
      if (p.predecessor && dict[p.predecessor]) {
        let pred = dict[p.predecessor];
        let lagDays = Math.ceil(pred.duration * (p.advance / 100));
        sDate = addBusinessDays(pred.startDate, lagDays);
      } else {
        sDate = addBusinessDays(sDate, 0);
      }

      let eDate = addBusinessDays(sDate, Math.max(0, p.duration - 1));
      let res = { ...p, startDate: sDate, endDate: eDate };
      dict[p.id] = res;
      results.push(res);
    });

    setSchedule(results);
  }, [phases, startDate]);

  const ganttData = useMemo(() => {
    if (schedule.length === 0) return { minDate: new Date(), maxDate: new Date(), totalDays: 1 };
    const minDate = new Date(Math.min(...schedule.map(s => s.startDate)));
    const maxDate = new Date(Math.max(...schedule.map(s => s.endDate)));
    const totalTime = maxDate.getTime() - minDate.getTime();
    const totalDays = Math.ceil(totalTime / (1000 * 3600 * 24)) || 1; 
    return { minDate, maxDate, totalDays };
  }, [schedule]);

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-6 font-sans text-slate-800">
      
      {/* HEADER */}
      <header className="mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            <LayoutTemplate className="w-8 h-8 text-blue-600" />
            Sistema de Planificación ERP (VIS/VIP)
          </h1>
          <p className="text-slate-500 mt-1 text-sm">Integración de Líneas de Balance y Librerías de Actividades</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button 
            onClick={() => setActiveTab('macro')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-all ${activeTab === 'macro' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <BarChart2 className="w-4 h-4" /> Nivel 1: Macro (Ruta Crítica)
          </button>
          <button 
            onClick={() => setActiveTab('micro')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-all ${activeTab === 'micro' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Database className="w-4 h-4" /> Nivel 2: Maestro de Librerías
          </button>
        </div>
      </header>

      {/* --- TAB 1: MACRO --- */}
      {activeTab === 'macro' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 animate-in fade-in duration-300">
          <div className="xl:col-span-1 space-y-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold mb-4 flex items-center gap-2">
                <Settings className="w-4 h-4 text-slate-400" /> Datos del Proyecto
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Nombre del Proyecto</label>
                  <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)} className="w-full text-sm border border-slate-300 rounded-md px-3 py-2 outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Fecha de Arranque</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full text-sm border border-slate-300 rounded-md px-3 py-2 outline-none" />
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-base font-bold">Reglas de Encadenamiento</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-2">Fase</th>
                      <th className="py-2 px-2">Días</th>
                      <th className="py-2 px-2">Inicia al %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {phases.map((phase) => (
                      <tr key={phase.id} className="hover:bg-slate-50">
                        <td className="py-2 px-2 font-medium text-slate-700">{phase.name}</td>
                        <td className="py-2 px-2 text-center font-semibold">{phase.duration}</td>
                        <td className="py-2 px-2 text-center text-blue-600 font-bold bg-blue-50/50">
                          {phase.predecessor ? `${phase.advance}%` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="xl:col-span-2 space-y-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold mb-6 flex justify-between">
                <span>Diagrama de Flujo Gantt</span>
                <span className="text-xs font-normal text-slate-500">Fin: <strong>{schedule.length > 0 ? formatDate(schedule[schedule.length-1].endDate) : ''}</strong></span>
              </h2>
              
              <div className="relative pt-2 pb-2 border-l border-b border-slate-200">
                <div className="mt-4 space-y-3">
                  {schedule.map((item) => {
                    const startOffset = item.startDate.getTime() - ganttData.minDate.getTime();
                    const durationMs = item.endDate.getTime() - item.startDate.getTime();
                    const leftPercent = (startOffset / (ganttData.maxDate.getTime() - ganttData.minDate.getTime())) * 100;
                    const widthPercent = Math.max((durationMs / (ganttData.maxDate.getTime() - ganttData.minDate.getTime())) * 100, 1);

                    return (
                      <div key={item.id} className="relative h-8 w-full group">
                        <div className="absolute w-full h-full border-b border-slate-100 border-dashed"></div>
                        <div 
                          className={`absolute h-6 top-1 rounded ${item.color} shadow-sm transition-all duration-300 flex items-center px-2 overflow-hidden`}
                          style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
                        >
                          <span className="text-[10px] font-bold text-white truncate">{widthPercent > 10 ? item.name : ''}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold mb-4">Fechas Proyectadas</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-y border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Fase Macro</th>
                      <th className="py-2 px-3">Condición de Inicio</th>
                      <th className="py-2 px-3">Inicio</th>
                      <th className="py-2 px-3">Fin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schedule.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-medium flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${item.color}`}></div>{item.name}
                        </td>
                        <td className="py-2 px-3 text-slate-500">
                          {item.predecessor ? `Al ${item.advance}% de ${phases.find(p => p.id === item.predecessor)?.name}` : 'Arranque Proyecto'}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-700">{formatDate(item.startDate)}</td>
                        <td className="py-2 px-3">{formatDate(item.endDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 2: MICRO (LIBRERÍAS) --- */}
      {activeTab === 'micro' && (
        <div className="animate-in fade-in duration-300 space-y-6">
          
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                <Layers className="w-5 h-5 text-blue-600" />
                Maestro de Actividades Estándar
              </h2>
              <p className="text-sm text-slate-500">Estas librerías pre-estructuran los programas internamente al arrancar un proyecto nuevo.</p>
            </div>
            
            <div className="flex items-center gap-3">
              <select 
                value={selectedLibrary}
                onChange={(e) => setSelectedLibrary(e.target.value)}
                className="border border-slate-300 rounded-md px-3 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
              >
                <option value="obr-gri">Obra Gris (Obr-Gri)</option>
                <option value="aca-fin">Acabados Finos (Aca-Fin)</option>
              </select>
              <button className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 font-medium text-sm transition-colors shadow-sm">
                <FileSpreadsheet className="w-4 h-4" /> Importar desde Excel
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-bold text-slate-700">Librería Activa: {libraries[selectedLibrary].title}</h3>
              <span className="text-xs bg-slate-200 text-slate-600 px-2 py-1 rounded font-mono">Modo Lectura/Edición</span>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-3 px-3">#</th>
                    <th className="py-3 px-3 border-r border-slate-200">Codigo</th>
                    <th className="py-3 px-3">Actividad</th>
                    <th className="py-3 px-3 text-center">Duración (ho)</th>
                    <th className="py-3 px-3">Predecesoras</th>
                    <th className="py-3 px-3 text-center">Día Real</th>
                    <th className="py-3 px-3 text-center">Secuencia</th>
                    <th className="py-3 px-3">Tipo Contrato</th>
                    <th className="py-3 px-3">Cuadrilla</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {libraries[selectedLibrary].data.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-blue-50/50 transition-colors">
                      <td className="py-2 px-3 text-slate-400 font-medium">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono text-blue-700 border-r border-slate-200">{row.id}</td>
                      <td className="py-2 px-3 font-medium text-slate-800">{row.act}</td>
                      <td className="py-2 px-3 text-center">
                        <span className="bg-slate-100 px-2 py-1 rounded border border-slate-200">{row.dur}</span>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-500">{row.pred}</td>
                      <td className="py-2 px-3 text-center font-bold text-slate-700">{row.diaReal}</td>
                      <td className="py-2 px-3 text-center">{row.seq}</td>
                      <td className="py-2 px-3">
                        <span className="bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full text-[10px] font-semibold">
                          {row.contrato}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600">{row.cuadrilla}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl">
            <h4 className="text-sm font-bold text-blue-800 mb-1">💡 Ventaja para la Gerencia</h4>
            <p className="text-xs text-blue-600">Al centralizar las librerías en el aplicativo, si hoy decidimos que "Instalación de Mesón" toma 6 horas en lugar de 8, actualizamos la librería aquí y <b>todos los proyectos nuevos</b> que se creen heredarán automáticamente el nuevo estándar de la empresa.</p>
          </div>

        </div>
      )}

    </div>
  );
}