import React, { useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Re-configure leaflet marker default behaviors to avoid asset loading bugs
delete L.Icon.Default.prototype._getIconUrl;

// Custom DOM Marker for Depot
const createDepotIcon = () => {
  return L.divIcon({
    className: 'custom-depot-marker',
    html: `
      <div style="
        width: 38px; 
        height: 38px; 
        background: #0F3D2E; 
        border: 2px solid #22C55E; 
        border-radius: 10px; 
        box-shadow: 0 4px 12px rgba(15, 61, 71, 0.25); 
        display: flex; 
        align-items: center; 
        justify-content: center;
        font-size: 16px;
      ">
        🏢
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });
};

// Custom DOM Marker for Bins (displays fill level percentage inside status ring)
const createBinIcon = (status, fillLevel) => {
  const statusColor = status === 'Critical' ? '#EF4444' : status === 'Warning' ? '#EAB308' : '#22C55E';
  const pulseClass = status === 'Critical' ? 'animate-ping' : '';
  
  return L.divIcon({
    className: 'custom-bin-marker',
    html: `
      <div style="position: relative; width: 40px; height: 40px;">
        ${status === 'Critical' ? `
          <div style="
            position: absolute;
            width: 40px;
            height: 40px;
            background: rgba(239, 68, 68, 0.2);
            border-radius: 50%;
            animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
          "></div>
        ` : ''}
        <div style="
          position: absolute;
          top: 3px;
          left: 3px;
          width: 34px; 
          height: 34px; 
          background: rgba(255, 255, 255, 0.95); 
          border: 3px solid ${statusColor}; 
          border-radius: 50%; 
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15); 
          display: flex; 
          align-items: center; 
          justify-content: center;
          font-family: 'Outfit', sans-serif;
          font-weight: 800;
          font-size: 10px;
          color: #0F3D2E;
        ">
          ${fillLevel}%
        </div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20]
  });
};

/**
 * WasteMap Component
 * @param {Array} bins - List of all bins
 * @param {Array} selectedBinIdsForRouting - Array of bin IDs selected for vehicle routing
 * @param {Object} depot - Center depot coordinates
 */
