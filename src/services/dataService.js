import axios from 'axios';

// Configuration for ThingSpeak (User can set these in their .env file later)
const THINGSPEAK_CONFIG = {
  enabled: import.meta.env.VITE_THINGSPEAK_ENABLED === 'true' || !!(import.meta.env.VITE_THINGSPEAK_CHANNEL_ID && import.meta.env.VITE_THINGSPEAK_READ_API_KEY),
  channelId: import.meta.env.VITE_THINGSPEAK_CHANNEL_ID || 'YOUR_CHANNEL_ID',
  readApiKey: import.meta.env.VITE_THINGSPEAK_READ_API_KEY || 'YOUR_READ_API_KEY',
  binHeightCm: Number(import.meta.env.VITE_THINGSPEAK_BIN_HEIGHT_CM) || 100, // Total height of the bin in cm (for distance-to-fill calculation)
};

// Central Garbage Depot for Collection Vehicle Start and End Route Point
const DEPOT_COORDINATES = {
  lat: 19.0860,
  lng: 72.9080,
  name: 'Ghatkopar Municipal Garage',
  location: 'LBS Marg, Ghatkopar'
};

// Realistic mock data for Bins with Geographical Coordinates in Ghatkopar, Mumbai
const INITIAL_BINS = [
  {
    id: 'EcoBin-01',
    name: 'EcoBin-01',
    location: 'Pant Nagar Market, Ghatkopar East',
    fillLevel: 72,
    temperature: 30.5,
    humidity: 54,
    moisture: 45,
    gasLevel: 925,
    wasteType: 'Wet Waste',
    status: 'Warning', // Normal, Warning, Critical
    statusText: 'Near Full',
    lastUpdated: new Date(Date.now() - 2 * 60000).toISOString(), // 2 mins ago
    lat: 19.0820,
    lng: 72.9125
  },
  {
    id: 'EcoBin-02',
    name: 'EcoBin-02',
    location: 'Garodia Nagar Playgrounds, Ghatkopar East',
    fillLevel: 34,
    temperature: 24.2,
    humidity: 48,
    moisture: 12,
    gasLevel: 210,
    wasteType: 'Dry Waste',
    status: 'Normal',
    statusText: 'Normal',
    lastUpdated: new Date(Date.now() - 5 * 60000).toISOString(),
    lat: 19.0780,
    lng: 72.9170
  },
  {
    id: 'EcoBin-03',
    name: 'EcoBin-03',
    location: 'Metro Station, Ghatkopar West',
    fillLevel: 94,
    temperature: 36.8,
    humidity: 65,
    moisture: 80,
    gasLevel: 1450,
    wasteType: 'Wet Waste',
    status: 'Critical',
    statusText: 'Collection Required',
    lastUpdated: new Date(Date.now() - 1 * 60000).toISOString(),
    lat: 19.0870,
    lng: 72.9025
  },
  {
    id: 'EcoBin-04',
    name: 'EcoBin-04',
    location: 'R-City Mall, LBS Marg',
    fillLevel: 58,
    temperature: 28.1,
    humidity: 50,
    moisture: 35,
    gasLevel: 680,
    wasteType: 'Recyclable',
    status: 'Normal',
    statusText: 'Normal',
    lastUpdated: new Date(Date.now() - 10 * 60000).toISOString(),
    lat: 19.0982,
    lng: 72.9075
  },
  {
    id: 'EcoBin-05',
    name: 'EcoBin-05',
    location: 'Jolly Gymkhana, Kirol Road',
    fillLevel: 15,
    temperature: 22.0,
    humidity: 42,
    moisture: 5,
    gasLevel: 120,
    wasteType: 'Dry Waste',
    status: 'Normal',
    statusText: 'Normal',
    lastUpdated: new Date(Date.now() - 15 * 60000).toISOString(),
    lat: 19.0910,
    lng: 72.9015
  }
];

// Load from localStorage or use initial
const getStoredBins = () => {
  const saved = localStorage.getItem('ecobin_bins');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error("Failed to parse stored bins, resetting:", e);
    }
  }
  localStorage.setItem('ecobin_bins', JSON.stringify(INITIAL_BINS));
  return INITIAL_BINS;
};

let MOCK_BINS = getStoredBins();

