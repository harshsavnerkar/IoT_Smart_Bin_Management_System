import React, { useState, useEffect } from 'react';
import { dataService } from '../services/dataService';
import { 
  FiTrash2, 
  FiThermometer, 
  FiDroplet, 
  FiWind, 
  FiActivity, 
  FiMapPin, 
  FiClock, 
  FiCpu, 
  FiX 
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';

export const Bins = () => {
  const [bins, setBins] = useState([]);
  const [selectedBinDetail, setSelectedBinDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  // New bin form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newFillLevel, setNewFillLevel] = useState('0');
  const [newWasteType, setNewWasteType] = useState('Dry Waste');
  const [newLat, setNewLat] = useState('19.0860');
  const [newLng, setNewLng] = useState('72.9080');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!newLocation.trim()) {
      setError('Please provide a location description.');
      return;
    }

    const latVal = parseFloat(newLat);
    const lngVal = parseFloat(newLng);

    if (isNaN(latVal) || latVal < -90 || latVal > 90) {
      setError('Please provide a valid latitude (-90 to 90).');
      return;
    }

    if (isNaN(lngVal) || lngVal < -180 || lngVal > 180) {
      setError('Please provide a valid longitude (-180 to 180).');
      return;
    }

    setSubmitting(true);
    try {
      const result = await dataService.addBin({
        name: newName.trim(),
        location: newLocation.trim(),
        fillLevel: Number(newFillLevel) || 0,
        wasteType: newWasteType,
        lat: latVal,
        lng: lngVal,
        temperature: Math.floor(Math.random() * 15) + 20, // 20 - 35 C
        humidity: Math.floor(Math.random() * 30) + 40,    // 40 - 70 %
        moisture: Math.floor(Math.random() * 50),         // 0 - 50 %
        gasLevel: Math.floor(Math.random() * 800) + 100,  // 100 - 900 ppm
      });
      
      if (result.success) {
        setSuccess('New bin location added successfully!');
        const updated = await dataService.getBins();
        setBins(updated);
        setTimeout(() => {
          setShowAddModal(false);
          setSuccess('');
        }, 1500);
      } else {
        setError(result.message || 'Failed to add the new bin.');
      }
    } catch (err) {
      console.error(err);
      setError('An error occurred while saving the new bin.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const fetchBins = async () => {
      try {
        const binList = await dataService.getBins();
        setBins(binList);
        setLoading(false);
      } catch (error) {
        console.error("Error loading bins list:", error);
      }
    };
    fetchBins();
    
    // Auto-refresh data
    const timer = setInterval(fetchBins, 15000);
    return () => clearInterval(timer);
  }, []);

  const getStatusColor = (status) => {
    switch (status) {
      case 'Critical':
        return 'border-l-4 border-l-red-500';
      case 'Warning':
        return 'border-l-4 border-l-amber-500';
      default:
        return 'border-l-4 border-l-emerald-500';
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Critical':
        return (
          <span className="flex items-center text-[10px] bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            <span className="w-1.5 h-1.5 bg-red-500 rounded-full mr-1 animate-pulse"></span>
            Critical
          </span>
        );
      case 'Warning':
        return (
          <span className="flex items-center text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mr-1"></span>
            Warning
          </span>
        );
      default:
        return (
          <span className="flex items-center text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-1"></span>
            Normal
          </span>
        );
    }
  };

  const handleOpenDetails = (bin) => {
    setSelectedBinDetail(bin);
  };

  const handleCloseDetails = () => {
    setSelectedBinDetail(null);
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-semibold text-sm">Fetching IoT Hardware list...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-primary font-display">IoT Smart Waste Bins</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">Manage and monitor all physical waste bin sensors deployed across the city network.</p>
        </div>
        <button
          onClick={() => {
            setError('');
            setSuccess('');
            setNewName('');
            setNewLocation('');
            setNewFillLevel('0');
            setNewWasteType('Dry Waste');
            // Auto generate coordinates slightly offset from center of Ghatkopar
            const randomOffsetLat = (Math.random() - 0.5) * 0.015;
            const randomOffsetLng = (Math.random() - 0.5) * 0.015;
            setNewLat((19.0860 + randomOffsetLat).toFixed(4));
            setNewLng((72.9080 + randomOffsetLng).toFixed(4));
            setShowAddModal(true);
          }}
          className="flex items-center justify-center gap-1.5 bg-primary hover:bg-primary-light text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md hover:shadow-lg active:scale-95 transition-all cursor-pointer"
        >
          + Add New Bin
        </button>
      </div>

      {/* Grid of Bins */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {bins.map((bin) => (
          <motion.div
            key={bin.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`glass-card p-5 rounded-2xl flex flex-col justify-between h-72 ${getStatusColor(bin.status)}`}
          >
            {/* Upper Section */}
            <div>
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 rounded-xl bg-primary/5 text-primary border border-primary/10">
                    <FiTrash2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-primary text-sm font-display leading-tight">{bin.name}</h3>
                    <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
                      <FiMapPin className="w-3 h-3 text-slate-400" />
                      {bin.location}
                    </span>
                  </div>
                </div>
                {getStatusBadge(bin.status)}
              </div>

              {/* Progress and Fill Level status */}
              <div className="space-y-1.5 my-4">
                <div className="flex justify-between text-[11px] font-bold text-slate-600">
                  <span>Fill Level Capacity</span>
                  <span className="text-primary font-black">{bin.fillLevel}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      bin.fillLevel >= 90 ? 'bg-red-500' : bin.fillLevel >= 70 ? 'bg-amber-500' : 'bg-accent'
                    }`}
                    style={{ width: `${bin.fillLevel}%` }}
                  ></div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold pt-1">
                  <span>Waste Type: <strong className="text-primary">{bin.wasteType}</strong></span>
                  <span className="flex items-center gap-1">
                    <FiClock className="w-2.5 h-2.5" />
                    Last Sync: {new Date(bin.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            </div>

            {/* Minor Parameters Grid */}
            <div className="border-t border-slate-100 pt-4 grid grid-cols-3 gap-2 text-center text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              <div className="flex flex-col items-center">
                <FiThermometer className="w-3.5 h-3.5 text-orange-500 mb-1" />
                <span className="text-slate-800 font-black">{bin.temperature}°C</span>
                <span className="text-[8px] text-slate-400 font-bold mt-0.5">Temp</span>
              </div>

              <div className="flex flex-col items-center border-x border-slate-100">
                <FiDroplet className="w-3.5 h-3.5 text-blue-500 mb-1" />
                <span className="text-slate-800 font-black">{bin.humidity}%</span>
                <span className="text-[8px] text-slate-400 font-bold mt-0.5">Humidity</span>
              </div>

              <div className="flex flex-col items-center">
                <FiWind className="w-3.5 h-3.5 text-purple-500 mb-1" />
                <span className="text-slate-800 font-black">{bin.gasLevel} <span className="text-[8px] font-semibold text-slate-400">ppm</span></span>
                <span className="text-[8px] text-slate-400 font-bold mt-0.5">Gas</span>
              </div>
            </div>

            {/* Bottom details action */}
            <button
              onClick={() => handleOpenDetails(bin)}
              className="w-full mt-4 bg-slate-50 hover:bg-slate-100 text-slate-600 font-semibold py-2 rounded-xl text-xs border border-slate-100 transition-colors cursor-pointer"
            >
              View Telemetry Details
            </button>
          </motion.div>
        ))}
      </div>

      {/* ================= TELEMETRY DETAILS DRAWER OVERLAY ================= */}
      <AnimatePresence>
        {selectedBinDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/50 backdrop-blur-sm">
            {/* Backdrop click closer */}
            <div className="absolute inset-0" onClick={handleCloseDetails}></div>

            {/* Slider Drawer panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.3 }}
              className="relative w-full max-w-md h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between z-10"
            >
              <div>
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-primary text-white">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-white/10 rounded-xl">
                      <FiTrash2 className="w-5 h-5 text-accent" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg leading-tight">{selectedBinDetail.name}</h3>
                      <p className="text-xs text-white/70">IoT Sensor Terminal Profile</p>
                    </div>
                  </div>
                  <button 
                    onClick={handleCloseDetails}
                    className="p-1 rounded-lg hover:bg-white/10 text-white cursor-pointer"
                  >
                    <FiX className="w-6 h-6" />
                  </button>
                </div>

                {/* Specs List */}
                <div className="p-6 space-y-6">
                  {/* Status Badge Alert Banner */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold">
                    <span className="text-slate-500 font-bold uppercase tracking-wider">Telemetry Status</span>
                    {getStatusBadge(selectedBinDetail.status)}
                  </div>

                  {/* Specification Table */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-primary uppercase tracking-widest border-b border-slate-100 pb-2">Hardware Telemetry</h4>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Fill Level</span>
                        <span className="text-lg font-black text-primary font-display">{selectedBinDetail.fillLevel}%</span>
                      </div>
                      <div className="p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Volatile Gas</span>
                        <span className="text-lg font-black text-primary font-display">{selectedBinDetail.gasLevel} ppm</span>
                      </div>
                      <div className="p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Temperature</span>
                        <span className="text-lg font-black text-primary font-display">{selectedBinDetail.temperature}°C</span>
                      </div>
                      <div className="p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Moisture Level</span>
                        <span className="text-lg font-black text-primary font-display">{selectedBinDetail.moisture}%</span>
                      </div>
                      <div className="p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Humidity</span>
                        <span className="text-lg font-black text-primary font-display">{selectedBinDetail.humidity}%</span>
                      </div>
                      <div className="p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Waste Type</span>
                        <span className="text-xs font-black text-primary font-display bg-accent/20 px-2 py-0.5 rounded inline-block mt-1">{selectedBinDetail.wasteType}</span>
                      </div>
                    </div>
                  </div>

                  {/* Device Information */}
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-black text-primary uppercase tracking-widest border-b border-slate-100 pb-2 flex items-center gap-1">
                      <FiCpu className="w-3.5 h-3.5" />
                      Hardware Properties
                    </h4>
                    <div className="space-y-2 text-xs font-medium text-slate-600">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Microcontroller:</span>
                        <span className="font-bold text-slate-700">ESP32 DevKit v1</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Optical Camera:</span>
                        <span className="font-bold text-slate-700">OV2640 (AI classified)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">WiFi MAC Address:</span>
                        <span className="font-mono text-slate-700">24:0A:C4:B3:7F:A4</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Installation Date:</span>
                        <span className="font-bold text-slate-700">Dec 12, 2025</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="p-6 border-t border-slate-100 space-y-2.5">
                <button
                  onClick={() => {
                    handleCloseDetails();
                    alert(`Calibrating ${selectedBinDetail.name} sensors... Telemetry recalibration sequence transmitted.`);
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-primary text-white hover:bg-primary-light py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md hover:shadow-lg active:scale-95"
                >
                  <FiActivity className="w-4 h-4 text-accent" />
                  Recalibrate Sensors
                </button>
                <button
                  onClick={handleCloseDetails}
                  className="w-full py-2.5 rounded-xl text-xs font-bold transition-colors text-slate-500 hover:text-slate-700 hover:bg-slate-50 text-center cursor-pointer"
                >
                  Close Panel
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= ADD NEW BIN MODAL OVERLAY ================= */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-55 flex items-center justify-center bg-black/55 backdrop-blur-sm">
            {/* Backdrop click closer */}
            <div className="absolute inset-0" onClick={() => setShowAddModal(false)}></div>

            {/* Modal Dialog */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md p-6 bg-white rounded-2xl shadow-2xl border border-slate-100 mx-4 z-10 text-slate-800"
            >
              <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                <h3 className="font-display font-bold text-base text-primary">Deploy New IoT Bin</h3>
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded-lg hover:bg-slate-50 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddSubmit} className="space-y-4 mt-4 text-left">
                {error && (
                  <div className="p-3 bg-red-50 text-red-700 text-xs font-semibold rounded-xl border border-red-100">
                    ⚠️ {error}
                  </div>
                )}
                {success && (
                  <div className="p-3 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-xl border border-emerald-100">
                    ✓ {success}
                  </div>
                )}

                {/* Name */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Bin Name (Optional)</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. EcoBin-06"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-all text-xs text-slate-800"
                  />
                </div>

                {/* Location */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Location (e.g. Pant Nagar, Ghatkopar)</label>
                  <input
                    type="text"
                    required
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="e.g. Ghatkopar Station Road"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-all text-xs text-slate-800"
                  />
                </div>

                {/* Grid for parameters */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Fill Level */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Initial Fill Level (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={newFillLevel}
                      onChange={(e) => setNewFillLevel(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-all text-xs text-slate-800"
                    />
                  </div>

                  {/* Waste Type */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Waste Category</label>
                    <select
                      value={newWasteType}
                      onChange={(e) => setNewWasteType(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-all text-xs text-slate-800"
                    >
                      <option value="Dry Waste">Dry Waste</option>
                      <option value="Wet Waste">Wet Waste</option>
                      <option value="Recyclable">Recyclable</option>
                    </select>
                  </div>
                </div>

                {/* Grid for Coordinates */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Latitude */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Latitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      required
                      value={newLat}
                      onChange={(e) => setNewLat(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-all text-xs text-slate-800"
                    />
                  </div>

                  {/* Longitude */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Longitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      required
                      value={newLng}
                      onChange={(e) => setNewLng(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-all text-xs text-slate-800"
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-primary hover:bg-primary-light text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md hover:shadow-lg active:scale-95 transition-all cursor-pointer"
                  >
                    {submitting ? 'Deploying...' : 'Deploy Bin'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
