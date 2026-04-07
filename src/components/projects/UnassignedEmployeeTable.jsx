import React from "react";
import { Plus, User, Search, Hash } from "lucide-react";

const UnassignedEmployeeTable = ({ employees, onAdd, searchTerm, onSearchChange }) => {
    return (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-50 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2">
                    <User size={16} className="text-slate-400" />
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">Unassigned Personnel ({employees.length})</h4>
                </div>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                    <input
                        type="text"
                        placeholder="Search unassigned..."
                        value={searchTerm}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="pl-9 pr-4 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all outline-none"
                    />
                </div>
            </div>
            <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-left">
                    <thead className="bg-slate-50/30 sticky top-0 z-10">
                        <tr>
                            <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Name/ID</th>
                            <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Dept/Designation</th>
                            <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-wider">Type</th>
                            <th className="px-4 py-3 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {employees.length === 0 ? (
                            <tr>
                                <td colSpan={4} className="px-4 py-10 text-center text-slate-400 text-xs italic font-medium">No unassigned staff found.</td>
                            </tr>
                        ) : (
                            employees.map((emp) => (
                                <tr key={emp.uid} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 font-bold text-xs ring-1 ring-slate-200 group-hover:ring-primary/20 transition-all">
                                                {emp.name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-textPrimary">{emp.name}</p>
                                                <p className="text-[10px] text-slate-400 flex items-center gap-1"><Hash size={10} />{emp.employeeId}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="text-[11px] font-bold text-slate-600">{emp.department}</p>
                                        <p className="text-[10px] text-slate-400 font-medium">{emp.designation}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold">{emp.employeeType}</span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <button
                                            onClick={() => onAdd(emp)}
                                            className="p-1.5 rounded-lg bg-primary text-white hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 transition-all"
                                            title="Add to Selection"
                                        >
                                            <Plus size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default UnassignedEmployeeTable;