// Generates historical hourly data for charts
const generateMockHistory = (binId) => {
  const data = [];
  const baseBin = MOCK_BINS.find(b => b.id === binId) || MOCK_BINS[0];
  const now = new Date();
  
  for (let i = 8; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 3600000);
    const timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    // Vary parameters slightly over time
    const variance = Math.sin(i) * 5;
    const fill = Math.max(10, Math.min(100, Math.round(baseBin.fillLevel - (i * 2.5) + variance)));
    const gas = Math.max(50, Math.round(baseBin.gasLevel - (i * 50) + (variance * 20)));
    const temp = Number((baseBin.temperature - (i * 0.4) + (variance * 0.1)).toFixed(1));
    const hum = Math.max(30, Math.round(baseBin.humidity - (i * 0.5) + variance));
    
    data.push({
      time: timeStr,
      fillLevel: fill,
      gasLevel: gas,
      temperature: temp,
      humidity: hum,
      wasteType: baseBin.wasteType,
      status: fill > 90 ? 'Critical' : fill > 70 ? 'Warning' : 'Normal',
    });
  }
  return data;
};

// Generates alerts
const MOCK_ALERTS = [
  {
    id: 'alt-1',
    binId: 'EcoBin-03',
    binName: 'EcoBin-03',
    type: 'Collection Required',
    message: 'Fill level has exceeded critical limit (94%)',
    priority: 'Critical',
    status: 'Active',
    location: 'Metro Station Hub',
    timestamp: new Date(Date.now() - 15 * 60000).toISOString(),
  },
  {
    id: 'alt-2',
    binId: 'EcoBin-01',
    binName: 'EcoBin-01',
    type: 'Bin Near Full',
    message: 'Fill level has reached 72%',
    priority: 'Warning',
    status: 'Active',
    location: 'Downtown Commercial Plaza',
    timestamp: new Date(Date.now() - 45 * 60000).toISOString(),
  },
  {
    id: 'alt-3',
    binId: 'EcoBin-03',
    binName: 'EcoBin-03',
    type: 'Gas Warning',
    message: 'Toxic gas level is high (1450 ppm)',
    priority: 'Critical',
    status: 'Active',
    location: 'Metro Station Hub',
    timestamp: new Date(Date.now() - 10 * 60000).toISOString(),
  },
  {
    id: 'alt-4',
    binId: 'EcoBin-04',
    binName: 'EcoBin-04',
    type: 'High Temperature',
    message: 'Internal temperature elevated (28.1°C)',
    priority: 'Normal',
    status: 'Resolved',
    location: 'City Mall Food Court',
    timestamp: new Date(Date.now() - 120 * 60000).toISOString(),
  }
];

