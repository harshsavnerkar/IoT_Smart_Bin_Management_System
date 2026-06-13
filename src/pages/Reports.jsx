import React, { useState, useEffect, useMemo } from 'react';
import { 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend 
} from 'recharts';
import { 
  FiFileText, 
  FiDownload, 
  FiTrendingUp, 
  FiCalendar, 
  FiPieChart,
  FiBox,
  FiZap,
  FiChevronDown
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import { dataService } from '../services/dataService';

// ================= TELEMETRY DATA DICTIONARY =================

const generate24HourDailyDataset = () => {
  const hours = [
    '12:00 AM', '01:00 AM', '02:00 AM', '03:00 AM', '04:00 AM', '05:00 AM', 
    '06:00 AM', '07:00 AM', '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', 
    '12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', 
    '06:00 PM', '07:00 PM', '08:00 PM', '09:00 PM', '10:00 PM', '11:00 PM'
  ];

  const composition = hours.map((hour, idx) => {
    // Generate wave-like waste levels (low at night, peaking in afternoon and evening)
    const factor = Math.sin(((idx - 6) / 24) * Math.PI * 2) * 0.5 + 0.5; // 0 to 1
    const wet = Math.round(5 + factor * 50);
    const dry = Math.round(2 + factor * 30);
    const rec = Math.round(1 + factor * 20);
    return { label: hour, Wet: wet, Dry: dry, Recyclable: rec };
  });

  const csv = [
    ["Hour", "Collections", "Wet Waste (kg)", "Dry Waste (kg)", "Recyclable (kg)", "Avg Fill Rate"]
  ];

  hours.forEach((hour, idx) => {
    const factor = Math.sin(((idx - 6) / 24) * Math.PI * 2) * 0.5 + 0.5;
    const wet = Math.round(5 + factor * 50);
    const dry = Math.round(2 + factor * 30);
    const rec = Math.round(1 + factor * 20);
    
    // Collections happen occasionally
    const collections = (idx === 8 || idx === 12 || idx === 16 || idx === 20) ? "1" : "0";
    
    // Fill rate goes up, then drops after collections
    let fill = Math.round(30 + (idx % 4) * 15 + factor * 20);
    fill = Math.max(10, Math.min(95, fill));

    csv.push([
      hour,
      collections,
      wet.toString(),
      dry.toString(),
      rec.toString(),
      `${fill}%`
    ]);
  });

  return { composition, csv };
};

const dailyTelemetryData = generate24HourDailyDataset();

const REPORTS_DATASET = {
  Daily: {
    kpis: {
      volume: '185 L',
      volumeSub: '+ 4.8% from yesterday',
      dispatches: '5',
      dispatchesSub: 'Current day route dispatches',
      avgFill: '78%',
      avgFillSub: 'Moderate dispatch threshold',
      bins: '5 / 5',
      binsSub: 'All sensors reported today'
    },
    composition: dailyTelemetryData.composition,
    efficiency: [
      { label: 'Shift A', Collections: 2, Scheduled: 2 },
      { label: 'Shift B', Collections: 2, Scheduled: 3 },
      { label: 'Shift C', Collections: 1, Scheduled: 1 },
    ],
    csv: dailyTelemetryData.csv
  },
  Weekly: {
    kpis: {
      volume: '1,280 L',
      volumeSub: '+ 8.5% from last week',
      dispatches: '32',
      dispatchesSub: 'Weekly route collection total',
      avgFill: '84%',
      avgFillSub: 'High dispatch efficiency rate',
      bins: '5 / 5',
      binsSub: 'No sensor timeouts recorded'
    },
    composition: [
      { label: 'Mon', Wet: 110, Dry: 65, Recyclable: 45 },
      { label: 'Tue', Wet: 125, Dry: 72, Recyclable: 50 },
      { label: 'Wed', Wet: 148, Dry: 85, Recyclable: 62 },
      { label: 'Thu', Wet: 95, Dry: 50, Recyclable: 38 },
      { label: 'Fri', Wet: 165, Dry: 92, Recyclable: 70 },
      { label: 'Sat', Wet: 88, Dry: 45, Recyclable: 30 },
      { label: 'Sun', Wet: 52, Dry: 30, Recyclable: 20 },
    ],
    efficiency: [
      { label: 'Mon', Collections: 4, Scheduled: 5 },
      { label: 'Tue', Collections: 5, Scheduled: 5 },
      { label: 'Wed', Collections: 6, Scheduled: 6 },
      { label: 'Thu', Collections: 3, Scheduled: 4 },
      { label: 'Fri', Collections: 7, Scheduled: 8 },
      { label: 'Sat', Collections: 4, Scheduled: 4 },
      { label: 'Sun', Collections: 3, Scheduled: 3 },
    ],
    csv: [
      ["Day", "Collections", "Wet Waste (kg)", "Dry Waste (kg)", "Recyclable (kg)", "Avg Fill Rate"],
      ["Monday", "4", "110", "65", "45", "82%"],
      ["Tuesday", "5", "125", "72", "50", "84%"],
      ["Wednesday", "6", "148", "85", "62", "86%"],
      ["Thursday", "3", "95", "50", "38", "80%"],
      ["Friday", "7", "165", "92", "70", "88%"],
      ["Saturday", "4", "88", "45", "30", "81%"],
      ["Sunday", "3", "52", "30", "20", "79%"]
    ]
  },
  Monthly: {
    kpis: {
      volume: '4,820 L',
      volumeSub: '+ 14.2% from last month',
      dispatches: '124',
      dispatchesSub: 'Monthly total executions',
      avgFill: '82%',
      avgFillSub: 'Optimal fuel saving dispatch window',
      bins: '5 / 5',
      binsSub: 'All terminals online'
    },
    composition: [
      { label: 'Jan', Wet: 400, Dry: 240, Recyclable: 180 },
      { label: 'Feb', Wet: 450, Dry: 280, Recyclable: 220 },
      { label: 'Mar', Wet: 600, Dry: 320, Recyclable: 250 },
      { label: 'Apr', Wet: 780, Dry: 450, Recyclable: 300 },
      { label: 'May', Wet: 900, Dry: 510, Recyclable: 380 },
      { label: 'Jun', Wet: 1100, Dry: 650, Recyclable: 450 },
    ],
    efficiency: [
      { label: 'Week 1', Collections: 28, Scheduled: 30 },
      { label: 'Week 2', Collections: 32, Scheduled: 34 },
      { label: 'Week 3', Collections: 35, Scheduled: 35 },
      { label: 'Week 4', Collections: 29, Scheduled: 31 },
    ],
    csv: [
      ["Month", "Collections", "Wet Waste (kg)", "Dry Waste (kg)", "Recyclable (kg)", "Avg Fill Rate"],
      ["January", "25", "400", "240", "180", "82%"],
      ["February", "28", "450", "280", "220", "81%"],
      ["March", "30", "600", "320", "250", "83%"],
      ["April", "32", "780", "450", "300", "82%"],
      ["May", "34", "900", "510", "380", "84%"],
      ["June", "35", "1100", "650", "450", "85%"]
    ]
  }
};

export const Reports = () => {
  const [timePeriod, setTimePeriod] = useState('Monthly'); // Daily, Weekly, Monthly
  const [bins, setBins] = useState([]);
  const [selectedBinId, setSelectedBinId] = useState('All'); // 'All' or specific bin ID
  const [historyData, setHistoryData] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    const fetchBins = async () => {
      try {
        const list = await dataService.getBins();
        setBins(list);
      } catch (e) {
        console.error("Failed to load bins in Reports:", e);
      }
    };
    fetchBins();
  }, []);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoadingHistory(true);
      try {
        const count = timePeriod === 'Daily' ? 24 : timePeriod === 'Weekly' ? 7 : 30;
        const targetBinId = selectedBinId === 'All' ? 'EcoBin-01' : selectedBinId;
        const history = await dataService.getBinHistory(targetBinId, count);
        setHistoryData(history);
      } catch (e) {
        console.error("Failed to load bin history in Reports:", e);
      } finally {
        setLoadingHistory(false);
      }
    };
    fetchHistory();
  }, [selectedBinId, timePeriod, bins]);

  // Compute active data dynamically based on the toggle and selected bin filter
  const activeData = useMemo(() => {
    if (historyData.length === 0) {
      return REPORTS_DATASET[timePeriod];
    }

    const totalCollections = historyData.reduce((acc, item, idx) => {
      if (idx > 0 && item.fillLevel < historyData[idx - 1].fillLevel - 20) {
        return acc + 1;
      }
      return acc;
    }, 0);

    const avgFillNum = Math.round(historyData.reduce((acc, item) => acc + item.fillLevel, 0) / historyData.length);
    
    let baseVolume = (totalCollections * 40) || 40;
    if (selectedBinId === 'All') {
      baseVolume = baseVolume * 5;
    }
    
    const kpis = {
      volume: `${baseVolume} L`,
      volumeSub: selectedBinId === 'All' ? '+ 4.8% from yesterday' : 'Asset-specific generation trend',
      dispatches: String(selectedBinId === 'All' ? Math.max(5, totalCollections * 5) : Math.max(1, totalCollections)),
      dispatchesSub: selectedBinId === 'All' ? 'Current day route dispatches' : 'Individual route dispatches',
      avgFill: `${avgFillNum}%`,
      avgFillSub: selectedBinId === 'All' ? 'Moderate dispatch threshold' : `Current status of selected asset`,
      bins: selectedBinId === 'All' ? '5 / 5' : '1 / 1',
      binsSub: selectedBinId === 'All' ? 'All sensors reported today' : 'Selected sensor online'
    };

    // Composition
    const composition = historyData.map(item => {
      const scale = selectedBinId === 'All' ? 5 : 1;
      const totalWeight = (item.fillLevel * 1.2) * scale;
      let wet = Math.round(totalWeight * 0.2);
      let dry = Math.round(totalWeight * 0.2);
      let rec = Math.round(totalWeight * 0.1);
      
      if (item.wasteType === 'Wet Waste') {
        wet = Math.round(totalWeight * 0.7);
        dry = Math.round(totalWeight * 0.2);
        rec = Math.round(totalWeight * 0.1);
      } else if (item.wasteType === 'Dry Waste') {
        dry = Math.round(totalWeight * 0.7);
        wet = Math.round(totalWeight * 0.2);
        rec = Math.round(totalWeight * 0.1);
      } else if (item.wasteType === 'Recyclable') {
        rec = Math.round(totalWeight * 0.7);
        wet = Math.round(totalWeight * 0.15);
        dry = Math.round(totalWeight * 0.15);
      }
      return {
        label: item.time,
        Wet: Math.max(1, wet),
        Dry: Math.max(1, dry),
        Recyclable: Math.max(1, rec)
      };
    });

    // Efficiency
    const efficiency = historyData.map((item, idx) => {
      const scale = selectedBinId === 'All' ? 5 : 1;
      let collections = 0;
      if (idx > 0 && item.fillLevel < historyData[idx - 1].fillLevel - 20) {
        collections = 1 * scale;
      }
      const scheduled = collections > 0 ? collections : (idx % 6 === 0 ? 1 * scale : 0);
      return {
        label: item.time,
        Collections: collections,
        Scheduled: scheduled
      };
    });

    // CSV
    const csvHeaders = ["Period", "Collections", "Wet Waste (kg)", "Dry Waste (kg)", "Recyclable (kg)", "Avg Fill Rate"];
    const csvRows = historyData.map((item, idx) => {
      const eff = efficiency[idx] || { Collections: 0 };
      const comp = composition[idx] || { Wet: 1, Dry: 1, Recyclable: 1 };
      return [
        item.time,
        eff.Collections.toString(),
        comp.Wet.toString(),
        comp.Dry.toString(),
        comp.Recyclable.toString(),
        `${item.fillLevel}%`
      ];
    });
    const csv = [csvHeaders, ...csvRows];

    return {
      kpis,
      composition,
      efficiency,
      csv
    };
  }, [timePeriod, selectedBinId, historyData]);

  // Programmatic CSV compiler for selected dataset
  const downloadCSVReport = () => {
    const csvRows = activeData.csv;
    const csvContent = csvRows.map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    const binNameSlug = selectedBinId === 'All' ? 'all_bins' : selectedBinId.toLowerCase();
    link.setAttribute("download", `ecobin_${binNameSlug}_${timePeriod.toLowerCase()}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    
    // Set title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(15, 61, 46); // EcoBin brand color #0F3D2E
    doc.text("EcoBin Report", 14, 20);
    
    // Subtitle with selected bin info
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(128, 128, 128);
    const binLabel = selectedBinId === 'All' 
      ? 'All Deployed Bins (Aggregated)' 
      : `Asset: ${selectedBinId} (${bins.find(b => b.id === selectedBinId)?.location || ''})`;
    doc.text(`Report Target: ${binLabel}`, 14, 27);
    doc.text(`Report Period: ${timePeriod} Summary`, 14, 32);
    doc.text(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 14, 37);
    
    // Add a line separator
    doc.setDrawColor(200, 200, 200);
    doc.line(14, 42, 196, 42);
    
    // Add KPI Section
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 61, 46);
    doc.text("Key Performance Indicators (KPIs)", 14, 52);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(50, 50, 50);
    
    // Drawing KPI values
    doc.text(`Volume Collected: ${activeData.kpis.volume} (${activeData.kpis.volumeSub})`, 14, 62);
    doc.text(`Total Dispatches: ${activeData.kpis.dispatches} (${activeData.kpis.dispatchesSub})`, 14, 70);
    doc.text(`Average Fill Level: ${activeData.kpis.avgFill} (${activeData.kpis.avgFillSub})`, 14, 78);
    doc.text(`Active Bins: ${activeData.kpis.bins} (${activeData.kpis.binsSub})`, 14, 86);
    
    // Add a line separator
    doc.line(14, 93, 196, 93);
    
    // Add Table Section
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 61, 46);
    doc.text("Detailed Waste Log", 14, 103);
    
    // Draw Table Headers
    const headers = activeData.csv[0];
    const rows = activeData.csv.slice(1);
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setFillColor(15, 61, 46);
    doc.setTextColor(255, 255, 255);
    
    let currentY = 111;
    const colWidths = [30, 25, 32, 32, 32, 30]; // total ~ 181
    const startX = 14;
    
    // Draw header background
    doc.rect(startX, currentY - 5, 182, 7, 'F');
    
    let currentX = startX;
    headers.forEach((header, index) => {
      doc.text(header, currentX + 2, currentY);
      currentX += colWidths[index];
    });
    
    // Draw Rows
    doc.setFont("helvetica", "normal");
    doc.setTextColor(50, 50, 50);
    
    const rowHeight = timePeriod === 'Daily' ? 5.8 : 8;
    const rectOffset = timePeriod === 'Daily' ? 4.2 : 5;
    const lineOffset = timePeriod === 'Daily' ? 1.6 : 3;
    
    rows.forEach((row, rowIndex) => {
      currentY += rowHeight;
      
      // Draw alternate row backgrounds
      if (rowIndex % 2 === 0) {
        doc.setFillColor(245, 247, 246);
        doc.rect(startX, currentY - rectOffset, 182, rowHeight, 'F');
      }
      
      let rowX = startX;
      row.forEach((cell, cellIndex) => {
        doc.text(cell, rowX + 2, currentY);
        rowX += colWidths[cellIndex];
      });
      
      // Draw thin line at bottom of each row
      doc.setDrawColor(230, 230, 230);
      doc.line(startX, currentY + lineOffset, startX + 182, currentY + lineOffset);
    });
    
    // Footer page number
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text("EcoBin Smart Waste Management System - Confidential", 14, 280);
    doc.text("Page 1 of 1", 180, 280);
    
    const binNameSlug = selectedBinId === 'All' ? 'all_bins' : selectedBinId.toLowerCase();
    doc.save(`ecobin_${binNameSlug}_${timePeriod.toLowerCase()}_report.pdf`);
  };

  return (
    <div className="space-y-6">
      
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-primary font-display">Waste Generation Analytics</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">Analyze historical waste trends, collection frequencies, and hardware performance.</p>
        </div>

        {/* Buttons */}
        <div className="flex items-center space-x-2 self-start">
          <button
            onClick={downloadCSVReport}
            className="flex items-center gap-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-white"
          >
            <FiDownload className="w-3.5 h-3.5" />
            Download CSV
          </button>
          
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 bg-primary hover:bg-primary-light text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-md cursor-pointer transition-all"
          >
            <FiFileText className="w-3.5 h-3.5 text-accent" />
            Export Full PDF
          </button>
        </div>
      </div>

      {/* Toggles and Bin Filter Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Toggles between Daily Weekly Monthly */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 w-fit">
          {['Daily', 'Weekly', 'Monthly'].map(period => (
            <button
              key={period}
              onClick={() => setTimePeriod(period)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                timePeriod === period 
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-500 hover:text-primary'
              }`}
            >
              {period} Summary
            </button>
          ))}
        </div>

        {/* Dropdown for Bin selection */}
        <div className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm text-xs font-bold w-fit">
          <span className="text-slate-400">Filter Asset:</span>
          <div className="relative flex items-center">
            <select
              value={selectedBinId}
              onChange={(e) => setSelectedBinId(e.target.value)}
              className="text-primary font-bold bg-transparent focus:outline-none cursor-pointer appearance-none pr-6 border-none select-none"
            >
              <option value="All">All Bins (Aggregated)</option>
              {bins.map(b => (
                <option key={b.id} value={b.id}>{b.name} ({b.location})</option>
              ))}
            </select>
            <FiChevronDown className="absolute right-0 text-primary w-4 h-4 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Summary KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* KPI 1: Total Volume */}
        <motion.div 
          key={`kpi-vol-${timePeriod}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-5 rounded-2xl border-t-4 border-t-primary"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold text-slate-500">Volume Collected</span>
            <span className="p-1.5 bg-primary/5 text-primary rounded-lg">
              <FiTrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black font-display text-primary">{activeData.kpis.volume}</div>
          <p className="text-[10px] text-emerald-600 font-semibold mt-1">{activeData.kpis.volumeSub}</p>
        </motion.div>

        {/* KPI 2: Dispatches */}
        <motion.div 
          key={`kpi-disp-${timePeriod}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-5 rounded-2xl border-t-4 border-t-primary"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold text-slate-500">Dispatches</span>
            <span className="p-1.5 bg-orange-50 text-orange-600 rounded-lg">
              <FiZap className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black font-display text-primary">{activeData.kpis.dispatches}</div>
          <p className="text-[10px] text-slate-400 font-semibold mt-1">{activeData.kpis.dispatchesSub}</p>
        </motion.div>

        {/* KPI 3: Avg Fill */}
        <motion.div 
          key={`kpi-fill-${timePeriod}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-5 rounded-2xl border-t-4 border-t-primary"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold text-slate-500">Avg Fill Level</span>
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <FiPieChart className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black font-display text-primary">{activeData.kpis.avgFill}</div>
          <p className="text-[10px] text-slate-500 font-semibold mt-1">{activeData.kpis.avgFillSub}</p>
        </motion.div>

        {/* KPI 4: Active Bins */}
        <motion.div 
          key={`kpi-bins-${timePeriod}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-5 rounded-2xl border-t-4 border-t-primary"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold text-slate-500">Active Bins</span>
            <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
              <FiBox className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black font-display text-primary">{activeData.kpis.bins}</div>
          <p className="text-[10px] text-emerald-600 font-semibold mt-1">{activeData.kpis.binsSub}</p>
        </motion.div>

      </div>

      {/* Advanced Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Composition Chart */}
        <div className="glass-panel p-5 rounded-2xl border border-white/40 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4 border-b border-slate-50 pb-3">
            <div>
              <h3 className="text-sm font-bold text-primary">Waste Composition Breakdown</h3>
              <p className="text-[11px] text-slate-500">{timePeriod} generation volumes (kg)</p>
            </div>
            <FiPieChart className="text-slate-400 w-5 h-5" />
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activeData.composition} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorWet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F3D2E" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#0F3D2E" stopOpacity={0.1}/>
                  </linearGradient>
                  <linearGradient id="colorDry" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0.1}/>
                  </linearGradient>
                  <linearGradient id="colorRecy" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} />
                <Tooltip 
                  contentStyle={{ background: 'rgba(15, 61, 46, 0.95)', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Legend iconType="circle" fontSize={11} wrapperStyle={{ fontSize: '11px' }} />
                <Area type="monotone" dataKey="Wet" stroke="#0F3D2E" fillOpacity={1} fill="url(#colorWet)" strokeWidth={2} />
                <Area type="monotone" dataKey="Dry" stroke="#22C55E" fillOpacity={1} fill="url(#colorDry)" strokeWidth={2} />
                <Area type="monotone" dataKey="Recyclable" stroke="#3B82F6" fillOpacity={1} fill="url(#colorRecy)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Efficiency bar chart */}
        <div className="glass-panel p-5 rounded-2xl border border-white/40 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4 border-b border-slate-50 pb-3">
            <div>
              <h3 className="text-sm font-bold text-primary">Collection Efficiency Rate</h3>
              <p className="text-[11px] text-slate-500">Completed collections vs Scheduled</p>
            </div>
            <FiCalendar className="text-slate-400 w-5 h-5" />
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeData.efficiency} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} />
                <Tooltip 
                  contentStyle={{ background: 'rgba(15, 61, 46, 0.95)', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Scheduled" fill="#94A3B8" radius={[4, 4, 0, 0]} opacity={0.3} barSize={14} />
                <Bar dataKey="Collections" fill="#22C55E" radius={[4, 4, 0, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
};
