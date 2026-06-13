import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../services/dataService';
import { 
  FiGrid, 
  FiTrash2, 
  FiAlertTriangle, 
  FiBarChart2, 
  FiMenu, 
  FiX, 
  FiSearch, 
  FiBell, 
  FiChevronDown, 
  FiLogOut, 
  FiUser,
  FiDownload,
  FiActivity
} from 'react-icons/fi';

export const DashboardLayout = ({ children }) => {
  const { user, triggerLogoutConfirmation } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update time clock in header
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: <FiGrid className="w-5 h-5" /> },
    { name: 'Bins', path: '/bins', icon: <FiTrash2 className="w-5 h-5" /> },
    { name: 'Alerts', path: '/alerts', icon: <FiAlertTriangle className="w-5 h-5" /> },
    { name: 'Reports', path: '/reports', icon: <FiBarChart2 className="w-5 h-5" /> },
  ];

  const handleExport = async () => {
    try {
      const binsList = await dataService.getBins();
      
      const csvHeaders = ["Bin ID", "Name", "Location", "Fill Level (%)", "Temperature (C)", "Humidity (%)", "Moisture", "Gas Level (ppm)", "Waste Type", "Status", "Last Sync"];
      
      const csvRows = binsList.map(bin => [
        bin.id,
        bin.name,
        `"${bin.location.replace(/"/g, '""')}"`,
        bin.fillLevel,
        bin.temperature,
        bin.humidity,
        bin.moisture,
        bin.gasLevel,
        bin.wasteType,
        bin.status,
        bin.lastUpdated
      ]);
      
      const csvContent = [csvHeaders, ...csvRows].map(e => e.join(",")).join("\n");
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `ecobin_current_status_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export CSV:", error);
      alert("Error: Failed to export bin data to CSV.");
    }
  };

  const getPageTitle = () => {
    const activeItem = menuItems.find(item => item.path === location.pathname);
    return activeItem ? activeItem.name : 'EcoBin';
  };

  const formattedDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  const formattedTime = currentTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAFC]">
      
      {/* ================= DESKTOP SIDEBAR ================= */}
      <aside 
        className={`hidden md:flex flex-col h-full bg-primary text-white border-r border-white/10 transition-all duration-300 ${
          isSidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Sidebar Logo */}
        <div className="p-6 flex items-center justify-between border-b border-white/10 h-20">
          {!isSidebarCollapsed ? (
            <div className="flex flex-col">
              <span className="text-xl font-bold font-display tracking-tight flex items-center gap-2">
                🗑️ EcoBin
              </span>
              <span className="text-[10px] text-accent/80 font-medium tracking-widest uppercase mt-0.5">
                Smart Waste Intelligence
              </span>
            </div>
          ) : (
            <span className="text-2xl font-bold text-center w-full">🗑️</span>
          )}
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          {menuItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 group relative ${
                  isActive
                    ? 'bg-accent text-primary font-semibold shadow-lg shadow-accent/20'
                    : 'text-white/70 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              {item.icon}
              {!isSidebarCollapsed && <span className="font-medium">{item.name}</span>}
              {isSidebarCollapsed && (
                <span className="absolute left-20 bg-primary-dark text-white text-xs px-2.5 py-1.5 rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-xl border border-white/10 whitespace-nowrap">
                  {item.name}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Sidebar System Status Bottom Card */}
        <div className="p-4 border-t border-white/10">
          {!isSidebarCollapsed ? (
            <div className="p-4 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-white/50">System Status</span>
                <span className="flex items-center text-[10px] bg-accent/20 text-accent font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 bg-accent rounded-full mr-1 animate-pulse"></span>
                  Online
                </span>
              </div>
              <div className="text-xs text-white/70">
                Last Sync: <span className="font-semibold text-white">2 Min Ago</span>
              </div>
            </div>
          ) : (
            <div className="flex justify-center text-accent">
              <FiActivity className="w-5 h-5 animate-pulse" />
            </div>
          )}
        </div>
      </aside>

      {/* ================= MOBILE SIDEBAR DRAWER ================= */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-black/60 backdrop-blur-sm">
          <div className="w-64 bg-primary text-white flex flex-col h-full animate-fade-in-up">
            <div className="p-6 flex items-center justify-between border-b border-white/10">
              <div className="flex flex-col">
                <span className="text-xl font-bold font-display tracking-tight flex items-center gap-2">
                  🗑️ EcoBin
                </span>
                <span className="text-[10px] text-accent/80 font-medium tracking-widest uppercase">
                  Smart Waste Intelligence
                </span>
              </div>
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white"
              >
                <FiX className="w-6 h-6" />
              </button>
            </div>
            
            <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
              {menuItems.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                      isActive
                        ? 'bg-accent text-primary font-bold shadow-lg shadow-accent/20'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  {item.icon}
                  <span className="font-medium">{item.name}</span>
                </NavLink>
              ))}
            </nav>

            <div className="p-4 border-t border-white/10">
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-white/50">System Status</span>
                  <span className="flex items-center text-[10px] bg-accent/20 text-accent font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 bg-accent rounded-full mr-1 animate-pulse"></span>
                    Online
                  </span>
                </div>
                <div className="text-xs text-white/70">
                  Last Sync: <span className="font-semibold text-white">2 Min Ago</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MAIN CONTENT WINDOW ================= */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* ================= HEADER SECTION ================= */}
        <header className="h-20 bg-white/70 backdrop-blur-md border-b border-slate-200/80 px-6 flex items-center justify-between z-10">
          
          {/* Menu triggers & Dashboard Path Label */}
          <div className="flex items-center space-x-4">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <FiMenu className="w-6 h-6" />
            </button>
            <button 
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="hidden md:block p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <FiMenu className="w-5 h-5" />
            </button>

            {/* Title Block */}
            <div className="hidden sm:flex flex-col">
              <h1 className="text-lg font-bold font-display text-primary leading-tight">
                Welcome Back, {user?.name || 'User'} 👋
              </h1>
              <span className="text-[11px] text-slate-500 font-medium">
                Real-time Smart Waste Monitoring and Collection Intelligence
              </span>
            </div>
          </div>

          {/* Tools & Profile info */}
          <div className="flex items-center space-x-4">
            
            {/* Search Bar */}
            <div className="hidden lg:flex items-center relative">
              <FiSearch className="absolute left-3 text-slate-400 w-4 h-4" />
              <input 
                type="text" 
                placeholder="Search bins, alerts..." 
                className="pl-9 pr-4 py-2 w-64 text-xs font-medium rounded-xl border border-slate-200/80 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all placeholder-slate-400"
              />
            </div>

            {/* Date Time Block */}
            <div className="hidden md:flex flex-col items-end text-right text-xs">
              <span className="font-semibold text-primary">{formattedDate}</span>
              <span className="text-slate-500 font-medium text-[10px] mt-0.5 bg-slate-100 px-2 py-0.5 rounded-full">{formattedTime}</span>
            </div>

            {/* Export Button */}
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 bg-primary hover:bg-primary-light text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-md shadow-primary/10 hover:shadow-lg hover:shadow-primary/20 active:scale-95 transition-all cursor-pointer"
            >
              <FiDownload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            {/* Notification Bell */}
            <button 
              onClick={() => navigate('/alerts')}
              className="relative p-2 rounded-xl hover:bg-slate-100 transition-colors text-slate-600 hover:text-primary cursor-pointer"
            >
              <FiBell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
            </button>

            {/* User Profile Avatar Dropdown */}
            <div className="relative">
              <button 
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="flex items-center space-x-2 p-1.5 rounded-xl hover:bg-slate-100 transition-all cursor-pointer"
              >
                <img 
                  src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop" 
                  alt="Operator Profile" 
                  className="w-8 h-8 rounded-full border border-slate-200 object-cover"
                />
                <span className="hidden md:inline text-xs font-bold text-slate-700">{user?.name?.split(' ')[0] || 'User'}</span>
                <FiChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isProfileDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isProfileDropdownOpen && (
                <>
                  {/* Overlay to close the dropdown */}
                  <div className="fixed inset-0 z-20" onClick={() => setIsProfileDropdownOpen(false)}></div>
                  
                  {/* Dropdown Card */}
                  <div className="absolute right-0 mt-2 w-48 glass-panel rounded-2xl shadow-xl border border-slate-200/50 p-2 z-30 animate-fade-in-up">
                    <div className="px-3 py-2 border-b border-slate-100 text-xs mb-1">
                      <p className="font-bold text-slate-800">{user?.name || 'Authorized User'}</p>
                      <p className="text-slate-500 truncate mt-0.5">{user?.email || 'admin@ecobin.com'}</p>
                    </div>
                    
                    <button 
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-all text-left"
                    >
                      <FiUser className="w-4 h-4 text-slate-500" />
                      <span>Profile Settings</span>
                    </button>

                    <button 
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        triggerLogoutConfirmation();
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl transition-all text-left"
                    >
                      <FiLogOut className="w-4 h-4 text-red-500" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>

          </div>
        </header>

        {/* ================= PAGES OUTLET CONTAINER ================= */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#F8FAFC]">
          {children}
        </main>
      </div>

    </div>
  );
};