export const dataService = {
  /**
   * Fetches all bins with their current status
   */
  async getBins() {
    MOCK_BINS = getStoredBins();
    if (!THINGSPEAK_CONFIG.enabled) {
      return Promise.resolve(MOCK_BINS);
    }

    try {
      // Fetch live data from ThingSpeak for the primary bin
      const liveData = await this.getLatestThingSpeakReading();
      
      if (!liveData) {
        return MOCK_BINS;
      }

      // Merge live data with all bins dynamically
      const dispatched = JSON.parse(localStorage.getItem('ecobin_dispatched_bins') || '{}');
      const updatedBins = MOCK_BINS.map(bin => {
        let currentBin = { ...bin };
        if (bin.id === 'EcoBin-01') {
          currentBin = {
            ...bin,
            ...liveData,
            lastUpdated: new Date().toISOString()
          };
        } else {
          // Generate simulated real-time data for other bins derived from EcoBin-01's telemetry
          let scaleFactor = 1.0;
          let tempOffset = 0;
          let humScale = 1.0;
          let moistScale = 1.0;
          let gasScale = 1.0;
          let wasteType = bin.wasteType;

          if (bin.id === 'EcoBin-02') {
            scaleFactor = 0.45;
            tempOffset = -6.3;
            humScale = 0.88;
            moistScale = 0.27;
            gasScale = 0.23;
            wasteType = 'Dry Waste';
          } else if (bin.id === 'EcoBin-03') {
            scaleFactor = 1.3;
            tempOffset = 5.1;
            humScale = 1.2;
            moistScale = 1.77;
            gasScale = 1.57;
            wasteType = liveData.moisture < 19200 ? 'Wet Waste' : 'Dry Waste';
          } else if (bin.id === 'EcoBin-04') {
            scaleFactor = 0.8;
            tempOffset = -2.4;
            humScale = 0.92;
            moistScale = 0.77;
            gasScale = 0.73;
            wasteType = 'Recyclable';
          } else if (bin.id === 'EcoBin-05') {
            scaleFactor = 0.2;
            tempOffset = -8.5;
            humScale = 0.77;
            moistScale = 0.11;
            gasScale = 0.13;
            wasteType = 'Dry Waste';
          } else {
            // Dynamically added bins get a deterministic scaling factor based on their ID
            const hash = bin.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
            scaleFactor = 0.3 + ((hash % 7) / 10);
            tempOffset = (hash % 5) - 2;
            humScale = 0.7 + ((hash % 4) / 10);
            moistScale = 0.1 + ((hash % 9) / 10);
            gasScale = 0.2 + ((hash % 6) / 10);
          }

          const derivedFill = Math.max(5, Math.min(98, Math.round(liveData.fillLevel * scaleFactor)));
          const derivedGas = Math.max(50, Math.round(liveData.gasLevel * gasScale));
          
          let status = 'Normal';
          let statusText = 'Normal';
          if (derivedFill >= 90) {
            status = 'Critical';
            statusText = 'Collection Required';
          } else if (derivedFill >= 70) {
            status = 'Warning';
            statusText = 'Near Full';
          }

          currentBin = {
            ...bin,
            fillLevel: derivedFill,
            temperature: Number((liveData.temperature + tempOffset).toFixed(1)),
            humidity: Math.max(10, Math.min(100, Math.round(liveData.humidity * humScale))),
            moisture: Math.max(0, Math.round(liveData.moisture * moistScale)),
            gasLevel: derivedGas,
            wasteType,
            status,
            statusText,
            lastUpdated: new Date().toISOString()
          };
        }

        // Apply dispatch override if present and fresh (e.g. less than 5 minutes old)
        if (dispatched[bin.id]) {
          const age = Date.now() - dispatched[bin.id].timestamp;
          if (age < 300000) { // 5 minutes
            currentBin.fillLevel = 0;
            currentBin.status = 'Normal';
            currentBin.statusText = 'Normal';
          } else {
            delete dispatched[bin.id];
            localStorage.setItem('ecobin_dispatched_bins', JSON.stringify(dispatched));
          }
        }

        return currentBin;
      });
      return updatedBins;
    } catch (error) {
      console.warn("Error fetching live ThingSpeak bins, falling back to mock data:", error);
      return MOCK_BINS;
    }
  },

  /**
   * Fetches detailed data for a specific bin
   */
  async getBinDetails(binId) {
    const bins = await this.getBins();
    const bin = bins.find(b => b.id === binId);
    return bin || MOCK_BINS[0];
  },

  /**
   * Fetches historical logs for graphs and charts
   */
  async getBinHistory(binId, resultsCount = 10) {
    if (!THINGSPEAK_CONFIG.enabled) {
      return Promise.resolve(generateMockHistory(binId));
    }

    try {
      const url = `https://api.thingspeak.com/channels/${THINGSPEAK_CONFIG.channelId}/feeds.json?api_key=${THINGSPEAK_CONFIG.readApiKey}&results=${resultsCount}`;
      const response = await axios.get(url);
      const feeds = response.data.feeds || [];
      
      // Determine scaling factors based on binId
      let scaleFactor = 1.0;
      let tempOffset = 0;
      let humScale = 1.0;
      let moistScale = 1.0;
      let gasScale = 1.0;
      let fixedWasteType = null;

      if (binId === 'EcoBin-01') {
        // use raw
      } else if (binId === 'EcoBin-02') {
        scaleFactor = 0.45;
        tempOffset = -6.3;
        humScale = 0.88;
        moistScale = 0.27;
        gasScale = 0.23;
        fixedWasteType = 'Dry Waste';
      } else if (binId === 'EcoBin-03') {
        scaleFactor = 1.3;
        tempOffset = 5.1;
        humScale = 1.2;
        moistScale = 1.77;
        gasScale = 1.57;
      } else if (binId === 'EcoBin-04') {
        scaleFactor = 0.8;
        tempOffset = -2.4;
        humScale = 0.92;
        moistScale = 0.77;
        gasScale = 0.73;
        fixedWasteType = 'Recyclable';
      } else if (binId === 'EcoBin-05') {
        scaleFactor = 0.2;
        tempOffset = -8.5;
        humScale = 0.77;
        moistScale = 0.11;
        gasScale = 0.13;
        fixedWasteType = 'Dry Waste';
      } else {
        const hash = binId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        scaleFactor = 0.3 + ((hash % 7) / 10);
        tempOffset = (hash % 5) - 2;
        humScale = 0.7 + ((hash % 4) / 10);
        moistScale = 0.1 + ((hash % 9) / 10);
        gasScale = 0.2 + ((hash % 6) / 10);
      }

      return feeds.map(feed => {
        const gasVal = feed.field1 ? parseInt(feed.field1, 10) : 0;
        const moistureVal = feed.field2 ? parseInt(feed.field2, 10) : 0;
        const tempVal = feed.field3 ? parseFloat(feed.field3) : 0.0;
        const humVal = feed.field4 ? parseInt(feed.field4, 10) : 0;
        const distVal = feed.field5 ? parseFloat(feed.field5) : THINGSPEAK_CONFIG.binHeightCm;
        
        // Calculate fill level from distance
        const rawFillVal = Math.max(0, Math.min(100, Math.round(
          ((THINGSPEAK_CONFIG.binHeightCm - distVal) / THINGSPEAK_CONFIG.binHeightCm) * 100
        )));

        // Scale factors
        const fillVal = Math.max(5, Math.min(98, Math.round(rawFillVal * scaleFactor)));
        const gasScaled = Math.max(50, Math.round(gasVal * gasScale));
        const moistureScaled = Math.max(0, Math.round(moistureVal * moistScale));
        const wasteVal = feed.field6 || fixedWasteType || (moistureScaled < 19200 ? 'Wet Waste' : 'Dry Waste');

        // Determine status
        let status = 'Normal';
        if (fillVal > 90 || gasScaled > 1200) status = 'Critical';
        else if (fillVal > 70 || gasScaled > 800) status = 'Warning';

        const time = new Date(feed.created_at);
        const timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        return {
          time: timeStr,
          fillLevel: fillVal,
          gasLevel: gasScaled,
          temperature: Number((tempVal + tempOffset).toFixed(1)),
          humidity: Math.max(10, Math.min(100, Math.round(humVal * humScale))),
          moisture: moistureScaled,
          wasteType: wasteVal,
          status,
          rawTime: feed.created_at
        };
      });
    } catch (error) {
      console.warn("Error fetching ThingSpeak history, falling back to mock history:", error);
      return generateMockHistory(binId);
    }
  },

  /**
   * Fetches active alerts from the platform
   */
  async getAlerts() {
    // Retrieve resolved alerts from localStorage
    const resolvedIds = JSON.parse(localStorage.getItem('ecobin_resolved_alerts') || '[]');

    // Dynamic alerts based on active bin states
    const bins = await this.getBins();
    const activeAlerts = MOCK_ALERTS.map(alert => {
      if (resolvedIds.includes(alert.id)) {
        return { ...alert, status: 'Resolved' };
      }
      return alert;
    });
    
    // Add real-time alerts if live data exceeds limits
    bins.forEach(bin => {
      if (bin.fillLevel >= 90) {
        const id = `alt-dyn-crit-${bin.id}`;
        const status = resolvedIds.includes(id) ? 'Resolved' : 'Active';
        if (!activeAlerts.some(a => a.id === id)) {
          activeAlerts.unshift({
            id,
            binId: bin.id,
            binName: bin.name,
            type: 'Collection Required',
            message: `Emergency! Fill level has reached ${bin.fillLevel}%`,
            priority: 'Critical',
            status,
            location: bin.location,
            timestamp: new Date().toISOString()
          });
        }
      } else if (bin.fillLevel >= 70) {
        const id = `alt-dyn-warn-${bin.id}`;
        const status = resolvedIds.includes(id) ? 'Resolved' : 'Active';
        if (!activeAlerts.some(a => a.id === id)) {
          activeAlerts.unshift({
            id,
            binId: bin.id,
            binName: bin.name,
            type: 'Bin Near Full',
            message: `Fill level is near capacity (${bin.fillLevel}%)`,
            priority: 'Warning',
            status,
            location: bin.location,
            timestamp: new Date().toISOString()
          });
        }
      }
    });

    // Make sure we update any matching dynamic alert's status from resolvedIds
    return activeAlerts.map(alert => {
      if (resolvedIds.includes(alert.id)) {
        return { ...alert, status: 'Resolved' };
      }
      return alert;
    });
  },

  /**
   * Resolves/acknowledges an alert
   */
  async resolveAlert(alertId) {
    const resolvedIds = JSON.parse(localStorage.getItem('ecobin_resolved_alerts') || '[]');
    if (!resolvedIds.includes(alertId)) {
      resolvedIds.push(alertId);
      localStorage.setItem('ecobin_resolved_alerts', JSON.stringify(resolvedIds));
    }
    return Promise.resolve({ success: true, alertId });
  },

  /**
   * Helper to fetch the latest single feed from ThingSpeak
   */
  async getLatestThingSpeakReading() {
    const url = `https://api.thingspeak.com/channels/${THINGSPEAK_CONFIG.channelId}/feeds/last.json?api_key=${THINGSPEAK_CONFIG.readApiKey}`;
    const response = await axios.get(url);
    const feed = response.data;
    if (!feed || !feed.created_at) return null;

    // Mapping:
    // Field 1 -> Gas Level (ppm)
    // Field 2 -> Moisture Sensor
    // Field 3 -> Temperature
    // Field 4 -> Humidity
    // Field 5 -> Distance
    // Field 6 -> Waste Type
    const gasVal = feed.field1 ? parseInt(feed.field1, 10) : 0;
    const moistureVal = feed.field2 ? parseInt(feed.field2, 10) : 0;
    const tempVal = feed.field3 ? parseFloat(feed.field3) : 0.0;
    const humVal = feed.field4 ? parseInt(feed.field4, 10) : 0;
    const distVal = feed.field5 ? parseFloat(feed.field5) : THINGSPEAK_CONFIG.binHeightCm;
    const wasteVal = feed.field6 || (moistureVal < 19200 ? 'Wet Waste' : 'Dry Waste');

    // Calculation for Fill Level from Distance
    const fillVal = Math.max(0, Math.min(100, Math.round(
      ((THINGSPEAK_CONFIG.binHeightCm - distVal) / THINGSPEAK_CONFIG.binHeightCm) * 100
    )));

    // Status evaluation
    let status = 'Normal';
    let statusText = 'Normal';
    if (fillVal >= 90) {
      status = 'Critical';
      statusText = 'Collection Required';
    } else if (fillVal >= 70) {
      status = 'Warning';
      statusText = 'Near Full';
    }

    return {
      fillLevel: fillVal,
      temperature: tempVal,
      humidity: humVal,
      moisture: moistureVal,
      gasLevel: gasVal,
      wasteType: wasteVal,
      status,
      statusText
    };
  },
  async addBin(binData) {
    const bins = await this.getBins();
    const newBinIndex = bins.length + 1;
    const newBinId = `EcoBin-${String(newBinIndex).padStart(2, '0')}`;
    
    // Determine status from fill level
    let status = 'Normal';
    let statusText = 'Normal';
    if (binData.fillLevel >= 90) {
      status = 'Critical';
      statusText = 'Collection Required';
    } else if (binData.fillLevel >= 70) {
      status = 'Warning';
      statusText = 'Near Full';
    }

    const newBin = {
      id: newBinId,
      name: binData.name || `EcoBin-${String(newBinIndex).padStart(2, '0')}`,
      location: binData.location,
      fillLevel: Number(binData.fillLevel) || 0,
      temperature: Number(binData.temperature) || 25,
      humidity: Number(binData.humidity) || 50,
      moisture: Number(binData.moisture) || 10,
      gasLevel: Number(binData.gasLevel) || 150,
      wasteType: binData.wasteType || 'Dry Waste',
      status,
      statusText,
      lastUpdated: new Date().toISOString(),
      lat: parseFloat(binData.lat),
      lng: parseFloat(binData.lng)
    };

    const updatedBins = [...bins, newBin];
    localStorage.setItem('ecobin_bins', JSON.stringify(updatedBins));
    MOCK_BINS = updatedBins;
    return Promise.resolve({ success: true, bin: newBin });
  },
  async dispatchBin(binId) {
    const dispatched = JSON.parse(localStorage.getItem('ecobin_dispatched_bins') || '{}');
    dispatched[binId] = { timestamp: Date.now() };
    localStorage.setItem('ecobin_dispatched_bins', JSON.stringify(dispatched));

    MOCK_BINS = MOCK_BINS.map(bin => {
      if (bin.id === binId) {
        return {
          ...bin,
          fillLevel: 0,
          status: 'Normal',
          statusText: 'Normal',
          lastUpdated: new Date().toISOString()
        };
      }
      return bin;
    });
    localStorage.setItem('ecobin_bins', JSON.stringify(MOCK_BINS));
    return Promise.resolve({ success: true });
  },
  getDepot() {
    return DEPOT_COORDINATES;
  }
};
