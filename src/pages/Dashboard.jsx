import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { dataService } from '../services/dataService';
import { WasteMap } from '../components/WasteMap';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { 
  FiTrash2, 
  FiThermometer, 
  FiDroplet, 
  FiWind, 
  FiRefreshCw, 
  FiSearch, 
  FiChevronLeft, 
  FiChevronRight,
  FiChevronUp,
  FiChevronDown,
  FiTruck,
  FiMap,
  FiNavigation
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';

export const Dashboard = () => {
  const navigate = useNavigate();
  const [bins, setBins] = useState([]);
  const [selectedBinId, setSelectedBinId] = useState('EcoBin-01');
  const [currentBinData, setCurrentBinData] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [alerts, setAlerts] = useState([]);
  
  // Depot coordinates
  const depot = useMemo(() => dataService.getDepot(), []);

  // Checked bins for routing optimization
  const [selectedRoutingBinIds, setSelectedRoutingBinIds] = useState([]);

  // Table search, pagination, and sorting states
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState('time');
  const [sortOrder, setSortOrder] = useState('desc'); // 'asc' or 'desc'
  const itemsPerPage = 5;

  const [loading, setLoading] = useState(true);

  // Load basic configurations
  useEffect(() => {
    const loadData = async () => {
      try {
        const binList = await dataService.getBins();
        setBins(binList);
        
        const selectedBin = binList.find(b => b.id === selectedBinId) || binList[0];
        setCurrentBinData(selectedBin);
        
        const history = await dataService.getBinHistory(selectedBinId);
        setHistoryData(history);

        const activeAlerts = await dataService.getAlerts();
        setAlerts(activeAlerts);

        // Auto-select bins needing collection (fillLevel >= 70%) on initial load
        if (selectedRoutingBinIds.length === 0) {
          const defaultRouting = binList
            .filter(b => b.fillLevel >= 70)
            .map(b => b.id);
          setSelectedRoutingBinIds(defaultRouting);
        }

        setLoading(false);
      } catch (error) {
        console.error("Error loading dashboard data:", error);
      }
    };
    loadData();
    
    // Auto-refresh simulation every 15 seconds
    const interval = setInterval(loadData, 15000);
    return () => clearInterval(interval);
  }, [selectedBinId]);

  // Handle dropdown change
  const handleBinChange = (e) => {
    setSelectedBinId(e.target.value);
    setLoading(true);
  };

  // Toggle routing checkbox
  const handleToggleRoutingBin = (binId) => {
    setSelectedRoutingBinIds(prev => {
      if (prev.includes(binId)) {
        return prev.filter(id => id !== binId);
      } else {
        return [...prev, binId];
      }
    });
  };

  // Select all warning/critical bins automatically
  const handleSelectHighPriorityBins = () => {
    const highPriority = bins.filter(b => b.fillLevel >= 70).map(b => b.id);
    setSelectedRoutingBinIds(highPriority);
  };

  // Clear routing selection
  const handleClearRouting = () => {
    setSelectedRoutingBinIds([]);
  };

  // Status Badge Helper
  const getStatusBadge = (status) => {
    switch (status) {
      case 'Critical':
        return (
          <span className="flex items-center text-[10px] bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            <span className="w-1.5 h-1.5 bg-red-500 rounded-full mr-1.5 animate-pulse"></span>
            Critical
          </span>
        );
      case 'Warning':
        return (
          <span className="flex items-center text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mr-1.5"></span>
            Warning
          </span>
        );
      default:
        return (
          <span className="flex items-center text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-1.5"></span>
            Normal
          </span>
        );
    }
  };

  // Smart Insights computation based on selected bin properties
  const insights = useMemo(() => {
    if (!currentBinData) return [];

    const result = [];

    // Insight 1: Collection required state
    if (currentBinData.fillLevel >= 70) {
      result.push({
        title: 'Collection Required',
        detail: `Fill level exceeds safety limit (${currentBinData.fillLevel}%).`,
        priority: 'High',
        statusColor: 'text-red-600 bg-red-50 border-red-200'
      });
    } else {
      result.push({
        title: 'Fill Level Safe',
        detail: `Bin is currently at ${currentBinData.fillLevel}% capacity. No collection required.`,
        priority: 'Low',
        statusColor: 'text-emerald-600 bg-emerald-50 border-emerald-200'
      });
    }

    // Insight 2: Waste Type classification
    result.push({
      title: 'Waste Classification',
      detail: `${currentBinData.wasteType} classification detected by optical sensor camera.`,
      status: 'Normal',
      statusColor: 'text-primary bg-primary/5 border-primary/20'
    });

    // Insight 3: Gas level
    if (currentBinData.gasLevel > 1000) {
      result.push({
        title: 'Gas Hazard',
        detail: `Dangerous concentration level at ${currentBinData.gasLevel} ppm. High volatile decay.`,
        status: 'Critical',
        statusColor: 'text-red-600 bg-red-50 border-red-200'
      });
    } else if (currentBinData.gasLevel > 700) {
      result.push({
        title: 'Gas Safety',
        detail: `Moderate concentration level (${currentBinData.gasLevel} ppm). Ventilation monitor active.`,
        status: 'Monitor',
        statusColor: 'text-amber-600 bg-amber-50 border-amber-200'
      });
    } else {
      result.push({
        title: 'Gas Safety',
        detail: `Excellent gas index (${currentBinData.gasLevel} ppm). Low fermentation rate.`,
        status: 'Good',
        statusColor: 'text-emerald-600 bg-emerald-50 border-emerald-200'
      });
    }

    // Insight 4: Sensor hardware health
    result.push({
      title: 'Bin Hardware Health',
      detail: 'ESP32 microcontroller & IoT sensor telemetry operational.',
      status: 'Good',
      statusColor: 'text-emerald-600 bg-emerald-50 border-emerald-200 font-medium'
    });

    return result;
  }, [currentBinData]);

  // Handle column header clicks for sorting
  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
    setCurrentPage(1);
  };

  // Render sorting arrows
  const getSortIcon = (field) => {
    if (sortField !== field) return null;
    return sortOrder === 'asc' ? <FiChevronUp className="inline ml-1" /> : <FiChevronDown className="inline ml-1" />;
  };

  // Filter and Sort logs for the Table view
  const filteredAndSortedHistory = useMemo(() => {
    if (!historyData) return [];

    let data = [...historyData];

    // Search filter
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      data = data.filter(row => 
        row.time.toLowerCase().includes(query) ||
        row.fillLevel.toString().includes(query) ||
        row.temperature.toString().includes(query) ||
        row.humidity.toString().includes(query) ||
        row.gasLevel.toString().includes(query) ||
        row.wasteType.toLowerCase().includes(query) ||
        row.status.toLowerCase().includes(query)
      );
    }

    // Sort operations
    data.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      // Handle raw percentages/ppm/floats properly
      if (typeof valA === 'string') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return data;
  }, [historyData, searchQuery, sortField, sortOrder]);

  // Paginated Data
  const paginatedHistory = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredAndSortedHistory.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredAndSortedHistory, currentPage]);

  const totalPages = Math.ceil(filteredAndSortedHistory.length / itemsPerPage) || 1;

  if (loading && !currentBinData) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-semibold text-sm">Syncing with EcoBin IoT telemetry...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* ================= SECTION: SELECTED BIN SELECTION ================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between p-4 glass-panel rounded-2xl border border-white/40 gap-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-primary/5 border border-primary/10 text-primary">
            <FiTrash2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-extrabold tracking-wider text-slate-500">Selected IoT Bin</span>
            <div className="relative flex items-center">
              <select
                value={selectedBinId}
                onChange={handleBinChange}
                className="font-display font-bold text-lg text-primary focus:outline-none bg-transparent cursor-pointer appearance-none pr-7 select-none border-none"
              >
                {bins.map(b => (
                  <option key={b.id} value={b.id} className="text-slate-700 bg-white font-medium text-sm">{b.name} ({b.location})</option>
                ))}
              </select>
              <FiChevronDown className="absolute right-0 text-primary w-5 h-5 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Live telemetry metadata */}
        <div className="flex items-center space-x-6">
          <div className="flex flex-col text-left md:text-right">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Device Status</span>
            <span className="flex items-center text-xs font-bold text-slate-600 mt-0.5">
              <span className="w-2 h-2 bg-accent rounded-full mr-1.5 animate-pulse"></span>
              🟢 Online (ESP32 Live)
            </span>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden md:block"></div>

          <div className="flex flex-col text-left md:text-right">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Location Zone</span>
            <span className="text-xs font-bold text-slate-600 mt-0.5">{currentBinData?.location}</span>
          </div>
        </div>
      </div>

      {/* ================= SECTION: 5 MONITORING KPI CARDS ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        
        {/* KPI Card 1: Fill Level */}
        <div className="glass-card p-5 rounded-2xl relative overflow-hidden border-t-4 border-t-primary">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-primary/10 rounded-xl text-primary">
              <FiTrash2 className="w-5 h-5" />
            </div>
            {getStatusBadge(currentBinData?.fillLevel >= 90 ? 'Critical' : currentBinData?.fillLevel >= 70 ? 'Warning' : 'Normal')}
          </div>
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Fill Level</span>
            <div className="text-2xl font-black font-display text-primary flex items-baseline gap-1">
              {currentBinData?.fillLevel}%
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">{currentBinData?.fillLevel >= 70 ? 'Near Full' : 'Capacity Safe'}</p>
          </div>
          <div className="mt-4 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                currentBinData?.fillLevel >= 90 ? 'bg-red-500' : currentBinData?.fillLevel >= 70 ? 'bg-amber-500' : 'bg-accent'
              }`}
              style={{ width: `${currentBinData?.fillLevel}%` }}
            ></div>
          </div>
        </div>

        {/* KPI Card 2: Temperature */}
        <div className="glass-card p-5 rounded-2xl relative overflow-hidden border-t-4 border-t-slate-500/20">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-orange-50 rounded-xl text-orange-600">
              <FiThermometer className="w-5 h-5" />
            </div>
            {getStatusBadge(currentBinData?.temperature >= 35 ? 'Warning' : 'Normal')}
          </div>
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Temperature</span>
            <div className="text-2xl font-black font-display text-primary">
              {currentBinData?.temperature}°C
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">Environmental Temp</p>
          </div>
        </div>

        {/* KPI Card 3: Humidity */}
        <div className="glass-card p-5 rounded-2xl relative overflow-hidden border-t-4 border-t-slate-500/20">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-blue-50 rounded-xl text-blue-600">
              <FiDroplet className="w-5 h-5" />
            </div>
            {getStatusBadge(currentBinData?.humidity >= 80 ? 'Warning' : 'Normal')}
          </div>
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Humidity</span>
            <div className="text-2xl font-black font-display text-primary">
              {currentBinData?.humidity}%
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">Moisture Index</p>
          </div>
        </div>

        {/* KPI Card 4: Gas Level */}
        <div className="glass-card p-5 rounded-2xl relative overflow-hidden border-t-4 border-t-slate-500/20">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-purple-50 rounded-xl text-purple-600">
              <FiWind className="w-5 h-5" />
            </div>
            {getStatusBadge(currentBinData?.gasLevel >= 1200 ? 'Critical' : currentBinData?.gasLevel >= 800 ? 'Warning' : 'Normal')}
          </div>
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Gas Level</span>
            <div className="text-2xl font-black font-display text-primary">
              {currentBinData?.gasLevel} <span className="text-xs font-semibold text-slate-400">ppm</span>
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">Volatile Gas Detection</p>
          </div>
        </div>

        {/* KPI Card 5: Waste Type */}
        <div className="glass-card p-5 rounded-2xl relative overflow-hidden border-t-4 border-t-slate-500/20">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600">
              <FiRefreshCw className="w-5 h-5 animate-spin-slow" />
            </div>
            <span className="flex items-center text-[10px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Optical Telemetry
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Waste Type</span>
            <div className="text-2xl font-black font-display text-primary truncate">
              {currentBinData?.wasteType}
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">Classification Model</p>
          </div>
        </div>

      </div>

      {/* ================= NEW MAP & ROUTING CONTROLLER SECTION ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Google Map Panel (2/3 width) */}
        <div className="lg:col-span-2 glass-panel p-5 rounded-2xl border border-white/40 shadow-sm flex flex-col space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center space-x-2">
              <FiMap className="text-primary w-5 h-5" />
              <h3 className="text-sm font-bold text-primary">Live IoT Asset Map & Route Optimization</h3>
            </div>
            <span className="text-[10px] bg-accent/20 text-accent font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Google Maps Style
            </span>
          </div>
          
          <div className="flex-1 min-h-[350px]">
            <WasteMap 
              bins={bins} 
              selectedBinIdsForRouting={selectedRoutingBinIds} 
              depot={depot} 
            />
          </div>
        </div>

        {/* Vehicle Dispatch Routing Panel (1/3 width) */}
        <div className="lg:col-span-1 glass-panel p-5 rounded-2xl border border-white/40 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <FiTruck className="text-primary w-5 h-5" />
                <h3 className="text-sm font-bold text-primary font-display uppercase tracking-wide">Route Scheduler</h3>
              </div>
              <FiNavigation className="text-accent animate-pulse" />
            </div>

            <p className="text-xs text-slate-500 font-medium">
              Select bins to dispatch a collection truck. If you select <strong>more than 2 bins</strong>, the TSP algorithm automatically plans the shortest collection path.
            </p>

            {/* Bins selection checklist */}
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {bins.map((bin) => {
                const isSelected = selectedRoutingBinIds.includes(bin.id);
                return (
                  <div 
                    key={bin.id} 
                    onClick={() => handleToggleRoutingBin(bin.id)}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected 
                        ? 'border-accent bg-accent/5' 
                        : 'border-slate-100 bg-slate-50/50 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                        isSelected ? 'bg-primary border-primary text-accent' : 'border-slate-300'
                      }`}>
                        {isSelected && <span className="text-[10px]">✔</span>}
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        <p className="font-bold text-primary">{bin.name}</p>
                        <p className="text-[10px] text-slate-400 font-medium mt-0.5">{bin.location}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`text-xs font-extrabold ${
                        bin.fillLevel >= 90 ? 'text-red-500' : bin.fillLevel >= 70 ? 'text-amber-500' : 'text-emerald-600'
                      }`}>
                        {bin.fillLevel}%
                      </span>
                      <p className="text-[8px] text-slate-400 uppercase font-extrabold tracking-widest mt-0.5">Fill</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Helper buttons */}
            <div className="flex items-center justify-between pt-2">
              <button 
                onClick={handleSelectHighPriorityBins}
                className="text-[10px] text-accent-dark hover:text-primary font-bold transition-colors cursor-pointer"
              >
                Select Bins &gt;= 70%
              </button>
              <button 
                onClick={handleClearRouting}
                className="text-[10px] text-slate-400 hover:text-slate-600 font-bold transition-colors cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              onClick={async () => {
                if (selectedRoutingBinIds.length === 0) {
                  alert('Please select at least one bin to schedule a dispatch.');
                  return;
                }
                
                // Clear all selected bins
                for (const binId of selectedRoutingBinIds) {
                  await dataService.dispatchBin(binId);
                }
                
                alert(`Routing complete! Dispatched collection truck for optimized sequence to collect ${selectedRoutingBinIds.length} bins. Selected bins have been cleared to 0%.`);
                
                // Refresh local state immediately
                const binList = await dataService.getBins();
                setBins(binList);
                setSelectedRoutingBinIds([]);
              }}
              className="w-full bg-primary hover:bg-primary-light text-white py-3 rounded-xl text-xs font-bold transition-all shadow-md hover:shadow-lg active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
            >
              <FiTruck className="w-4 h-4 text-accent" />
              <span>Dispatch Optimized Truck</span>
            </button>
          </div>
        </div>

      </div>

      {/* ================= SECTION: CHARTS & SMART INSIGHTS ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* CHARTS CONTAINER (3/4 Width) */}
        <div className="lg:col-span-3 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Chart 1: Fill Level Trend */}
            <div className="glass-panel p-5 rounded-2xl border border-white/40 shadow-sm flex flex-col">
              <div className="flex flex-col mb-4">
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Fill Trend Analysis</span>
                <h3 className="text-sm font-bold text-primary">Fill Level Trend (24h)</h3>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="time" stroke="#94A3B8" fontSize={10} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={10} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ background: 'rgba(15, 61, 46, 0.95)', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                      formatter={(value) => [`${value}%`, 'Fill Level']}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="fillLevel" 
                      stroke="#22C55E" 
                      strokeWidth={3} 
                      dot={{ r: 4, stroke: '#fff', strokeWidth: 2 }}
                      activeDot={{ r: 6 }} 
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Gas Level Trend */}
            <div className="glass-panel p-5 rounded-2xl border border-white/40 shadow-sm flex flex-col">
              <div className="flex flex-col mb-4">
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Gas Analytics</span>
                <h3 className="text-sm font-bold text-primary">Gas Level Trend (24h)</h3>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="time" stroke="#94A3B8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ background: 'rgba(15, 61, 46, 0.95)', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                      formatter={(value) => [`${value} ppm`, 'Gas Level']}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="gasLevel" 
                      stroke="#0F3D2E" 
                      strokeWidth={3} 
                      dot={{ r: 4, stroke: '#fff', strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </div>

        {/* SMART INSIGHTS PANEL (1/4 Width) */}
        <div className="lg:col-span-1 glass-panel p-5 rounded-2xl border border-white/40 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <span className="text-lg">💡</span>
              <h3 className="text-sm font-bold text-primary font-display uppercase tracking-wide">Smart Insights</h3>
            </div>

            <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {insights.map((insight, index) => (
                <div key={index} className={`p-3 rounded-xl border text-xs leading-normal flex flex-col space-y-1 ${insight.statusColor}`}>
                  <div className="flex justify-between items-center font-bold">
                    <span>{insight.title}</span>
                    {insight.priority && (
                      <span className="bg-red-500 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider">
                        {insight.priority}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 text-[11px] font-medium leading-relaxed">{insight.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <button 
            onClick={() => navigate('/reports')}
            className="w-full mt-4 bg-primary text-white hover:bg-primary-light py-2.5 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer hover:shadow-lg active:scale-95"
          >
            View Full Report
          </button>
        </div>

      </div>

      {/* ================= SECTION: RECENT READINGS TABLE ================= */}
      <div className="glass-panel p-5 rounded-2xl border border-white/40 shadow-sm">
        
        {/* Table Header controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-4 mb-4">
          <div>
            <h3 className="text-sm font-bold text-primary">Recent Logs ({selectedBinId})</h3>
            <p className="text-xs text-slate-500">Chronological list of sensor reports</p>
          </div>

          <div className="flex items-center space-x-3">
            <div className="relative flex items-center">
              <FiSearch className="absolute left-3 text-slate-400 w-3.5 h-3.5" />
              <input 
                type="text" 
                placeholder="Filter logs..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-9 pr-4 py-1.5 w-48 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none transition-all placeholder-slate-400"
              />
            </div>
          </div>
        </div>

        {/* Table responsive Grid */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider">
                <th onClick={() => handleSort('time')} className="pb-3 cursor-pointer hover:text-primary transition-colors">
                  Time {getSortIcon('time')}
                </th>
                <th onClick={() => handleSort('fillLevel')} className="pb-3 cursor-pointer hover:text-primary transition-colors">
                  Fill Level {getSortIcon('fillLevel')}
                </th>
                <th onClick={() => handleSort('temperature')} className="pb-3 cursor-pointer hover:text-primary transition-colors">
                  Temperature {getSortIcon('temperature')}
                </th>
                <th onClick={() => handleSort('humidity')} className="pb-3 cursor-pointer hover:text-primary transition-colors">
                  Humidity {getSortIcon('humidity')}
                </th>
                <th onClick={() => handleSort('gasLevel')} className="pb-3 cursor-pointer hover:text-primary transition-colors">
                  Gas Level {getSortIcon('gasLevel')}
                </th>
                <th onClick={() => handleSort('wasteType')} className="pb-3 cursor-pointer hover:text-primary transition-colors">
                  Waste Type {getSortIcon('wasteType')}
                </th>
                <th onClick={() => handleSort('status')} className="pb-3 cursor-pointer hover:text-primary transition-colors">
                  Status {getSortIcon('status')}
                </th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence mode="popLayout">
                {paginatedHistory.length > 0 ? (
                  paginatedHistory.map((row, idx) => (
                    <motion.tr 
                      key={idx}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors"
                    >
                      <td className="py-3 font-semibold text-slate-700">{row.time}</td>
                      <td className="py-3 font-bold text-primary">{row.fillLevel}%</td>
                      <td className="py-3 text-slate-600">{row.temperature}°C</td>
                      <td className="py-3 text-slate-600">{row.humidity}%</td>
                      <td className="py-3 text-slate-600">{row.gasLevel} ppm</td>
                      <td className="py-3">
                        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium text-[10px]">
                          {row.wasteType}
                        </span>
                      </td>
                      <td className="py-3">{getStatusBadge(row.status)}</td>
                    </motion.tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-400 font-semibold">
                      No logs matching filters found.
                    </td>
                  </tr>
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {/* Table Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-4 mt-4 text-xs font-semibold text-slate-500">
            <span>Showing Page {currentPage} of {totalPages}</span>
            <div className="flex space-x-1">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <FiChevronLeft className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <FiChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>

    </div>
  );
};
