
import React from 'react';
import { NavigationItem } from '../App';

interface SidebarProps {
    navigationItems: NavigationItem[];
    currentView: string;
    setCurrentView: (view: any) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ navigationItems, currentView, setCurrentView }) => {
    return (
        <aside className="w-64 bg-white shadow-lg flex-shrink-0">
            <div className="p-6">
                <h1 className="text-2xl font-bold text-slate-800">Noon OMS</h1>
                <p className="text-sm text-slate-500">Order Management</p>
            </div>
            <nav className="mt-6 px-4">
                <ul>
                    {navigationItems.map((item) => (
                        <li key={item.id}>
                            <a
                                href="#"
                                onClick={(e) => {
                                    e.preventDefault();
                                    setCurrentView(item.id);
                                }}
                                className={`flex items-center px-4 py-3 my-1 rounded-lg transition-colors duration-200 ${
                                    currentView.startsWith(item.id)
                                        ? 'bg-blue-600 text-white font-semibold shadow'
                                        : 'text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                <item.icon className="h-6 w-6 mr-3" />
                                <span>{item.label}</span>
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>
        </aside>
    );
};