export const WasteMap = ({ bins, selectedBinIdsForRouting = [], depot }) => {
  
  // Calculate shortest path coordinates (TSP solver)
  const routePath = useMemo(() => {
    if (!depot || selectedBinIdsForRouting.length === 0) return [];
    
    // Find bin objects corresponding to IDs
    const selectedBins = bins.filter(b => selectedBinIdsForRouting.includes(b.id));
    
    if (selectedBins.length === 0) return [];
    if (selectedBins.length === 1) return [depot, selectedBins[0], depot];

    // Distance calculator (Euclidean distance on lat/lng degrees)
    const getDistance = (p1, p2) => {
      return Math.sqrt(Math.pow(p1.lat - p2.lat, 2) + Math.pow(p1.lng - p2.lng, 2));
    };

    // Permute algorithm to evaluate all possible paths (optimal search since N is <= 5)
    const getPermutations = (arr) => {
      if (arr.length === 0) return [[]];
      const result = [];
      for (let i = 0; i < arr.length; i++) {
        const rest = getPermutations(arr.slice(0, i).concat(arr.slice(i + 1)));
        for (let j = 0; j < rest.length; j++) {
          result.push([arr[i]].concat(rest[j]));
        }
      }
      return result;
    };

    const permutations = getPermutations(selectedBins);
    let shortestDistance = Infinity;
    let optimalRoute = [];

    // Brute force solver
    permutations.forEach(perm => {
      let currentDistance = 0;
      const fullPath = [depot, ...perm, depot];
      
      for (let i = 0; i < fullPath.length - 1; i++) {
        currentDistance += getDistance(fullPath[i], fullPath[i+1]);
      }

      if (currentDistance < shortestDistance) {
        shortestDistance = currentDistance;
        optimalRoute = fullPath;
      }
    });

    return optimalRoute;
  }, [bins, selectedBinIdsForRouting, depot]);

  // Extract coordinates for Polyline
  const polylineCoords = useMemo(() => {
    return routePath.map(node => [node.lat, node.lng]);
  }, [routePath]);

  // Map Tile source styled to resemble Google Maps clean theme
  const mapboxTileUrl = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
  const mapboxAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden border border-slate-200/80 shadow-inner" style={{ minHeight: '350px' }}>
      
      <MapContainer 
        center={[depot.lat, depot.lng]} 
        zoom={13} 
        scrollWheelZoom={true} 
        style={{ width: '100%', height: '100%', zIndex: 1 }}
      >
        <TileLayer
          attribution={mapboxAttribution}
          url={mapboxTileUrl}
        />

        {/* Depot Marker */}
        <Marker position={[depot.lat, depot.lng]} icon={createDepotIcon()}>
          <Popup>
            <div className="p-1 font-display">
              <h4 className="font-bold text-primary text-xs">{depot.name}</h4>
              <p className="text-[10px] text-slate-500 font-semibold mt-0.5">{depot.location}</p>
              <span className="text-[9px] bg-primary text-accent px-1.5 py-0.5 rounded font-black mt-1.5 inline-block uppercase">Base Depot</span>
            </div>
          </Popup>
        </Marker>

        {/* Bin Markers */}
        {bins.map((bin) => {
          if (!bin.lat || !bin.lng) return null;
          return (
            <Marker 
              key={bin.id} 
              position={[bin.lat, bin.lng]} 
              icon={createBinIcon(bin.status, bin.fillLevel)}
            >
              <Popup>
                <div className="p-1 font-display text-xs w-40">
                  <h4 className="font-bold text-primary leading-tight">{bin.name}</h4>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{bin.location}</p>
                  
                  <div className="mt-2.5 space-y-1 text-[11px] font-semibold text-slate-600">
                    <div className="flex justify-between border-b border-slate-100 pb-1">
                      <span>Capacity:</span>
                      <span className="font-bold text-primary">{bin.fillLevel}%</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-1">
                      <span>Gas Index:</span>
                      <span>{bin.gasLevel} ppm</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Waste Type:</span>
                      <span className="text-emerald-700">{bin.wasteType}</span>
                    </div>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Path Polyline */}
        {polylineCoords.length > 0 && (
          <>
            {/* Outline Glow Shadow */}
            <Polyline 
              positions={polylineCoords} 
              color="#22C55E" 
              weight={8} 
              opacity={0.3} 
            />
            {/* Core Directing dashed line */}
            <Polyline 
              positions={polylineCoords} 
              color="#0F3D2E" 
              weight={4} 
              dashArray="6, 8" 
              opacity={0.95} 
            />
          </>
        )}
      </MapContainer>

      {/* Floating Info Map overlay for vehicle dispatches */}
      {selectedBinIdsForRouting.length > 0 && routePath.length > 0 && (
        <div className="absolute bottom-4 left-4 z-[400] bg-primary/95 text-white p-3.5 rounded-xl border border-white/10 shadow-2xl backdrop-blur-md max-w-xs text-xs space-y-2 animate-fade-in-up">
          <div className="flex items-center space-x-1.5 text-accent font-extrabold uppercase tracking-wider text-[10px]">
            <span>🚚</span>
            <span>Optimized Dispatch Route</span>
          </div>
          
          <div className="space-y-1">
            <p className="text-white/60 text-[10px] font-semibold">Shortest Collection path sequence:</p>
            <div className="flex flex-wrap items-center gap-1 font-bold text-white text-[11px] pt-1">
              <span>Depot</span>
              {routePath.slice(1, -1).map((node, i) => (
                <React.Fragment key={node.id}>
                  <span className="text-accent">➔</span>
                  <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] text-white">{node.name}</span>
                </React.Fragment>
              ))}
              <span className="text-accent">➔</span>
              <span>Depot</span>
            </div>
          </div>
          <p className="text-[9px] text-white/50 border-t border-white/5 pt-1.5 italic font-medium">Calculated optimal travel sequence minimizing transit emissions.</p>
        </div>
      )}
    </div>
  );
};
