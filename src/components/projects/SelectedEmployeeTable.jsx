import React from "react";
import { Minus, UserCheck, Hash } from "lucide-react";

const SelectedEmployeeTable = ({ employees, onRemove }) => {
    return (
        <div className="bg-emerald-50/50 rounded-xl border border-emerald-100 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-emerald-100 flex items-center justify-between bg-emerald-100/30">
                <div className="flex items-center gap-2">
                    <UserCheck size={16} className="text-emerald-600" />
                    <h4 className="text-xs font-black uppercase tracking-widest text-emerald-700">Selected for Assignment ({employees.length})</h4>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[10px] font-black uppercase tracking-tighter">Candidate Batch</span>
            </div>
            <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-left font-medium">
                    <thead className="bg-emerald-50/20 sticky top-0 z-10">
                        <tr>
                            <th className="px-4 py-3 text-[10px] font-black text-emerald-600/60 uppercase tracking-wider">Candidate</th>
                            <th className="px-4 py-3 text-[10px] font-black text-emerald-600/60 uppercase tracking-wider">Target Logic</th>
                            <th className="px-4 py-3 text-right text-[10px] font-black text-emerald-600/60 uppercase tracking-wider">Remove</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100/50 text-slate-700">
                        {employees.length === 0 ? (
                            <tr>
                                <td colSpan={3} className="px-4 py-10 text-center text-emerald-600/40 text-xs italic">Select employees from the unassigned table to begin.</td>
                            </tr>
                        ) : (
                            employees.map((emp) => (
                                <tr key={emp.uid} className="hover:bg-emerald-100/20 transition-all group">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow-sm ring-1 ring-emerald-400 group-hover:scale-105 transition-transform">
                                                {emp.name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-emerald-900">{emp.name}</p>
                                                <p className="text-[10px] text-emerald-600/70 flex items-center gap-1 opacity-70"><Hash size={10} />{emp.employeeId}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="text-[11px] font-black text-emerald-700">Initial Staff Assignment</p>
                                        <p className="text-[10px] text-emerald-600 font-medium opacity-60">Status: Planning</p>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <button
                                            onClick={() => onRemove(emp)}
                                            className="p-1.5 rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white transition-all transform hover:-translate-y-0.5 active:scale-95"
                                            title="Remove from Selection"
                                        >
                                            <Minus size={14} />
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

export default SelectedEmployeeTable;
