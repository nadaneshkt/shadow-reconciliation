import React from "react";
import { useNavigate } from "react-router-dom";
import { Home, List, RefreshCw, Zap, BarChart2, Settings, Upload, LogOut, History } from "lucide-react";
import { useAuthContext } from "../../context/useAuthContext";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onUploadClick: () => void;
}

const navItems = [
  { id: "overview", icon: <Home size={18} />, label: "Overview" },
  { id: "transactions", icon: <List size={18} />, label: "Transactions" },
  { id: "reconciliation", icon: <RefreshCw size={18} />, label: "Reconciliation" },
  { id: "smart-match", icon: <Zap size={18} />, label: "Smart Match" },
  { id: "analytics", icon: <BarChart2 size={18} />, label: "Analytics" },
  { id: "audit", icon: <History size={18} />, label: "Audit Log" },
  { id: "settings", icon: <Settings size={18} />, label: "Settings" },
];

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, onUploadClick }) => {
  const navigate = useNavigate();
  const { logout } = useAuthContext();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <aside className="bg-gray-900 h-screen fixed top-0 left-0 w-[70px] flex flex-col items-center py-8 px-2 shadow-md z-20">
      {/* File Upload Button */}
      <button
        className="mb-8 bg-gradient-to-tr from-purple-400 to-blue-300 text-white rounded-2xl p-2 shadow-md flex items-center justify-center transition-colors hover:from-purple-500 hover:to-blue-400"
        onClick={onUploadClick}
        aria-label="Upload CSV"
        title="Upload CSV"
      >
        <Upload size={18} />
      </button>
      {/* Navigation Icons */}
      <nav className="flex flex-col gap-6 mt-4">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`text-gray-300 hover:bg-gray-700 rounded-2xl p-2 transition-colors flex items-center justify-center ${
              activeTab === item.id ? "bg-gray-800" : ""
            }`}
            aria-label={item.label}
            title={item.label}
          >
            {item.icon}
          </button>
        ))}
      </nav>
      <div className="flex-1" />
      {/* Logout Button */}
      <button
        onClick={handleLogout}
        className="text-gray-300 hover:bg-gray-700 rounded-2xl p-2 transition-colors flex items-center justify-center"
        aria-label="Logout"
        title="Logout"
      >
        <LogOut size={18} />
      </button>
    </aside>
  );
};

export default Sidebar;
